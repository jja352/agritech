import { memo, useMemo, useState } from "react";
import {
  CloudRain,
  Droplets,
  Pause,
  Play,
  Plus,
  Trash2,
  Waves,
} from "lucide-react";
import {
  CropRecord,
  FarmSettings,
  IrrigationSchedule,
  WeatherData,
} from "../../types/agriculture";

interface SmartIrrigationViewProps {
  crops: CropRecord[];
  schedules: IrrigationSchedule[];
  weather: WeatherData | null;
  settings: FarmSettings;
  onToggleCropIrrigation: (cropId: string) => void;
  onApplyMoistureBoost: (cropId: string, newMoisture: number) => void;
  onAddSchedule: (schedule: IrrigationSchedule) => void;
  onToggleScheduleStatus: (id: string) => void;
  onDeleteSchedule: (id: string) => void;
}

export const SmartIrrigationView = memo(function SmartIrrigationView({
  crops,
  schedules,
  weather,
  settings,
  onToggleCropIrrigation,
  onApplyMoistureBoost,
  onAddSchedule,
  onToggleScheduleStatus,
  onDeleteSchedule,
}: SmartIrrigationViewProps) {
  const [newCropId, setNewCropId] = useState(crops[0]?.id ?? "");
  const [newTime, setNewTime] = useState("05:30");
  const [newDuration, setNewDuration] = useState("30");
  const [newVolume, setNewVolume] = useState("5000");
  const [newMode, setNewMode] = useState<"Automatic" | "Manual">("Automatic");

  const rainProbToday = weather?.daily?.precipitation_probability_max?.[0] ?? 0;
  const precipToday = weather?.daily?.precipitation_sum?.[0] ?? 0;
  const et0Today = weather?.daily?.et0_fao_evapotranspiration?.[0] ?? 3.2;

  const zoneRecommendations = useMemo(() => {
    return crops.map((crop) => {
      const deficit = crop.targetMoistureMin - crop.soilMoisture;
      let recommendation = "Optimal Moisture";
      let actionHint = "Hold watering; soil saturation within target range.";
      let priority: "high" | "hold" | "nominal" = "nominal";

      if (deficit > 0 && rainProbToday >= 55 && precipToday >= 4) {
        recommendation = "Delay for Forecast Rain";
        actionHint = `Moisture is ${deficit}% below floor, but ${rainProbToday}% rain (${precipToday.toFixed(
          1
        )} mm) is forecast today.`;
        priority = "hold";
      } else if (deficit > 0) {
        const estMinutes = Math.min(60, Math.max(15, deficit * 3));
        recommendation = `Irrigate ${estMinutes} min`;
        actionHint = `Moisture (${crop.soilMoisture}%) is below ${crop.targetMoistureMin}% target. ET₀ loss: ${et0Today.toFixed(
          1
        )} mm/day.`;
        priority = "high";
      }

      return { crop, recommendation, actionHint, priority };
    });
  }, [crops, rainProbToday, precipToday, et0Today]);

  const totalWaterLiters = useMemo(
    () => schedules.reduce((acc, s) => acc + s.waterVolumeLiters, 0),
    [schedules]
  );

  function handleCreateSchedule(e: React.FormEvent) {
    e.preventDefault();
    const targetCrop = crops.find((c) => c.id === newCropId) ?? crops[0];
    if (!targetCrop) return;

    const item: IrrigationSchedule = {
      id: `irr-${Date.now()}`,
      zoneName: targetCrop.fieldZone,
      cropId: targetCrop.id,
      cropName: targetCrop.name,
      scheduledTime: newTime || "06:00",
      durationMinutes: Math.max(5, Math.round(Number(newDuration) || 30)),
      waterVolumeLiters: Math.max(100, Math.round(Number(newVolume) || 4000)),
      mode: newMode,
      status: "Scheduled",
      moistureThreshold: targetCrop.targetMoistureMin,
      isDemo: false,
    };
    onAddSchedule(item);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Smart Irrigation Control
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Automated valve scheduling driven by root-zone soil moisture, ET₀
            evapotranspiration, and live precipitation forecasts.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <CloudRain className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Rain Today: <strong className="font-mono tabular-nums">{rainProbToday}%</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Waves className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            Planned Volume:{" "}
            <strong className="font-mono tabular-nums">
              {totalWaterLiters.toLocaleString()} L
            </strong>
          </span>
        </div>
      </div>

      {/* Zone Moisture & Valve Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {zoneRecommendations.map(({ crop, recommendation, actionHint, priority }) => (
          <div
            key={crop.id}
            className="p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                    {crop.fieldZone}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {crop.name} · Target {crop.targetMoistureMin}–{crop.targetMoistureMax}%
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 ${
                    crop.irrigationActive
                      ? "text-emerald-700 dark:text-emerald-400"
                      : priority === "high"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {crop.irrigationActive ? "Valve Open" : recommendation}
                </span>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-slate-500 dark:text-slate-400">
                    Live Soil Moisture
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {crop.soilMoisture}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-emerald-950 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      crop.soilMoisture < crop.targetMoistureMin
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                    }`}
                    style={{ width: `${crop.soilMoisture}%` }}
                  />
                </div>
              </div>

              <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
                {actionHint}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-emerald-950/60 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onToggleCropIrrigation(crop.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  crop.irrigationActive
                    ? "bg-emerald-700 text-white hover:bg-emerald-800"
                    : "border border-slate-200 dark:border-emerald-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                }`}
              >
                <Droplets className="h-3.5 w-3.5" />
                {crop.irrigationActive ? "Stop Valve" : "Start Valve"}
              </button>

              <button
                type="button"
                onClick={() =>
                  onApplyMoistureBoost(
                    crop.id,
                    Math.min(crop.targetMoistureMax, crop.soilMoisture + 12)
                  )
                }
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
              >
                +12% Cycle Complete
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Schedule Form + Schedule Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreateSchedule}
          className="lg:col-span-4 p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 space-y-4"
        >
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
            Schedule Irrigation Cycle
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Crop Zone
            </label>
            <select
              value={newCropId}
              onChange={(e) => setNewCropId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
            >
              {crops.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fieldZone} ({c.name})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start Time
              </label>
              <input
                type="time"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Duration (min)
              </label>
              <input
                type="number"
                min="5"
                max="240"
                value={newDuration}
                onChange={(e) => setNewDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Volume (Liters)
              </label>
              <input
                type="number"
                min="100"
                step="100"
                value={newVolume}
                onChange={(e) => setNewVolume(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Control Mode
              </label>
              <select
                value={newMode}
                onChange={(e) =>
                  setNewMode(e.target.value as "Automatic" | "Manual")
                }
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
              >
                <option value="Automatic">Automatic</option>
                <option value="Manual">Manual</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={crops.length === 0}
            className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium inline-flex items-center justify-center gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Schedule
          </button>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Global auto-irrigation threshold: {settings.moistureAlertThreshold}%
            ({settings.autoIrrigationEnabled ? "Enabled" : "Manual Override"})
          </p>
        </form>

        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-emerald-950/70">
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
              Active & Queued Schedules
            </h2>
          </div>
          {schedules.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No irrigation cycles scheduled. Create a cycle on the left.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-emerald-950/70 bg-slate-50/70 dark:bg-[#0B120E]/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-4">Zone & Crop</th>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4 text-right">Duration</th>
                    <th className="py-3 px-4 text-right">Volume</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
                  {schedules.map((s) => (
                    <tr
                      key={s.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-emerald-950/30"
                    >
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {s.zoneName}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {s.cropName} · {s.mode}
                        </p>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {s.scheduledTime}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {s.durationMinutes} min
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {s.waterVolumeLiters.toLocaleString()} L
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-xs font-semibold ${
                            s.status === "Running"
                              ? "text-emerald-700 dark:text-emerald-400"
                              : s.status === "Paused"
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onToggleScheduleStatus(s.id)}
                            aria-label={`Toggle ${s.zoneName} schedule`}
                            className="p-2 rounded-lg text-slate-500 hover:text-emerald-700 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-emerald-950/50"
                          >
                            {s.status === "Running" ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSchedule(s.id)}
                            aria-label={`Delete ${s.zoneName} schedule`}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
