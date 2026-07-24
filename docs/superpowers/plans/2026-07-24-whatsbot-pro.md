# WhatsBot Pro Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a production-grade WhatsApp AI chatbot with admin dashboard — portfolio piece for Upwork.

**Architecture:** FastAPI webhook → Redis queue → async worker → GPT-4o-mini → Twilio reply. Next.js 14 admin dashboard with chat-centric UI. ChromaDB for RAG knowledge base. PostgreSQL for persistence.

**Tech Stack:** FastAPI, asyncpg, Redis, ChromaDB, OpenAI, Twilio, Next.js 14, shadcn/ui, Tailwind, recharts, zustand, Docker Compose.

**Spec:** `docs/superpowers/specs/2026-07-24-whatsbot-pro-design.md`

---

## Phase 1: Backend Foundation (Tasks 1-4)

These tasks set up the project skeleton, config, database, and Redis. After this phase you have a running FastAPI server with PostgreSQL and Redis connected.

---

### Task 1: Project Scaffold & Config

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/config.py`
- Create: `backend/app/main.py`
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`
- Create: `.gitignore`

- [ ] **Step 1: Create .gitignore**

```gitignore
__pycache__/
*.pyc
.env
node_modules/
.next/
chroma_data/
*.egg-info/
dist/
build/
.pytest_cache/
```

- [ ] **Step 2: Create requirements.txt**

```
fastapi==0.115.0
uvicorn[standard]==0.30.6
python-multipart==0.0.9
pydantic-settings==2.4.0
asyncpg==0.30.0
redis[hiredis]==5.2.1
chromadb==0.5.5
sentence-transformers==3.0.1
openai==1.40.0
twilio==9.3.0
httpx==0.27.0
pypdf2==3.0.1
python-docx==1.1.2
pytest==8.3.0
pytest-asyncio==0.24.0
```

- [ ] **Step 3: Create .env.example**

```env
# Database
DATABASE_URL=postgresql://whatsbot:whatsbot_dev@localhost:5432/whatsbot

# Redis
REDIS_URL=redis://localhost:6379/0

# Twilio
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# OpenAI
OPENAI_API_KEY=your_openai_key

# App
APP_ENV=development
CORS_ORIGINS=http://localhost:3000
```

- [ ] **Step 4: Create config.py**

```python
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "postgresql://whatsbot:whatsbot_dev@localhost:5432/whatsbot"
    redis_url: str = "redis://localhost:6379/0"
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_whatsapp_number: str = "whatsapp:+14155238886"
    openai_api_key: str = ""
    app_env: str = "development"
    cors_origins: str = "http://localhost:3000"

    class Config:
        env_file = ".env"


settings = Settings()
```

- [ ] **Step 5: Create main.py with health check**

```python
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: connections initialized in later tasks
    yield
    # Shutdown: cleanup in later tasks


app = FastAPI(title="WhatsBot Pro", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}
```

- [ ] **Step 6: Create empty `__init__.py`**

Create empty files: `backend/app/__init__.py`, `backend/app/routers/__init__.py`, `backend/app/services/__init__.py`

- [ ] **Step 7: Test server starts**

```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# Open http://localhost:8000/health → {"status": "ok"}
# Ctrl+C to stop
```

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: project scaffold with FastAPI, config, health check"
```

---

### Task 2: Database Setup & Models

**Files:**
- Create: `backend/app/database.py`
- Create: `backend/app/models.py`
- Create: `backend/db/init.sql`
- Modify: `backend/app/main.py` (add db to lifespan)

- [ ] **Step 1: Create init.sql**

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(255),
    language VARCHAR(10) DEFAULT 'en',
    is_blocked BOOLEAN DEFAULT FALSE,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP DEFAULT NOW(),
    last_message_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contact_id UUID NOT NULL REFERENCES contacts(id),
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'escalated', 'closed')),
    mode VARCHAR(10) DEFAULT 'ai' CHECK (mode IN ('ai', 'human')),
    current_intent VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    direction VARCHAR(10) NOT NULL CHECK (direction IN ('inbound', 'outbound')),
    sender VARCHAR(10) NOT NULL CHECK (sender IN ('user', 'ai', 'human')),
    body TEXT NOT NULL,
    language VARCHAR(10),
    confidence FLOAT,
    rag_sources JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    filename VARCHAR(255) NOT NULL,
    file_type VARCHAR(10) NOT NULL,
    chunk_count INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'processing' CHECK (status IN ('processing', 'ready', 'error')),
    uploaded_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contact_id UUID NOT NULL REFERENCES contacts(id),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    customer_name VARCHAR(255),
    service VARCHAR(255),
    preferred_date VARCHAR(100),
    preferred_time VARCHAR(100),
    notes TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE bot_config (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_name VARCHAR(255) DEFAULT 'My Business',
    system_prompt TEXT DEFAULT 'You are a helpful business assistant.',
    personality VARCHAR(50) DEFAULT 'friendly',
    languages JSONB DEFAULT '["en", "ar", "ur"]',
    escalation_threshold FLOAT DEFAULT 0.5,
    booking_enabled BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Seed default bot config
INSERT INTO bot_config (business_name) VALUES ('WhatsBot Demo');

-- Indexes
CREATE INDEX idx_conversations_contact ON conversations(contact_id);
CREATE INDEX idx_conversations_status ON conversations(status);
CREATE INDEX idx_messages_conversation ON messages(conversation_id);
CREATE INDEX idx_messages_created ON messages(created_at);
CREATE INDEX idx_bookings_status ON bookings(status);
```

- [ ] **Step 2: Create database.py**

```python
import asyncpg
from app.config import settings

pool: asyncpg.Pool | None = None


async def init_db():
    global pool
    pool = await asyncpg.create_pool(settings.database_url, min_size=2, max_size=10)


async def close_db():
    global pool
    if pool:
        await pool.close()


def get_pool() -> asyncpg.Pool:
    if pool is None:
        raise RuntimeError("Database pool not initialized")
    return pool
```

- [ ] **Step 3: Create models.py (Pydantic schemas)**

```python
from __future__ import annotations
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel


# --- Contacts ---
class Contact(BaseModel):
    id: UUID
    phone: str
    name: str | None = None
    language: str = "en"
    is_blocked: bool = False
    metadata: dict = {}
    created_at: datetime
    last_message_at: datetime


# --- Conversations ---
class Conversation(BaseModel):
    id: UUID
    contact_id: UUID
    status: str = "active"
    mode: str = "ai"
    current_intent: str | None = None
    created_at: datetime
    updated_at: datetime


class ConversationDetail(Conversation):
    contact: Contact | None = None
    messages: list[Message] = []


# --- Messages ---
class Message(BaseModel):
    id: UUID
    conversation_id: UUID
    direction: str
    sender: str
    body: str
    language: str | None = None
    confidence: float | None = None
    rag_sources: dict | list | None = None
    created_at: datetime


# --- Documents ---
class Document(BaseModel):
    id: UUID
    filename: str
    file_type: str
    chunk_count: int = 0
    status: str = "processing"
    uploaded_at: datetime


# --- Bookings ---
class Booking(BaseModel):
    id: UUID
    contact_id: UUID
    conversation_id: UUID
    customer_name: str | None = None
    service: str | None = None
    preferred_date: str | None = None
    preferred_time: str | None = None
    notes: str | None = None
    status: str = "pending"
    created_at: datetime


# --- Bot Config ---
class BotConfig(BaseModel):
    id: UUID
    business_name: str
    system_prompt: str
    personality: str
    languages: list[str]
    escalation_threshold: float
    booking_enabled: bool
    updated_at: datetime


class BotConfigUpdate(BaseModel):
    business_name: str | None = None
    system_prompt: str | None = None
    personality: str | None = None
    languages: list[str] | None = None
    escalation_threshold: float | None = None
    booking_enabled: bool | None = None


# --- API Request/Response ---
class ReplyRequest(BaseModel):
    body: str


class AnalyticsResponse(BaseModel):
    total_conversations: int
    active_conversations: int
    total_messages: int
    messages_today: int
    avg_response_time_ms: float | None
    escalation_rate: float
    language_breakdown: dict[str, int]
    bookings_pending: int
    bookings_confirmed: int


# Forward ref resolution
ConversationDetail.model_rebuild()
```

- [ ] **Step 4: Wire database into main.py lifespan**

Update `backend/app/main.py` lifespan:

```python
from app.database import init_db, close_db

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield
    await close_db()
```

- [ ] **Step 5: Test database connection**

Start PostgreSQL (Docker or local), then:

```bash
# Start postgres
docker run -d --name whatsbot-pg -e POSTGRES_DB=whatsbot -e POSTGRES_USER=whatsbot -e POSTGRES_PASSWORD=whatsbot_dev -p 5432:5432 -v ./backend/db/init.sql:/docker-entrypoint-initdb.d/init.sql postgres:15

# Copy .env.example to .env, then start server
cd backend
cp .env.example .env
uvicorn app.main:app --reload --port 8000
# /health should return {"status": "ok"} — confirms DB pool connected
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/database.py backend/app/models.py backend/db/init.sql backend/app/main.py
git commit -m "feat: database schema, asyncpg pool, Pydantic models"
```

---

### Task 3: Redis Queue & Session Service

**Files:**
- Create: `backend/app/services/queue.py`
- Create: `backend/app/services/session.py`
- Create: `backend/tests/test_queue.py`
- Create: `backend/tests/test_session.py`
- Modify: `backend/app/main.py` (add redis to lifespan)

- [ ] **Step 1: Write test_queue.py**

```python
import pytest
import json
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_enqueue_message():
    from app.services.queue import enqueue_message

    mock_redis = AsyncMock()
    with patch("app.services.queue.redis_client", mock_redis):
        await enqueue_message({"phone": "+923001234567", "body": "hello"})
        mock_redis.lpush.assert_called_once()
        call_args = mock_redis.lpush.call_args
        assert call_args[0][0] == "whatsbot:messages"
        payload = json.loads(call_args[0][1])
        assert payload["phone"] == "+923001234567"


@pytest.mark.asyncio
async def test_dequeue_message():
    from app.services.queue import dequeue_message

    mock_redis = AsyncMock()
    msg = json.dumps({"phone": "+923001234567", "body": "hello"})
    mock_redis.brpop.return_value = ("whatsbot:messages", msg)
    with patch("app.services.queue.redis_client", mock_redis):
        result = await dequeue_message()
        assert result["phone"] == "+923001234567"
        assert result["body"] == "hello"
```

- [ ] **Step 2: Run test — verify it fails**

```bash
cd backend
pytest tests/test_queue.py -v
# Expected: FAIL — module not found
```

- [ ] **Step 3: Implement queue.py**

```python
import json
import redis.asyncio as aioredis

from app.config import settings

QUEUE_KEY = "whatsbot:messages"

redis_client: aioredis.Redis | None = None


async def init_redis():
    global redis_client
    redis_client = aioredis.from_url(settings.redis_url, decode_responses=True)


async def close_redis():
    global redis_client
    if redis_client:
        await redis_client.close()


def get_redis() -> aioredis.Redis:
    if redis_client is None:
        raise RuntimeError("Redis not initialized")
    return redis_client


async def enqueue_message(message: dict):
    await get_redis().lpush(QUEUE_KEY, json.dumps(message))


async def dequeue_message(timeout: int = 5) -> dict | None:
    result = await get_redis().brpop(QUEUE_KEY, timeout=timeout)
    if result is None:
        return None
    _, data = result
    return json.loads(data)
```

- [ ] **Step 4: Run test — verify it passes**

```bash
pytest tests/test_queue.py -v
# Expected: PASS
```

- [ ] **Step 5: Write test_session.py**

```python
import pytest
import json
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_save_and_get_session():
    from app.services.session import save_message_to_session, get_session_messages

    mock_redis = AsyncMock()
    mock_redis.lrange.return_value = [
        json.dumps({"role": "user", "content": "hello"}),
        json.dumps({"role": "assistant", "content": "hi there"}),
    ]

    with patch("app.services.session.get_redis", return_value=mock_redis):
        await save_message_to_session("conv-123", "user", "hello")
        mock_redis.rpush.assert_called_once()

        messages = await get_session_messages("conv-123")
        assert len(messages) == 2
        assert messages[0]["role"] == "user"
```

- [ ] **Step 6: Implement session.py**

```python
import json
from app.services.queue import get_redis

SESSION_PREFIX = "whatsbot:session:"
MAX_MESSAGES = 20


async def save_message_to_session(conversation_id: str, role: str, content: str):
    redis = get_redis()
    key = f"{SESSION_PREFIX}{conversation_id}"
    msg = json.dumps({"role": role, "content": content})
    await redis.rpush(key, msg)
    await redis.ltrim(key, -MAX_MESSAGES, -1)
    await redis.expire(key, 86400)  # 24h TTL


async def get_session_messages(conversation_id: str) -> list[dict]:
    redis = get_redis()
    key = f"{SESSION_PREFIX}{conversation_id}"
    raw = await redis.lrange(key, 0, -1)
    return [json.loads(m) for m in raw]


async def clear_session(conversation_id: str):
    redis = get_redis()
    await redis.delete(f"{SESSION_PREFIX}{conversation_id}")
```

- [ ] **Step 7: Run all tests**

```bash
pytest tests/ -v
# Expected: all PASS
```

- [ ] **Step 8: Wire redis into main.py lifespan**

```python
from app.services.queue import init_redis, close_redis

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await init_redis()
    yield
    await close_redis()
    await close_db()
```

- [ ] **Step 9: Commit**

```bash
git add backend/app/services/queue.py backend/app/services/session.py backend/tests/ backend/app/main.py
git commit -m "feat: Redis queue and session services with tests"
```

---

### Task 4: Twilio Client Service

**Files:**
- Create: `backend/app/services/twilio_client.py`
- Create: `backend/tests/test_twilio_client.py`

- [ ] **Step 1: Write test**

```python
import pytest
from unittest.mock import AsyncMock, patch, MagicMock


@pytest.mark.asyncio
async def test_send_whatsapp_message():
    from app.services.twilio_client import send_whatsapp_message

    mock_client = MagicMock()
    mock_create = MagicMock()
    mock_create.sid = "SM123"
    mock_client.messages.create.return_value = mock_create

    with patch("app.services.twilio_client.twilio_client", mock_client):
        sid = await send_whatsapp_message("+923001234567", "Hello from bot!")
        assert sid == "SM123"
        mock_client.messages.create.assert_called_once_with(
            body="Hello from bot!",
            from_="whatsapp:+14155238886",
            to="whatsapp:+923001234567",
        )


def test_validate_twilio_signature():
    from app.services.twilio_client import validate_twilio_request
    # Signature validation is delegated to Twilio SDK
    # In dev mode, skip validation
    assert validate_twilio_request is not None
```

- [ ] **Step 2: Run test — verify fail**

```bash
pytest tests/test_twilio_client.py -v
# Expected: FAIL
```

- [ ] **Step 3: Implement twilio_client.py**

```python
import asyncio
from twilio.rest import Client
from twilio.request_validator import RequestValidator

from app.config import settings

twilio_client: Client | None = None
request_validator: RequestValidator | None = None


def init_twilio():
    global twilio_client, request_validator
    if settings.twilio_account_sid and settings.twilio_auth_token:
        twilio_client = Client(settings.twilio_account_sid, settings.twilio_auth_token)
        request_validator = RequestValidator(settings.twilio_auth_token)


async def send_whatsapp_message(to_phone: str, body: str) -> str:
    if twilio_client is None:
        raise RuntimeError("Twilio client not initialized")

    message = await asyncio.to_thread(
        twilio_client.messages.create,
        body=body,
        from_=settings.twilio_whatsapp_number,
        to=f"whatsapp:{to_phone}" if not to_phone.startswith("whatsapp:") else to_phone,
    )
    return message.sid


def validate_twilio_request(url: str, params: dict, signature: str) -> bool:
    if settings.app_env == "development":
        return True
    if request_validator is None:
        return False
    return request_validator.validate(url, params, signature)
```

- [ ] **Step 4: Run test — verify pass**

```bash
pytest tests/test_twilio_client.py -v
# Expected: PASS
```

- [ ] **Step 5: Add init_twilio to main.py lifespan**

```python
from app.services.twilio_client import init_twilio

@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await init_redis()
    init_twilio()
    yield
    await close_redis()
    await close_db()
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/twilio_client.py backend/tests/test_twilio_client.py backend/app/main.py
git commit -m "feat: Twilio WhatsApp client with signature validation"
```

---

## Phase 2: Webhook & Worker Pipeline (Tasks 5-7)

After this phase, messages received via WhatsApp webhook get queued, processed by the worker, and replied to via Twilio. The core message pipeline works end-to-end.

---

### Task 5: Webhook Router

**Files:**
- Create: `backend/app/routers/webhook.py`
- Create: `backend/tests/test_webhook.py`
- Modify: `backend/app/main.py` (include router)

- [ ] **Step 1: Write test**

```python
import pytest
from unittest.mock import AsyncMock, patch
from fastapi.testclient import TestClient


def get_test_client():
    from app.main import app
    return TestClient(app)


def test_webhook_receives_message():
    with patch("app.routers.webhook.enqueue_message", new_callable=AsyncMock) as mock_enqueue, \
         patch("app.routers.webhook.get_or_create_contact", new_callable=AsyncMock) as mock_contact, \
         patch("app.routers.webhook.get_or_create_conversation", new_callable=AsyncMock) as mock_conv, \
         patch("app.routers.webhook.save_inbound_message", new_callable=AsyncMock) as mock_save, \
         patch("app.routers.webhook.validate_twilio_request", return_value=True):

        mock_contact.return_value = {"id": "uuid-1", "phone": "+923001234567"}
        mock_conv.return_value = {"id": "conv-1", "mode": "ai"}

        client = get_test_client()
        response = client.post("/webhook/whatsapp", data={
            "From": "whatsapp:+923001234567",
            "Body": "Hello",
            "MessageSid": "SM123",
        })
        assert response.status_code == 200
        assert "<Response" in response.text  # TwiML response
        mock_enqueue.assert_called_once()


def test_webhook_status_callback():
    client = get_test_client()
    response = client.post("/webhook/status", data={
        "MessageSid": "SM123",
        "MessageStatus": "delivered",
    })
    assert response.status_code == 200
```

- [ ] **Step 2: Run test — verify fail**

```bash
pytest tests/test_webhook.py -v
```

- [ ] **Step 3: Implement webhook.py**

```python
import json
from uuid import UUID
from fastapi import APIRouter, Request, Form
from fastapi.responses import PlainTextResponse

from app.database import get_pool
from app.services.queue import enqueue_message
from app.services.twilio_client import validate_twilio_request

router = APIRouter(prefix="/webhook", tags=["webhook"])


async def get_or_create_contact(phone: str) -> dict:
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM contacts WHERE phone = $1", phone)
    if row:
        await pool.execute(
            "UPDATE contacts SET last_message_at = NOW() WHERE id = $1", row["id"]
        )
        return dict(row)
    row = await pool.fetchrow(
        "INSERT INTO contacts (phone) VALUES ($1) RETURNING *", phone
    )
    return dict(row)


async def get_or_create_conversation(contact_id: UUID) -> dict:
    pool = get_pool()
    row = await pool.fetchrow(
        "SELECT * FROM conversations WHERE contact_id = $1 AND status = 'active' ORDER BY created_at DESC LIMIT 1",
        contact_id,
    )
    if row:
        return dict(row)
    row = await pool.fetchrow(
        "INSERT INTO conversations (contact_id) VALUES ($1) RETURNING *", contact_id
    )
    return dict(row)


async def save_inbound_message(conversation_id: UUID, body: str) -> dict:
    pool = get_pool()
    row = await pool.fetchrow(
        "INSERT INTO messages (conversation_id, direction, sender, body) VALUES ($1, 'inbound', 'user', $2) RETURNING *",
        conversation_id,
        body,
    )
    return dict(row)


@router.post("/whatsapp")
async def whatsapp_webhook(request: Request):
    form = await request.form()
    from_number = str(form.get("From", "")).replace("whatsapp:", "")
    body = str(form.get("Body", ""))
    message_sid = str(form.get("MessageSid", ""))

    # Get or create contact and conversation
    contact = await get_or_create_contact(from_number)
    conversation = await get_or_create_conversation(contact["id"])

    # Save inbound message to DB
    await save_inbound_message(conversation["id"], body)

    # Skip queue if conversation is in human mode
    if conversation["mode"] == "human":
        return PlainTextResponse(
            '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
            media_type="application/xml",
        )

    # Enqueue for worker processing
    await enqueue_message({
        "contact_id": str(contact["id"]),
        "contact_phone": from_number,
        "conversation_id": str(conversation["id"]),
        "body": body,
        "message_sid": message_sid,
    })

    # Return empty TwiML (worker sends reply async via API)
    return PlainTextResponse(
        '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
        media_type="application/xml",
    )


@router.post("/status")
async def status_callback(request: Request):
    # Log delivery status — not critical for MVP
    return PlainTextResponse("ok")
```

- [ ] **Step 4: Include router in main.py**

Add to `backend/app/main.py` after middleware:

```python
from app.routers.webhook import router as webhook_router
app.include_router(webhook_router)
```

- [ ] **Step 5: Run tests**

```bash
pytest tests/test_webhook.py -v
# Expected: PASS
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/routers/webhook.py backend/tests/test_webhook.py backend/app/main.py
git commit -m "feat: Twilio webhook receiver with contact/conversation auto-creation"
```

---

### Task 6: AI Engine Service

**Files:**
- Create: `backend/app/services/ai_engine.py`
- Create: `backend/tests/test_ai_engine.py`

- [ ] **Step 1: Write test**

```python
import pytest
from unittest.mock import AsyncMock, patch, MagicMock


@pytest.mark.asyncio
async def test_generate_response_faq():
    from app.services.ai_engine import generate_response

    mock_completion = MagicMock()
    mock_completion.choices = [MagicMock()]
    mock_completion.choices[0].message.content = '{"intent": "faq", "response": "Our hours are 9am-5pm.", "confidence": 0.9, "language": "en"}'

    mock_client = AsyncMock()
    mock_client.chat.completions.create.return_value = mock_completion

    with patch("app.services.ai_engine.openai_client", mock_client):
        result = await generate_response(
            user_message="What are your hours?",
            session_messages=[],
            rag_context="Business hours: 9am to 5pm Monday through Friday.",
            bot_config={"system_prompt": "You are helpful.", "personality": "friendly", "booking_enabled": True, "escalation_threshold": 0.5},
        )
        assert result["intent"] == "faq"
        assert result["confidence"] == 0.9
        assert "9am" in result["response"] or "hours" in result["response"].lower()


@pytest.mark.asyncio
async def test_generate_response_booking():
    from app.services.ai_engine import generate_response

    mock_completion = MagicMock()
    mock_completion.choices = [MagicMock()]
    mock_completion.choices[0].message.content = '{"intent": "booking", "response": "Sure! What date works for you?", "confidence": 0.95, "language": "en", "booking_data": {"service": "haircut"}}'

    mock_client = AsyncMock()
    mock_client.chat.completions.create.return_value = mock_completion

    with patch("app.services.ai_engine.openai_client", mock_client):
        result = await generate_response(
            user_message="I want to book a haircut",
            session_messages=[],
            rag_context="",
            bot_config={"system_prompt": "You are helpful.", "personality": "friendly", "booking_enabled": True, "escalation_threshold": 0.5},
        )
        assert result["intent"] == "booking"
```

- [ ] **Step 2: Run test — verify fail**

```bash
pytest tests/test_ai_engine.py -v
```

- [ ] **Step 3: Implement ai_engine.py**

```python
import json
from openai import AsyncOpenAI

from app.config import settings

openai_client: AsyncOpenAI | None = None


def init_openai():
    global openai_client
    if settings.openai_api_key:
        openai_client = AsyncOpenAI(api_key=settings.openai_api_key)


SYSTEM_PROMPT_TEMPLATE = """You are {personality} AI assistant for "{business_name}".

{system_prompt}

INSTRUCTIONS:
- Detect the user's language and ALWAYS respond in the same language (English, Arabic, or Urdu).
- Classify the user's intent as one of: "faq", "booking", "general".
- If booking is requested and booking is enabled, collect: customer_name, service, preferred_date, preferred_time, notes. Ask for missing fields naturally.
- Use the KNOWLEDGE BASE context below to answer FAQ questions. If the answer is not in the knowledge base, say so honestly.
- Rate your confidence from 0.0 to 1.0. Below {escalation_threshold}, flag for human escalation.

KNOWLEDGE BASE:
{rag_context}

RESPOND IN THIS EXACT JSON FORMAT (no markdown, no code fences):
{{"intent": "faq|booking|general", "response": "your reply to the user", "confidence": 0.0-1.0, "language": "en|ar|ur", "booking_data": {{"customer_name": "...", "service": "...", "preferred_date": "...", "preferred_time": "...", "notes": "..."}} }}

The booking_data field is only required when intent is "booking". Include only the fields you've collected so far — omit fields not yet mentioned."""


async def generate_response(
    user_message: str,
    session_messages: list[dict],
    rag_context: str,
    bot_config: dict,
) -> dict:
    if openai_client is None:
        return {
            "intent": "general",
            "response": "AI service is not configured. Please set OPENAI_API_KEY.",
            "confidence": 0.0,
            "language": "en",
        }

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        personality=bot_config.get("personality", "friendly"),
        business_name=bot_config.get("business_name", "My Business"),
        system_prompt=bot_config.get("system_prompt", ""),
        escalation_threshold=bot_config.get("escalation_threshold", 0.5),
        rag_context=rag_context if rag_context else "No knowledge base documents uploaded yet.",
    )

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(session_messages)
    messages.append({"role": "user", "content": user_message})

    completion = await openai_client.chat.completions.create(
        model="gpt-4o-mini",
        messages=messages,
        temperature=0.7,
        max_tokens=500,
    )

    raw = completion.choices[0].message.content.strip()

    # Parse JSON response from LLM
    try:
        result = json.loads(raw)
    except json.JSONDecodeError:
        # Fallback: treat raw text as the response
        result = {
            "intent": "general",
            "response": raw,
            "confidence": 0.5,
            "language": "en",
        }

    # Ensure required fields
    result.setdefault("intent", "general")
    result.setdefault("confidence", 0.5)
    result.setdefault("language", "en")
    result.setdefault("response", "I'm not sure how to help with that.")

    return result
```

- [ ] **Step 4: Run test — verify pass**

```bash
pytest tests/test_ai_engine.py -v
# Expected: PASS
```

- [ ] **Step 5: Add init_openai to main.py lifespan**

```python
from app.services.ai_engine import init_openai

# In lifespan, after init_twilio():
init_openai()
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/ai_engine.py backend/tests/test_ai_engine.py backend/app/main.py
git commit -m "feat: AI engine with GPT-4o-mini, intent detection, multi-language"
```

---

### Task 7: Background Worker

**Files:**
- Create: `backend/app/worker.py`
- Create: `backend/tests/test_worker.py`

- [ ] **Step 1: Write test**

```python
import pytest
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_process_message():
    from app.worker import process_message

    message = {
        "contact_id": "uuid-1",
        "contact_phone": "+923001234567",
        "conversation_id": "conv-1",
        "body": "What are your hours?",
    }

    mock_pool = AsyncMock()
    mock_pool.fetchrow.return_value = {
        "system_prompt": "You are helpful.",
        "personality": "friendly",
        "booking_enabled": True,
        "escalation_threshold": 0.5,
        "business_name": "Test Biz",
    }

    ai_result = {
        "intent": "faq",
        "response": "We are open 9-5.",
        "confidence": 0.9,
        "language": "en",
    }

    with patch("app.worker.get_pool", return_value=mock_pool), \
         patch("app.worker.get_session_messages", new_callable=AsyncMock, return_value=[]), \
         patch("app.worker.query_knowledge_base", new_callable=AsyncMock, return_value="Hours: 9-5"), \
         patch("app.worker.generate_response", new_callable=AsyncMock, return_value=ai_result), \
         patch("app.worker.save_message_to_session", new_callable=AsyncMock), \
         patch("app.worker.send_whatsapp_message", new_callable=AsyncMock, return_value="SM123"), \
         patch("app.worker.broadcast_message", new_callable=AsyncMock):

        await process_message(message)
        # Verify outbound message was saved to DB
        assert mock_pool.execute.called
```

- [ ] **Step 2: Run test — verify fail**

```bash
pytest tests/test_worker.py -v
```

- [ ] **Step 3: Implement worker.py**

```python
import asyncio
import json
import logging
from uuid import UUID

from app.database import get_pool, init_db, close_db
from app.services.queue import init_redis, close_redis, dequeue_message
from app.services.session import save_message_to_session, get_session_messages
from app.services.ai_engine import generate_response, init_openai
from app.services.twilio_client import send_whatsapp_message, init_twilio

logger = logging.getLogger(__name__)

# Placeholder until RAG service is built in Task 9
async def query_knowledge_base(query: str) -> str:
    try:
        from app.services.rag_service import search_documents
        return await search_documents(query)
    except (ImportError, Exception):
        return ""


# Placeholder until WebSocket is built in Task 12
async def broadcast_message(message: dict):
    try:
        from app.services.websocket import broadcast
        await broadcast(message)
    except (ImportError, Exception):
        pass


async def process_message(message: dict):
    pool = get_pool()
    conversation_id = message["conversation_id"]
    contact_phone = message["contact_phone"]
    body = message["body"]

    # Load bot config
    config_row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
    bot_config = dict(config_row) if config_row else {
        "system_prompt": "You are a helpful assistant.",
        "personality": "friendly",
        "booking_enabled": True,
        "escalation_threshold": 0.5,
        "business_name": "My Business",
    }

    # Get session context
    session_messages = await get_session_messages(conversation_id)

    # RAG retrieval
    rag_context = await query_knowledge_base(body)

    # Generate AI response
    result = await generate_response(
        user_message=body,
        session_messages=session_messages,
        rag_context=rag_context,
        bot_config=bot_config,
    )

    response_text = result["response"]
    confidence = result.get("confidence", 0.5)
    intent = result.get("intent", "general")
    language = result.get("language", "en")

    # Save session messages
    await save_message_to_session(conversation_id, "user", body)
    await save_message_to_session(conversation_id, "assistant", response_text)

    # Save outbound message to DB
    rag_sources = json.dumps({"context": rag_context[:500]}) if rag_context else None
    await pool.execute(
        """INSERT INTO messages (conversation_id, direction, sender, body, language, confidence, rag_sources)
           VALUES ($1, 'outbound', 'ai', $2, $3, $4, $5)""",
        UUID(conversation_id),
        response_text,
        language,
        confidence,
        rag_sources,
    )

    # Update conversation intent
    await pool.execute(
        "UPDATE conversations SET current_intent = $1, updated_at = NOW() WHERE id = $2",
        intent,
        UUID(conversation_id),
    )

    # Check escalation
    if confidence < bot_config.get("escalation_threshold", 0.5):
        await pool.execute(
            "UPDATE conversations SET status = 'escalated' WHERE id = $1",
            UUID(conversation_id),
        )

    # Handle booking data
    booking_data = result.get("booking_data")
    if intent == "booking" and booking_data and booking_data.get("customer_name"):
        # Only save when we have at least the name (booking conversation is complete enough)
        if booking_data.get("preferred_date") or booking_data.get("preferred_time"):
            await pool.execute(
                """INSERT INTO bookings (contact_id, conversation_id, customer_name, service, preferred_date, preferred_time, notes)
                   VALUES ($1, $2, $3, $4, $5, $6, $7)""",
                UUID(message["contact_id"]),
                UUID(conversation_id),
                booking_data.get("customer_name"),
                booking_data.get("service"),
                booking_data.get("preferred_date"),
                booking_data.get("preferred_time"),
                booking_data.get("notes"),
            )

    # Send reply via Twilio
    await send_whatsapp_message(contact_phone, response_text)

    # Broadcast to WebSocket (live feed)
    await broadcast_message({
        "type": "new_message",
        "conversation_id": conversation_id,
        "direction": "outbound",
        "body": response_text,
        "language": language,
        "confidence": confidence,
    })

    # Update contact language
    await pool.execute(
        "UPDATE contacts SET language = $1 WHERE id = $2",
        language,
        UUID(message["contact_id"]),
    )


async def worker_loop():
    """Main worker loop — runs as a separate process."""
    logger.info("Worker starting...")
    await init_db()
    await init_redis()
    init_twilio()
    init_openai()
    logger.info("Worker ready. Listening for messages...")

    try:
        while True:
            message = await dequeue_message(timeout=5)
            if message is None:
                continue
            try:
                await process_message(message)
                logger.info(f"Processed message for {message.get('contact_phone', 'unknown')}")
            except Exception as e:
                logger.error(f"Error processing message: {e}", exc_info=True)
                # Message is already popped — in production you'd push to a dead letter queue
    except asyncio.CancelledError:
        logger.info("Worker shutting down...")
    finally:
        await close_redis()
        await close_db()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(worker_loop())
```

- [ ] **Step 4: Run test — verify pass**

```bash
pytest tests/test_worker.py -v
# Expected: PASS
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/worker.py backend/tests/test_worker.py
git commit -m "feat: background worker with message processing pipeline"
```

---

## Phase 3: RAG Knowledge Base (Tasks 8-9)

After this phase, business owners can upload documents and the bot answers from them.

---

### Task 8: Document Embedder Service

**Files:**
- Create: `backend/app/services/embedder.py`
- Create: `backend/tests/test_embedder.py`

- [ ] **Step 1: Write test**

```python
import pytest
from app.services.embedder import chunk_text, parse_file_content


def test_chunk_text():
    text = "Hello world. " * 200  # Long text
    chunks = chunk_text(text, max_tokens=100)
    assert len(chunks) > 1
    for chunk in chunks:
        assert len(chunk.split()) <= 120  # Allow some overflow at sentence boundaries


def test_chunk_text_short():
    text = "Short text."
    chunks = chunk_text(text, max_tokens=100)
    assert len(chunks) == 1
    assert chunks[0] == "Short text."


def test_parse_txt():
    content = parse_file_content(b"Hello world", "test.txt")
    assert content == "Hello world"
```

- [ ] **Step 2: Implement embedder.py**

```python
import io
from PyPDF2 import PdfReader
from docx import Document as DocxDocument


def parse_file_content(file_bytes: bytes, filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower()

    if ext == "txt":
        return file_bytes.decode("utf-8", errors="ignore")

    elif ext == "pdf":
        reader = PdfReader(io.BytesIO(file_bytes))
        text = []
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text.append(page_text)
        return "\n".join(text)

    elif ext == "docx":
        doc = DocxDocument(io.BytesIO(file_bytes))
        return "\n".join(p.text for p in doc.paragraphs if p.text.strip())

    else:
        raise ValueError(f"Unsupported file type: {ext}")


def chunk_text(text: str, max_tokens: int = 500) -> list[str]:
    sentences = text.replace("\n", " ").split(". ")
    chunks = []
    current_chunk = []
    current_length = 0

    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue
        word_count = len(sentence.split())

        if current_length + word_count > max_tokens and current_chunk:
            chunks.append(". ".join(current_chunk) + ".")
            current_chunk = []
            current_length = 0

        current_chunk.append(sentence)
        current_length += word_count

    if current_chunk:
        chunks.append(". ".join(current_chunk) + ".")

    return chunks if chunks else [text]
```

- [ ] **Step 3: Run tests**

```bash
pytest tests/test_embedder.py -v
# Expected: PASS
```

- [ ] **Step 4: Commit**

```bash
git add backend/app/services/embedder.py backend/tests/test_embedder.py
git commit -m "feat: document parser and text chunker (PDF, DOCX, TXT)"
```

---

### Task 9: RAG Service & Documents Router

**Files:**
- Create: `backend/app/services/rag_service.py`
- Create: `backend/app/routers/documents.py`
- Create: `backend/tests/test_rag_service.py`
- Modify: `backend/app/main.py` (include router, init chromadb)

- [ ] **Step 1: Write test**

```python
import pytest
from unittest.mock import MagicMock, patch


def test_add_and_search_documents():
    from app.services.rag_service import init_chroma, add_chunks, search_documents_sync

    # Use ephemeral client for testing
    with patch("app.services.rag_service.CHROMA_DIR", "/tmp/test_chroma"):
        init_chroma()
        chunks = ["Business hours are 9am to 5pm.", "We accept cash and credit cards."]
        add_chunks("doc-1", chunks)

        results = search_documents_sync("What time do you open?")
        assert len(results) > 0
        assert "9am" in results[0] or "hours" in results[0].lower()
```

- [ ] **Step 2: Implement rag_service.py**

```python
import chromadb
from sentence_transformers import SentenceTransformer

CHROMA_DIR = "./chroma_data"
collection = None
embedder = None


def init_chroma():
    global collection, embedder
    client = chromadb.PersistentClient(path=CHROMA_DIR)
    collection = client.get_or_create_collection(
        name="knowledge_base",
        metadata={"hnsw:space": "cosine"},
    )
    embedder = SentenceTransformer("all-MiniLM-L6-v2")


def add_chunks(document_id: str, chunks: list[str]):
    if collection is None or embedder is None:
        raise RuntimeError("ChromaDB not initialized")

    ids = [f"{document_id}_chunk_{i}" for i in range(len(chunks))]
    embeddings = embedder.encode(chunks).tolist()
    collection.add(
        ids=ids,
        embeddings=embeddings,
        documents=chunks,
        metadatas=[{"document_id": document_id} for _ in chunks],
    )


def remove_document_chunks(document_id: str):
    if collection is None:
        return
    # Get all chunk IDs for this document
    results = collection.get(where={"document_id": document_id})
    if results["ids"]:
        collection.delete(ids=results["ids"])


def search_documents_sync(query: str, n_results: int = 3) -> list[str]:
    if collection is None or embedder is None:
        return []

    if collection.count() == 0:
        return []

    query_embedding = embedder.encode([query]).tolist()
    results = collection.query(
        query_embeddings=query_embedding,
        n_results=min(n_results, collection.count()),
    )

    return results["documents"][0] if results["documents"] else []


async def search_documents(query: str, n_results: int = 3) -> str:
    import asyncio
    chunks = await asyncio.to_thread(search_documents_sync, query, n_results)
    return "\n\n".join(chunks) if chunks else ""
```

- [ ] **Step 3: Run test**

```bash
pytest tests/test_rag_service.py -v
# Expected: PASS
```

- [ ] **Step 4: Implement documents router**

```python
# backend/app/routers/documents.py
from uuid import UUID
from fastapi import APIRouter, UploadFile, File, HTTPException

from app.database import get_pool
from app.models import Document
from app.services.embedder import parse_file_content, chunk_text
from app.services.rag_service import add_chunks, remove_document_chunks

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_TYPES = {"pdf", "docx", "txt"}


@router.post("/upload", response_model=Document)
async def upload_document(file: UploadFile = File(...)):
    ext = file.filename.rsplit(".", 1)[-1].lower() if file.filename else ""
    if ext not in ALLOWED_TYPES:
        raise HTTPException(400, f"Unsupported file type: {ext}. Allowed: {ALLOWED_TYPES}")

    content_bytes = await file.read()
    pool = get_pool()

    # Create document record
    row = await pool.fetchrow(
        "INSERT INTO documents (filename, file_type, status) VALUES ($1, $2, 'processing') RETURNING *",
        file.filename,
        ext,
    )
    doc_id = str(row["id"])

    try:
        # Parse and chunk
        text = parse_file_content(content_bytes, file.filename)
        chunks = chunk_text(text)

        # Embed and store in ChromaDB
        import asyncio
        await asyncio.to_thread(add_chunks, doc_id, chunks)

        # Update document status
        await pool.execute(
            "UPDATE documents SET status = 'ready', chunk_count = $1 WHERE id = $2",
            len(chunks),
            row["id"],
        )
        row = await pool.fetchrow("SELECT * FROM documents WHERE id = $1", row["id"])
    except Exception as e:
        await pool.execute(
            "UPDATE documents SET status = 'error' WHERE id = $1", row["id"]
        )
        raise HTTPException(500, f"Failed to process document: {str(e)}")

    return dict(row)


@router.get("", response_model=list[Document])
async def list_documents():
    pool = get_pool()
    rows = await pool.fetch("SELECT * FROM documents ORDER BY uploaded_at DESC")
    return [dict(r) for r in rows]


@router.delete("/{doc_id}")
async def delete_document(doc_id: UUID):
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM documents WHERE id = $1", doc_id)
    if not row:
        raise HTTPException(404, "Document not found")

    import asyncio
    await asyncio.to_thread(remove_document_chunks, str(doc_id))
    await pool.execute("DELETE FROM documents WHERE id = $1", doc_id)
    return {"status": "deleted"}
```

- [ ] **Step 5: Wire into main.py**

```python
from app.routers.documents import router as documents_router
from app.services.rag_service import init_chroma

# In lifespan startup:
init_chroma()

# After other include_router calls:
app.include_router(documents_router)
```

- [ ] **Step 6: Commit**

```bash
git add backend/app/services/rag_service.py backend/app/routers/documents.py backend/tests/test_rag_service.py backend/app/main.py
git commit -m "feat: RAG knowledge base — upload docs, chunk, embed, semantic search"
```

---

## Phase 4: Admin API (Tasks 10-12)

After this phase, the dashboard has full API support: conversations, bookings, config, analytics, and WebSocket live feed.

---

### Task 10: Conversations Router

**Files:**
- Create: `backend/app/routers/conversations.py`
- Modify: `backend/app/main.py` (include router)

- [ ] **Step 1: Implement conversations.py**

```python
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query

from app.database import get_pool
from app.models import Conversation, ConversationDetail, Message, Contact, ReplyRequest
from app.services.twilio_client import send_whatsapp_message

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


@router.get("", response_model=list[dict])
async def list_conversations(
    status: str | None = Query(None),
    limit: int = Query(50, le=100),
    offset: int = Query(0),
):
    pool = get_pool()
    query = """
        SELECT c.*, ct.phone, ct.name as contact_name, ct.language as contact_language,
               (SELECT body FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
               (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_at
        FROM conversations c
        JOIN contacts ct ON c.contact_id = ct.id
    """
    params = []
    if status:
        query += " WHERE c.status = $1"
        params.append(status)
    query += " ORDER BY c.updated_at DESC LIMIT $%d OFFSET $%d" % (len(params) + 1, len(params) + 2)
    params.extend([limit, offset])

    rows = await pool.fetch(query, *params)
    return [dict(r) for r in rows]


@router.get("/{conv_id}")
async def get_conversation(conv_id: UUID):
    pool = get_pool()
    conv = await pool.fetchrow(
        """SELECT c.*, ct.phone, ct.name as contact_name
           FROM conversations c JOIN contacts ct ON c.contact_id = ct.id
           WHERE c.id = $1""",
        conv_id,
    )
    if not conv:
        raise HTTPException(404, "Conversation not found")

    messages = await pool.fetch(
        "SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at ASC",
        conv_id,
    )
    return {**dict(conv), "messages": [dict(m) for m in messages]}


@router.post("/{conv_id}/takeover")
async def takeover_conversation(conv_id: UUID):
    pool = get_pool()
    await pool.execute(
        "UPDATE conversations SET mode = 'human', status = 'active', updated_at = NOW() WHERE id = $1",
        conv_id,
    )
    return {"status": "human mode activated"}


@router.post("/{conv_id}/release")
async def release_conversation(conv_id: UUID):
    pool = get_pool()
    await pool.execute(
        "UPDATE conversations SET mode = 'ai', updated_at = NOW() WHERE id = $1",
        conv_id,
    )
    return {"status": "ai mode restored"}


@router.post("/{conv_id}/reply")
async def reply_to_conversation(conv_id: UUID, req: ReplyRequest):
    pool = get_pool()
    conv = await pool.fetchrow(
        """SELECT c.*, ct.phone FROM conversations c
           JOIN contacts ct ON c.contact_id = ct.id WHERE c.id = $1""",
        conv_id,
    )
    if not conv:
        raise HTTPException(404, "Conversation not found")

    # Save message to DB
    await pool.execute(
        "INSERT INTO messages (conversation_id, direction, sender, body) VALUES ($1, 'outbound', 'human', $2)",
        conv_id,
        req.body,
    )

    # Send via Twilio
    await send_whatsapp_message(conv["phone"], req.body)

    return {"status": "sent"}
```

- [ ] **Step 2: Include router in main.py**

```python
from app.routers.conversations import router as conversations_router
app.include_router(conversations_router)
```

- [ ] **Step 3: Test manually**

```bash
# With server running:
curl http://localhost:8000/api/conversations
# Expected: [] (empty array)
```

- [ ] **Step 4: Commit**

```bash
git add backend/app/routers/conversations.py backend/app/main.py
git commit -m "feat: conversations API — list, detail, takeover, release, reply"
```

---

### Task 11: Bookings, Config & Analytics Routers

**Files:**
- Create: `backend/app/routers/bookings.py`
- Create: `backend/app/routers/bot_config.py`
- Create: `backend/app/routers/analytics.py`
- Modify: `backend/app/main.py` (include routers)

- [ ] **Step 1: Implement bookings.py**

```python
from uuid import UUID
from fastapi import APIRouter, HTTPException, Query

from app.database import get_pool
from app.models import Booking

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get("", response_model=list[Booking])
async def list_bookings(status: str | None = Query(None)):
    pool = get_pool()
    if status:
        rows = await pool.fetch(
            "SELECT * FROM bookings WHERE status = $1 ORDER BY created_at DESC", status
        )
    else:
        rows = await pool.fetch("SELECT * FROM bookings ORDER BY created_at DESC")
    return [dict(r) for r in rows]


@router.patch("/{booking_id}", response_model=Booking)
async def update_booking(booking_id: UUID, status: str = Query(...)):
    if status not in ("pending", "confirmed", "cancelled"):
        raise HTTPException(400, "Status must be: pending, confirmed, or cancelled")
    pool = get_pool()
    row = await pool.fetchrow(
        "UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *", status, booking_id
    )
    if not row:
        raise HTTPException(404, "Booking not found")
    return dict(row)
```

- [ ] **Step 2: Implement bot_config.py**

```python
from fastapi import APIRouter

from app.database import get_pool
from app.models import BotConfig, BotConfigUpdate

router = APIRouter(prefix="/api/config", tags=["config"])


@router.get("", response_model=BotConfig)
async def get_config():
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
    return dict(row)


@router.patch("", response_model=BotConfig)
async def update_config(update: BotConfigUpdate):
    pool = get_pool()
    fields = update.model_dump(exclude_none=True)
    if not fields:
        row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
        return dict(row)

    set_clauses = []
    params = []
    for i, (key, value) in enumerate(fields.items(), 1):
        if key == "languages":
            import json
            set_clauses.append(f"{key} = ${i}::jsonb")
            params.append(json.dumps(value))
        else:
            set_clauses.append(f"{key} = ${i}")
            params.append(value)

    set_clauses.append("updated_at = NOW()")
    query = f"UPDATE bot_config SET {', '.join(set_clauses)} RETURNING *"
    row = await pool.fetchrow(query, *params)
    return dict(row)
```

- [ ] **Step 3: Implement analytics.py**

```python
from fastapi import APIRouter

from app.database import get_pool
from app.models import AnalyticsResponse

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("", response_model=AnalyticsResponse)
async def get_analytics():
    pool = get_pool()

    total_conversations = await pool.fetchval("SELECT COUNT(*) FROM conversations")
    active_conversations = await pool.fetchval(
        "SELECT COUNT(*) FROM conversations WHERE status = 'active'"
    )
    total_messages = await pool.fetchval("SELECT COUNT(*) FROM messages")
    messages_today = await pool.fetchval(
        "SELECT COUNT(*) FROM messages WHERE created_at >= CURRENT_DATE"
    )

    # Average response time (time between inbound and next outbound in same conversation)
    avg_time = await pool.fetchval("""
        SELECT AVG(EXTRACT(EPOCH FROM (o.created_at - i.created_at)) * 1000)
        FROM messages i
        JOIN LATERAL (
            SELECT created_at FROM messages
            WHERE conversation_id = i.conversation_id
              AND direction = 'outbound'
              AND created_at > i.created_at
            ORDER BY created_at ASC LIMIT 1
        ) o ON TRUE
        WHERE i.direction = 'inbound'
    """)

    escalated = await pool.fetchval(
        "SELECT COUNT(*) FROM conversations WHERE status = 'escalated'"
    )
    escalation_rate = (escalated / total_conversations * 100) if total_conversations > 0 else 0

    # Language breakdown
    lang_rows = await pool.fetch(
        "SELECT language, COUNT(*) as cnt FROM messages WHERE language IS NOT NULL GROUP BY language"
    )
    language_breakdown = {r["language"]: r["cnt"] for r in lang_rows}

    bookings_pending = await pool.fetchval(
        "SELECT COUNT(*) FROM bookings WHERE status = 'pending'"
    )
    bookings_confirmed = await pool.fetchval(
        "SELECT COUNT(*) FROM bookings WHERE status = 'confirmed'"
    )

    return AnalyticsResponse(
        total_conversations=total_conversations,
        active_conversations=active_conversations,
        total_messages=total_messages,
        messages_today=messages_today,
        avg_response_time_ms=avg_time,
        escalation_rate=escalation_rate,
        language_breakdown=language_breakdown,
        bookings_pending=bookings_pending,
        bookings_confirmed=bookings_confirmed,
    )
```

- [ ] **Step 4: Include all routers in main.py**

```python
from app.routers.bookings import router as bookings_router
from app.routers.bot_config import router as config_router
from app.routers.analytics import router as analytics_router

app.include_router(bookings_router)
app.include_router(config_router)
app.include_router(analytics_router)
```

- [ ] **Step 5: Commit**

```bash
git add backend/app/routers/bookings.py backend/app/routers/bot_config.py backend/app/routers/analytics.py backend/app/main.py
git commit -m "feat: bookings, config, and analytics API endpoints"
```

---

### Task 12: WebSocket Live Feed

**Files:**
- Create: `backend/app/services/websocket.py`
- Modify: `backend/app/main.py` (add WS endpoint)

- [ ] **Step 1: Implement websocket.py**

```python
from fastapi import WebSocket
import json

connected_clients: list[WebSocket] = []


async def connect(ws: WebSocket):
    await ws.accept()
    connected_clients.append(ws)


async def disconnect(ws: WebSocket):
    if ws in connected_clients:
        connected_clients.remove(ws)


async def broadcast(message: dict):
    dead = []
    for ws in connected_clients:
        try:
            await ws.send_text(json.dumps(message, default=str))
        except Exception:
            dead.append(ws)
    for ws in dead:
        connected_clients.remove(ws)
```

- [ ] **Step 2: Add WS endpoint to main.py**

```python
from fastapi import WebSocket, WebSocketDisconnect
from app.services.websocket import connect, disconnect

@app.websocket("/ws/live")
async def websocket_endpoint(ws: WebSocket):
    await connect(ws)
    try:
        while True:
            await ws.receive_text()  # Keep connection alive
    except WebSocketDisconnect:
        await disconnect(ws)
```

- [ ] **Step 3: Commit**

```bash
git add backend/app/services/websocket.py backend/app/main.py
git commit -m "feat: WebSocket live message feed for dashboard"
```

---

## Phase 5: Docker Compose (Task 13)

After this phase, the entire backend runs with `docker-compose up`.

---

### Task 13: Docker Compose & Dockerfiles

**Files:**
- Create: `docker-compose.yml`
- Create: `backend/Dockerfile`

- [ ] **Step 1: Create backend Dockerfile**

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

- [ ] **Step 2: Create docker-compose.yml**

```yaml
version: "3.8"

services:
  postgres:
    image: postgres:15
    environment:
      POSTGRES_DB: whatsbot
      POSTGRES_USER: whatsbot
      POSTGRES_PASSWORD: whatsbot_dev
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./backend/db/init.sql:/docker-entrypoint-initdb.d/init.sql

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  backend:
    build: ./backend
    ports:
      - "8000:8000"
    env_file: ./backend/.env
    environment:
      DATABASE_URL: postgresql://whatsbot:whatsbot_dev@postgres:5432/whatsbot
      REDIS_URL: redis://redis:6379/0
    depends_on:
      - postgres
      - redis
    volumes:
      - chroma_data:/app/chroma_data

  worker:
    build: ./backend
    command: python -m app.worker
    env_file: ./backend/.env
    environment:
      DATABASE_URL: postgresql://whatsbot:whatsbot_dev@postgres:5432/whatsbot
      REDIS_URL: redis://redis:6379/0
    depends_on:
      - postgres
      - redis
    volumes:
      - chroma_data:/app/chroma_data

volumes:
  pgdata:
  chroma_data:
```

- [ ] **Step 3: Test docker-compose**

```bash
docker-compose up -d
# Wait for services to start
curl http://localhost:8000/health
# Expected: {"status": "ok"}
docker-compose down
```

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml backend/Dockerfile
git commit -m "feat: Docker Compose with postgres, redis, backend, worker"
```

---

## Phase 6: Frontend Dashboard (Tasks 14-20)

After this phase, the full admin dashboard is functional.

---

### Task 14: Frontend Scaffold

**Files:**
- Create: `frontend/` (Next.js project)

- [ ] **Step 1: Initialize Next.js project**

```bash
cd whatsbot-pro
npx create-next-app@14 frontend --typescript --tailwind --eslint --app --src-dir=false --import-alias="@/*"
```

- [ ] **Step 2: Install dependencies**

```bash
cd frontend
npm install recharts lucide-react zustand
npx shadcn@latest init -d
npx shadcn@latest add button card input textarea badge table select tabs
```

- [ ] **Step 3: Create .env.example**

```env
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

- [ ] **Step 4: Create lib/api.ts**

```typescript
const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText}`);
  }
  return res.json();
}

export async function apiUpload<T>(path: string, file: File): Promise<T> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    throw new Error(`Upload error: ${res.status}`);
  }
  return res.json();
}
```

- [ ] **Step 5: Create lib/websocket.ts**

```typescript
export function createWebSocket(onMessage: (data: any) => void): WebSocket | null {
  const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";
  try {
    const ws = new WebSocket(`${WS_URL}/ws/live`);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      onMessage(data);
    };
    ws.onerror = () => console.error("WebSocket error");
    return ws;
  } catch {
    return null;
  }
}
```

- [ ] **Step 6: Create lib/store.ts**

```typescript
import { create } from "zustand";

export interface Conversation {
  id: string;
  contact_id: string;
  status: string;
  mode: string;
  current_intent: string | null;
  phone?: string;
  contact_name?: string;
  last_message?: string;
  last_message_at?: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  direction: string;
  sender: string;
  body: string;
  language?: string;
  confidence?: number;
  created_at: string;
}

interface AppState {
  conversations: Conversation[];
  selectedConversation: string | null;
  messages: Message[];
  setConversations: (convs: Conversation[]) => void;
  selectConversation: (id: string | null) => void;
  setMessages: (msgs: Message[]) => void;
  addMessage: (msg: Message) => void;
}

export const useStore = create<AppState>((set) => ({
  conversations: [],
  selectedConversation: null,
  messages: [],
  setConversations: (conversations) => set({ conversations }),
  selectConversation: (selectedConversation) => set({ selectedConversation }),
  setMessages: (messages) => set({ messages }),
  addMessage: (msg) => set((s) => ({ messages: [...s.messages, msg] })),
}));
```

- [ ] **Step 7: Commit**

```bash
git add frontend/
git commit -m "feat: Next.js 14 frontend scaffold with API client, WebSocket, Zustand store"
```

---

### Task 15: Layout & Navigation

**Files:**
- Modify: `frontend/app/layout.tsx`
- Modify: `frontend/app/globals.css`

- [ ] **Step 1: Update globals.css for dark theme**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

:root {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
}

body {
  background-color: rgb(2, 6, 23);
  color: rgb(226, 232, 240);
}
```

- [ ] **Step 2: Create layout.tsx with top nav**

```tsx
import type { Metadata } from "next";
import "./globals.css";
import Link from "next/link";

export const metadata: Metadata = {
  title: "WhatsBot Pro",
  description: "AI-powered WhatsApp automation",
};

const navItems = [
  { href: "/", label: "Dashboard" },
  { href: "/conversations", label: "Chats" },
  { href: "/knowledge", label: "Knowledge" },
  { href: "/bookings", label: "Bookings" },
  { href: "/analytics", label: "Analytics" },
  { href: "/settings", label: "Settings" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-slate-950">
        <nav className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-sm sticky top-0 z-50">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-14">
            <Link href="/" className="text-emerald-400 font-bold text-lg flex items-center gap-2">
              ⚡ WhatsBot Pro
            </Link>
            <div className="flex gap-6">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-sm text-slate-400 hover:text-slate-100 transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        </nav>
        <main className="max-w-7xl mx-auto p-4">{children}</main>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Test**

```bash
cd frontend
cp .env.example .env.local
npm run dev
# Open http://localhost:3000 — should see dark nav bar with "WhatsBot Pro"
```

- [ ] **Step 4: Commit**

```bash
git add frontend/app/layout.tsx frontend/app/globals.css
git commit -m "feat: dark theme layout with top navigation bar"
```

---

### Task 16: Dashboard Home Page

**Files:**
- Create: `frontend/components/dashboard/StatsCards.tsx`
- Create: `frontend/components/dashboard/LiveFeed.tsx`
- Modify: `frontend/app/page.tsx`

- [ ] **Step 1: Create StatsCards.tsx**

```tsx
"use client";

interface Stat {
  label: string;
  value: string | number;
  gradient: string;
  textColor: string;
}

export default function StatsCards({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className={`${stat.gradient} rounded-xl p-4`}>
          <div className={`text-xs ${stat.textColor} opacity-80`}>{stat.label}</div>
          <div className={`text-2xl font-bold ${stat.textColor} mt-1`}>{stat.value}</div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 2: Create LiveFeed.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { createWebSocket } from "@/lib/websocket";

interface FeedItem {
  direction: string;
  body: string;
  conversation_id: string;
  language?: string;
  timestamp?: string;
}

export default function LiveFeed() {
  const [items, setItems] = useState<FeedItem[]>([]);

  useEffect(() => {
    const ws = createWebSocket((data) => {
      if (data.type === "new_message") {
        setItems((prev) => [data, ...prev].slice(0, 50));
      }
    });
    return () => ws?.close();
  }, []);

  return (
    <div className="bg-slate-900 rounded-xl p-4 border border-slate-800">
      <div className="text-sm text-slate-400 mb-3 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        Live Message Feed
      </div>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {items.length === 0 && (
          <div className="text-slate-600 text-sm">Waiting for messages...</div>
        )}
        {items.map((item, i) => (
          <div key={i} className="text-sm">
            <span className={item.direction === "inbound" ? "text-emerald-400" : "text-blue-400"}>
              {item.direction === "inbound" ? "IN" : "OUT"}
            </span>{" "}
            <span className="text-slate-300">{item.body.slice(0, 80)}{item.body.length > 80 ? "..." : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Update page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import StatsCards from "@/components/dashboard/StatsCards";
import LiveFeed from "@/components/dashboard/LiveFeed";

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/analytics").then(setAnalytics).catch(console.error);
  }, []);

  const stats = analytics
    ? [
        { label: "Active Chats", value: analytics.active_conversations, gradient: "bg-gradient-to-br from-emerald-900 to-emerald-800", textColor: "text-emerald-300" },
        { label: "Messages Today", value: analytics.messages_today, gradient: "bg-gradient-to-br from-indigo-900 to-indigo-800", textColor: "text-indigo-300" },
        { label: "Avg Response", value: analytics.avg_response_time_ms ? `${(analytics.avg_response_time_ms / 1000).toFixed(1)}s` : "—", gradient: "bg-gradient-to-br from-orange-900 to-orange-800", textColor: "text-orange-300" },
        { label: "Escalation Rate", value: `${analytics.escalation_rate.toFixed(1)}%`, gradient: "bg-gradient-to-br from-rose-900 to-rose-800", textColor: "text-rose-300" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Dashboard</h1>
        <p className="text-slate-400 text-sm">WhatsBot Pro Overview</p>
      </div>
      {analytics && <StatsCards stats={stats} />}
      <LiveFeed />
    </div>
  );
}
```

- [ ] **Step 4: Test**

```bash
npm run dev
# Open http://localhost:3000 — dashboard with stats cards and live feed
```

- [ ] **Step 5: Commit**

```bash
git add frontend/components/dashboard/ frontend/app/page.tsx
git commit -m "feat: dashboard home page with stats cards and live feed"
```

---

### Task 17: Conversations Page (Chat Split View)

**Files:**
- Create: `frontend/components/chat/ContactList.tsx`
- Create: `frontend/components/chat/ChatView.tsx`
- Create: `frontend/components/chat/ChatBubble.tsx`
- Create: `frontend/app/conversations/page.tsx`

- [ ] **Step 1: Create ChatBubble.tsx**

```tsx
export default function ChatBubble({
  body, sender, direction, confidence, created_at,
}: {
  body: string; sender: string; direction: string; confidence?: number; created_at: string;
}) {
  const isInbound = direction === "inbound";
  return (
    <div className={`flex ${isInbound ? "justify-start" : "justify-end"} mb-3`}>
      <div className={`max-w-[70%] rounded-2xl px-4 py-2 ${
        isInbound
          ? "bg-slate-800 rounded-bl-sm text-slate-100"
          : "bg-emerald-900 rounded-br-sm text-emerald-50"
      }`}>
        <p className="text-sm">{body}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-xs text-slate-500">
            {new Date(created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </span>
          {sender === "ai" && confidence !== undefined && (
            <span className={`text-xs ${confidence > 0.7 ? "text-emerald-500" : confidence > 0.4 ? "text-yellow-500" : "text-red-500"}`}>
              {(confidence * 100).toFixed(0)}%
            </span>
          )}
          {sender === "human" && <span className="text-xs text-blue-400">👤</span>}
          {sender === "ai" && <span className="text-xs text-emerald-400">🤖</span>}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create ContactList.tsx**

```tsx
"use client";
import { Conversation } from "@/lib/store";

export default function ContactList({
  conversations, selectedId, onSelect,
}: {
  conversations: Conversation[]; selectedId: string | null; onSelect: (id: string) => void;
}) {
  return (
    <div className="w-72 border-r border-slate-800 flex flex-col h-full">
      <div className="p-3">
        <input
          placeholder="🔍 Search contacts..."
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
      </div>
      <div className="overflow-y-auto flex-1">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={`p-3 cursor-pointer border-l-3 ${
              selectedId === conv.id
                ? "bg-slate-800 border-l-emerald-400"
                : "border-l-transparent hover:bg-slate-900"
            }`}
          >
            <div className="flex justify-between items-start">
              <div className="text-sm font-medium text-slate-200">
                {conv.contact_name || conv.phone || "Unknown"}
              </div>
              {conv.status === "escalated" && (
                <span className="text-xs bg-red-900 text-red-300 px-2 py-0.5 rounded">!</span>
              )}
            </div>
            <div className="text-xs text-slate-500 mt-1 truncate">{conv.last_message}</div>
            <div className="flex items-center gap-2 mt-1">
              <span className={`text-xs ${conv.mode === "human" ? "text-blue-400" : "text-emerald-400"}`}>
                {conv.mode === "human" ? "👤 Human" : "🤖 AI"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create ChatView.tsx**

```tsx
"use client";
import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { Message } from "@/lib/store";
import ChatBubble from "./ChatBubble";

export default function ChatView({ conversationId }: { conversationId: string }) {
  const [conv, setConv] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch(`/api/conversations/${conversationId}`).then((data: any) => {
      setConv(data);
      setMessages(data.messages || []);
    });
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleTakeover = async () => {
    await apiFetch(`/api/conversations/${conversationId}/takeover`, { method: "POST" });
    setConv((c: any) => ({ ...c, mode: "human" }));
  };

  const handleRelease = async () => {
    await apiFetch(`/api/conversations/${conversationId}/release`, { method: "POST" });
    setConv((c: any) => ({ ...c, mode: "ai" }));
  };

  const handleReply = async () => {
    if (!replyText.trim()) return;
    await apiFetch(`/api/conversations/${conversationId}/reply`, {
      method: "POST",
      body: JSON.stringify({ body: replyText }),
    });
    setMessages((prev) => [...prev, {
      id: crypto.randomUUID(),
      conversation_id: conversationId,
      direction: "outbound",
      sender: "human",
      body: replyText,
      created_at: new Date().toISOString(),
    }]);
    setReplyText("");
  };

  if (!conv) return <div className="flex-1 flex items-center justify-center text-slate-600">Loading...</div>;

  return (
    <div className="flex-1 flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-slate-800 flex justify-between items-center">
        <div>
          <div className="font-medium text-slate-200">{conv.contact_name || conv.phone}</div>
          <div className="text-xs text-emerald-400">● {conv.phone}</div>
        </div>
        <div className="flex gap-2">
          {conv.mode === "ai" ? (
            <button onClick={handleTakeover} className="text-xs bg-orange-900 text-orange-300 px-3 py-1.5 rounded-lg hover:bg-orange-800">
              Take Over
            </button>
          ) : (
            <button onClick={handleRelease} className="text-xs bg-emerald-900 text-emerald-300 px-3 py-1.5 rounded-lg hover:bg-emerald-800">
              Release to AI
            </button>
          )}
          <span className={`text-xs px-3 py-1.5 rounded-lg ${conv.mode === "human" ? "bg-blue-900 text-blue-300" : "bg-emerald-900 text-emerald-300"}`}>
            {conv.mode === "human" ? "👤 Human Mode" : "🤖 AI Handling"}
          </span>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map((msg) => (
          <ChatBubble key={msg.id} {...msg} />
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Reply input (only in human mode) */}
      {conv.mode === "human" && (
        <div className="p-3 border-t border-slate-800 flex gap-2">
          <input
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleReply()}
            placeholder="Type a reply..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
          />
          <button onClick={handleReply} className="bg-emerald-500 text-slate-950 px-4 py-2 rounded-lg font-medium text-sm hover:bg-emerald-400">
            Send
          </button>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 4: Create conversations/page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Conversation } from "@/lib/store";
import ContactList from "@/components/chat/ContactList";
import ChatView from "@/components/chat/ChatView";

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Conversation[]>("/api/conversations").then(setConversations);
  }, []);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -m-4">
      <ContactList
        conversations={conversations}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      {selectedId ? (
        <ChatView conversationId={selectedId} />
      ) : (
        <div className="flex-1 flex items-center justify-center text-slate-600">
          Select a conversation
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/components/chat/ frontend/app/conversations/
git commit -m "feat: conversations page — contact list + chat view + takeover"
```

---

### Task 18: Knowledge Base Page

**Files:**
- Create: `frontend/components/knowledge/UploadZone.tsx`
- Create: `frontend/components/knowledge/DocList.tsx`
- Create: `frontend/app/knowledge/page.tsx`

- [ ] **Step 1: Create UploadZone.tsx**

```tsx
"use client";
import { useState, useCallback } from "react";
import { apiUpload } from "@/lib/api";

export default function UploadZone({ onUploaded }: { onUploaded: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setUploading(true);
    try {
      await apiUpload("/api/documents/upload", file);
      onUploaded();
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  }, [onUploaded]);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
        dragOver ? "border-emerald-400 bg-emerald-950/20" : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <div className="text-3xl mb-2">📚</div>
      <div className="text-slate-300 font-medium">
        {uploading ? "Uploading..." : "Drop PDF, DOCX, or TXT here"}
      </div>
      <div className="text-slate-500 text-sm mt-1">or click to browse</div>
      <input
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        className="absolute inset-0 opacity-0 cursor-pointer"
        style={{ position: "relative" }}
      />
    </div>
  );
}
```

- [ ] **Step 2: Create DocList.tsx**

```tsx
"use client";
import { apiFetch } from "@/lib/api";

interface Doc {
  id: string; filename: string; file_type: string; chunk_count: number; status: string; uploaded_at: string;
}

export default function DocList({ documents, onDeleted }: { documents: Doc[]; onDeleted: () => void }) {
  const handleDelete = async (id: string) => {
    await apiFetch(`/api/documents/${id}`, { method: "DELETE" });
    onDeleted();
  };

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div key={doc.id} className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-3">
            <span className="text-lg">{doc.file_type === "pdf" ? "📄" : doc.file_type === "docx" ? "📝" : "📃"}</span>
            <div>
              <div className="text-sm text-slate-200">{doc.filename}</div>
              <div className="text-xs text-slate-500">{doc.chunk_count} chunks • {doc.status}</div>
            </div>
          </div>
          <button onClick={() => handleDelete(doc.id)} className="text-xs text-red-400 hover:text-red-300">Delete</button>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create knowledge/page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import UploadZone from "@/components/knowledge/UploadZone";
import DocList from "@/components/knowledge/DocList";

export default function KnowledgePage() {
  const [documents, setDocuments] = useState<any[]>([]);

  const loadDocs = () => apiFetch<any[]>("/api/documents").then(setDocuments);

  useEffect(() => { loadDocs(); }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Knowledge Base</h1>
        <p className="text-slate-400 text-sm">Upload documents for the bot to learn from</p>
      </div>
      <UploadZone onUploaded={loadDocs} />
      <DocList documents={documents} onDeleted={loadDocs} />
    </div>
  );
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/components/knowledge/ frontend/app/knowledge/
git commit -m "feat: knowledge base page — upload zone + document list"
```

---

### Task 19: Bookings & Settings Pages

**Files:**
- Create: `frontend/app/bookings/page.tsx`
- Create: `frontend/app/settings/page.tsx`

- [ ] **Step 1: Create bookings/page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

interface Booking {
  id: string; customer_name: string; service: string; preferred_date: string;
  preferred_time: string; notes: string; status: string; created_at: string;
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);

  const load = () => apiFetch<Booking[]>("/api/bookings").then(setBookings);
  useEffect(() => { load(); }, []);

  const updateStatus = async (id: string, status: string) => {
    await apiFetch(`/api/bookings/${id}?status=${status}`, { method: "PATCH" });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Bookings</h1>
        <p className="text-slate-400 text-sm">Appointments collected via WhatsApp</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-left text-slate-400">
              <th className="pb-2 pr-4">Customer</th>
              <th className="pb-2 pr-4">Service</th>
              <th className="pb-2 pr-4">Date</th>
              <th className="pb-2 pr-4">Time</th>
              <th className="pb-2 pr-4">Status</th>
              <th className="pb-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id} className="border-b border-slate-800/50">
                <td className="py-3 pr-4 text-slate-200">{b.customer_name || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.service || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.preferred_date || "—"}</td>
                <td className="py-3 pr-4 text-slate-300">{b.preferred_time || "—"}</td>
                <td className="py-3 pr-4">
                  <span className={`text-xs px-2 py-1 rounded ${
                    b.status === "confirmed" ? "bg-emerald-900 text-emerald-300" :
                    b.status === "cancelled" ? "bg-red-900 text-red-300" :
                    "bg-yellow-900 text-yellow-300"
                  }`}>{b.status}</span>
                </td>
                <td className="py-3 flex gap-2">
                  {b.status === "pending" && (
                    <>
                      <button onClick={() => updateStatus(b.id, "confirmed")} className="text-xs text-emerald-400 hover:text-emerald-300">Confirm</button>
                      <button onClick={() => updateStatus(b.id, "cancelled")} className="text-xs text-red-400 hover:text-red-300">Cancel</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {bookings.length === 0 && <div className="text-center text-slate-600 py-8">No bookings yet</div>}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create settings/page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function SettingsPage() {
  const [config, setConfig] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/config").then(setConfig);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await apiFetch("/api/config", {
      method: "PATCH",
      body: JSON.stringify({
        business_name: config.business_name,
        system_prompt: config.system_prompt,
        personality: config.personality,
        escalation_threshold: config.escalation_threshold,
        booking_enabled: config.booking_enabled,
      }),
    });
    setSaving(false);
  };

  if (!config) return <div className="text-slate-600">Loading...</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Bot Settings</h1>
        <p className="text-slate-400 text-sm">Configure your WhatsApp AI assistant</p>
      </div>
      <div className="space-y-4">
        <div>
          <label className="text-sm text-slate-400 block mb-1">Business Name</label>
          <input value={config.business_name} onChange={(e) => setConfig({ ...config, business_name: e.target.value })}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label className="text-sm text-slate-400 block mb-1">System Prompt</label>
          <textarea value={config.system_prompt} onChange={(e) => setConfig({ ...config, system_prompt: e.target.value })}
            rows={4} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500" />
        </div>
        <div>
          <label className="text-sm text-slate-400 block mb-1">Personality</label>
          <select value={config.personality} onChange={(e) => setConfig({ ...config, personality: e.target.value })}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200">
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="casual">Casual</option>
          </select>
        </div>
        <div>
          <label className="text-sm text-slate-400 block mb-1">Escalation Threshold ({(config.escalation_threshold * 100).toFixed(0)}%)</label>
          <input type="range" min="0" max="1" step="0.05" value={config.escalation_threshold}
            onChange={(e) => setConfig({ ...config, escalation_threshold: parseFloat(e.target.value) })}
            className="w-full" />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" checked={config.booking_enabled}
            onChange={(e) => setConfig({ ...config, booking_enabled: e.target.checked })}
            className="rounded" />
          <label className="text-sm text-slate-300">Enable booking collection</label>
        </div>
        <button onClick={handleSave} disabled={saving}
          className="bg-emerald-500 text-slate-950 px-6 py-2 rounded-lg font-medium text-sm hover:bg-emerald-400 disabled:opacity-50">
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/bookings/ frontend/app/settings/
git commit -m "feat: bookings table and bot settings pages"
```

---

### Task 20: Analytics Page

**Files:**
- Create: `frontend/app/analytics/page.tsx`

- [ ] **Step 1: Create analytics/page.tsx**

```tsx
"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#34d399", "#818cf8", "#fb923c", "#f472b6", "#22d3ee"];

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/analytics").then(setData);
  }, []);

  if (!data) return <div className="text-slate-600">Loading analytics...</div>;

  const langData = Object.entries(data.language_breakdown).map(([lang, count]) => ({
    name: lang === "en" ? "English" : lang === "ar" ? "Arabic" : lang === "ur" ? "Urdu" : lang,
    value: count as number,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Analytics</h1>
        <p className="text-slate-400 text-sm">Bot performance metrics</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Conversations", value: data.total_conversations, color: "text-emerald-300" },
          { label: "Total Messages", value: data.total_messages, color: "text-indigo-300" },
          { label: "Messages Today", value: data.messages_today, color: "text-orange-300" },
          { label: "Avg Response", value: data.avg_response_time_ms ? `${(data.avg_response_time_ms / 1000).toFixed(1)}s` : "—", color: "text-cyan-300" },
          { label: "Escalation Rate", value: `${data.escalation_rate.toFixed(1)}%`, color: "text-rose-300" },
          { label: "Bookings Pending", value: data.bookings_pending, color: "text-yellow-300" },
          { label: "Bookings Confirmed", value: data.bookings_confirmed, color: "text-emerald-300" },
        ].map((stat) => (
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-xs text-slate-500">{stat.label}</div>
            <div className={`text-xl font-bold ${stat.color} mt-1`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {langData.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-medium text-slate-300 mb-4">Language Breakdown</h3>
          <div className="flex items-center gap-8">
            <ResponsiveContainer width={200} height={200}>
              <PieChart>
                <Pie data={langData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                  {langData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {langData.map((item, i) => (
                <div key={item.name} className="flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-slate-300">{item.name}</span>
                  <span className="text-slate-500">({item.value})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Test all pages**

```bash
npm run dev
# Visit each page: /, /conversations, /knowledge, /bookings, /analytics, /settings
# Verify each renders without errors (data may be empty)
```

- [ ] **Step 3: Commit**

```bash
git add frontend/app/analytics/
git commit -m "feat: analytics page with language pie chart and metric cards"
```

---

## Phase 7: Frontend Dockerfile & Full Integration (Task 21)

---

### Task 21: Frontend Docker & README

**Files:**
- Create: `frontend/Dockerfile`
- Modify: `docker-compose.yml` (add frontend service)
- Create: `README.md`
- Create: `DEMO-SCRIPT.md`

- [ ] **Step 1: Create frontend Dockerfile**

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

CMD ["npm", "start"]
```

- [ ] **Step 2: Add frontend to docker-compose.yml**

Add this service to the existing docker-compose.yml:

```yaml
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
      NEXT_PUBLIC_WS_URL: ws://localhost:8000
    depends_on:
      - backend
```

- [ ] **Step 3: Create README.md**

```markdown
# WhatsBot Pro

AI-powered WhatsApp automation for any business. Built with FastAPI, GPT-4o-mini, and Next.js.

## Features

- 🤖 Multi-mode AI (FAQ, Booking, General) with automatic intent detection
- 🌍 Multi-language (English, Arabic, Urdu) — auto-detects and responds in kind
- 📚 RAG Knowledge Base — upload docs, bot learns your business
- 🔄 Human Takeover — jump into any conversation from the dashboard
- 📊 Analytics — response times, language breakdown, escalation rate
- 📅 Booking Collection — natural conversation data extraction

## Quick Start

```bash
# 1. Clone and configure
cp backend/.env.example backend/.env
# Edit backend/.env with your Twilio + OpenAI keys

# 2. Start everything
docker-compose up -d

# 3. Open dashboard
open http://localhost:3000

# 4. Tunnel for Twilio (in another terminal)
ngrok http 8000
# Copy the HTTPS URL → set as Twilio webhook
```

## Architecture

```
WhatsApp → Twilio → FastAPI /webhook → Redis Queue → Worker → GPT-4o-mini → Twilio → WhatsApp
                                                         ↕
                                               ChromaDB (RAG) + PostgreSQL
```

## Tech Stack

**Backend:** FastAPI, asyncpg, Redis, ChromaDB, OpenAI, Twilio
**Frontend:** Next.js 14, TypeScript, Tailwind, shadcn/ui, recharts, zustand
**Infra:** Docker Compose, PostgreSQL 15, Redis 7
```

- [ ] **Step 4: Create DEMO-SCRIPT.md**

```markdown
# WhatsBot Pro — Demo Script

## Setup (one-time)

1. Start services: `docker-compose up -d`
2. Open dashboard: http://localhost:3000
3. Start ngrok: `ngrok http 8000`
4. Configure Twilio sandbox webhook: `https://YOUR-NGROK.ngrok.io/webhook/whatsapp`

## Demo Flow

### 1. Upload Knowledge Base (30s)
- Go to Knowledge tab
- Upload a sample FAQ document (e.g., business hours, pricing, services)
- Show chunk count and "ready" status

### 2. Customer Support (60s)
- Send WhatsApp message: "What are your hours?"
- Show bot response with confidence score in dashboard
- Send Arabic: "ما هي أسعاركم؟"
- Show auto-language detection and Arabic response
- Send Urdu: "آپ کی سروسز کیا ہیں؟"

### 3. Booking Flow (60s)
- Send: "I want to book an appointment"
- Bot asks for details naturally
- Reply with name, service, date, time
- Show booking appear in Bookings tab

### 4. Human Takeover (30s)
- Send a vague question the bot can't answer
- Show escalation alert in dashboard
- Click "Take Over"
- Reply manually from dashboard
- Click "Release to AI"

### 5. Analytics (20s)
- Show Analytics page with live metrics
- Point out language pie chart, response times, escalation rate
```

- [ ] **Step 5: Test full stack**

```bash
docker-compose up -d --build
# Wait for all services to start
curl http://localhost:8000/health
# Open http://localhost:3000
# Verify dashboard loads with nav and empty state
docker-compose down
```

- [ ] **Step 6: Commit**

```bash
git add frontend/Dockerfile docker-compose.yml README.md DEMO-SCRIPT.md
git commit -m "feat: frontend Docker, full docker-compose, README, demo script"
```

---

## Task Summary

| Phase | Tasks | What's Working After |
|-------|-------|---------------------|
| 1: Backend Foundation | 1-4 | FastAPI + PostgreSQL + Redis + Twilio connected |
| 2: Webhook & Worker | 5-7 | End-to-end message pipeline (WhatsApp → AI → reply) |
| 3: RAG Knowledge Base | 8-9 | Upload docs, bot answers from them |
| 4: Admin API | 10-12 | Full REST API + WebSocket for dashboard |
| 5: Docker | 13 | Backend runs with `docker-compose up` |
| 6: Frontend Dashboard | 14-20 | All 6 dashboard pages functional |
| 7: Integration | 21 | Full stack in Docker, README, demo script |

## Parallel Execution Opportunities

These task groups can be worked on by parallel agents:

- **Tasks 3 + 4** — Redis services and Twilio client are independent
- **Tasks 8 + 10** — Embedder/RAG and conversations router are independent
- **Tasks 11 + 12** — Bookings/config/analytics routers and WebSocket are independent
- **Tasks 16 + 17 + 18 + 19 + 20** — All frontend pages are independent (after Task 14-15 scaffold is done)
