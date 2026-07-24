"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Conversation } from "@/lib/store";
import ContactList from "@/components/chat/ContactList";
import ChatView from "@/components/chat/ChatView";

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Conversation[]>("/api/conversations").then(setConversations);
  }, []);

  return (
    <div className="flex h-[calc(100vh-3.5rem)] -m-4">
      <ContactList
        conversations={conversations}
        selectedId={selectedId}
        onSelect={setSelectedId}
      />
      {selectedId ? (
        <ChatView conversationId={selectedId} />
      ) : (
        <div className="flex-1 flex items-center justify-center text-slate-600">
          Select a conversation
        </div>
      )}
    </div>
  );
}
