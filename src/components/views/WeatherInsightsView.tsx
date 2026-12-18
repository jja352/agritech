import { memo, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  RefreshCw,
  Search,
  Sun,
  Wind,
} from "lucide-react";
import { FarmSettings, WeatherData } from "../../types/agriculture";
import {
  convertTempNumber,
  describeWmoCode,
  formatShortDate,
  formatShortTime,
  formatTemp,
} from "../../utils/weatherCodes";

interface WeatherInsightsViewProps {
  weather: WeatherData | null;
  loading: boolean;
  error: string | null;
  settings: FarmSettings;
  onRefreshWeather: () => void;
  onUpdateLocation: (loc: {
    locationName: string;
    latitude: number;
    longitude: number;
  }) => void;
}

interface GeoResult {
  id: number;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
}

export const WeatherInsightsView = memo(function WeatherInsightsView({
  weather,
  loading,
  error,
  settings,
  onRefreshWeather,
  onUpdateLocation,
}: WeatherInsightsViewProps) {
  const [cityQuery, setCityQuery] = useState("");
  const [geoResults, setGeoResults] = useState<GeoResult[]>([]);
  const [searchingCity, setSearchingCity] = useState(false);

  async function handleCitySearch(e: React.FormEvent) {
    e.preventDefault();
    if (cityQuery.trim().length < 2) return;
    setSearchingCity(true);
    try {
      const res = await fetch(
        `/api/weather/search?q=${encodeURIComponent(cityQuery.trim())}`
      );
      const data = (await res.json()) as { results?: GeoResult[] };
      setGeoResults(data.results ?? []);
    } catch {
      setGeoResults([]);
    } finally {
      setSearchingCity(false);
    }
  }

  const hourlyData = useMemo(() => {
    if (!weather?.hourly?.time) return [];
    return weather.hourly.time.slice(0, 24).map((t, idx) => ({
      hour: formatShortTime(t),
      temp: convertTempNumber(
        weather.hourly.temperature_2m[idx] ?? 0,
        settings.temperatureUnit
      ),
      humidity: weather.hourly.relative_humidity_2m[idx] ?? 0,
      rainChance: weather.hourly.precipitation_probability[idx] ?? 0,
      soilMoisture: Number(
        ((weather.hourly.soil_moisture_0_to_1cm[idx] ?? 0) * 100).toFixed(1)
      ),
    }));
  }, [weather, settings.temperatureUnit]);

  const currentDesc = weather?.current
    ? describeWmoCode(weather.current.weather_code)
    : null;

  return (
    <div className="space-y-6">
      {/* Header & Location Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Weather Insights & Evapotranspiration
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
            <span>
              {weather?.locationName ?? settings.locationName} (
              {settings.latitude.toFixed(2)}, {settings.longitude.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <form
            onSubmit={handleCitySearch}
            className="relative flex items-center gap-2 flex-1 sm:flex-initial min-w-0"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Change farm city..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#111A15] text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={searchingCity}
              className="px-3.5 py-2 min-h-[40px] rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap disabled:opacity-60 shrink-0"
            >
              {searchingCity ? "Finding..." : "Find"}
            </button>
          </form>

          <button
            type="button"
            onClick={onRefreshWeather}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#111A15] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Geocoding Selection Strip */}
      {geoResults.length > 0 && (
        <div className="p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select matching agricultural region:
            </p>
            <button
              type="button"
              onClick={() => setGeoResults([])}
              className="text-xs text-slate-500 hover:underline"
            >
              Dismiss
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {geoResults.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  onUpdateLocation({
                    locationName: [loc.name, loc.region].filter(Boolean).join(", "),
                    latitude: loc.latitude,
                    longitude: loc.longitude,
                  });
                  setGeoResults([]);
                  setCityQuery("");
                }}
                className="p-2.5 rounded-lg border border-slate-200 dark:border-emerald-900/60 hover:border-emerald-600 text-left transition-colors"
              >
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {loc.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {loc.region}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Current Conditions Grid */}
      {weather?.current && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Live Station Telemetry
                </span>
                <CloudSun className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-4xl font-display font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatTemp(
                    weather.current.temperature_2m,
                    settings.temperatureUnit
                  )}
                </span>
                <span className="text-base font-medium text-slate-600 dark:text-slate-300">
                  {currentDesc?.label}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
                {currentDesc?.agronomyAdvisory}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-emerald-950/70 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block">Feels Like</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatTemp(
                    weather.current.apparent_temperature,
                    settings.temperatureUnit
                  )}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Humidity</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {weather.current.relative_humidity_2m}%
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Wind</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {Math.round(weather.current.wind_speed_10m)} km/h
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Cloud Cover</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {weather.current.cloud_cover}%
                </span>
              </div>
            </div>
          </div>

          {/* 24-Hour Temperature & Humidity Chart */}
          <div className="lg:col-span-7 p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
            <div className="mb-4">
              <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                24-Hour Temperature & Relative Humidity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hourly microclimate progression for spray & venting planning
              </p>
            </div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={hourlyData}
                  margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="rgba(148, 163, 184, 0.2)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="hour"
                    interval={3}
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
                  <Area
                    type="monotone"
                    dataKey="humidity"
                    name="Humidity (%)"
                    stroke="#0284c7"
                    fill="#0284c7"
                    fillOpacity={0.12}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="temp"
                    name={`Temp (°${settings.temperatureUnit})`}
                    stroke="#15803d"
                    fill="#15803d"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 7-Day Agricultural Forecast Table */}
      {weather?.daily && (
        <div className="rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-emerald-950/70">
            <h2 className="text-base font-display font-semibold text-slate-900 dark:text-slate-100">
              7-Day Agricultural Outlook
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-emerald-950/70 bg-slate-50/70 dark:bg-[#0B120E]/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Condition</th>
                  <th className="py-3 px-4 text-right">Low / High</th>
                  <th className="py-3 px-4 text-right">Rain Prob.</th>
                  <th className="py-3 px-4 text-right">Precip.</th>
                  <th className="py-3 px-4 text-right">Wind Max</th>
                  <th className="py-3 px-4 text-right">UV Max</th>
                  <th className="py-3 px-4 text-right">ET₀ (Water Loss)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
                {weather.daily.time.map((dateStr, idx) => {
                  const desc = describeWmoCode(weather.daily.weather_code[idx] ?? 0);
                  return (
                    <tr
                      key={dateStr}
                      className="hover:bg-slate-50/70 dark:hover:bg-emerald-950/30"
                    >
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {idx === 0 ? "Today" : formatShortDate(dateStr)}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {desc.label}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-slate-500 dark:text-slate-400">
                          {formatTemp(
                            weather.daily.temperature_2m_min[idx] ?? 0,
                            settings.temperatureUnit
                          )}
                        </span>
                        <span className="mx-1 text-slate-400">/</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatTemp(
                            weather.daily.temperature_2m_max[idx] ?? 0,
                            settings.temperatureUnit
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <CloudRain className="h-3.5 w-3.5" />
                          {weather.daily.precipitation_probability_max[idx] ?? 0}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {(weather.daily.precipitation_sum[idx] ?? 0).toFixed(1)} mm
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Wind className="h-3.5 w-3.5 text-slate-400" />
                          {Math.round(weather.daily.wind_speed_10m_max[idx] ?? 0)} km/h
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Sun className="h-3.5 w-3.5 text-amber-500" />
                          {(weather.daily.uv_index_max[idx] ?? 0).toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                        <span className="inline-flex items-center gap-1 justify-end">
                          <Droplets className="h-3.5 w-3.5" />
                          {(weather.daily.et0_fao_evapotranspiration[idx] ?? 0).toFixed(
                            1
                          )}{" "}
                          mm
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
});
