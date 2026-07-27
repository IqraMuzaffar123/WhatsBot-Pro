# WhatsBot Pro — What Needs to Be Done Next

## Current State (2026-07-26)

### Done

**Backend — fully implemented**
- FastAPI application with async startup/shutdown lifecycle (`main.py`)
- PostgreSQL schema with 5 tables: `contacts`, `conversations`, `messages`, `documents`, `bookings`, `bot_config` — with indexes and constraints (`db/init.sql`)
- Redis queue: `enqueue_message` / `dequeue_message` using BLPOP (`services/queue.py`)
- Async worker process: reads queue, calls AI, writes response to DB, sends via Twilio (`app/worker.py`)
- GPT-4o-mini AI engine: structured JSON output with `intent`, `response`, `confidence`, `language`, `booking_data` fields (`services/ai_engine.py`)
- Multi-language detection and response: English, Arabic, Urdu — auto-detected in every reply
- RAG knowledge base: ChromaDB (persistent) + `all-MiniLM-L6-v2` sentence embeddings (`services/rag_service.py`)
- Document ingestion: PDF, DOCX, TXT parsing with sentence-based chunking at 500 tokens (`services/embedder.py`)
- Conversation session memory: last 20 messages stored in Redis with 24-hour TTL (`services/session.py`)
- Twilio webhook: receives inbound WhatsApp messages, auto-creates contacts and conversations (`routers/webhook.py`)
- Twilio send: outbound WhatsApp via Twilio REST API (`services/twilio_client.py`)
- Twilio signature validation (skipped in development mode)
- Human takeover: `POST /api/conversations/{id}/takeover` and `/release` endpoints
- Human reply: `POST /api/conversations/{id}/reply` sends message via Twilio and logs it
- Booking extraction: auto-saves booking to DB when AI detects name + date/time in intent
- Booking management: list and update booking status (pending / confirmed / cancelled)
- Bot config: single-row config table with business name, system prompt, personality, escalation threshold, languages, booking toggle
- Analytics endpoint: total conversations, active conversations, messages today, avg response time (ms), escalation rate, language breakdown, bookings pending/confirmed
- WebSocket live feed: `ws://localhost:8000/ws/live` broadcasts new messages to connected clients
- Status callback endpoint: `POST /webhook/status` (Twilio delivery receipts — logs only)
- Unit tests: 3 test files covering queue, session, and Twilio client with mocks (`backend/tests/`)
- Docker Compose: postgres:15, redis:7-alpine, backend, worker, and frontend all defined with volumes and env wiring (`docker-compose.yml`)

**Frontend — fully implemented**
- Next.js 14 app router, TypeScript, Tailwind dark theme (slate-950 base)
- Navigation bar with links to all 6 sections
- Dashboard (`/`): 4 stat cards (Active Chats, Messages Today, Avg Response, Escalation Rate) + live WebSocket feed
- Conversations (`/conversations`): contact list sidebar + chat view with message bubbles; takeover and release buttons
- Knowledge Base (`/knowledge`): drag-and-drop upload zone (PDF/DOCX/TXT), document list with chunk count and status, delete button
- Bookings (`/bookings`): table of all bookings with confirm/cancel actions
- Analytics (`/analytics`): 7 metric cards + language breakdown pie chart (recharts)
- Settings (`/settings`): business name, system prompt, personality selector, escalation threshold slider, booking toggle — all saved via PATCH `/api/config`
- `apiFetch` utility with base URL from `NEXT_PUBLIC_API_URL` env var
- Zustand store for conversation state (`lib/store.ts`)
- WebSocket client wrapper (`lib/websocket.ts`)

---

### Not Done — Must Do Before Demo

- **No `.env` file exists** — `backend/.env` is missing; the app will not start without `OPENAI_API_KEY`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`. The `.env.example` referenced in README does not exist in the repo either.
- **No end-to-end test** — there are unit tests for queue, session, and Twilio client, but no integration test that runs an actual webhook → worker → response cycle.
- **No demo data seed script** — the DB starts empty. A first-time demo requires manually sending a WhatsApp message via Twilio sandbox, which needs ngrok running. A seed script with fake conversations and bookings would make local demos self-contained.
- **No sample knowledge base document** — the DEMO-SCRIPT.md says "Upload a sample FAQ document" but no sample file is included in the repo.
- **Worker is a separate process** — `docker-compose up -d` starts the worker container, but the README does not clearly explain that both `backend` and `worker` containers must be running for messages to be processed.
- **Twilio sandbox setup** — the demo requires a Twilio account, sandbox join code ("join ..."), and ngrok running. This is a real barrier for a recruiter or interviewer trying to run the demo themselves.
- **ChatView human reply UI** — the `ChatView` component exists but the "Reply" input box for human takeover mode needs to be verified to work end-to-end with the `/reply` endpoint.

---

### Nice to Have

- Sample `.env.example` file committed to the repo
- Seed script (`scripts/seed_demo_data.py`) that populates fake conversations, messages, bookings
- Sample `docs/sample-faq.txt` for knowledge base demo
- One-command setup script (`make demo` or `scripts/setup.sh`) that starts Docker, runs migrations, seeds data, and prints next steps
- `CONTRIBUTING.md` explaining project structure for new developers
- Frontend mobile responsiveness — current layout is desktop-only
- Toast notifications on booking status change and document upload completion
- Confidence score badge displayed in the chat view per message
- Pagination or infinite scroll on the conversations list (currently hardcoded limit 50)
- Dark/light mode toggle (currently hardcoded dark)

---

### Known Issues

- **Analytics `escalation_rate` division-by-zero risk** — the query `escalated / total_conversations * 100` is guarded with a conditional in Python, but if both values are `0` on a fresh install, the dashboard shows `0.0%` which is correct but the analytics cards render before data loads, causing a brief empty state.
- **Twilio validation is disabled in development** — `validate_twilio_request` returns `True` unconditionally when `APP_ENV=development`. The webhook endpoint does not actually call the validator — it is imported but never invoked. The webhook is publicly accessible without any auth in dev mode.
- **No Twilio signature check called** — `validate_twilio_request` is imported in `routers/webhook.py` but never called. Any HTTP POST to `/webhook/whatsapp` will be processed without signature verification even in production if `APP_ENV` is not set to `production`.
- **ChromaDB runs in the worker container only** — both the `backend` API and `worker` containers mount the same `chroma_data` volume. If documents are uploaded via the API and the worker reads ChromaDB simultaneously, there could be write conflicts with the persistent ChromaDB client.
- **Session memory uses `role: "user"` / `role: "assistant"`** but the worker saves the AI response using `sender: "ai"` in PostgreSQL. The two representations are separate and consistent within their own systems, but the session only stores the last 20 turns and is lost after 24 hours or a Redis restart.
- **Booking deduplication is missing** — if the same conversation sends a booking message twice (e.g., the user repeats their details), two booking rows will be inserted into the `bookings` table with the same data.
- **Worker does not initialize ChromaDB** — `app/worker.py` calls `init_db`, `init_redis`, `init_twilio`, and `init_openai` but does NOT call `init_chroma()`. The `query_knowledge_base` call in `process_message` will silently return an empty string for every message processed by the worker until this is fixed.
