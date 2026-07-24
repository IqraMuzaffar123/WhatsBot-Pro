import pytest
from unittest.mock import AsyncMock, patch, MagicMock


@pytest.mark.asyncio
async def test_send_whatsapp_message():
    from app.services.twilio_client import send_whatsapp_message

    mock_client = MagicMock()
    mock_create = MagicMock()
    mock_create.sid = "SM123"
    mock_client.messages.create.return_value = mock_create

    with patch("app.services.twilio_client.twilio_client", mock_client):
        sid = await send_whatsapp_message("+923001234567", "Hello from bot!")
        assert sid == "SM123"
        mock_client.messages.create.assert_called_once_with(
            body="Hello from bot!",
            from_="whatsapp:+14155238886",
            to="whatsapp:+923001234567",
        )


def test_validate_twilio_signature():
    from app.services.twilio_client import validate_twilio_request
    assert validate_twilio_request is not None
