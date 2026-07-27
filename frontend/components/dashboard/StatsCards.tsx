"use client";

interface Stat {
  label: string;
  value: string | number;
  gradient: string;
  textColor: string;
}

export default function StatsCards({ stats }: { stats: Stat[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <div key={stat.label} className={`${stat.gradient} rounded-xl p-4`}>
          <div className={`text-[14px] uppercase tracking-wider ${stat.textColor} opacity-80`}>{stat.label}</div>
          <div className={`text-[40px] font-mono font-bold ${stat.textColor} mt-1`}>{stat.value}</div>
        </div>
      ))}
    </div>
  );
}
