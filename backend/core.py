"""Shared core: db connection, auth (JWT + mock OTP), helpers, RBAC guards."""
import os
import uuid
import jwt
from datetime import datetime, timezone, timedelta
from pathlib import Path
from dotenv import load_dotenv
from fastapi import Request, HTTPException, Depends
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(Path(__file__).parent / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = "HS256"
INTEGRATION_MODE = os.environ.get("INTEGRATION_MODE", "mock")
TEST_OTP = os.environ.get("TEST_OTP", "123456")


def new_id() -> str:
    return str(uuid.uuid4())


def now() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now().isoformat()


def create_token(user: dict) -> str:
    payload = {
        "sub": user["id"],
        "role": user["role"],
        "exp": now() + timedelta(days=7),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


async def get_current_user(request: Request) -> dict:
    token = None
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:]
    if not token:
        token = request.cookies.get("access_token")
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_roles(*roles):
    async def guard(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in roles:
            raise HTTPException(status_code=403, detail="Forbidden: insufficient role")
        return user
    return guard


async def log_event(event_type: str, user_id: str = None, meta: dict = None):
    await db.analytics_events.insert_one({
        "id": new_id(),
        "type": event_type,
        "user_id": user_id,
        "meta": meta or {},
        "created_at": now_iso(),
    })


async def notify(user_id: str, title: str, body: str, kind: str = "general", meta: dict = None):
    """Persist an in-app notification via the notification provider abstraction."""
    from providers import get_provider
    provider = get_provider("notification")
    result = await provider.send(user_id=user_id, title=title, body=body, kind=kind)
    await db.notifications.insert_one({
        "id": result["id"],
        "user_id": user_id,
        "title": title,
        "body": body,
        "kind": kind,
        "status": result["status"],
        "read": False,
        "meta": meta or {},
        "created_at": now_iso(),
    })
    return result
