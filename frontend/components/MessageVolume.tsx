"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

interface Props {
  totalConversations: number;
  totalMessages: number;
  messagesToday?: number;
  bookingsPending?: number;
  bookingsConfirmed?: number;
}

export default function MessageVolume({
  totalConversations,
  totalMessages,
  messagesToday = 0,
  bookingsPending = 0,
  bookingsConfirmed = 0,
}: Props) {
  const data = [
    { label: "Conversations", value: totalConversations, color: "#10b981" },
    { label: "Total Msgs", value: totalMessages, color: "#6366f1" },
    { label: "Today", value: messagesToday, color: "#06b6d4" },
    { label: "Pending", value: bookingsPending, color: "#f59e0b" },
    { label: "Confirmed", value: bookingsConfirmed, color: "#34d399" },
  ];

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Message Activity</h3>

      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: -16, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#64748b", fontSize: 13 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#64748b", fontSize: 13 }}
            axisLine={false}
            tickLine={false}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,0.04)" }}
            contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }}
            labelStyle={{ color: "#cbd5e1", fontSize: 14 }}
            itemStyle={{ color: "#94a3b8", fontSize: 14 }}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
            {data.map((entry) => (
              <Cell key={entry.label} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>

      {/* Summary row */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="bg-slate-800/40 rounded-lg p-3">
          <div className="text-xs text-slate-500">Conversations</div>
          <div className="text-xl font-bold text-emerald-400 mt-0.5">
            {totalConversations.toLocaleString()}
          </div>
        </div>
        <div className="bg-slate-800/40 rounded-lg p-3">
          <div className="text-xs text-slate-500">Total Messages</div>
          <div className="text-xl font-bold text-indigo-400 mt-0.5">
            {totalMessages.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
