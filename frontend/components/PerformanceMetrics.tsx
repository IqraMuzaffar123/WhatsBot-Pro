"use client";

interface MetricBarProps {
  label: string;
  value: number;
  displayValue: string;
  max: number;
  thresholds: { yellow: number; red: number };
  unit?: string;
}

function MetricBar({ label, value, displayValue, max, thresholds }: MetricBarProps) {
  const pct = Math.min((value / max) * 100, 100);

  let barColor = "bg-emerald-500";
  let textColor = "text-emerald-400";
  if (value >= thresholds.red) {
    barColor = "bg-rose-500";
    textColor = "text-rose-400";
  } else if (value >= thresholds.yellow) {
    barColor = "bg-amber-500";
    textColor = "text-amber-400";
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-slate-400">{label}</span>
        <span className={`text-2xl font-bold ${textColor}`}>{displayValue}</span>
      </div>
      <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-700 ${barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

interface Props {
  avgResponseTimeMs: number | null;
  escalationRate: number;
  botConfidence?: number | null;
}

export default function PerformanceMetrics({ avgResponseTimeMs, escalationRate, botConfidence }: Props) {
  const responseSec = avgResponseTimeMs != null ? avgResponseTimeMs / 1000 : null;

  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-5">
      <h3 className="text-lg font-semibold text-slate-100 mb-5">Performance</h3>

      <div className="space-y-5">
        {/* Avg Response Time */}
        <MetricBar
          label="Avg Response Time"
          value={responseSec ?? 0}
          displayValue={responseSec != null ? `${responseSec.toFixed(1)}s` : "—"}
          max={30}
          thresholds={{ yellow: 5, red: 15 }}
        />

        {/* Escalation Rate */}
        <MetricBar
          label="Escalation Rate"
          value={escalationRate}
          displayValue={`${escalationRate.toFixed(1)}%`}
          max={100}
          thresholds={{ yellow: 10, red: 25 }}
        />

        {/* Bot Confidence (optional) */}
        {botConfidence != null && (
          <MetricBar
            label="Bot Confidence"
            value={botConfidence}
            displayValue={`${botConfidence.toFixed(1)}%`}
            max={100}
            thresholds={{ yellow: 60, red: 40 }}
          />
        )}
      </div>

      {/* Status legend */}
      <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" /> Good
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2 h-2 rounded-full bg-amber-500" /> Warning
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-2 h-2 rounded-full bg-rose-500" /> Critical
        </span>
      </div>
    </div>
  );
}
