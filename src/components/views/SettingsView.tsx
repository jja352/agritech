import { memo, useState } from "react";
import { Check, RotateCcw, Trash2 } from "lucide-react";
import { FarmSettings } from "../../types/agriculture";

interface SettingsViewProps {
  settings: FarmSettings;
  onSaveSettings: (updated: FarmSettings) => void;
  onClearDemoData: () => void;
  onRestoreDemoData: () => void;
  hasDemoRecords: boolean;
}

export const SettingsView = memo(function SettingsView({
  settings,
  onSaveSettings,
  onClearDemoData,
  onRestoreDemoData,
  hasDemoRecords,
}: SettingsViewProps) {
  const [form, setForm] = useState<FarmSettings>(settings);
  const [savedNotice, setSavedNotice] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
          Farm & System Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Configure your farm profile, units, irrigation alert thresholds, and
          locally stored demonstration records.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="p-4 sm:p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 space-y-6"
      >
        <div className="space-y-4">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Farm Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Farm / Operation Name
              </label>
              <input
                type="text"
                value={form.farmName}
                onChange={(e) => setForm({ ...form, farmName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Primary Location Label
              </label>
              <input
                type="text"
                value={form.locationName}
                onChange={(e) =>
                  setForm({ ...form, locationName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Manager Name
              </label>
              <input
                type="text"
                value={form.managerName}
                onChange={(e) =>
                  setForm({ ...form, managerName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Role / Title
              </label>
              <input
                type="text"
                value={form.managerRole}
                onChange={(e) =>
                  setForm({ ...form, managerRole: e.target.value })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-100 dark:border-emerald-950/60 space-y-4">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Units & Agronomy Thresholds
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Temperature Unit
              </label>
              <select
                value={form.temperatureUnit}
                onChange={(e) =>
                  setForm({
                    ...form,
                    temperatureUnit: e.target.value as "C" | "F",
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              >
                <option value="C">Celsius (°C)</option>
                <option value="F">Fahrenheit (°F)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Field Area Unit
              </label>
              <select
                value={form.areaUnit}
                onChange={(e) =>
                  setForm({ ...form, areaUnit: e.target.value as "ha" | "ac" })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              >
                <option value="ha">Hectares (ha)</option>
                <option value="ac">Acres (ac)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Moisture Alert Floor (%)
              </label>
              <input
                type="number"
                min="15"
                max="80"
                value={form.moistureAlertThreshold}
                onChange={(e) =>
                  setForm({
                    ...form,
                    moistureAlertThreshold: Math.min(
                      80,
                      Math.max(15, Number(e.target.value) || 38)
                    ),
                  })
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoIrrigationEnabled}
                onChange={(e) =>
                  setForm({
                    ...form,
                    autoIrrigationEnabled: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              Enable automatic irrigation recommendations when soil moisture drops
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Theme:
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B120E] rounded-lg">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: "light" })}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    form.theme === "light"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, theme: "dark" })}
                  className={`px-3 py-1 rounded-md text-xs font-medium ${
                    form.theme === "dark"
                      ? "bg-[#18261E] text-slate-100 shadow-xs"
                      : "text-slate-500"
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-emerald-950/60 flex flex-wrap items-center justify-between gap-3">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4" />
              Settings saved to browser storage
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* Local Demo Data Controls */}
      <div className="p-4 sm:p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 space-y-3">
        <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
          Browser Storage & Sample Data
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          All crops, scan reports, irrigation schedules, and preferences are
          persisted locally in your browser. You can remove sample demonstration
          records without affecting crops or scans you created.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            disabled={!hasDemoRecords}
            onClick={onClearDemoData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
            Remove Sample Demo Data
          </button>
          <button
            type="button"
            onClick={onRestoreDemoData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
          >
            <RotateCcw className="h-4 w-4" />
            Restore Default Demo Farm
          </button>
        </div>
      </div>
    </div>
  );
});
