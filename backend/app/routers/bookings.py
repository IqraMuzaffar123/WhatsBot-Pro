from uuid import UUID
from fastapi import APIRouter, HTTPException, Query

from app.database import get_pool
from app.models import Booking

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


@router.get("", response_model=list[Booking])
async def list_bookings(status: str | None = Query(None)):
    pool = get_pool()
    if status:
        rows = await pool.fetch(
            "SELECT * FROM bookings WHERE status = $1 ORDER BY created_at DESC", status
        )
    else:
        rows = await pool.fetch("SELECT * FROM bookings ORDER BY created_at DESC")
    return [dict(r) for r in rows]


@router.patch("/{booking_id}", response_model=Booking)
async def update_booking(booking_id: UUID, status: str = Query(...)):
    if status not in ("pending", "confirmed", "cancelled"):
        raise HTTPException(400, "Status must be: pending, confirmed, or cancelled")
    pool = get_pool()
    row = await pool.fetchrow(
        "UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *", status, booking_id
    )
    if not row:
        raise HTTPException(404, "Booking not found")
    return dict(row)
