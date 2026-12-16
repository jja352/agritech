import {
  AgriBotMode,
  ChatMessage,
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  IrrigationSchedule,
  WeatherData,
} from "../types/agriculture";
import { formatTemp } from "./weatherCodes";

const RTL_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

export function hasRtlScript(text: string): boolean {
  return RTL_CHAR_REGEX.test(text);
}

const COMPLEX_QUERY_PATTERN =
  /\b(calculate|calculation|formula|npk|dosage|fertilizer plan|soil test|deficiency|blight|mildew|wilt|fusarium|pathogen|rotation|compare|schedule|analysis|analyze|diagnosis|diagnose|research|multi-factor|yield|ph level|alkalinity|salinity|evapotranspiration|et0|step-by-step|prioritize|my crops|my farm|review)\b/i;

const FARM_CONTEXT_KEYWORDS =
  /\b(my|farm|field|zone|block|crop|crops|moisture|irrigation|schedule|report|scan|today|weather|forecast|rain|tomato|corn|wheat|pepper|squash|avocado|ph|nitrogen)\b/i;

export function classifyAgriBotMode(
  query: string,
  requestedMode: AgriBotMode,
  hasImage: boolean
): "fast" | "detailed" | "vision" {
  if (hasImage) return "vision";
  if (requestedMode === "fast") return "fast";
  if (requestedMode === "detailed") return "detailed";

  const trimmed = query.trim();
  if (trimmed.length > 140 || COMPLEX_QUERY_PATTERN.test(trimmed)) {
    return "detailed";
  }
  return "fast";
}

export function buildCompactFarmContext(
  query: string,
  mode: "fast" | "detailed" | "vision",
  crops: CropRecord[],
  reports: DiseaseScanReport[],
  schedules: IrrigationSchedule[],
  weather: WeatherData | null,
  settings: FarmSettings
): string | undefined {
  // In Fast Mode, only attach compact context if the question references the farm
  if (mode === "fast" && !FARM_CONTEXT_KEYWORDS.test(query)) {
    return undefined;
  }

  const cropLine = crops
    .slice(0, 10)
    .map(
      (c) =>
        `${c.name}(${c.fieldZone},${c.growthStage},moist:${c.soilMoisture}%/min${c.targetMoistureMin}%,pH:${c.soilPh},N:${c.nitrogenPpm}ppm,dis:${c.diseasedPlants}/${c.plantCount}${c.irrigationActive ? ",IRRIGATING" : ""})`
    )
    .join("; ");

  const weatherLine = weather?.current
    ? `${formatTemp(weather.current.temperature_2m, settings.temperatureUnit)},RH:${weather.current.relative_humidity_2m}%,rainProb:${weather.daily?.precipitation_probability_max?.[0] ?? 0}%,ET0:${(weather.daily?.et0_fao_evapotranspiration?.[0] ?? 0).toFixed(1)}mm`
    : "unavailable";

  const scanLine = reports
    .slice(0, 3)
    .map((r) => `${r.cropName}:${r.suspectedDisease}(${r.severity})`)
    .join("; ");

  const scheduleLine = schedules
    .filter((s) => s.status === "Running" || s.status === "Scheduled")
    .slice(0, 4)
    .map((s) => `${s.zoneName}@${s.scheduledTime}[${s.status}]`)
    .join("; ");

  return [
    `Farm: ${settings.farmName} (${settings.locationName})`,
    cropLine ? `Crops: ${cropLine}` : "",
    `Weather: ${weatherLine}`,
    scanLine ? `RecentScans: ${scanLine}` : "",
    scheduleLine ? `Irrigation: ${scheduleLine}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

const MAX_RECENT_TURNS = 6;
const MAX_HISTORY_CHARS = 2400;

/**
 * Keeps recent turns within a strict token/character budget and summarizes
 * older turns locally (preserving crop names, diseases, and metrics) with zero extra API calls.
 */
export function buildBudgetedHistory(messages: ChatMessage[]): {
  recentTurns: Array<{ role: "user" | "model"; text: string }>;
  olderSummary?: string;
} {
  const valid = messages.filter(
    (m) => m.text.trim().length > 0 && !m.failed && m.id !== "msg-welcome-1"
  );

  if (valid.length === 0) {
    return { recentTurns: [] };
  }

  const recentSlice: Array<{ role: "user" | "model"; text: string }> = [];
  let charBudget = 0;

  for (let i = valid.length - 1; i >= 0; i--) {
    const m = valid[i];
    const trimmed =
      m.text.length > 700 ? `${m.text.slice(0, 697)}...` : m.text;
    if (
      recentSlice.length >= MAX_RECENT_TURNS ||
      (recentSlice.length >= 2 && charBudget + trimmed.length > MAX_HISTORY_CHARS)
    ) {
      break;
    }
    recentSlice.unshift({ role: m.role, text: trimmed });
    charBudget += trimmed.length;
  }

  const cutoffCount = valid.length - recentSlice.length;
  if (cutoffCount <= 0) {
    return { recentTurns: recentSlice };
  }

  const olderMessages = valid.slice(0, cutoffCount);
  const olderTopics = olderMessages
    .filter((m) => m.role === "user")
    .slice(-4)
    .map((m) => m.text.replace(/\s+/g, " ").slice(0, 90))
    .join(" | ");

  return {
    recentTurns: recentSlice,
    olderSummary: olderTopics
      ? `Earlier in this consultation (${cutoffCount} messages): ${olderTopics}`
      : undefined,
  };
}
