from __future__ import annotations
from datetime import datetime
from uuid import UUID
from pydantic import BaseModel


class Contact(BaseModel):
    id: UUID
    phone: str
    name: str | None = None
    language: str = "en"
    is_blocked: bool = False
    metadata: dict = {}
    created_at: datetime
    last_message_at: datetime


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


class Document(BaseModel):
    id: UUID
    filename: str
    file_type: str
    chunk_count: int = 0
    status: str = "processing"
    uploaded_at: datetime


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


ConversationDetail.model_rebuild()
