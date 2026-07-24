import pytest
import json
from unittest.mock import AsyncMock, patch


@pytest.mark.asyncio
async def test_save_and_get_session():
    from app.services.session import save_message_to_session, get_session_messages

    mock_redis = AsyncMock()
    mock_redis.lrange.return_value = [
        json.dumps({"role": "user", "content": "hello"}),
        json.dumps({"role": "assistant", "content": "hi there"}),
    ]

    with patch("app.services.session.get_redis", return_value=mock_redis):
        await save_message_to_session("conv-123", "user", "hello")
        mock_redis.rpush.assert_called_once()

        messages = await get_session_messages("conv-123")
        assert len(messages) == 2
        assert messages[0]["role"] == "user"
