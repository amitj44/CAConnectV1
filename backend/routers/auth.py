"""Auth router — mock OTP login/registration issuing JWT access tokens."""
import os
import random
from datetime import timedelta
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel

from core import db, new_id, now, now_iso, create_token, get_current_user, log_event
from providers import get_provider

router = APIRouter(prefix="/api/auth", tags=["auth"])
TEST_OTP = os.environ.get("TEST_OTP", "123456")
ADMIN_PHONE = os.environ.get("ADMIN_PHONE", "9999999999")


class SendOTP(BaseModel):
    phone: str


class VerifyOTP(BaseModel):
    phone: str
    code: str
    name: str | None = None
    role: str | None = None  # customer | professional
    email: str | None = None


async def _public_user(user: dict) -> dict:
    out = {k: v for k, v in user.items() if k != "_id"}
    if user["role"] == "professional":
        prof = await db.professionals.find_one({"user_id": user["id"]}, {"_id": 0})
        out["professional"] = prof
    return out


@router.post("/send-otp")
async def send_otp(payload: SendOTP):
    phone = payload.phone.strip()
    if len(phone) < 8:
        raise HTTPException(status_code=422, detail="Enter a valid phone number")
    code = f"{random.randint(0, 999999):06d}"
    await db.otps.update_one(
        {"phone": phone},
        {"$set": {"phone": phone, "code": code, "expires_at": (now() + timedelta(minutes=10)).isoformat(),
                  "consumed": False, "created_at": now_iso()}},
        upsert=True,
    )
    sms = get_provider("sms")
    await sms.send(to=phone, body=f"Your CAConnect OTP is {code}. Valid for 10 minutes.")
    # Mock mode exposes the OTP so it can be entered in the dev UI.
    return {"sent": True, "channel": "sms", "dev_otp": code, "test_otp": TEST_OTP,
            "message": "OTP sent. In demo mode use the shown code or 123456."}


@router.post("/verify-otp")
async def verify_otp(payload: VerifyOTP):
    phone = payload.phone.strip()
    rec = await db.otps.find_one({"phone": phone}, {"_id": 0})
    valid = payload.code == TEST_OTP or (rec and rec["code"] == payload.code and not rec.get("consumed"))
    if not valid:
        raise HTTPException(status_code=401, detail="Invalid or expired OTP")
    if rec:
        await db.otps.update_one({"phone": phone}, {"$set": {"consumed": True}})

    user = await db.users.find_one({"phone": phone}, {"_id": 0})
    if not user:
        role = payload.role or "customer"
        if role not in ("customer", "professional"):
            role = "customer"
        if not payload.name:
            raise HTTPException(status_code=400, detail="Name required to create account")
        user = {
            "id": new_id(), "name": payload.name.strip(), "phone": phone,
            "email": (payload.email or "").strip().lower() or None,
            "role": role, "avatar": None, "created_at": now_iso(),
        }
        await db.users.insert_one({**user})
        if role == "professional":
            await db.professionals.insert_one({
                "id": new_id(), "user_id": user["id"], "name": user["name"],
                "avatar": "https://images.unsplash.com/photo-1600878459138-e1123b37cb30?crop=entropy&cs=srgb&fm=jpg&q=85&w=400",
                "headline": "Chartered Accountant", "bio": "", "expertise": [],
                "experience_years": 0, "languages": ["English", "Hindi"],
                "city": "", "rating": 0, "review_count": 0, "consult_price": 999,
                "verification_status": "PENDING", "online": False,
                "working_days": [1, 2, 3, 4, 5], "working_hours": {"start": "10:00", "end": "18:00"},
                "blocked_dates": [], "total_consultations": 0, "wallet_balance": 0,
                "created_at": now_iso(),
            })
        await log_event("USER_REGISTERED", user["id"], {"role": role})

    token = create_token(user)
    await log_event("USER_LOGIN", user["id"], {"role": user["role"]})
    return {"token": token, "user": await _public_user(user)}


@router.get("/me")
async def me(user: dict = Depends(get_current_user)):
    return await _public_user(user)


@router.post("/logout")
async def logout(user: dict = Depends(get_current_user)):
    return {"ok": True}
