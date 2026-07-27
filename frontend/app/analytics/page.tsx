"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import LanguageDonut from "@/components/LanguageDonut";
import MessageVolume from "@/components/MessageVolume";
import PerformanceMetrics from "@/components/PerformanceMetrics";

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/analytics").then(setData);
  }, []);

  if (!data) return <div className="text-slate-600">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold text-slate-100">Analytics</h1>
        <p className="text-slate-400 text-[17px]">Bot performance metrics</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Total Conversations", value: data.total_conversations, color: "text-emerald-300" },
          { label: "Total Messages", value: data.total_messages, color: "text-indigo-300" },
          { label: "Messages Today", value: data.messages_today, color: "text-orange-300" },
          { label: "Avg Response", value: data.avg_response_time_ms ? `${(data.avg_response_time_ms / 1000).toFixed(1)}s` : "—", color: "text-cyan-300" },
          { label: "Escalation Rate", value: `${data.escalation_rate.toFixed(1)}%`, color: "text-rose-300" },
          { label: "Bookings Pending", value: data.bookings_pending, color: "text-yellow-300" },
          { label: "Bookings Confirmed", value: data.bookings_confirmed, color: "text-emerald-300" },
        ].map((stat) => (
          <div key={stat.label} className="bg-slate-900 border border-slate-800 rounded-xl p-4">
            <div className="text-[14px] uppercase tracking-wider text-slate-500">{stat.label}</div>
            <div className={`text-[40px] font-mono font-bold ${stat.color} mt-1`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <LanguageDonut
          languageBreakdown={data.language_breakdown ?? {}}
          totalMessages={data.total_messages ?? 0}
        />
        <MessageVolume
          totalConversations={data.total_conversations ?? 0}
          totalMessages={data.total_messages ?? 0}
          messagesToday={data.messages_today ?? 0}
          bookingsPending={data.bookings_pending ?? 0}
          bookingsConfirmed={data.bookings_confirmed ?? 0}
        />
        <PerformanceMetrics
          avgResponseTimeMs={data.avg_response_time_ms ?? null}
          escalationRate={data.escalation_rate ?? 0}
          botConfidence={data.bot_confidence ?? null}
        />
      </div>
    </div>
  );
}
