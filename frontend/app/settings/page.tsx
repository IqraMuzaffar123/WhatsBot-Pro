"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

export default function SettingsPage() {
  const [config, setConfig] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiFetch("/api/config").then(setConfig);
  }, []);

  const handleSave = async () => {
    setSaving(true);
    await apiFetch("/api/config", {
      method: "PATCH",
      body: JSON.stringify({
        business_name: config.business_name,
        system_prompt: config.system_prompt,
        personality: config.personality,
        escalation_threshold: config.escalation_threshold,
        booking_enabled: config.booking_enabled,
      }),
    });
    setSaving(false);
  };

  if (!config)
    return <div className="text-slate-600">Loading...</div>;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-[32px] font-bold text-slate-100">Bot Settings</h1>
        <p className="text-slate-400 text-[17px]">
          Configure your WhatsApp AI assistant
        </p>
      </div>
      <div className="space-y-4">
        <div>
          <label className="text-[15px] text-slate-400 block mb-1">
            Business Name
          </label>
          <input
            value={config.business_name}
            onChange={(e) =>
              setConfig({ ...config, business_name: e.target.value })
            }
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[16px] text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="text-[15px] text-slate-400 block mb-1">
            System Prompt
          </label>
          <textarea
            value={config.system_prompt}
            onChange={(e) =>
              setConfig({ ...config, system_prompt: e.target.value })
            }
            rows={4}
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[16px] text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div>
          <label className="text-[15px] text-slate-400 block mb-1">
            Personality
          </label>
          <select
            value={config.personality}
            onChange={(e) =>
              setConfig({ ...config, personality: e.target.value })
            }
            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-[16px] text-slate-200"
          >
            <option value="friendly">Friendly</option>
            <option value="professional">Professional</option>
            <option value="casual">Casual</option>
          </select>
        </div>
        <div>
          <label className="text-[15px] text-slate-400 block mb-1">
            Escalation Threshold (
            {(config.escalation_threshold * 100).toFixed(0)}%)
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={config.escalation_threshold}
            onChange={(e) =>
              setConfig({
                ...config,
                escalation_threshold: parseFloat(e.target.value),
              })
            }
            className="w-full"
          />
        </div>
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={config.booking_enabled}
            onChange={(e) =>
              setConfig({ ...config, booking_enabled: e.target.checked })
            }
            className="rounded"
          />
          <label className="text-[15px] text-slate-300">
            Enable booking collection
          </label>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="bg-emerald-500 text-slate-950 px-6 py-2 rounded-lg font-medium text-[15px] hover:bg-emerald-400 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </div>
  );
}
