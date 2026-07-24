import pytest
import json
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_enqueue_message():
    from app.services.queue import enqueue_message

    mock_redis = AsyncMock()
    with patch("app.services.queue.redis_client", mock_redis):
        await enqueue_message({"phone": "+923001234567", "body": "hello"})
        mock_redis.lpush.assert_called_once()
        call_args = mock_redis.lpush.call_args
        assert call_args[0][0] == "whatsbot:messages"
        payload = json.loads(call_args[0][1])
        assert payload["phone"] == "+923001234567"


@pytest.mark.asyncio
async def test_dequeue_message():
    from app.services.queue import dequeue_message

    mock_redis = AsyncMock()
    msg = json.dumps({"phone": "+923001234567", "body": "hello"})
    mock_redis.brpop.return_value = ("whatsbot:messages", msg)
    with patch("app.services.queue.redis_client", mock_redis):
        result = await dequeue_message()
        assert result["phone"] == "+923001234567"
        assert result["body"] == "hello"
