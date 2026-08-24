"""Chat router — polling-based conversations & messages with typing/read state."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, new_id, now, now_iso, get_current_user, notify

router = APIRouter(prefix="/api", tags=["chat"])


class ConvReq(BaseModel):
    professional_id: str | None = None
    consultation_id: str | None = None
    case_id: str | None = None


async def _prof_for(user):
    return await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})


@router.post("/conversations")
async def open_conversation(payload: ConvReq, user: dict = Depends(get_current_user)):
    if user["role"] == "customer":
        if not payload.professional_id:
            raise HTTPException(status_code=422, detail="professional_id required")
        prof = await db.professionals.find_one({"id": payload.professional_id}, {"_id": 0})
        if not prof:
            raise HTTPException(status_code=404, detail="Professional not found")
        customer_id, professional_id = user["id"], prof["id"]
        cust_name, prof_name = user["name"], prof["name"]
        prof_avatar = prof.get("avatar")
    else:
        raise HTTPException(status_code=400, detail="Only customers open conversations")
    existing = await db.conversations.find_one(
        {"customer_id": customer_id, "professional_id": professional_id}, {"_id": 0})
    if existing:
        return existing
    conv = {"id": new_id(), "customer_id": customer_id, "professional_id": professional_id,
            "customer_name": cust_name, "professional_name": prof_name,
            "professional_avatar": prof_avatar,
            "consultation_id": payload.consultation_id, "case_id": payload.case_id,
            "last_message": None, "last_at": now_iso(),
            "typing": {}, "unread": {"customer": 0, "professional": 0}, "created_at": now_iso()}
    await db.conversations.insert_one({**conv})
    return conv


@router.get("/conversations")
async def list_conversations(user: dict = Depends(get_current_user)):
    if user["role"] == "customer":
        q = {"customer_id": user["id"]}
    else:
        prof = await _prof_for(user)
        q = {"professional_id": prof["id"]} if prof else {"professional_id": "__none__"}
    return await db.conversations.find(q, {"_id": 0}).sort("last_at", -1).to_list(200)


async def _authorize(conv, user):
    if user["role"] == "customer" and conv["customer_id"] == user["id"]:
        return "customer"
    if user["role"] == "professional":
        prof = await _prof_for(user)
        if prof and conv["professional_id"] == prof["id"]:
            return "professional"
    raise HTTPException(status_code=403, detail="Not a participant")


@router.get("/conversations/{conv_id}/messages")
async def get_messages(conv_id: str, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({"id": conv_id}, {"_id": 0})
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    role = await _authorize(conv, user)
    msgs = await db.messages.find({"conversation_id": conv_id}, {"_id": 0}).sort("created_at", 1).to_list(500)
    peer_typing = conv.get("typing", {}).get("professional" if role == "customer" else "customer")
    return {"messages": msgs, "peer_typing": peer_typing, "role": role}


class MsgReq(BaseModel):
    text: str
    attachments: list = []


@router.post("/conversations/{conv_id}/messages")
async def send_message(conv_id: str, payload: MsgReq, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({"id": conv_id}, {"_id": 0})
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    role = await _authorize(conv, user)
    msg = {"id": new_id(), "conversation_id": conv_id, "sender_id": user["id"],
           "sender_role": role, "sender_name": user["name"], "text": payload.text,
           "attachments": payload.attachments, "read": False, "created_at": now_iso()}
    await db.messages.insert_one({**msg})
    recipient = "professional" if role == "customer" else "customer"
    await db.conversations.update_one({"id": conv_id}, {
        "$set": {"last_message": payload.text, "last_at": now_iso(), f"typing.{role}": None},
        "$inc": {f"unread.{recipient}": 1}})
    return msg


@router.post("/conversations/{conv_id}/read")
async def mark_read(conv_id: str, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({"id": conv_id}, {"_id": 0})
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    role = await _authorize(conv, user)
    other = "professional" if role == "customer" else "customer"
    await db.messages.update_many({"conversation_id": conv_id, "sender_role": other},
                                  {"$set": {"read": True}})
    await db.conversations.update_one({"id": conv_id}, {"$set": {f"unread.{role}": 0}})
    return {"ok": True}


class TypingReq(BaseModel):
    typing: bool = True


@router.post("/conversations/{conv_id}/typing")
async def set_typing(conv_id: str, payload: TypingReq, user: dict = Depends(get_current_user)):
    conv = await db.conversations.find_one({"id": conv_id}, {"_id": 0})
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    role = await _authorize(conv, user)
    await db.conversations.update_one({"id": conv_id}, {"$set": {f"typing.{role}": now_iso() if payload.typing else None}})
    return {"ok": True}
