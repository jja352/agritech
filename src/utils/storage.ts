import {
  AgriBotSession,
  ChatMessage,
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  IrrigationSchedule,
  WeatherData,
} from "../types/agriculture";
import type { GlobalCropSpec } from "../data/globalCropDatabase";
import {
  createNewAgriBotSession,
  DEFAULT_SETTINGS,
  DEMO_CROPS,
  DEMO_REPORTS,
  DEMO_SCHEDULES,
  INITIAL_CHAT_MESSAGES,
} from "../data/demoData";

const STORAGE_KEYS = {
  CROPS: "fieldsense_crops_v1",
  REPORTS: "fieldsense_reports_v1",
  SCHEDULES: "fieldsense_schedules_v1",
  SETTINGS: "fieldsense_settings_v1",
  CHAT: "fieldsense_chat_v1",
  AGRIBOT_SESSIONS: "fieldsense_agribot_sessions_v1",
  CUSTOM_CROP_CATALOG: "fieldsense_custom_crop_catalog_v1",
  READ_NOTIFS: "fieldsense_read_notifs_v1",
  WEATHER_CACHE: "fieldsense_weather_cache_v1",
};

const WEATHER_CLIENT_TTL_MS = 5 * 60 * 1000;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Unable to persist ${key} to localStorage:`, err);
  }
}

export function loadCrops(): CropRecord[] {
  return readStorage<CropRecord[]>(STORAGE_KEYS.CROPS, DEMO_CROPS);
}
export function saveCrops(crops: CropRecord[]): void {
  writeStorage(STORAGE_KEYS.CROPS, crops);
}

export function loadReports(): DiseaseScanReport[] {
  const reports = readStorage<DiseaseScanReport[]>(
    STORAGE_KEYS.REPORTS,
    DEMO_REPORTS
  );
  return reports.map((r) =>
    r.imageDataUrl.startsWith("/src/assets/images/") &&
    r.imageDataUrl.endsWith(".jpg")
      ? { ...r, imageDataUrl: r.imageDataUrl.replace(/\.jpg$/i, ".webp") }
      : r
  );
}
export function saveReports(reports: DiseaseScanReport[]): void {
  writeStorage(STORAGE_KEYS.REPORTS, reports);
}

export function loadSchedules(): IrrigationSchedule[] {
  return readStorage<IrrigationSchedule[]>(
    STORAGE_KEYS.SCHEDULES,
    DEMO_SCHEDULES
  );
}
export function saveSchedules(schedules: IrrigationSchedule[]): void {
  writeStorage(STORAGE_KEYS.SCHEDULES, schedules);
}

export function loadSettings(): FarmSettings {
  return {
    ...DEFAULT_SETTINGS,
    ...readStorage<Partial<FarmSettings>>(
      STORAGE_KEYS.SETTINGS,
      DEFAULT_SETTINGS
    ),
  };
}
export function saveSettings(settings: FarmSettings): void {
  writeStorage(STORAGE_KEYS.SETTINGS, settings);
}

export function loadAgriBotSessions(): AgriBotSession[] {
  const existing = readStorage<AgriBotSession[] | null>(
    STORAGE_KEYS.AGRIBOT_SESSIONS,
    null
  );
  if (existing && existing.length > 0) {
    return existing;
  }
  const legacyMessages = readStorage<ChatMessage[]>(
    STORAGE_KEYS.CHAT,
    INITIAL_CHAT_MESSAGES
  );
  return [
    {
      ...createNewAgriBotSession("Farm Operations Thread"),
      messages:
        legacyMessages.length > 0 ? legacyMessages : INITIAL_CHAT_MESSAGES,
    },
  ];
}

export function saveAgriBotSessions(sessions: AgriBotSession[]): void {
  writeStorage(STORAGE_KEYS.AGRIBOT_SESSIONS, sessions);
}

export function loadReadNotifications(): string[] {
  return readStorage<string[]>(STORAGE_KEYS.READ_NOTIFS, []);
}
export function saveReadNotifications(ids: string[]): void {
  writeStorage(STORAGE_KEYS.READ_NOTIFS, ids);
}

export function loadCustomCatalogCrops(): GlobalCropSpec[] {
  return readStorage<GlobalCropSpec[]>(STORAGE_KEYS.CUSTOM_CROP_CATALOG, []);
}
export function saveCustomCatalogCrops(crops: GlobalCropSpec[]): void {
  writeStorage(STORAGE_KEYS.CUSTOM_CROP_CATALOG, crops);
}

interface CachedWeatherRecord {
  key: string;
  cachedAt: number;
  data: WeatherData;
}

export function loadCachedWeather(
  lat: number,
  lon: number
): WeatherData | null {
  const cached = readStorage<CachedWeatherRecord | null>(
    STORAGE_KEYS.WEATHER_CACHE,
    null
  );
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  if (!cached || cached.key !== key) return null;
  if (Date.now() - cached.cachedAt > WEATHER_CLIENT_TTL_MS) return null;
  return cached.data;
}

export function saveCachedWeather(
  lat: number,
  lon: number,
  data: WeatherData
): void {
  writeStorage<CachedWeatherRecord>(STORAGE_KEYS.WEATHER_CACHE, {
    key: `${lat.toFixed(2)},${lon.toFixed(2)}`,
    cachedAt: Date.now(),
    data,
  });
}

export function resetAllDemoData() {
  saveCrops(DEMO_CROPS);
  saveReports(DEMO_REPORTS);
  saveSchedules(DEMO_SCHEDULES);
  saveAgriBotSessions([createNewAgriBotSession("Farm Operations Thread")]);
  saveReadNotifications([]);
}

export function clearDemoRecordsOnly(
  crops: CropRecord[],
  reports: DiseaseScanReport[],
  schedules: IrrigationSchedule[]
) {
  const realCrops = crops.filter((c) => !c.isDemo);
  const realReports = reports.filter((r) => !r.isDemo);
  const realSchedules = schedules.filter((s) => !s.isDemo);
  saveCrops(realCrops);
  saveReports(realReports);
  saveSchedules(realSchedules);
  return { realCrops, realReports, realSchedules };
}
