"""Reviews router."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now_iso, get_current_user, require_roles, log_event, notify

router = APIRouter(prefix="/api", tags=["reviews"])


class ReviewReq(BaseModel):
    professional_id: str
    consultation_id: str | None = None
    rating: int
    comment: str = ""


@router.post("/reviews")
async def create_review(payload: ReviewReq, user: dict = Depends(require_roles("customer"))):
    if not 1 <= payload.rating <= 5:
        raise HTTPException(status_code=422, detail="Rating must be 1-5")
    prof = await db.professionals.find_one({"id": payload.professional_id}, {"_id": 0})
    if not prof:
        raise HTTPException(status_code=404, detail="Professional not found")
    review = {"id": new_id(), "professional_id": payload.professional_id,
              "customer_id": user["id"], "customer_name": user["name"],
              "consultation_id": payload.consultation_id,
              "rating": payload.rating, "comment": payload.comment, "created_at": now_iso()}
    await db.reviews.insert_one({**review})
    # recompute aggregate
    all_r = await db.reviews.find({"professional_id": payload.professional_id}, {"_id": 0, "rating": 1}).to_list(2000)
    avg = round(sum(r["rating"] for r in all_r) / len(all_r), 1)
    await db.professionals.update_one({"id": payload.professional_id},
                                      {"$set": {"rating": avg, "review_count": len(all_r)}})
    await notify(prof["user_id"], "New review", f"{user['name']} rated you {payload.rating}★", "review")
    await log_event("REVIEW_SUBMITTED", user["id"], {"professional_id": payload.professional_id, "rating": payload.rating})
    return review


@router.get("/reviews")
async def list_reviews(professional_id: str):
    return await db.reviews.find({"professional_id": professional_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
