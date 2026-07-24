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
