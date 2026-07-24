import json
from openai import AsyncOpenAI

from app.config import settings

openai_client: AsyncOpenAI | None = None


def init_openai():
    global openai_client
    if settings.openai_api_key:
        openai_client = AsyncOpenAI(api_key=settings.openai_api_key)


SYSTEM_PROMPT_TEMPLATE = """You are {personality} AI assistant for "{business_name}".

{system_prompt}

INSTRUCTIONS:
- Detect the user's language and ALWAYS respond in the same language (English, Arabic, or Urdu).
- Classify the user's intent as one of: "faq", "booking", "general".
- If booking is requested and booking is enabled, collect: customer_name, service, preferred_date, preferred_time, notes. Ask for missing fields naturally.
- Use the KNOWLEDGE BASE context below to answer FAQ questions. If the answer is not in the knowledge base, say so honestly.
- Rate your confidence from 0.0 to 1.0. Below {escalation_threshold}, flag for human escalation.

KNOWLEDGE BASE:
{rag_context}

RESPOND IN THIS EXACT JSON FORMAT (no markdown, no code fences):
{{"intent": "faq|booking|general", "response": "your reply to the user", "confidence": 0.0-1.0, "language": "en|ar|ur", "booking_data": {{"customer_name": "...", "service": "...", "preferred_date": "...", "preferred_time": "...", "notes": "..."}} }}

The booking_data field is only required when intent is "booking". Include only the fields you've collected so far — omit fields not yet mentioned."""


async def generate_response(
    user_message: str,
    session_messages: list[dict],
    rag_context: str,
    bot_config: dict,
) -> dict:
    if openai_client is None:
        return {
            "intent": "general",
            "response": "AI service is not configured. Please set OPENAI_API_KEY.",
            "confidence": 0.0,
            "language": "en",
        }

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(
        personality=bot_config.get("personality", "friendly"),
        business_name=bot_config.get("business_name", "My Business"),
        system_prompt=bot_config.get("system_prompt", ""),
        escalation_threshold=bot_config.get("escalation_threshold", 0.5),
        rag_context=rag_context if rag_context else "No knowledge base documents uploaded yet.",
    )

    messages = [{"role": "system", "content": system_prompt}]
    messages.extend(session_messages)
    messages.append({"role": "user", "content": user_message})

    completion = await openai_client.chat.completions.create(
        model="gpt-4o-mini",
        messages=messages,
        temperature=0.7,
        max_tokens=500,
    )

    raw = completion.choices[0].message.content.strip()

    try:
        result = json.loads(raw)
    except json.JSONDecodeError:
        result = {
            "intent": "general",
            "response": raw,
            "confidence": 0.5,
            "language": "en",
        }

    result.setdefault("intent", "general")
    result.setdefault("confidence", 0.5)
    result.setdefault("language", "en")
    result.setdefault("response", "I'm not sure how to help with that.")

    return result
