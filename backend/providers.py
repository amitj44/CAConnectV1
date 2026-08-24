"""Integration abstraction layer.

Business logic NEVER calls a third-party SDK directly. It always talks to a
provider interface. A factory resolves the concrete implementation from env
config (PAYMENT_PROVIDER=mock, etc.). For the MVP every provider is a realistic
mock that simulates real lifecycles, statuses, ids, timestamps and latency.
Swapping to production means adding a Real*Provider and flipping the env var.
"""
import os
import asyncio
import random
import hashlib
from datetime import datetime, timezone
from abc import ABC, abstractmethod

from core import db, new_id, now_iso


def _delay_ms(key: str, default: int) -> float:
    return int(os.environ.get(key, default)) / 1000.0


# --------------------------------------------------------------------------- #
# Payment
# --------------------------------------------------------------------------- #
class PaymentProvider(ABC):
    @abstractmethod
    async def create_order(self, amount: float, currency: str, meta: dict): ...
    @abstractmethod
    async def get_status(self, order_id: str): ...
    @abstractmethod
    async def verify(self, order_id: str, payment_id: str, signature: str): ...
    @abstractmethod
    async def refund(self, payment_id: str, amount: float): ...


class MockPaymentProvider(PaymentProvider):
    name = "mock"

    async def create_order(self, amount, currency, meta):
        await asyncio.sleep(_delay_ms("MOCK_PAYMENT_DELAY_MS", 600))
        order = {
            "id": new_id(),
            "order_id": "order_" + new_id().replace("-", "")[:16],
            "amount": amount,
            "currency": currency,
            "status": "CREATED",
            "provider": self.name,
            "meta": meta,
            "created_at": now_iso(),
        }
        await db.payment_orders.insert_one({**order})
        order.pop("_id", None)
        return order

    async def get_status(self, order_id):
        o = await db.payment_orders.find_one({"order_id": order_id}, {"_id": 0})
        return o

    async def _signature(self, order_id, payment_id):
        return hashlib.sha256(f"{order_id}|{payment_id}|mock".encode()).hexdigest()

    async def simulate(self, order_id, outcome):
        """Dev-only: drive the mock gateway outcome (SUCCESS/FAILED/PENDING/CANCELLED)."""
        payment_id = "pay_" + new_id().replace("-", "")[:16]
        signature = await self._signature(order_id, payment_id)
        status = {"success": "PAID", "failed": "FAILED", "pending": "PENDING",
                  "cancelled": "CANCELLED"}.get(outcome, "FAILED")
        await db.payment_orders.update_one(
            {"order_id": order_id},
            {"$set": {"status": status, "payment_id": payment_id,
                      "signature": signature, "updated_at": now_iso()}},
        )
        return {"order_id": order_id, "payment_id": payment_id,
                "signature": signature, "status": status, "timestamp": now_iso()}

    async def verify(self, order_id, payment_id, signature):
        o = await db.payment_orders.find_one({"order_id": order_id}, {"_id": 0})
        if not o:
            return {"verified": False, "reason": "order_not_found"}
        expected = await self._signature(order_id, payment_id)
        verified = (o.get("payment_id") == payment_id and expected == signature
                    and o.get("status") == "PAID")
        return {"verified": verified, "status": o.get("status")}

    async def refund(self, payment_id, amount):
        await asyncio.sleep(0.3)
        return {"id": "rfnd_" + new_id().replace("-", "")[:14], "payment_id": payment_id,
                "amount": amount, "status": "COMPLETED", "timestamp": now_iso()}


# --------------------------------------------------------------------------- #
# Payout
# --------------------------------------------------------------------------- #
class MockPayoutProvider:
    name = "mock"

    async def payout(self, professional_id, amount, account):
        await asyncio.sleep(0.4)
        ok = amount > 0
        return {"id": "payout_" + new_id().replace("-", "")[:14],
                "professional_id": professional_id, "amount": amount,
                "status": "SUCCESS" if ok else "FAILED",
                "reference": "UTR" + str(random.randint(10 ** 9, 10 ** 10 - 1)),
                "timestamp": now_iso()}


# --------------------------------------------------------------------------- #
# Messaging providers (SMS / Email / Notification) -> all log to mock_messages
# --------------------------------------------------------------------------- #
class MockSMSProvider:
    name = "mock"

    async def send(self, to, body):
        await asyncio.sleep(_delay_ms("MOCK_SMS_DELAY_MS", 300))
        doc = {"id": "mock_sms_" + new_id()[:8], "channel": "sms", "to": to,
               "subject": None, "body": body, "status": "DELIVERED",
               "created_at": now_iso()}
        await db.mock_messages.insert_one({**doc})
        doc.pop("_id", None)
        return {"messageId": doc["id"], "status": doc["status"]}


class MockEmailProvider:
    name = "mock"

    async def send(self, to, subject, body):
        await asyncio.sleep(0.2)
        doc = {"id": "mock_email_" + new_id()[:8], "channel": "email", "to": to,
               "subject": subject, "body": body, "status": "DELIVERED",
               "created_at": now_iso()}
        await db.mock_messages.insert_one({**doc})
        doc.pop("_id", None)
        return {"messageId": doc["id"], "status": doc["status"]}


class MockNotificationProvider:
    name = "mock"

    async def send(self, user_id, title, body, kind):
        doc = {"id": "mock_push_" + new_id()[:8], "channel": "push", "to": user_id,
               "subject": title, "body": body, "status": "DELIVERED",
               "created_at": now_iso()}
        await db.mock_messages.insert_one({**doc})
        return {"id": doc["id"], "status": "DELIVERED"}


# --------------------------------------------------------------------------- #
# Video
# --------------------------------------------------------------------------- #
class MockVideoProvider:
    name = "mock"

    async def create_room(self, consultation_id):
        await asyncio.sleep(_delay_ms("MOCK_VIDEO_DELAY_MS", 800))
        return {"room_id": "room_" + new_id().replace("-", "")[:14],
                "status": "ROOM_CREATED", "created_at": now_iso()}

    async def generate_token(self, room_id, user_id):
        return {"token": hashlib.sha256(f"{room_id}{user_id}".encode()).hexdigest(),
                "room_id": room_id, "status": "JOINED"}


# --------------------------------------------------------------------------- #
# Storage
# --------------------------------------------------------------------------- #
class MockStorageProvider:
    name = "mock"

    async def upload(self, filename, content_type, size, owner_id):
        key = f"{owner_id}/{new_id()}/{filename}"
        return {"id": new_id(), "key": key, "filename": filename,
                "content_type": content_type, "size": size,
                "url": f"/api/storage/{key}", "status": "SUCCESS",
                "created_at": now_iso()}

    async def access_url(self, key):
        return {"url": f"/api/storage/{key}?token={new_id()[:8]}", "expires_in": 3600}


# --------------------------------------------------------------------------- #
# Identity / KYC verification
# --------------------------------------------------------------------------- #
class MockIdentityProvider:
    name = "mock"

    async def initiate(self, professional_id, documents):
        return {"reference": "kyc_" + new_id()[:10], "status": "PENDING",
                "professional_id": professional_id, "created_at": now_iso()}


# --------------------------------------------------------------------------- #
# AI (deterministic mock)
# --------------------------------------------------------------------------- #
class MockAIProvider:
    name = "mock"
    _RULES = [
        (["foreign", "nri", "abroad", "shares", "overseas"],
         "International Taxation", ["Income Tax", "International Tax", "Foreign Assets"]),
        (["gst", "goods and services"],
         "GST", ["GST Registration", "GST Compliance", "Indirect Tax"]),
        (["notice", "scrutiny", "penalty", "demand"],
         "Tax Litigation", ["Income Tax", "Assessments", "Appeals"]),
        (["company", "incorporat", "roc", "mca", "director"],
         "Corporate Compliance", ["Company Incorporation", "ROC/MCA", "Corporate Law"]),
        (["tds", "tcs"],
         "TDS/TCS", ["TDS", "Withholding Tax", "Payroll"]),
        (["itr", "return", "salary", "refund"],
         "Income Tax Filing", ["ITR Filing", "Income Tax", "Tax Planning"]),
    ]

    def _classify(self, text):
        t = (text or "").lower()
        for kws, cat, exp in self._RULES:
            if any(k in t for k in kws):
                return cat, exp
        return "Business Advisory", ["Accounting", "Bookkeeping", "Advisory"]

    async def classify_document(self, text):
        cat, exp = self._classify(text)
        return {"category": cat, "recommended_expertise": exp, "confidence": 0.86}

    async def match_professional(self, query, professionals):
        cat, exp = self._classify(query)
        scored = []
        for p in professionals:
            overlap = len(set(e.lower() for e in exp) & set(x.lower() for x in p.get("expertise", [])))
            score = overlap * 10 + p.get("rating", 0) * 2
            scored.append((score, p))
        scored.sort(key=lambda x: x[0], reverse=True)
        return {"category": cat, "recommended_expertise": exp,
                "matches": [p for _, p in scored[:5]]}

    async def summarize_consultation(self, transcript_hint, professional, category):
        return {
            "summary": f"Consultation with {professional} regarding {category}. "
                       "Key points discussed and next steps agreed.",
            "action_items": [
                "Share requested documents within 3 days",
                f"Follow up on {category} filing timeline",
                "Schedule review call before due date",
            ],
            "generated_at": now_iso(),
        }


# --------------------------------------------------------------------------- #
# Provider factory
# --------------------------------------------------------------------------- #
_REGISTRY = {
    "payment": {"mock": MockPaymentProvider},
    "payout": {"mock": MockPayoutProvider},
    "sms": {"mock": MockSMSProvider},
    "email": {"mock": MockEmailProvider},
    "notification": {"mock": MockNotificationProvider},
    "video": {"mock": MockVideoProvider},
    "storage": {"mock": MockStorageProvider},
    "identity": {"mock": MockIdentityProvider},
    "ai": {"mock": MockAIProvider},
}
_ENV_KEY = {
    "payment": "PAYMENT_PROVIDER", "payout": "PAYMENT_PROVIDER",
    "sms": "SMS_PROVIDER", "email": "EMAIL_PROVIDER",
    "notification": "NOTIFICATION_PROVIDER", "video": "VIDEO_PROVIDER",
    "storage": "STORAGE_PROVIDER", "identity": "IDENTITY_PROVIDER",
    "ai": "AI_PROVIDER",
}
_cache = {}


def get_provider(kind: str):
    if kind not in _cache:
        impl = os.environ.get(_ENV_KEY[kind], "mock")
        cls = _REGISTRY[kind].get(impl) or _REGISTRY[kind]["mock"]
        _cache[kind] = cls()
    return _cache[kind]
