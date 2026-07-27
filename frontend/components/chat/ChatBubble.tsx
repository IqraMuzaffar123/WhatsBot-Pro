export default function ChatBubble({
  body,
  sender,
  direction,
  confidence,
  created_at,
}: {
  body: string;
  sender: string;
  direction: string;
  confidence?: number;
  created_at: string;
}) {
  const isInbound = direction === "inbound";
  return (
    <div className={`flex ${isInbound ? "justify-start" : "justify-end"} mb-3`}>
      <div
        className={`max-w-[70%] rounded-2xl px-4 py-2 ${
          isInbound
            ? "bg-slate-800 rounded-bl-sm text-slate-100"
            : "bg-emerald-900 rounded-br-sm text-emerald-50"
        }`}
      >
        <p className="text-[16px]">{body}</p>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[13px] text-slate-500">
            {new Date(created_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
          {sender === "ai" && confidence !== undefined && (
            <span
              className={`text-[13px] ${
                confidence > 0.7
                  ? "text-emerald-500"
                  : confidence > 0.4
                    ? "text-yellow-500"
                    : "text-red-500"
              }`}
            >
              {(confidence * 100).toFixed(0)}%
            </span>
          )}
          {sender === "human" && <span className="text-[13px] text-blue-400">👤</span>}
          {sender === "ai" && <span className="text-[13px] text-emerald-400">🤖</span>}
        </div>
      </div>
    </div>
  );
}
