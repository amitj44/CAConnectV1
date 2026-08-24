"""Cases router — long-running professional service engagements + documents."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now_iso, get_current_user, require_roles, log_event, notify
from providers import get_provider

router = APIRouter(prefix="/api", tags=["cases"])

CASE_STATUSES = ["OPEN", "ASSIGNED", "IN_PROGRESS", "AWAITING_INFO", "UNDER_REVIEW", "COMPLETED", "CANCELLED"]


class CaseReq(BaseModel):
    professional_id: str
    service_type: str
    category: str
    title: str
    description: str = ""
    amount: float = 0


@router.post("/cases")
async def create_case(payload: CaseReq, user: dict = Depends(require_roles("customer"))):
    prof = await db.professionals.find_one({"id": payload.professional_id}, {"_id": 0})
    if not prof:
        raise HTTPException(status_code=404, detail="Professional not found")
    cid = new_id()
    case = {
        "id": cid, "customer_id": user["id"], "customer_name": user["name"],
        "professional_id": prof["id"], "professional_name": prof["name"],
        "service_type": payload.service_type, "category": payload.category,
        "title": payload.title, "description": payload.description,
        "amount": payload.amount, "currency": "INR",
        "status": "OPEN", "priority": "normal",
        "documents": [], "deliverables": [],
        "timeline": [{"status": "OPEN", "note": "Case created", "at": now_iso()}],
        "created_at": now_iso(),
    }
    await db.cases.insert_one({**case})
    await notify(prof["user_id"], "New case assigned", f"{user['name']}: {payload.title}", "case")
    await log_event("CASE_CREATED", user["id"], {"case_id": cid, "service": payload.service_type})
    return case


@router.get("/cases")
async def list_cases(user: dict = Depends(get_current_user)):
    if user["role"] == "customer":
        q = {"customer_id": user["id"]}
    elif user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        q = {"professional_id": prof["id"]} if prof else {"professional_id": "__none__"}
    else:
        q = {}
    return await db.cases.find(q, {"_id": 0}).sort("created_at", -1).to_list(200)


async def _case_participant(cid, user):
    c = await db.cases.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")
    if user["role"] == "admin":
        return c
    if user["role"] == "customer" and c["customer_id"] == user["id"]:
        return c
    if user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        if prof and c["professional_id"] == prof["id"]:
            return c
    raise HTTPException(status_code=403, detail="Not a participant of this case")


@router.get("/cases/{cid}")
async def get_case(cid: str, user: dict = Depends(get_current_user)):
    return await _case_participant(cid, user)


class StatusReq(BaseModel):
    status: str
    note: str = ""


@router.post("/cases/{cid}/status")
async def update_status(cid: str, payload: StatusReq, user: dict = Depends(get_current_user)):
    if payload.status not in CASE_STATUSES:
        raise HTTPException(status_code=422, detail="Invalid status")
    c = await db.cases.find_one({"id": cid}, {"_id": 0})
    if not c:
        raise HTTPException(status_code=404, detail="Case not found")
    # Only the assigned professional (or an admin) may change case status
    allowed = user["role"] == "admin"
    if user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        allowed = bool(prof and c["professional_id"] == prof["id"])
    if not allowed:
        raise HTTPException(status_code=403, detail="Only the assigned professional can update this case")
    await db.cases.update_one({"id": cid}, {
        "$set": {"status": payload.status, "updated_at": now_iso()},
        "$push": {"timeline": {"status": payload.status, "note": payload.note, "at": now_iso()}}})
    await notify(c["customer_id"], "Case update", f"{c['title']} → {payload.status}", "case")
    return {"ok": True, "status": payload.status}


class UploadReq(BaseModel):
    filename: str
    content_type: str = "application/pdf"
    size: int = 0
    as_deliverable: bool = False


@router.post("/cases/{cid}/documents")
async def upload_document(cid: str, payload: UploadReq, user: dict = Depends(get_current_user)):
    c = await _case_participant(cid, user)
    storage = get_provider("storage")
    meta = await storage.upload(payload.filename, payload.content_type, payload.size, user["id"])
    doc = {"id": meta["id"], "case_id": cid, "filename": payload.filename,
           "url": meta["url"], "size": payload.size, "content_type": payload.content_type,
           "uploaded_by": user["id"], "uploader_role": user["role"], "created_at": now_iso()}
    await db.documents.insert_one({**doc})
    field = "deliverables" if payload.as_deliverable else "documents"
    await db.cases.update_one({"id": cid}, {"$push": {field: doc}})
    other = c["professional_id"] if user["role"] == "customer" else c["customer_id"]
    await log_event("DOCUMENT_UPLOADED", user["id"], {"case_id": cid})
    return doc
