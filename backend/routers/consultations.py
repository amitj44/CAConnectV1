"""Consultations router — booking, mock payment lifecycle, backend-owned state
machine, simulated video room."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now, now_iso, get_current_user, require_roles, log_event, notify
from providers import get_provider

router = APIRouter(prefix="/api", tags=["consultations"])

# Backend-owned state machine
TRANSITIONS = {
    "REQUESTED": ["PAYMENT_PENDING", "CANCELLED"],
    "PAYMENT_PENDING": ["CONFIRMED", "CANCELLED"],
    "CONFIRMED": ["ACCEPTED", "CANCELLED", "REFUND_PENDING"],
    "ACCEPTED": ["WAITING", "IN_PROGRESS", "CANCELLED", "REFUND_PENDING"],
    "WAITING": ["IN_PROGRESS", "CANCELLED"],
    "IN_PROGRESS": ["COMPLETED", "DISPUTED"],
    "COMPLETED": ["DISPUTED"],
    "REFUND_PENDING": ["REFUNDED"],
    "CANCELLED": ["REFUND_PENDING", "REFUNDED"],
}


def can(frm, to):
    return to in TRANSITIONS.get(frm, [])


async def _set_status(cid, to):
    await db.consultations.update_one(
        {"id": cid},
        {"$set": {"status": to, "updated_at": now_iso()},
         "$push": {"timeline": {"status": to, "at": now_iso()}}},
    )


class BookReq(BaseModel):
    professional_id: str
    mode: str = "video"  # video | audio | chat
    scheduled_at: str | None = None  # ISO; None => instant


@router.post("/consultations")
async def book(payload: BookReq, user: dict = Depends(require_roles("customer"))):
    prof = await db.professionals.find_one({"id": payload.professional_id}, {"_id": 0})
    if not prof:
        raise HTTPException(status_code=404, detail="Professional not found")
    cid = new_id()
    price = prof["consult_price"]
    consultation = {
        "id": cid, "customer_id": user["id"], "customer_name": user["name"],
        "professional_id": prof["id"], "professional_name": prof["name"],
        "professional_avatar": prof.get("avatar"),
        "mode": payload.mode, "scheduled_at": payload.scheduled_at,
        "instant": payload.scheduled_at is None,
        "price": price, "currency": "INR",
        "status": "REQUESTED", "payment_status": "PENDING",
        "order_id": None, "payment_id": None,
        "room_id": None, "started_at": None, "ended_at": None,
        "duration_sec": None, "summary": None,
        "timeline": [{"status": "REQUESTED", "at": now_iso()}],
        "created_at": now_iso(),
    }
    await db.consultations.insert_one({**consultation})
    # Create payment order via the payment provider interface
    order = await get_provider("payment").create_order(price, "INR", {"consultation_id": cid, "kind": "consultation"})
    await db.consultations.update_one({"id": cid}, {"$set": {"order_id": order["order_id"], "status": "PAYMENT_PENDING"},
                                                    "$push": {"timeline": {"status": "PAYMENT_PENDING", "at": now_iso()}}})
    consultation["order_id"] = order["order_id"]
    consultation["status"] = "PAYMENT_PENDING"
    await log_event("BOOKING_CREATED", user["id"], {"consultation_id": cid, "amount": price})
    return {"consultation": consultation, "order": order}


class WebhookReq(BaseModel):
    order_id: str
    outcome: str = "success"  # success | failed | pending | cancelled


@router.post("/mock/payments/webhook")
async def mock_payment_webhook(payload: WebhookReq):
    """Dev-only mock gateway callback. Drives payment outcome then performs
    server-side verification exactly as production would."""
    provider = get_provider("payment")
    order = await provider.get_status(payload.order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    sim = await provider.simulate(payload.order_id, payload.outcome)
    cid = order["meta"].get("consultation_id")
    result = {"payment": sim}

    if sim["status"] == "PAID":
        verification = await provider.verify(sim["order_id"], sim["payment_id"], sim["signature"])
        if not verification["verified"]:
            raise HTTPException(status_code=400, detail="Payment verification failed")
        await db.transactions.insert_one({
            "id": new_id(), "type": "payment", "status": "SUCCESS",
            "amount": order["amount"], "currency": order["currency"],
            "order_id": order["order_id"], "payment_id": sim["payment_id"],
            "consultation_id": cid, "customer_id": order["meta"].get("customer_id"),
            "reference": sim["payment_id"], "created_at": now_iso(),
        })
        if cid:
            c = await db.consultations.find_one({"id": cid}, {"_id": 0})
            await db.consultations.update_one({"id": cid}, {"$set": {"payment_status": "PAID", "payment_id": sim["payment_id"]}})
            if can(c["status"], "CONFIRMED"):
                await _set_status(cid, "CONFIRMED")
            await notify(c["professional_id"], "New consultation booked",
                         f"{c['customer_name']} booked a {c['mode']} consultation.", "consultation")
            await notify(c["customer_id"], "Payment successful",
                         f"Your payment of ₹{order['amount']} is confirmed.", "payment")
        await log_event("PAYMENT_SUCCESS", None, {"order_id": order["order_id"], "amount": order["amount"]})
    else:
        if cid:
            await db.consultations.update_one({"id": cid}, {"$set": {"payment_status": sim["status"]}})
        await log_event("PAYMENT_" + sim["status"], None, {"order_id": order["order_id"]})
    return result


@router.get("/consultations")
async def my_consultations(user: dict = Depends(get_current_user)):
    if user["role"] == "customer":
        q = {"customer_id": user["id"]}
    elif user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        q = {"professional_id": prof["id"]} if prof else {"professional_id": "__none__"}
    else:
        q = {}
    return await db.consultations.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)


@router.get("/consultations/{cid}")
async def get_consultation(cid: str, user: dict = Depends(get_current_user)):
    return await _guard_participant(cid, user)


async def _guard_pro(cid, user):
    c = await db.consultations.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")
    prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
    if not prof or c["professional_id"] != prof["id"]:
        raise HTTPException(status_code=403, detail="Not your consultation")
    return c


@router.post("/consultations/{cid}/accept")
async def accept(cid: str, user: dict = Depends(require_roles("professional"))):
    c = await _guard_pro(cid, user)
    if not can(c["status"], "ACCEPTED"):
        raise HTTPException(status_code=400, detail=f"Cannot accept from {c['status']}")
    await _set_status(cid, "ACCEPTED")
    await notify(c["customer_id"], "Consultation accepted",
                 f"{c['professional_name']} accepted your consultation.", "consultation")
    return {"ok": True, "status": "ACCEPTED"}


async def _guard_participant(cid, user):
    """Ensure the caller is the consultation's customer or assigned professional."""
    c = await db.consultations.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Consultation not found")
    if user["role"] == "customer" and c["customer_id"] == user["id"]:
        return c
    if user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        if prof and c["professional_id"] == prof["id"]:
            return c
    if user["role"] == "admin":
        return c
    raise HTTPException(status_code=403, detail="Not a participant of this consultation")


@router.post("/consultations/{cid}/start")
async def start(cid: str, user: dict = Depends(get_current_user)):
    c = await _guard_participant(cid, user)
    if c["status"] not in ("ACCEPTED", "WAITING", "CONFIRMED"):
        raise HTTPException(status_code=400, detail=f"Cannot start from {c['status']}")
    room = await get_provider("video").create_room(cid)
    await db.consultations.update_one({"id": cid}, {"$set": {
        "room_id": room["room_id"], "started_at": now_iso(), "status": "IN_PROGRESS"},
        "$push": {"timeline": {"status": "IN_PROGRESS", "at": now_iso()}}})
    await log_event("CONSULTATION_STARTED", user["id"], {"consultation_id": cid})
    return {"ok": True, "room": room, "started_at": now_iso()}


@router.get("/consultations/{cid}/room")
async def room(cid: str, user: dict = Depends(get_current_user)):
    c = await _guard_participant(cid, user)
    if not c.get("room_id"):
        raise HTTPException(status_code=404, detail="Room not created")
    token = await get_provider("video").generate_token(c["room_id"], user["id"])
    # backend-owned timer
    import datetime as _dt
    elapsed = 0
    if c.get("started_at"):
        elapsed = int((now() - _dt.datetime.fromisoformat(c["started_at"])).total_seconds())
    return {"room_id": c["room_id"], "token": token["token"], "status": c["status"],
            "elapsed_sec": max(elapsed, 0), "started_at": c.get("started_at"),
            "connection": "Excellent"}


@router.post("/consultations/{cid}/end")
async def end(cid: str, user: dict = Depends(get_current_user)):
    c = await _guard_participant(cid, user)
    if c["status"] != "IN_PROGRESS":
        raise HTTPException(status_code=400, detail="Consultation not in progress")
    import datetime as _dt
    duration = int((now() - _dt.datetime.fromisoformat(c["started_at"])).total_seconds()) if c.get("started_at") else 0
    ai = get_provider("ai")
    summary = await ai.summarize_consultation("", c["professional_name"], c.get("mode", "consultation"))
    await db.consultations.update_one({"id": cid}, {"$set": {
        "status": "COMPLETED", "ended_at": now_iso(), "duration_sec": duration, "summary": summary},
        "$push": {"timeline": {"status": "COMPLETED", "at": now_iso()}}})
    prof = await db.professionals.find_one({"id": c["professional_id"]}, {"_id": 0})
    if prof:
        earning = round(c["price"] * 0.8, 2)  # 80% to professional
        await db.professionals.update_one({"id": prof["id"]}, {
            "$inc": {"wallet_balance": earning, "total_consultations": 1}})
    await notify(c["customer_id"], "Consultation completed",
                 "Your consultation summary is ready. Please leave a review.", "consultation")
    await log_event("CONSULTATION_COMPLETED", user["id"], {"consultation_id": cid, "duration_sec": duration})
    return {"ok": True, "duration_sec": duration, "summary": summary}


@router.post("/consultations/{cid}/cancel")
async def cancel(cid: str, user: dict = Depends(get_current_user)):
    c = await _guard_participant(cid, user)
    if c["status"] in ("COMPLETED", "CANCELLED", "REFUNDED"):
        raise HTTPException(status_code=400, detail="Cannot cancel")
    await _set_status(cid, "CANCELLED")
    # refund if paid
    if c.get("payment_status") == "PAID":
        await _set_status(cid, "REFUND_PENDING")
        refund = await get_provider("payment").refund(c["payment_id"], c["price"])
        await db.transactions.insert_one({
            "id": new_id(), "type": "refund", "status": refund["status"], "amount": c["price"],
            "currency": "INR", "consultation_id": cid, "reference": refund["id"], "created_at": now_iso()})
        await db.consultations.update_one({"id": cid}, {"$set": {"payment_status": "REFUNDED"}})
        await _set_status(cid, "REFUNDED")
        await notify(c["customer_id"], "Refund processed", f"₹{c['price']} refunded for cancelled consultation.", "payment")
    return {"ok": True, "status": "CANCELLED"}
