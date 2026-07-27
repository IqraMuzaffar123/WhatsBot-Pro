"use client";
import { Conversation } from "@/lib/store";

export default function ContactList({
  conversations,
  selectedId,
  onSelect,
}: {
  conversations: Conversation[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="w-72 border-r border-slate-800 flex flex-col h-full">
      <div className="p-3">
        <input
          placeholder="🔍 Search contacts..."
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-[16px] text-slate-300 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
      </div>
      <div className="overflow-y-auto flex-1">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={`p-3 cursor-pointer border-l-[3px] ${
              selectedId === conv.id
                ? "bg-slate-800 border-l-emerald-400"
                : "border-l-transparent hover:bg-slate-900"
            }`}
          >
            <div className="flex justify-between items-start">
              <div className="text-[16px] font-medium text-slate-200">
                {conv.contact_name || conv.phone || "Unknown"}
              </div>
              {conv.status === "escalated" && (
                <span className="text-[13px] bg-red-900 text-red-300 px-2 py-0.5 rounded">
                  !
                </span>
              )}
            </div>
            <div className="text-[13px] text-slate-500 mt-1 truncate">
              {conv.last_message}
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span
                className={`text-[13px] ${
                  conv.mode === "human" ? "text-blue-400" : "text-emerald-400"
                }`}
              >
                {conv.mode === "human" ? "👤 Human" : "🤖 AI"}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
