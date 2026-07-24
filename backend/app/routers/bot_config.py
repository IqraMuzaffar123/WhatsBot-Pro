from fastapi import APIRouter

from app.database import get_pool
from app.models import BotConfig, BotConfigUpdate

router = APIRouter(prefix="/api/config", tags=["config"])


@router.get("", response_model=BotConfig)
async def get_config():
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
    return dict(row)


@router.patch("", response_model=BotConfig)
async def update_config(update: BotConfigUpdate):
    pool = get_pool()
    fields = update.model_dump(exclude_none=True)
    if not fields:
        row = await pool.fetchrow("SELECT * FROM bot_config LIMIT 1")
        return dict(row)

    set_clauses = []
    params = []
    for i, (key, value) in enumerate(fields.items(), 1):
        if key == "languages":
            import json
            set_clauses.append(f"{key} = ${i}::jsonb")
            params.append(json.dumps(value))
        else:
            set_clauses.append(f"{key} = ${i}")
            params.append(value)

    set_clauses.append("updated_at = NOW()")
    query = f"UPDATE bot_config SET {', '.join(set_clauses)} RETURNING *"
    row = await pool.fetchrow(query, *params)
    return dict(row)
