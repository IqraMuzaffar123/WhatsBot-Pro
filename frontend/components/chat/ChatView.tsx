"use client";
import { useState, useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";
import { Message } from "@/lib/store";
import ChatBubble from "./ChatBubble";

export default function ChatView({ conversationId }: { conversationId: string }) {
  const [conv, setConv] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [replyText, setReplyText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch(`/api/conversations/${conversationId}`).then((data: any) => {
      setConv(data);
      setMessages(data.messages || []);
    });
  }, [conversationId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleTakeover = async () => {
    await apiFetch(`/api/conversations/${conversationId}/takeover`, {
      method: "POST",
    });
    setConv((c: any) => ({ ...c, mode: "human" }));
  };

  const handleRelease = async () => {
    await apiFetch(`/api/conversations/${conversationId}/release`, {
      method: "POST",
    });
    setConv((c: any) => ({ ...c, mode: "ai" }));
  };

  const handleReply = async () => {
    if (!replyText.trim()) return;
    await apiFetch(`/api/conversations/${conversationId}/reply`, {
      method: "POST",
      body: JSON.stringify({ body: replyText }),
    });
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        conversation_id: conversationId,
        direction: "outbound",
        sender: "human",
        body: replyText,
        created_at: new Date().toISOString(),
      },
    ]);
    setReplyText("");
  };

  if (!conv)
    return (
      <div className="flex-1 flex items-center justify-center text-slate-600">
        Loading...
      </div>
    );

  return (
    <div className="flex-1 flex flex-col h-full">
      <div className="p-3 border-b border-slate-800 flex justify-between items-center">
        <div>
          <div className="font-medium text-slate-200">
            {conv.contact_name || conv.phone}
          </div>
          <div className="text-[13px] text-emerald-400">● {conv.phone}</div>
        </div>
        <div className="flex gap-2">
          {conv.mode === "ai" ? (
            <button
              onClick={handleTakeover}
              className="text-[15px] bg-orange-900 text-orange-300 px-3 py-1.5 rounded-lg hover:bg-orange-800"
            >
              Take Over
            </button>
          ) : (
            <button
              onClick={handleRelease}
              className="text-[15px] bg-emerald-900 text-emerald-300 px-3 py-1.5 rounded-lg hover:bg-emerald-800"
            >
              Release to AI
            </button>
          )}
          <span
            className={`text-[13px] px-3 py-1.5 rounded-lg ${
              conv.mode === "human"
                ? "bg-blue-900 text-blue-300"
                : "bg-emerald-900 text-emerald-300"
            }`}
          >
            {conv.mode === "human" ? "👤 Human Mode" : "🤖 AI Handling"}
          </span>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {messages.map((msg) => (
          <ChatBubble key={msg.id} {...msg} />
        ))}
        <div ref={bottomRef} />
      </div>
      {conv.mode === "human" && (
        <div className="p-3 border-t border-slate-800 flex gap-2">
          <input
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleReply()}
            placeholder="Type a reply..."
            className="flex-1 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-[16px] text-slate-200 focus:outline-none focus:border-emerald-500"
          />
          <button
            onClick={handleReply}
            className="bg-emerald-500 text-slate-950 px-4 py-2 rounded-lg font-medium text-[15px] hover:bg-emerald-400"
          >
            Send
          </button>
        </div>
      )}
    </div>
  );
}
