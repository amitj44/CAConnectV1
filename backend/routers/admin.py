"""Admin router — verification, users, monitoring, refunds/payouts, analytics,
mock integration console."""
from collections import Counter
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now_iso, require_roles, notify

router = APIRouter(prefix="/api/admin", tags=["admin"])
Admin = require_roles("admin")


@router.get("/overview")
async def overview(user: dict = Depends(Admin)):
    users = await db.users.count_documents({})
    pros = await db.professionals.count_documents({})
    pending = await db.professionals.count_documents({"verification_status": "PENDING"})
    consultations = await db.consultations.count_documents({})
    cases = await db.cases.count_documents({})
    txns = await db.transactions.find({"type": "payment", "status": "SUCCESS"}, {"_id": 0, "amount": 1}).to_list(5000)
    revenue = sum(t["amount"] for t in txns)
    return {"users": users, "professionals": pros, "pending_verifications": pending,
            "consultations": consultations, "cases": cases, "revenue": revenue,
            "transactions": len(txns)}


@router.get("/professionals")
async def list_pros(status: str | None = None, user: dict = Depends(Admin)):
    q = {"verification_status": status} if status else {}
    return await db.professionals.find(q, {"_id": 0}).sort("created_at", -1).to_list(500)


class VerifyReq(BaseModel):
    action: str  # approve | reject | request_info


@router.post("/professionals/{pid}/verification")
async def verify_pro(pid: str, payload: VerifyReq, user: dict = Depends(Admin)):
    prof = await db.professionals.find_one({"id": pid}, {"_id": 0})
    if not prof:
        raise HTTPException(status_code=404, detail="Professional not found")
    mapping = {"approve": "VERIFIED", "reject": "REJECTED", "request_info": "REQUIRES_INFORMATION"}
    status = mapping.get(payload.action)
    if not status:
        raise HTTPException(status_code=422, detail="Invalid action")
    await db.professionals.update_one({"id": pid}, {"$set": {"verification_status": status}})
    await notify(prof["user_id"], "Verification update", f"Your verification status is now {status}.", "verification")
    return {"ok": True, "status": status}


@router.get("/users")
async def list_users(role: str | None = None, user: dict = Depends(Admin)):
    q = {"role": role} if role else {}
    return await db.users.find(q, {"_id": 0}).sort("created_at", -1).to_list(1000)


@router.get("/consultations")
async def all_consultations(user: dict = Depends(Admin)):
    return await db.consultations.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.get("/cases")
async def all_cases(user: dict = Depends(Admin)):
    return await db.cases.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)


@router.get("/transactions")
async def all_transactions(user: dict = Depends(Admin)):
    return await db.transactions.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


class RefundReq(BaseModel):
    consultation_id: str


@router.post("/refunds")
async def process_refund(payload: RefundReq, user: dict = Depends(Admin)):
    from providers import get_provider
    c = await db.consultations.find_one({"id": payload.consultation_id}, {"_id": 0})
    if not c or c.get("payment_status") != "PAID":
        raise HTTPException(status_code=400, detail="No paid payment to refund")
    refund = await get_provider("payment").refund(c["payment_id"], c["price"])
    await db.transactions.insert_one({"id": new_id(), "type": "refund", "status": refund["status"],
                                      "amount": c["price"], "currency": "INR",
                                      "consultation_id": c["id"], "reference": refund["id"], "created_at": now_iso()})
    await db.consultations.update_one({"id": c["id"]}, {"$set": {"payment_status": "REFUNDED", "status": "REFUNDED"}})
    await notify(c["customer_id"], "Refund processed", f"₹{c['price']} has been refunded.", "payment")
    return {"ok": True, "refund": refund}


@router.get("/analytics")
async def analytics(user: dict = Depends(Admin)):
    events = await db.analytics_events.find({}, {"_id": 0}).to_list(10000)
    by_type = Counter(e["type"] for e in events)
    # revenue by day
    txns = await db.transactions.find({"type": "payment", "status": "SUCCESS"}, {"_id": 0}).to_list(5000)
    by_day = Counter(t["created_at"][:10] for t in txns)
    revenue_by_day = Counter()
    for t in txns:
        revenue_by_day[t["created_at"][:10]] += t["amount"]
    return {
        "event_counts": dict(by_type),
        "total_events": len(events),
        "bookings_by_day": [{"date": d, "count": c} for d, c in sorted(by_day.items())],
        "revenue_by_day": [{"date": d, "revenue": r} for d, r in sorted(revenue_by_day.items())],
        "funnel": {
            "searches": by_type.get("SEARCH_PERFORMED", 0),
            "views": by_type.get("PROFESSIONAL_VIEWED", 0),
            "bookings": by_type.get("BOOKING_CREATED", 0),
            "payments": by_type.get("PAYMENT_SUCCESS", 0),
            "completed": by_type.get("CONSULTATION_COMPLETED", 0),
        },
    }


@router.get("/mock-console")
async def mock_console(channel: str | None = None, user: dict = Depends(Admin)):
    """Development mock integration console: inspect outgoing SMS/Email/Push."""
    q = {"channel": channel} if channel else {}
    msgs = await db.mock_messages.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)
    return {"messages": msgs}
