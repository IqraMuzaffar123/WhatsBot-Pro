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
