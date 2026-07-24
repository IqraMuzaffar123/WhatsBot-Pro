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
