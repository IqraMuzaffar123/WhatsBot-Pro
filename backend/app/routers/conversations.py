from uuid import UUID
from fastapi import APIRouter, HTTPException, Query

from app.database import get_pool
from app.models import ReplyRequest
from app.services.twilio_client import send_whatsapp_message

router = APIRouter(prefix="/api/conversations", tags=["conversations"])


@router.get("", response_model=list[dict])
async def list_conversations(
    status: str | None = Query(None),
    limit: int = Query(50, le=100),
    offset: int = Query(0),
):
    """List all conversations with last message preview."""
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
    """Get single conversation with all messages."""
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
    """Switch conversation to human mode."""
    pool = get_pool()
    await pool.execute(
        "UPDATE conversations SET mode = 'human', status = 'active', updated_at = NOW() WHERE id = $1",
        conv_id,
    )
    return {"status": "human mode activated"}


@router.post("/{conv_id}/release")
async def release_conversation(conv_id: UUID):
    """Restore conversation to AI mode."""
    pool = get_pool()
    await pool.execute(
        "UPDATE conversations SET mode = 'ai', updated_at = NOW() WHERE id = $1",
        conv_id,
    )
    return {"status": "ai mode restored"}


@router.post("/{conv_id}/reply")
async def reply_to_conversation(conv_id: UUID, req: ReplyRequest):
    """Send human reply to conversation via WhatsApp."""
    pool = get_pool()
    conv = await pool.fetchrow(
        """SELECT c.*, ct.phone FROM conversations c
           JOIN contacts ct ON c.contact_id = ct.id WHERE c.id = $1""",
        conv_id,
    )
    if not conv:
        raise HTTPException(404, "Conversation not found")

    await pool.execute(
        "INSERT INTO messages (conversation_id, direction, sender, body) VALUES ($1, 'outbound', 'human', $2)",
        conv_id,
        req.body,
    )

    await send_whatsapp_message(conv["phone"], req.body)

    return {"status": "sent"}
