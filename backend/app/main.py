from contextlib import asynccontextmanager
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.database import init_db, close_db
from app.services.queue import init_redis, close_redis
from app.services.twilio_client import init_twilio
from app.services.ai_engine import init_openai
from app.services.rag_service import init_chroma


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await init_redis()
    init_twilio()
    init_openai()
    init_chroma()
    yield
    await close_redis()
    await close_db()


app = FastAPI(title="WhatsBot Pro", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


from app.routers.webhook import router as webhook_router
from app.routers.conversations import router as conversations_router
from app.routers.documents import router as documents_router
from app.routers.bookings import router as bookings_router
from app.routers.bot_config import router as config_router
from app.routers.analytics import router as analytics_router

app.include_router(webhook_router)
app.include_router(conversations_router)
app.include_router(documents_router)
app.include_router(bookings_router)
app.include_router(config_router)
app.include_router(analytics_router)


from app.services.websocket import connect, disconnect


@app.websocket("/ws/live")
async def websocket_endpoint(ws: WebSocket):
    await connect(ws)
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        await disconnect(ws)


@app.get("/health")
async def health():
    return {"status": "ok"}
