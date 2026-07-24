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
    await redis.expire(key, 86400)


async def get_session_messages(conversation_id: str) -> list[dict]:
    redis = get_redis()
    key = f"{SESSION_PREFIX}{conversation_id}"
    raw = await redis.lrange(key, 0, -1)
    return [json.loads(m) for m in raw]


async def clear_session(conversation_id: str):
    redis = get_redis()
    await redis.delete(f"{SESSION_PREFIX}{conversation_id}")
