import { memo, useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  CloudSun,
  Droplets,
  Leaf,
  ScanSearch,
  Sprout,
  Thermometer,
  Wind,
} from "lucide-react";
import {
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  IrrigationSchedule,
  NavSection,
  WeatherData,
} from "../../types/agriculture";
import {
  convertTempNumber,
  describeWmoCode,
  formatShortDate,
  formatTemp,
} from "../../utils/weatherCodes";
import heroBannerUrl from "../../assets/images/crop_field_banner_1797419734714.webp";

interface DashboardViewProps {
  crops: CropRecord[];
  reports: DiseaseScanReport[];
  schedules: IrrigationSchedule[];
  weather: WeatherData | null;
  weatherLoading: boolean;
  settings: FarmSettings;
  onNavigate: (section: NavSection) => void;
}

const HERO_BANNER = heroBannerUrl;

export const DashboardView = memo(function DashboardView({
  crops,
  reports,
  schedules,
  weather,
  weatherLoading,
  settings,
  onNavigate,
}: DashboardViewProps) {
  const hasDemoData = useMemo(
    () => crops.some((c) => c.isDemo) || reports.some((r) => r.isDemo),
    [crops, reports]
  );

  const metrics = useMemo(() => {
    const totalCrops = crops.length;
    const totalPlants = crops.reduce((acc, c) => acc + c.plantCount, 0);
    const healthyPlants = crops.reduce((acc, c) => acc + c.healthyPlants, 0);
    const diseasedPlants = crops.reduce((acc, c) => acc + c.diseasedPlants, 0);
    const avgMoisture =
      totalCrops > 0
        ? Math.round(
            crops.reduce((acc, c) => acc + c.soilMoisture, 0) / totalCrops
          )
        : 0;
    const activeIrrigations = crops.filter((c) => c.irrigationActive).length;
    const scheduledCount = schedules.filter(
      (s) => s.status === "Scheduled"
    ).length;
    const healthPct =
      totalPlants > 0 ? ((healthyPlants / totalPlants) * 100).toFixed(1) : "0.0";

    return {
      totalCrops,
      totalPlants,
      healthyPlants,
      diseasedPlants,
      avgMoisture,
      activeIrrigations,
      scheduledCount,
      healthPct,
    };
  }, [crops, schedules]);

  const cropHealthChartData = useMemo(
    () =>
      crops.map((c) => ({
        name: c.name.length > 14 ? `${c.name.slice(0, 12)}…` : c.name,
        Healthy: c.healthyPlants,
        Diseased: c.diseasedPlants,
      })),
    [crops]
  );

  const soilMoistureChartData = useMemo(
    () =>
      crops.map((c) => ({
        name: c.fieldZone.length > 15 ? `${c.fieldZone.slice(0, 13)}…` : c.fieldZone,
        moisture: c.soilMoisture,
        target: c.targetMoistureMin,
      })),
    [crops]
  );

  const weeklyTempChartData = useMemo(() => {
    if (!weather?.daily?.time) return [];
    return weather.daily.time.map((dateStr, idx) => ({
      day: formatShortDate(dateStr),
      high: convertTempNumber(
        weather.daily.temperature_2m_max[idx] ?? 0,
        settings.temperatureUnit
      ),
      low: convertTempNumber(
        weather.daily.temperature_2m_min[idx] ?? 0,
        settings.temperatureUnit
      ),
    }));
  }, [weather, settings.temperatureUnit]);

  const smartRecommendations = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      actionLabel: string;
      section: NavSection;
    }> = [];

    const dryCrops = crops.filter((c) => c.soilMoisture < c.targetMoistureMin);
    if (dryCrops.length > 0) {
      const lowest = [...dryCrops].sort(
        (a, b) => a.soilMoisture - b.soilMoisture
      )[0];
      list.push({
        id: "rec-dry",
        title: `Irrigate ${lowest.name} in ${lowest.fieldZone}`,
        detail: `Soil moisture is ${lowest.soilMoisture}%, below the ${lowest.targetMoistureMin}% target minimum.`,
        actionLabel: "Open Irrigation",
        section: "irrigation",
      });
    }

    const diseasedCrops = crops.filter((c) => c.diseasedPlants > 0);
    if (diseasedCrops.length > 0) {
      const topDiseased = [...diseasedCrops].sort(
        (a, b) => b.diseasedPlants - a.diseasedPlants
      )[0];
      list.push({
        id: "rec-disease",
        title: `Scout ${topDiseased.name} (${topDiseased.diseasedPlants} affected)`,
        detail: `Run a fresh leaf scan on ${topDiseased.fieldZone} to confirm pathogen control progress.`,
        actionLabel: "Scan Leaf",
        section: "disease",
      });
    }

    const todayRainProb = weather?.daily?.precipitation_probability_max?.[0] ?? 0;
    if (todayRainProb >= 55) {
      list.push({
        id: "rec-rain",
        title: "Delay scheduled drip cycles for incoming rain",
        detail: `Forecast shows ${todayRainProb}% rain chance today; conserve water and avoid root saturation.`,
        actionLabel: "Weather Insights",
        section: "weather",
      });
    } else if (weather?.current && weather.current.relative_humidity_2m >= 78) {
      list.push({
        id: "rec-humidity",
        title: "Elevated canopy humidity alert",
        detail: `Humidity at ${weather.current.relative_humidity_2m}% increases fungal pressure; schedule morning venting.`,
        actionLabel: "Ask AI Assistant",
        section: "assistant",
      });
    }

    if (list.length === 0) {
      list.push({
        id: "rec-nominal",
        title: "All farm zones operating within target bounds",
        detail: "Soil moisture, plant health, and weather conditions are balanced across registered blocks.",
        actionLabel: "Ask AI Assistant",
        section: "assistant",
      });
    }

    return list.slice(0, 3);
  }, [crops, weather]);

  const weatherSummary = weather?.current
    ? describeWmoCode(weather.current.weather_code)
    : null;

  return (
    <div className="space-y-6">
      {/* Hero Banner & Demo Notice */}
      <div className="relative overflow-hidden rounded-xl border border-slate-200 dark:border-emerald-950/70 bg-white dark:bg-[#111A15]">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {settings.farmName} · {settings.locationName}
                {hasDemoData ? " · Includes sample demo data" : ""}
              </p>
              <h1 className="mt-1.5 text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
                Precision Farm Operations Overview
              </h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 max-w-xl">
                Real-time telemetry across {metrics.totalCrops} registered crop
                blocks, live meteorological forecasting, and AI-assisted leaf
                diagnostics.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate("disease")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
              >
                <ScanSearch className="h-4 w-4" />
                Run Disease Scan
              </button>
              <button
                type="button"
                onClick={() => onNavigate("crops")}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#0B120E] hover:bg-slate-50 dark:hover:bg-emerald-950/50 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
              >
                <Sprout className="h-4 w-4" />
                Manage Crops
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[180px] lg:min-h-[210px] bg-emerald-950">
            <img
              src={HERO_BANNER}
              alt="Aerial view of precision irrigated farm rows"
              width={1200}
              height={670}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
            <div
              className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end p-5"
              aria-hidden="false"
            >
              <div className="text-white">
                <p className="text-xs text-emerald-200">Fleet Health Index</p>
                <p className="text-xl font-display font-bold tabular-nums">
                  {metrics.healthPct}% Healthy Foliage
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Grid - 7 Required Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5 sm:gap-3">
        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Registered Crops</span>
            <Sprout className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.totalCrops}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.totalPlants.toLocaleString()} plants
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Healthy Plants</span>
            <Leaf className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
            {metrics.healthyPlants.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.healthPct}% of stock
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Diseased Plants</span>
            <ScanSearch className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-amber-600 dark:text-amber-400 tabular-nums">
            {metrics.diseasedPlants.toLocaleString()}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {crops.filter((c) => c.diseasedPlants > 0).length} blocks flagged
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Soil Moisture</span>
            <Droplets className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.avgMoisture}%
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Field average
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Temperature</span>
            <Thermometer className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {weatherLoading && !weather
              ? "—"
              : weather?.current
              ? formatTemp(weather.current.temperature_2m, settings.temperatureUnit)
              : "N/A"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            {weatherSummary?.label ?? "Live weather"}
          </p>
        </div>

        <div className="p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Humidity</span>
            <Wind className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {weatherLoading && !weather
              ? "—"
              : weather?.current
              ? `${weather.current.relative_humidity_2m}%`
              : "N/A"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {weather?.current
              ? `Wind ${Math.round(weather.current.wind_speed_10m)} km/h`
              : "Atmospheric"}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Irrigation</span>
            <Droplets className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {metrics.activeIrrigations > 0
              ? `${metrics.activeIrrigations} Active`
              : "Standby"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {metrics.scheduledCount} queued
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Crop Health Overview Chart */}
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Crop Health Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Healthy vs. diseased plants by crop block
              </p>
            </div>
          </div>
          <div className="h-52 sm:h-60">
            {cropHealthChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                Add crops to view health distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cropHealthChartData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.2)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: settings.theme === "dark" ? "#111A15" : "#ffffff",
                      borderColor: settings.theme === "dark" ? "#14532d" : "#e2e8f0",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="Healthy"
                    stackId="plants"
                    fill="#15803d"
                    radius={[0, 0, 4, 4]}
                  />
                  <Bar
                    dataKey="Diseased"
                    stackId="plants"
                    fill="#d97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Weekly Temperature Chart */}
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Weekly Temperature Forecast
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                7-day high & low (°{settings.temperatureUnit})
              </p>
            </div>
          </div>
          <div className="h-52 sm:h-60">
            {weeklyTempChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                {weatherLoading ? "Loading forecast..." : "Forecast unavailable."}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={weeklyTempChartData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.2)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: settings.theme === "dark" ? "#111A15" : "#ffffff",
                      borderColor: settings.theme === "dark" ? "#14532d" : "#e2e8f0",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="high"
                    name={`High (°${settings.temperatureUnit})`}
                    stroke="#15803d"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#15803d" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="low"
                    name={`Low (°${settings.temperatureUnit})`}
                    stroke="#0284c7"
                    strokeWidth={2}
                    dot={{ r: 3, fill: "#0284c7" }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Soil Moisture Monitoring Chart */}
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Soil Moisture Monitoring
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Zone saturation vs. {settings.moistureAlertThreshold}% alert floor
              </p>
            </div>
          </div>
          <div className="h-52 sm:h-60">
            {soilMoistureChartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-500">
                No field moisture sensors configured.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={soilMoistureChartData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.2)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: settings.theme === "dark" ? "#111A15" : "#ffffff",
                      borderColor: settings.theme === "dark" ? "#14532d" : "#e2e8f0",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <ReferenceLine
                    y={settings.moistureAlertThreshold}
                    stroke="#d97706"
                    strokeDasharray="4 4"
                  />
                  <Bar
                    dataKey="moisture"
                    name="Moisture (%)"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Operational Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent Disease Detection Activities */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
              Recent Disease Detections
            </h2>
            <button
              type="button"
              onClick={() => onNavigate("reports")}
              className="text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {reports.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No plant scans recorded yet.
              </p>
              <button
                type="button"
                onClick={() => onNavigate("disease")}
                className="mt-3 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-medium"
              >
                Scan First Leaf
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
              {reports.slice(0, 3).map((rep) => (
                <div
                  key={rep.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center gap-3.5"
                >
                  <img
                    src={rep.imageDataUrl}
                    alt={rep.suspectedDisease}
                    width={56}
                    height={48}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="h-12 w-14 rounded-lg object-cover bg-slate-100 dark:bg-emerald-950 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {rep.suspectedDisease}
                      </p>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          rep.healthStatus === "Healthy"
                            ? "text-emerald-700 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {rep.confidenceScore}% conf.
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {rep.cropName} · {formatShortDate(rep.analyzedAt)}
                      {rep.isDemo ? " · Demo sample" : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Weather Summary */}
        <div className="lg:col-span-3 p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                Weather Summary
              </h2>
              <CloudSun className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            </div>
            {weather?.current ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                    {formatTemp(
                      weather.current.temperature_2m,
                      settings.temperatureUnit
                    )}
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {weatherSummary?.label}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {weatherSummary?.agronomyAdvisory}
                </p>
                <div className="pt-2 border-t border-slate-100 dark:border-emerald-950/60 grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-slate-400 block">Rain Prob.</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {weather.daily?.precipitation_probability_max?.[0] ?? 0}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">ET₀ Loss</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {(weather.daily?.et0_fao_evapotranspiration?.[0] ?? 0).toFixed(1)} mm
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {weatherLoading
                  ? "Fetching live station telemetry..."
                  : "Weather telemetry unavailable."}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate("weather")}
            className="mt-4 w-full py-2 px-3 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 transition-colors"
          >
            Open 7-Day Forecast
          </button>
        </div>

        {/* Smart Recommendations */}
        <div className="lg:col-span-4 p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100 mb-3">
            Smart Recommendations
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-emerald-950/60">
            {smartRecommendations.map((rec) => (
              <div key={rec.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {rec.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {rec.detail}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate(rec.section)}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  {rec.actionLabel}
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
