"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import StatsCards from "@/components/dashboard/StatsCards";
import LiveFeed from "@/components/dashboard/LiveFeed";
import LanguageDonut from "@/components/LanguageDonut";

export default function DashboardPage() {
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/analytics").then(setAnalytics).catch(console.error);
  }, []);

  const stats = analytics
    ? [
        { label: "Active Chats", value: analytics.active_conversations, gradient: "bg-gradient-to-br from-emerald-900 to-emerald-800", textColor: "text-emerald-300" },
        { label: "Messages Today", value: analytics.messages_today, gradient: "bg-gradient-to-br from-indigo-900 to-indigo-800", textColor: "text-indigo-300" },
        { label: "Avg Response", value: analytics.avg_response_time_ms ? `${(analytics.avg_response_time_ms / 1000).toFixed(1)}s` : "—", gradient: "bg-gradient-to-br from-orange-900 to-orange-800", textColor: "text-orange-300" },
        { label: "Escalation Rate", value: `${analytics.escalation_rate.toFixed(1)}%`, gradient: "bg-gradient-to-br from-rose-900 to-rose-800", textColor: "text-rose-300" },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] font-bold text-slate-100">Dashboard</h1>
        <p className="text-slate-400 text-[17px]">WhatsBot Pro Overview</p>
      </div>
      {analytics && <StatsCards stats={stats} />}
      {analytics && (
        <div className="max-w-xs">
          <LanguageDonut
            languageBreakdown={analytics.language_breakdown ?? {}}
            totalMessages={analytics.total_messages ?? 0}
          />
        </div>
      )}
      <LiveFeed />
    </div>
  );
}
