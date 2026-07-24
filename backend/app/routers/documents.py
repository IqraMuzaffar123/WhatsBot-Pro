from uuid import UUID
from fastapi import APIRouter, UploadFile, File, HTTPException

from app.database import get_pool
from app.models import Document
from app.services.embedder import parse_file_content, chunk_text
from app.services.rag_service import add_chunks, remove_document_chunks

router = APIRouter(prefix="/api/documents", tags=["documents"])

ALLOWED_TYPES = {"pdf", "docx", "txt"}


@router.post("/upload", response_model=Document)
async def upload_document(file: UploadFile = File(...)):
    ext = file.filename.rsplit(".", 1)[-1].lower() if file.filename else ""
    if ext not in ALLOWED_TYPES:
        raise HTTPException(400, f"Unsupported file type: {ext}. Allowed: {ALLOWED_TYPES}")

    content_bytes = await file.read()
    pool = get_pool()

    row = await pool.fetchrow(
        "INSERT INTO documents (filename, file_type, status) VALUES ($1, $2, 'processing') RETURNING *",
        file.filename,
        ext,
    )
    doc_id = str(row["id"])

    try:
        text = parse_file_content(content_bytes, file.filename)
        chunks = chunk_text(text)

        import asyncio
        await asyncio.to_thread(add_chunks, doc_id, chunks)

        await pool.execute(
            "UPDATE documents SET status = 'ready', chunk_count = $1 WHERE id = $2",
            len(chunks),
            row["id"],
        )
        row = await pool.fetchrow("SELECT * FROM documents WHERE id = $1", row["id"])
    except Exception as e:
        await pool.execute(
            "UPDATE documents SET status = 'error' WHERE id = $1", row["id"]
        )
        raise HTTPException(500, f"Failed to process document: {str(e)}")

    return dict(row)


@router.get("", response_model=list[Document])
async def list_documents():
    pool = get_pool()
    rows = await pool.fetch("SELECT * FROM documents ORDER BY uploaded_at DESC")
    return [dict(r) for r in rows]


@router.delete("/{doc_id}")
async def delete_document(doc_id: UUID):
    pool = get_pool()
    row = await pool.fetchrow("SELECT * FROM documents WHERE id = $1", doc_id)
    if not row:
        raise HTTPException(404, "Document not found")

    import asyncio
    await asyncio.to_thread(remove_document_chunks, str(doc_id))
    await pool.execute("DELETE FROM documents WHERE id = $1", doc_id)
    return {"status": "deleted"}
