# WhatsBot Pro — Design Specification

**Date:** 2026-07-24
**Project:** WhatsBot Pro — AI-powered WhatsApp automation for any business
**Purpose:** Upwork portfolio project demonstrating production-grade WhatsApp AI chatbot engineering
**Positioning:** Engineering-depth portfolio piece targeting technical clients and CTOs

---

## 1. Product Overview

WhatsBot Pro is a multi-purpose WhatsApp AI chatbot platform with an admin dashboard. It handles three core use cases:

1. **Customer Support** — Answers FAQs from an uploaded knowledge base (RAG), escalates to human when uncertain
2. **Booking Collection** — Collects appointment details (name, date, service, notes) via natural conversation
3. **General-Purpose AI** — Any business can upload their docs and get a WhatsApp-connected AI assistant

The demo runs from localhost using Twilio WhatsApp Sandbox. The admin dashboard uses a chat-centric layout (WhatsApp-like split view with contacts + live chat + human takeover).

---

## 2. Architecture

### Pattern: FastAPI + Background Workers

The webhook instantly ACKs incoming messages and pushes them to a Redis queue. A background worker processes messages asynchronously — no webhook timeout risk, built-in retry logic.

### System Layers

```
EXTERNAL
  WhatsApp User ←→ Twilio API

API LAYER
  FastAPI Server
    ├── POST /webhook    (receive & ACK)
    ├── GET/POST /api/*  (admin dashboard)
    └── WS /ws/live      (real-time feed)

PROCESSING LAYER
  Redis Queue (LPUSH) → Worker (BRPOP) → process → reply

AI & DATA LAYER
  ├── GPT-4o-mini    (conversation AI)
  ├── ChromaDB       (RAG vector store)
  ├── Redis          (session memory)
  └── PostgreSQL     (conversations, users, bookings)
```

### Message Flow (end-to-end)

1. User sends WhatsApp message → Twilio webhook
2. FastAPI `/webhook` validates Twilio signature, ACKs 200 immediately
3. Message pushed to Redis queue (LPUSH)
4. Worker BRPOPs message from queue
5. Worker loads session context from Redis (last N messages)
6. Worker queries ChromaDB for relevant knowledge (RAG)
7. Worker calls GPT-4o-mini with context + knowledge + system prompt
8. Response saved to PostgreSQL + Redis session
9. Worker sends reply via Twilio API → user gets WhatsApp reply

### Cost

- Twilio: ~$0 (sandbox)
- GPT-4o-mini: ~$2-5/mo
- Redis, ChromaDB, PostgreSQL: free (local)
- **Total: ~$2-5/mo**

---

## 3. Core Features

### 3.1 Multi-Mode AI Conversations

The bot detects user intent and routes to the appropriate mode automatically:

- **FAQ Mode** — Answers from knowledge base using RAG. Shows confidence score. Escalates if confidence is below threshold.
- **Booking Mode** — Collects name, date, service, notes via natural conversation. Confirms details before saving. No calendar system — just smart data collection.
- **Escalation Mode** — Low confidence or complex query triggers human takeover flag in dashboard.

### 3.2 Multi-Language Support

Auto-detects message language and responds in kind. No user configuration needed. Supported languages:
- English
- Arabic (العربية)
- Urdu (اردو)

Language detection happens via GPT-4o-mini's system prompt — no separate detection service needed.

### 3.3 Knowledge Base (RAG)

Reuses the DocMind RAG project's chunking and retrieval pipeline:

- Upload PDF, DOCX, or TXT files via dashboard
- Documents are chunked (500 tokens) and embedded using sentence-transformers
- Stored in ChromaDB for semantic search
- On each user message, top-3 relevant chunks are injected into the GPT prompt
- Bot answers grounded in actual business documents

### 3.4 Human Takeover

Admin can jump into any conversation from the dashboard:

1. Bot flags uncertain reply (below confidence threshold)
2. Dashboard shows alert on that conversation
3. Admin clicks "Take Over" — conversation switches to human mode
4. Admin replies directly — messages sent via Twilio to user's WhatsApp
5. Admin clicks "Release" — bot resumes handling

### 3.5 Analytics Dashboard

Visual metrics for portfolio screenshots:
- Messages per day (line chart)
- Average response time
- Language breakdown (pie chart)
- Top queries
- Escalation rate
- Booking conversion count

---

## 4. Data Model

### 4.1 contacts

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| phone | VARCHAR UNIQUE | WhatsApp number |
| name | VARCHAR | Collected from conversation |
| language | VARCHAR | Default 'en', auto-detected |
| is_blocked | BOOLEAN | Default false |
| metadata | JSONB | Flexible extra data |
| created_at | TIMESTAMP | |
| last_message_at | TIMESTAMP | |

### 4.2 conversations

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| contact_id | FK → contacts | |
| status | ENUM | active, escalated, closed |
| mode | ENUM | ai, human |
| current_intent | VARCHAR | faq, booking, general |
| created_at | TIMESTAMP | |
| updated_at | TIMESTAMP | |

### 4.3 messages

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| conversation_id | FK → conversations | |
| direction | ENUM | inbound, outbound |
| sender | ENUM | user, ai, human |
| body | TEXT | Message content |
| language | VARCHAR | Detected language |
| confidence | FLOAT | AI confidence score |
| rag_sources | JSONB | Source chunks used |
| created_at | TIMESTAMP | |

### 4.4 documents

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| filename | VARCHAR | |
| file_type | VARCHAR | pdf, docx, txt |
| chunk_count | INTEGER | |
| status | ENUM | processing, ready, error |
| uploaded_at | TIMESTAMP | |

### 4.5 bookings

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | |
| contact_id | FK → contacts | |
| conversation_id | FK → conversations | |
| customer_name | VARCHAR | |
| service | VARCHAR | |
| preferred_date | VARCHAR | Natural language date |
| preferred_time | VARCHAR | Natural language time |
| notes | TEXT | |
| status | ENUM | pending, confirmed, cancelled |
| created_at | TIMESTAMP | |

### 4.6 bot_config

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | Singleton — one row |
| business_name | VARCHAR | |
| system_prompt | TEXT | Custom AI personality |
| personality | VARCHAR | e.g. friendly, professional |
| languages | JSONB | ['en', 'ar', 'ur'] |
| escalation_threshold | FLOAT | Confidence cutoff |
| booking_enabled | BOOLEAN | |
| updated_at | TIMESTAMP | |

### Relationships

- contact 1 ←→ N conversations
- conversation 1 ←→ N messages
- contact 1 ←→ N bookings
- conversation 1 ←→ 0..N bookings
- bot_config — singleton (one row)

---

## 5. API Endpoints

### Webhook (Twilio)

| Method | Path | Description |
|--------|------|-------------|
| POST | /webhook/whatsapp | Receive incoming message, validate, ACK, queue |
| POST | /webhook/status | Delivery status callbacks from Twilio |

### Conversations

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/conversations | List all (filters, pagination) |
| GET | /api/conversations/:id | Single conversation with messages |
| POST | /api/conversations/:id/takeover | Switch to human mode |
| POST | /api/conversations/:id/release | Release back to AI |
| POST | /api/conversations/:id/reply | Send human reply via Twilio |

### Knowledge Base

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/documents/upload | Upload PDF/DOCX/TXT, chunk & embed |
| GET | /api/documents | List uploaded documents |
| DELETE | /api/documents/:id | Remove document + vectors |

### Bookings

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/bookings | List bookings (filter by status) |
| PATCH | /api/bookings/:id | Confirm or cancel booking |

### Bot Config & Analytics

| Method | Path | Description |
|--------|------|-------------|
| GET | /api/config | Get bot settings |
| PATCH | /api/config | Update bot settings |
| GET | /api/analytics | Dashboard stats |

### WebSocket

| Method | Path | Description |
|--------|------|-------------|
| WS | /ws/live | Real-time message feed for dashboard |

---

## 6. Tech Stack

### Backend
- **FastAPI** — API server + webhook handler
- **Uvicorn** — ASGI server
- **asyncio** — background worker process
- **Pydantic** — request/response models
- **pydantic-settings** — environment config
- **httpx** — async HTTP client
- **openai** — GPT-4o-mini SDK
- **chromadb** — vector store (in-process, no separate container)
- **sentence-transformers** — document embeddings
- **redis[asyncio]** — message queue + session memory
- **asyncpg** — PostgreSQL async driver
- **PyPDF2 + python-docx** — document parsing
- **twilio** — WhatsApp SDK

### Frontend
- **Next.js 14** — App Router
- **React 18** — UI framework
- **TypeScript** — type safety
- **Tailwind CSS** — styling
- **shadcn/ui** — component library
- **recharts** — analytics charts
- **lucide-react** — icons
- **zustand** — state management

### Infrastructure
- **PostgreSQL 15** — persistent storage
- **Redis 7** — message queue + sessions
- **ChromaDB** — vector store (in-process)
- **Docker Compose** — 5 services (frontend, backend, worker, postgres, redis)
- **ngrok** — tunnel for Twilio webhooks during dev/demo

### External APIs
- **Twilio** — WhatsApp sandbox (free trial)
- **OpenAI** — GPT-4o-mini ($0.15/$0.60 per MTok)

---

## 7. Project Structure

```
whatsbot-pro/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app + lifespan
│   │   ├── config.py            # pydantic-settings env
│   │   ├── database.py          # asyncpg connection pool
│   │   ├── models.py            # Pydantic schemas
│   │   ├── worker.py            # Background message processor
│   │   ├── routers/
│   │   │   ├── webhook.py       # Twilio webhook receiver
│   │   │   ├── conversations.py # Chat CRUD + takeover
│   │   │   ├── documents.py     # Knowledge base upload
│   │   │   ├── bookings.py      # Booking management
│   │   │   ├── config.py        # Bot settings
│   │   │   └── analytics.py     # Dashboard stats
│   │   └── services/
│   │       ├── twilio_client.py # Send/receive WhatsApp
│   │       ├── ai_engine.py     # GPT-4o-mini + intent routing
│   │       ├── rag_service.py   # ChromaDB retrieval
│   │       ├── embedder.py      # Document chunking + embedding
│   │       ├── session.py       # Redis session management
│   │       ├── queue.py         # Redis queue push/pop
│   │       └── booking_handler.py # Booking data extraction
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── app/
│   │   ├── layout.tsx           # Root layout + top nav
│   │   ├── page.tsx             # Dashboard home
│   │   ├── conversations/page.tsx # Chat split view
│   │   ├── knowledge/page.tsx   # Upload & manage docs
│   │   ├── bookings/page.tsx    # Booking list
│   │   ├── analytics/page.tsx   # Charts & metrics
│   │   └── settings/page.tsx    # Bot config
│   ├── components/
│   │   ├── chat/                # ChatBubble, ContactList, ChatInput
│   │   ├── dashboard/           # StatsCards, LiveFeed
│   │   ├── knowledge/           # UploadZone, DocList
│   │   └── ui/                  # shadcn/ui components
│   ├── lib/
│   │   ├── api.ts               # API client
│   │   ├── store.ts             # Zustand state
│   │   └── websocket.ts         # WS live feed hook
│   ├── package.json
│   ├── Dockerfile
│   └── .env.example
├── docker-compose.yml           # 5 services
├── README.md
└── DEMO-SCRIPT.md
```

---

## 8. Dashboard UI

**Layout:** Chat-centric (Layout B) — top navigation bar with WhatsApp-like split view as the primary interface.

**Navigation:** Top bar with tabs: Chats, Knowledge, Bookings, Analytics, Settings

**Pages:**

1. **Dashboard (home)** — Stats cards (active chats, messages today, avg response time) + live message feed
2. **Conversations** — Contact list (left) + chat view (right) with message bubbles, "Take Over" button, human reply input
3. **Knowledge Base** — Upload zone (drag-and-drop) + document list with status and chunk count
4. **Bookings** — Table of collected bookings with status (pending/confirmed/cancelled)
5. **Analytics** — recharts: messages/day line chart, language pie chart, top queries, escalation rate
6. **Settings** — Bot config form: business name, system prompt, personality, languages, escalation threshold

**Design system:** Dark theme (slate-950 background), gradient accents (emerald, cyan, indigo), consistent with DocMind RAG and LeadFlow AI projects.

---

## 9. Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| WhatsApp API | Twilio Sandbox | Zero cost, instant setup, demo from localhost |
| LLM | GPT-4o-mini | Cheapest ($0.15/$0.60/MTok), sufficient for support/booking |
| Architecture | FastAPI + async worker | Production-ready, no webhook timeout, retry logic |
| Vector store | ChromaDB (in-process) | No separate container, reuses DocMind RAG pattern |
| Session memory | Redis (last N messages) | Fast, simple, proven pattern |
| Knowledge base | RAG (chunk + embed + retrieve) | Reuses DocMind RAG pipeline |
| Booking system | Conversation flow only | No calendar UI — bot collects data, admin reviews |
| Language detection | GPT system prompt | No separate service, LLM handles it naturally |
| Dashboard layout | Chat-centric (top nav) | WhatsApp-like feel, most impressive for demo |
| State management | Zustand | Lightweight, no boilerplate vs Redux |

---

## 10. Non-Goals (Out of Scope)

- Google Calendar integration
- Multi-tenant / multi-business support
- User authentication for the admin dashboard (single-user demo)
- Payment processing
- Media message handling (images, audio, video)
- Deployment to cloud (runs on localhost for demo)
- Meta Cloud API direct integration (Twilio only)
