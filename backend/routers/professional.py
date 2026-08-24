"""Professional router — CA profile, availability, services, online status,
earnings, mock payouts, verification submission, dashboard."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now_iso, require_roles, notify, log_event
from providers import get_provider

router = APIRouter(prefix="/api/professional", tags=["professional"])


async def _me(user):
    prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
    if not prof:
        raise HTTPException(status_code=404, detail="Professional profile not found")
    return prof


class ProfileReq(BaseModel):
    headline: str | None = None
    bio: str | None = None
    expertise: list | None = None
    experience_years: int | None = None
    languages: list | None = None
    city: str | None = None
    consult_price: float | None = None
    avatar: str | None = None


@router.put("/profile")
async def update_profile(payload: ProfileReq, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    await db.professionals.update_one({"id": prof["id"]}, {"$set": updates})
    return await db.professionals.find_one({"id": prof["id"]}, {"_id": 0})


class OnlineReq(BaseModel):
    online: bool


@router.post("/online")
async def set_online(payload: OnlineReq, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    await db.professionals.update_one({"id": prof["id"]}, {"$set": {"online": payload.online}})
    return {"online": payload.online}


class AvailabilityReq(BaseModel):
    working_days: list | None = None
    working_hours: dict | None = None
    blocked_dates: list | None = None


@router.get("/availability")
async def get_availability(user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    return {"working_days": prof.get("working_days"), "working_hours": prof.get("working_hours"),
            "blocked_dates": prof.get("blocked_dates", [])}


@router.put("/availability")
async def set_availability(payload: AvailabilityReq, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    await db.professionals.update_one({"id": prof["id"]}, {"$set": updates})
    return await get_availability(user)


class ServiceReq(BaseModel):
    service_type: str
    category: str
    price: float
    delivery_days: int = 7
    description: str = ""


@router.get("/services")
async def my_services(user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    return await db.prof_services.find({"professional_id": prof["id"]}, {"_id": 0}).to_list(100)


@router.post("/services")
async def add_service(payload: ServiceReq, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    svc = {"id": new_id(), "professional_id": prof["id"], **payload.model_dump(), "created_at": now_iso()}
    await db.prof_services.insert_one({**svc})
    return svc


@router.delete("/services/{sid}")
async def delete_service(sid: str, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    await db.prof_services.delete_one({"id": sid, "professional_id": prof["id"]})
    return {"ok": True}


@router.post("/verification")
async def submit_verification(user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    result = await get_provider("identity").initiate(prof["id"], [])
    await db.professionals.update_one({"id": prof["id"]}, {"$set": {"verification_status": "PENDING", "kyc_ref": result["reference"]}})
    return {"status": "PENDING", "reference": result["reference"]}


@router.get("/earnings")
async def earnings(user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    txns = await db.transactions.find({"professional_id": prof["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)
    payouts = [t for t in txns if t["type"] == "payout"]
    return {"wallet_balance": prof.get("wallet_balance", 0), "total_consultations": prof.get("total_consultations", 0),
            "payouts": payouts, "transactions": txns}


class PayoutReq(BaseModel):
    amount: float
    account: str = "XXXX1234"


@router.post("/payouts")
async def request_payout(payload: PayoutReq, user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    if payload.amount <= 0 or payload.amount > prof.get("wallet_balance", 0):
        raise HTTPException(status_code=400, detail="Invalid payout amount")
    result = await get_provider("payout").payout(prof["id"], payload.amount, payload.account)
    txn = {"id": new_id(), "type": "payout", "status": result["status"], "amount": payload.amount,
           "currency": "INR", "professional_id": prof["id"], "reference": result["reference"],
           "account": payload.account, "created_at": now_iso()}
    await db.transactions.insert_one({**txn})
    if result["status"] == "SUCCESS":
        await db.professionals.update_one({"id": prof["id"]}, {"$inc": {"wallet_balance": -payload.amount}})
    return {"payout": result, "transaction": txn}


@router.get("/dashboard")
async def dashboard(user: dict = Depends(require_roles("professional"))):
    prof = await _me(user)
    pid = prof["id"]
    consultations = await db.consultations.find({"professional_id": pid}, {"_id": 0}).to_list(500)
    cases = await db.cases.find({"professional_id": pid}, {"_id": 0}).to_list(500)
    pending = [c for c in consultations if c["status"] in ("CONFIRMED", "REQUESTED", "PAYMENT_PENDING")]
    active_cases = [c for c in cases if c["status"] not in ("COMPLETED", "CANCELLED")]
    return {
        "profile": prof,
        "stats": {
            "wallet_balance": prof.get("wallet_balance", 0),
            "total_consultations": prof.get("total_consultations", 0),
            "rating": prof.get("rating", 0),
            "pending_consultations": len(pending),
            "active_cases": len(active_cases),
            "total_cases": len(cases),
        },
        "incoming": [c for c in consultations if c["status"] == "CONFIRMED"],
        "recent_consultations": sorted(consultations, key=lambda x: x["created_at"], reverse=True)[:10],
        "cases": sorted(cases, key=lambda x: x["created_at"], reverse=True)[:10],
    }
