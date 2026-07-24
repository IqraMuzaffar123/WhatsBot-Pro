import chromadb
from sentence_transformers import SentenceTransformer

CHROMA_DIR = "./chroma_data"
collection = None
embedder = None


def init_chroma():
    global collection, embedder
    client = chromadb.PersistentClient(path=CHROMA_DIR)
    collection = client.get_or_create_collection(
        name="knowledge_base",
        metadata={"hnsw:space": "cosine"},
    )
    embedder = SentenceTransformer("all-MiniLM-L6-v2")


def add_chunks(document_id: str, chunks: list[str]):
    if collection is None or embedder is None:
        raise RuntimeError("ChromaDB not initialized")

    ids = [f"{document_id}_chunk_{i}" for i in range(len(chunks))]
    embeddings = embedder.encode(chunks).tolist()
    collection.add(
        ids=ids,
        embeddings=embeddings,
        documents=chunks,
        metadatas=[{"document_id": document_id} for _ in chunks],
    )


def remove_document_chunks(document_id: str):
    if collection is None:
        return
    results = collection.get(where={"document_id": document_id})
    if results["ids"]:
        collection.delete(ids=results["ids"])


def search_documents_sync(query: str, n_results: int = 3) -> list[str]:
    if collection is None or embedder is None:
        return []

    if collection.count() == 0:
        return []

    query_embedding = embedder.encode([query]).tolist()
    results = collection.query(
        query_embeddings=query_embedding,
        n_results=min(n_results, collection.count()),
    )

    return results["documents"][0] if results["documents"] else []


async def search_documents(query: str, n_results: int = 3) -> str:
    import asyncio
    chunks = await asyncio.to_thread(search_documents_sync, query, n_results)
    return "\n\n".join(chunks) if chunks else ""
