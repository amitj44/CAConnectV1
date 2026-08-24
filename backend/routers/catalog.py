"""Catalog router — categories, services, professional discovery, availability, AI match."""
from datetime import datetime, timedelta, date
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel

from core import db, get_current_user, log_event, now_iso
from providers import get_provider

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/categories")
async def list_categories():
    return await db.categories.find({}, {"_id": 0}).sort("name", 1).to_list(100)


@router.get("/services")
async def list_services(category_id: str | None = None):
    q = {"category_id": category_id} if category_id else {}
    return await db.services.find(q, {"_id": 0}).to_list(200)


@router.get("/professionals")
async def list_professionals(
    q: str | None = None,
    expertise: str | None = None,
    language: str | None = None,
    min_rating: float | None = None,
    max_price: float | None = None,
    sort: str = "rating",
    online: bool | None = None,
):
    query = {"verification_status": "VERIFIED"}
    if expertise:
        query["expertise"] = {"$in": [expertise]}
    if language:
        query["languages"] = {"$in": [language]}
    if min_rating:
        query["rating"] = {"$gte": min_rating}
    if max_price:
        query["consult_price"] = {"$lte": max_price}
    if online is not None:
        query["online"] = online
    if q:
        query["$or"] = [
            {"name": {"$regex": q, "$options": "i"}},
            {"headline": {"$regex": q, "$options": "i"}},
            {"expertise": {"$regex": q, "$options": "i"}},
            {"city": {"$regex": q, "$options": "i"}},
        ]
    sort_field = {"rating": ("rating", -1), "price_low": ("consult_price", 1),
                  "price_high": ("consult_price", -1), "experience": ("experience_years", -1)}.get(sort, ("rating", -1))
    items = await db.professionals.find(query, {"_id": 0}).sort([sort_field]).to_list(200)
    return items


@router.get("/professionals/{professional_id}")
async def get_professional(professional_id: str):
    p = await db.professionals.find_one({"id": professional_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Professional not found")
    reviews = await db.reviews.find({"professional_id": professional_id}, {"_id": 0}).sort("created_at", -1).to_list(50)
    p["reviews"] = reviews
    await log_event("PROFESSIONAL_VIEWED", None, {"professional_id": professional_id})
    return p


@router.get("/professionals/{professional_id}/slots")
async def availability_slots(professional_id: str, days: int = 7):
    """Backend generates real slots from working days/hours minus booked appointments."""
    p = await db.professionals.find_one({"id": professional_id}, {"_id": 0})
    if not p:
        raise HTTPException(status_code=404, detail="Professional not found")
    booked = await db.consultations.find(
        {"professional_id": professional_id, "status": {"$nin": ["CANCELLED", "REFUNDED", "COMPLETED"]}},
        {"_id": 0, "scheduled_at": 1},
    ).to_list(500)
    booked_set = {b["scheduled_at"] for b in booked if b.get("scheduled_at")}
    wh = p.get("working_hours", {"start": "10:00", "end": "18:00"})
    start_h = int(wh["start"].split(":")[0])
    end_h = int(wh["end"].split(":")[0])
    working_days = p.get("working_days", [1, 2, 3, 4, 5])
    blocked = set(p.get("blocked_dates", []))
    out = []
    today = datetime.utcnow().date()
    for d in range(days):
        day = today + timedelta(days=d)
        if day.isoformat() in blocked:
            continue
        if (day.weekday() + 1) not in working_days:
            continue
        slots = []
        for h in range(start_h, end_h):
            iso = f"{day.isoformat()}T{h:02d}:00:00"
            slots.append({"time": f"{h:02d}:00", "iso": iso, "available": iso not in booked_set})
        out.append({"date": day.isoformat(), "weekday": day.strftime("%a"), "slots": slots})
    return {"professional_id": professional_id, "days": out}


class MatchReq(BaseModel):
    query: str


@router.post("/ai/match")
async def ai_match(payload: MatchReq, user: dict = Depends(get_current_user)):
    ai = get_provider("ai")
    pros = await db.professionals.find({"verification_status": "VERIFIED"}, {"_id": 0}).to_list(200)
    result = await ai.match_professional(payload.query, pros)
    await log_event("SEARCH_PERFORMED", user["id"], {"query": payload.query, "ai": True})
    return result
