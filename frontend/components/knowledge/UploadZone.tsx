"use client";
import { useState, useCallback } from "react";
import { apiUpload } from "@/lib/api";

export default function UploadZone({ onUploaded }: { onUploaded: () => void }) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setUploading(true);
    try {
      await apiUpload("/api/documents/upload", file);
      onUploaded();
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  }, [onUploaded]);

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
      className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors relative ${
        dragOver ? "border-emerald-400 bg-emerald-950/20" : "border-slate-700 hover:border-slate-600"
      }`}
    >
      <div className="text-3xl mb-2">📚</div>
      <div className="text-slate-300 font-medium">
        {uploading ? "Uploading..." : "Drop PDF, DOCX, or TXT here"}
      </div>
      <div className="text-slate-500 text-[17px] mt-1">or click to browse</div>
      <input
        type="file"
        accept=".pdf,.docx,.txt"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
        className="absolute inset-0 opacity-0 cursor-pointer"
      />
    </div>
  );
}
