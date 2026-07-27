"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import UploadZone from "@/components/knowledge/UploadZone";
import DocList from "@/components/knowledge/DocList";

export default function KnowledgePage() {
  const [documents, setDocuments] = useState<any[]>([]);

  const loadDocs = () => apiFetch<any[]>("/api/documents").then(setDocuments);

  useEffect(() => { loadDocs(); }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold text-slate-100">Knowledge Base</h1>
        <p className="text-slate-400 text-[17px]">Upload documents for the bot to learn from</p>
      </div>
      <UploadZone onUploaded={loadDocs} />
      <DocList documents={documents} onDeleted={loadDocs} />
    </div>
  );
}
