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

    contact = await get_or_create_contact(from_number)
    conversation = await get_or_create_conversation(contact["id"])
    await save_inbound_message(conversation["id"], body)

    if conversation["mode"] == "human":
        return PlainTextResponse(
            '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
            media_type="application/xml",
        )

    await enqueue_message({
        "contact_id": str(contact["id"]),
        "contact_phone": from_number,
        "conversation_id": str(conversation["id"]),
        "body": body,
        "message_sid": message_sid,
    })

    return PlainTextResponse(
        '<?xml version="1.0" encoding="UTF-8"?><Response></Response>',
        media_type="application/xml",
    )


@router.post("/status")
async def status_callback(request: Request):
    return PlainTextResponse("ok")
