"use client";
import { useEffect, useState } from "react";
import { createWebSocket } from "@/lib/websocket";

interface FeedItem {
  direction: string;
  body: string;
  conversation_id: string;
  language?: string;
  timestamp?: string;
}

export default function LiveFeed() {
  const [items, setItems] = useState<FeedItem[]>([]);

  useEffect(() => {
    const ws = createWebSocket((data) => {
      if (data.type === "new_message") {
        setItems((prev) => [data, ...prev].slice(0, 50));
      }
    });
    return () => ws?.close();
  }, []);

  return (
    <div className="bg-slate-900 rounded-xl p-4 border border-slate-800">
      <div className="text-[16px] text-slate-400 mb-3 flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
        Live Message Feed
      </div>
      <div className="space-y-2 max-h-80 overflow-y-auto">
        {items.length === 0 && (
          <div className="text-slate-600 text-[16px]">Waiting for messages...</div>
        )}
        {items.map((item, i) => (
          <div key={i} className="text-[16px]">
            <span className={item.direction === "inbound" ? "text-emerald-400" : "text-blue-400"}>
              {item.direction === "inbound" ? "IN" : "OUT"}
            </span>{" "}
            <span className="text-slate-300">{item.body.slice(0, 80)}{item.body.length > 80 ? "..." : ""}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
