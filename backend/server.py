"""CAConnect API — production-grade CA services marketplace (mock integrations)."""
import logging
from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from core import db, INTEGRATION_MODE
from routers import auth, catalog, consultations, cases, chat, reviews, professional, admin, notifications
from seed import run_seed

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("caconnect")

app = FastAPI(title="CAConnect API", version="1.0.0")

for r in (auth, catalog, consultations, cases, chat, reviews, professional, admin, notifications):
    app.include_router(r.router)


@app.get("/api/")
async def root():
    return {"service": "CAConnect", "status": "ok", "integration_mode": INTEGRATION_MODE}


@app.get("/api/config")
async def config():
    return {"integration_mode": INTEGRATION_MODE,
            "mock": INTEGRATION_MODE == "mock",
            "providers": {k: "mock" for k in
                          ["payment", "sms", "email", "notification", "video", "storage", "identity", "ai"]}}


@app.on_event("startup")
async def startup():
    await db.users.create_index("phone", unique=True)
    await db.professionals.create_index("user_id")
    await db.consultations.create_index("customer_id")
    await db.consultations.create_index("professional_id")
    await db.messages.create_index("conversation_id")
    await db.notifications.create_index("user_id")
    result = await run_seed()
    logger.info(f"Seed: {result}")


@app.on_event("shutdown")
async def shutdown():
    from core import client
    client.close()


app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
