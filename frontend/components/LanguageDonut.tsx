"use client";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

const LANG_COLORS: Record<string, string> = {
  English: "#10b981",
  Arabic: "#06b6d4",
  Urdu: "#f59e0b",
  Other: "#8b5cf6",
};

const FALLBACK_COLORS = ["#10b981", "#06b6d4", "#f59e0b", "#8b5cf6", "#f43f5e"];

interface LangEntry {
  name: string;
  value: number;
}

interface Props {
  languageBreakdown: Record<string, number>;
  totalMessages: number;
}

function langLabel(code: string): string {
  if (code === "en") return "English";
  if (code === "ar") return "Arabic";
  if (code === "ur") return "Urdu";
  return code.charAt(0).toUpperCase() + code.slice(1);
}

function colorFor(name: string, index: number): string {
  return LANG_COLORS[name] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length];
}

export default function LanguageDonut({ languageBreakdown, totalMessages }: Props) {
  const data: LangEntry[] = Object.entries(languageBreakdown).map(([code, count]) => ({
    name: langLabel(code),
    value: count as number,
  }));

  const total = data.reduce((sum, d) => sum + d.value, 0) || totalMessages;

  if (data.length === 0) {
    return (
      <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
        <h3 className="text-lg font-semibold text-slate-100 mb-4">Language Distribution</h3>
        <p className="text-slate-500 text-sm">No language data available.</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
      <h3 className="text-lg font-semibold text-slate-100 mb-4">Language Distribution</h3>

      <div className="relative mx-auto" style={{ width: 180, height: 180 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              cx="50%"
              cy="50%"
              innerRadius={55}
              outerRadius={80}
              dataKey="value"
              strokeWidth={0}
            >
              {data.map((entry, i) => (
                <Cell key={entry.name} fill={colorFor(entry.name, i)} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ background: "#0f172a", border: "1px solid #334155", borderRadius: 8 }}
              labelStyle={{ color: "#cbd5e1" }}
              itemStyle={{ color: "#94a3b8", fontSize: 14 }}
            />
          </PieChart>
        </ResponsiveContainer>
        {/* Center label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold text-slate-100">{total.toLocaleString()}</span>
          <span className="text-xs text-slate-500 mt-0.5">messages</span>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 space-y-2">
        {data.map((entry, i) => {
          const pct = total > 0 ? ((entry.value / total) * 100).toFixed(1) : "0.0";
          return (
            <div key={entry.name} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block w-3 h-3 rounded-full flex-shrink-0"
                  style={{ backgroundColor: colorFor(entry.name, i) }}
                />
                <span className="text-slate-300">{entry.name}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <span>{entry.value.toLocaleString()}</span>
                <span className="text-slate-600">·</span>
                <span>{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
