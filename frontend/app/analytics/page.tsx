"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const COLORS = ["#34d399", "#818cf8", "#fb923c", "#f472b6", "#22d3ee"];

export default function AnalyticsPage() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    apiFetch("/api/analytics").then(setData);
  }, []);

  if (!data) return <div className="text-slate-600">Loading analytics...</div>;

  const langData = Object.entries(data.language_breakdown).map(([lang, count]) => ({
    name: lang === "en" ? "English" : lang === "ar" ? "Arabic" : lang === "ur" ? "Urdu" : lang,
    value: count as number,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-100">Analytics</h1>
        <p className="text-slate-400 text-sm">Bot performance metrics</p>
      </div>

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
            <div className="text-xs text-slate-500">{stat.label}</div>
            <div className={`text-xl font-bold ${stat.color} mt-1`}>{stat.value}</div>
          </div>
        ))}
      </div>

      {langData.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6">
          <h3 className="text-sm font-medium text-slate-300 mb-4">Language Breakdown</h3>
          <div className="flex items-center gap-8">
            <ResponsiveContainer width={200} height={200}>
              <PieChart>
                <Pie data={langData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                  {langData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {langData.map((item, i) => (
                <div key={item.name} className="flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-slate-300">{item.name}</span>
                  <span className="text-slate-500">({item.value})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
