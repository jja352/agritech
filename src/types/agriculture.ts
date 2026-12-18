export type NavSection =
  | "dashboard"
  | "disease"
  | "crops"
  | "database"
  | "weather"
  | "irrigation"
  | "assistant"
  | "reports"
  | "settings";

export type GrowthStage =
  | "Seedling"
  | "Vegetative"
  | "Flowering"
  | "Fruiting"
  | "Ripening"
  | "Harvest Ready";

export interface CropRecord {
  id: string;
  name: string;
  variety: string;
  fieldZone: string;
  areaHectares: number;
  plantingDate: string;
  growthStage: GrowthStage;
  plantCount: number;
  healthyPlants: number;
  diseasedPlants: number;
  soilMoisture: number; // percentage 0-100
  targetMoistureMin: number;
  targetMoistureMax: number;
  soilPh: number;
  nitrogenPpm: number;
  irrigationActive: boolean;
  lastIrrigated: string;
  notes: string;
  isDemo?: boolean;
}

export type HealthStatus =
  | "Healthy"
  | "Diseased"
  | "Nutrient Deficiency"
  | "Pest Damage"
  | "Inconclusive";

export type SeverityLevel = "None" | "Low" | "Moderate" | "High" | "Critical";

export interface DiseaseAnalysisResult {
  isPlantLeaf: boolean;
  isUncertain?: boolean;
  plantIdentified: string;
  healthStatus: HealthStatus;
  suspectedDisease: string;
  confidenceScore: number;
  severity: SeverityLevel;
  visibleSymptoms: string[];
  possibleCauses: string[];
  preventiveMeasures: string[];
  treatmentPlan: string[];
  organicTreatments?: string[];
  chemicalTreatments?: string[];
  whenToConsultExpert?: string;
  summary: string;
}

export interface DiseaseScanReport extends DiseaseAnalysisResult {
  id: string;
  cropId?: string;
  cropName: string;
  imageDataUrl: string;
  analyzedAt: string;
  isDemo?: boolean;
}

export interface IrrigationSchedule {
  id: string;
  zoneName: string;
  cropId: string;
  cropName: string;
  scheduledTime: string;
  durationMinutes: number;
  waterVolumeLiters: number;
  mode: "Automatic" | "Manual";
  status: "Running" | "Scheduled" | "Completed" | "Paused";
  moistureThreshold: number;
  isDemo?: boolean;
}

export interface WeatherCurrent {
  time: string;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  is_day: number;
  precipitation: number;
  rain: number;
  weather_code: number;
  cloud_cover: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
}

export interface WeatherHourly {
  time: string[];
  temperature_2m: number[];
  relative_humidity_2m: number[];
  precipitation_probability: number[];
  precipitation: number[];
  soil_moisture_0_to_1cm: number[];
  et0_fao_evapotranspiration: number[];
}

export interface WeatherDaily {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_sum: number[];
  precipitation_probability_max: number[];
  wind_speed_10m_max: number[];
  uv_index_max: number[];
  et0_fao_evapotranspiration: number[];
}

export interface WeatherData {
  locationName: string;
  latitude: number;
  longitude: number;
  fetchedAt: string;
  current: WeatherCurrent;
  hourly: WeatherHourly;
  daily: WeatherDaily;
}

export interface FarmSettings {
  farmName: string;
  managerName: string;
  managerRole: string;
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureUnit: "C" | "F";
  areaUnit: "ha" | "ac";
  moistureAlertThreshold: number;
  autoIrrigationEnabled: boolean;
  theme: "light" | "dark";
}

export type AgriBotSpecialty =
  | "All Domains"
  | "Plant Pathology"
  | "Soil & Nutrients"
  | "Irrigation & Water"
  | "Organic & Pest Control";

export type AgriBotDepth = "practical" | "scientific";

export type AgriBotMode = "auto" | "fast" | "detailed";

export interface MessagePerformanceMetrics {
  modeUsed: "fast" | "detailed" | "vision";
  ttftMs: number;
  totalMs: number;
  promptChars: number;
  imageProcessingMs?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  imageDataUrl?: string;
  metrics?: MessagePerformanceMetrics;
  failed?: boolean;
  timestamp: string;
}

export interface AgriBotSession {
  id: string;
  title: string;
  specialty: AgriBotSpecialty;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  severity: "info" | "warning" | "critical";
  timestamp: string;
  targetSection: NavSection;
}
