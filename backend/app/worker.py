import asyncio
import json
import logging
from uuid import UUID

from app.database import get_pool, init_db, close_db
from app.services.queue import init_redis, close_redis, dequeue_message
from app.services.rag_service import init_chroma
from app.services.session import save_message_to_session, get_session_messages
from app.services.ai_engine import generate_response, init_openai
from app.services.twilio_client import send_whatsapp_message, init_twilio

logger = logging.getLogger(__name__)


async def query_knowledge_base(query: str) -> str:
    try:
        from app.services.rag_service import search_documents
        return await search_documents(query)
    except (ImportError, Exception):
        return ""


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

    config_row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
    bot_config = dict(config_row) if config_row else {
        "system_prompt": "You are a helpful assistant.",
        "personality": "friendly",
        "booking_enabled": True,
        "escalation_threshold": 0.5,
        "business_name": "My Business",
    }

    session_messages = await get_session_messages(conversation_id)
    rag_context = await query_knowledge_base(body)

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

    await save_message_to_session(conversation_id, "user", body)
    await save_message_to_session(conversation_id, "assistant", response_text)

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

    await pool.execute(
        "UPDATE conversations SET current_intent = $1, updated_at = NOW() WHERE id = $2",
        intent,
        UUID(conversation_id),
    )

    if confidence < bot_config.get("escalation_threshold", 0.5):
        await pool.execute(
            "UPDATE conversations SET status = 'escalated' WHERE id = $1",
            UUID(conversation_id),
        )

    booking_data = result.get("booking_data")
    if intent == "booking" and booking_data and booking_data.get("customer_name"):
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

    await send_whatsapp_message(contact_phone, response_text)

    await broadcast_message({
        "type": "new_message",
        "conversation_id": conversation_id,
        "direction": "outbound",
        "body": response_text,
        "language": language,
        "confidence": confidence,
    })

    await pool.execute(
        "UPDATE contacts SET language = $1 WHERE id = $2",
        language,
        UUID(message["contact_id"]),
    )


async def worker_loop():
    logger.info("Worker starting...")
    await init_db()
    await init_redis()
    init_twilio()
    init_openai()
    init_chroma()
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
    except asyncio.CancelledError:
        logger.info("Worker shutting down...")
    finally:
        await close_redis()
        await close_db()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(worker_loop())
