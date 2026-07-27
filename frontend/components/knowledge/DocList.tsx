"use client";
import { apiFetch } from "@/lib/api";

interface Doc {
  id: string; filename: string; file_type: string; chunk_count: number; status: string; uploaded_at: string;
}

export default function DocList({ documents, onDeleted }: { documents: Doc[]; onDeleted: () => void }) {
  const handleDelete = async (id: string) => {
    await apiFetch(`/api/documents/${id}`, { method: "DELETE" });
    onDeleted();
  };

  return (
    <div className="space-y-2">
      {documents.map((doc) => (
        <div key={doc.id} className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-3">
            <span className="text-lg">{doc.file_type === "pdf" ? "📄" : doc.file_type === "docx" ? "📝" : "📃"}</span>
            <div>
              <div className="text-[16px] text-slate-200">{doc.filename}</div>
              <div className="text-[13px] text-slate-500">{doc.chunk_count} chunks • {doc.status}</div>
            </div>
          </div>
          <button onClick={() => handleDelete(doc.id)} className="text-[13px] text-red-400 hover:text-red-300">Delete</button>
        </div>
      ))}
    </div>
  );
}
