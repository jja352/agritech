import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Bot, Loader2 } from "lucide-react";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { DashboardView } from "./components/views/DashboardView";
import {
  AgriBotSession,
  AgriBotSpecialty,
  AppNotification,
  ChatMessage,
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  IrrigationSchedule,
  NavSection,
  WeatherData,
} from "./types/agriculture";
import {
  clearDemoRecordsOnly,
  loadAgriBotSessions,
  loadCachedWeather,
  loadCrops,
  loadCustomCatalogCrops,
  loadReadNotifications,
  loadReports,
  loadSchedules,
  loadSettings,
  resetAllDemoData,
  saveAgriBotSessions,
  saveCachedWeather,
  saveCrops,
  saveCustomCatalogCrops,
  saveReadNotifications,
  saveReports,
  saveSchedules,
  saveSettings,
} from "./utils/storage";
import { createNewAgriBotSession } from "./data/demoData";
import type { GlobalCropSpec } from "./data/globalCropDatabase";

const PlantDiseaseView = lazy(() =>
  import("./components/views/PlantDiseaseView").then((m) => ({
    default: m.PlantDiseaseView,
  }))
);
const CropMonitoringView = lazy(() =>
  import("./components/views/CropMonitoringView").then((m) => ({
    default: m.CropMonitoringView,
  }))
);
const GlobalCropDatabaseView = lazy(() =>
  import("./components/views/GlobalCropDatabaseView").then((m) => ({
    default: m.GlobalCropDatabaseView,
  }))
);
const WeatherInsightsView = lazy(() =>
  import("./components/views/WeatherInsightsView").then((m) => ({
    default: m.WeatherInsightsView,
  }))
);
const SmartIrrigationView = lazy(() =>
  import("./components/views/SmartIrrigationView").then((m) => ({
    default: m.SmartIrrigationView,
  }))
);
const AiAssistantView = lazy(() =>
  import("./components/views/AiAssistantView").then((m) => ({
    default: m.AiAssistantView,
  }))
);
const ReportsHistoryView = lazy(() =>
  import("./components/views/ReportsHistoryView").then((m) => ({
    default: m.ReportsHistoryView,
  }))
);
const SettingsView = lazy(() =>
  import("./components/views/SettingsView").then((m) => ({
    default: m.SettingsView,
  }))
);

function ViewLoadingFallback() {
  return (
    <div className="min-h-[320px] rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col items-center justify-center gap-3 p-8">
      <Loader2 className="h-7 w-7 text-emerald-700 dark:text-emerald-400 animate-spin" />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
        Loading module...
      </p>
    </div>
  );
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [crops, setCrops] = useState<CropRecord[]>(() => loadCrops());
  const [customCatalogCrops, setCustomCatalogCrops] = useState<
    GlobalCropSpec[]
  >(() => loadCustomCatalogCrops());
  const [globalCatalog, setGlobalCatalog] = useState<GlobalCropSpec[]>([]);
  const [preselectedCropSpec, setPreselectedCropSpec] =
    useState<GlobalCropSpec | null>(null);

  const [reports, setReports] = useState<DiseaseScanReport[]>(() =>
    loadReports()
  );
  const [schedules, setSchedules] = useState<IrrigationSchedule[]>(() =>
    loadSchedules()
  );
  const [settings, setSettings] = useState<FarmSettings>(() => loadSettings());

  const [agriBotSessions, setAgriBotSessions] = useState<AgriBotSession[]>(() =>
    loadAgriBotSessions()
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => loadAgriBotSessions()[0]?.id ?? ""
  );
  const [queuedAgriBotPrompt, setQueuedAgriBotPrompt] = useState<{
    text: string;
    specialty?: AgriBotSpecialty;
    imageDataUrl?: string;
    mimeType?: string;
  } | null>(null);

  const [readNotifIds, setReadNotifIds] = useState<string[]>(() =>
    loadReadNotifications()
  );

  const [highlightedCropId, setHighlightedCropId] = useState<string | null>(
    null
  );
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(() =>
    loadCachedWeather(settings.latitude, settings.longitude)
  );
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  // Refs for stable callbacks
  const latestRecordsRef = useRef({ crops, reports, schedules });
  latestRecordsRef.current = { crops, reports, schedules };

  // Dynamically load the 100+ Global Crop Database only when needed
  useEffect(() => {
    if (
      globalCatalog.length === 0 &&
      (activeSection === "database" ||
        activeSection === "crops" ||
        activeSection === "disease" ||
        preselectedCropSpec !== null)
    ) {
      let active = true;
      void import("./data/globalCropDatabase").then((mod) => {
        if (active) {
          setGlobalCatalog(mod.GLOBAL_CROP_DATABASE);
        }
      });
      return () => {
        active = false;
      };
    }
  }, [activeSection, globalCatalog.length, preselectedCropSpec]);

  const fullCropCatalog = useMemo(
    () => [...customCatalogCrops, ...globalCatalog],
    [customCatalogCrops, globalCatalog]
  );

  // Apply light/dark theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveSettings(settings);
  }, [settings]);

  // Check AI configuration status on mount
  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (typeof d.aiConfigured === "boolean") {
          setAiConfigured(d.aiConfigured);
        }
      })
      .catch(() => {
        setAiConfigured(null);
      });
  }, []);

  // Fetch live weather for farm coordinates (uses 5-min client cache unless forceRefresh)
  const fetchWeather = useCallback(
    async (forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = loadCachedWeather(settings.latitude, settings.longitude);
        if (cached) {
          setWeather(cached);
          setWeatherError(null);
          return;
        }
      }

      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const params = new URLSearchParams({
          lat: String(settings.latitude),
          lon: String(settings.longitude),
          locationName: settings.locationName,
        });
        if (forceRefresh) {
          params.set("refresh", "1");
        }
        const res = await fetch(`/api/weather?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Unable to fetch live weather.");
        }
        const weatherData = data as WeatherData;
        setWeather(weatherData);
        saveCachedWeather(settings.latitude, settings.longitude, weatherData);
      } catch (err: unknown) {
        setWeatherError(
          err instanceof Error ? err.message : "Failed to load weather data."
        );
      } finally {
        setWeatherLoading(false);
      }
    },
    [settings.latitude, settings.longitude, settings.locationName]
  );

  useEffect(() => {
    void fetchWeather(false);
  }, [fetchWeather]);

  // Persist state in browser LocalStorage
  useEffect(() => {
    saveCrops(crops);
  }, [crops]);

  useEffect(() => {
    saveCustomCatalogCrops(customCatalogCrops);
  }, [customCatalogCrops]);

  useEffect(() => {
    saveReports(reports);
  }, [reports]);

  useEffect(() => {
    saveSchedules(schedules);
  }, [schedules]);

  useEffect(() => {
    saveAgriBotSessions(agriBotSessions);
  }, [agriBotSessions]);

  useEffect(() => {
    saveReadNotifications(readNotifIds);
  }, [readNotifIds]);

  // Compute live farm notifications from crops, weather, and reports
  const notifications = useMemo<AppNotification[]>(() => {
    const list: AppNotification[] = [];

    for (const crop of crops) {
      if (crop.soilMoisture < crop.targetMoistureMin) {
        list.push({
          id: `notif-dry-${crop.id}`,
          title: `Low Soil Moisture · ${crop.fieldZone}`,
          detail: `${crop.name} moisture dropped to ${crop.soilMoisture}% (minimum target ${crop.targetMoistureMin}%).`,
          severity: crop.soilMoisture < 32 ? "critical" : "warning",
          timestamp: new Date().toISOString(),
          targetSection: "irrigation",
        });
      }
      if (crop.diseasedPlants > 50) {
        list.push({
          id: `notif-disease-${crop.id}`,
          title: `Pathogen Scouting · ${crop.name}`,
          detail: `${crop.diseasedPlants} plants flagged in ${crop.fieldZone}. Review leaf diagnostics.`,
          severity: "warning",
          timestamp: new Date().toISOString(),
          targetSection: "crops",
        });
      }
    }

    const todayRainProb = weather?.daily?.precipitation_probability_max?.[0] ?? 0;
    const todayDate = weather?.daily?.time?.[0] ?? "today";
    if (todayRainProb >= 60) {
      list.push({
        id: `notif-rain-${todayDate}`,
        title: "Precipitation Advisory",
        detail: `${todayRainProb}% rain probability today. Consider pausing outdoor drip cycles.`,
        severity: "info",
        timestamp: new Date().toISOString(),
        targetSection: "weather",
      });
    }

    return list;
  }, [crops, weather]);

  const hasDemoRecords = useMemo(
    () =>
      crops.some((c) => c.isDemo) ||
      reports.some((r) => r.isDemo) ||
      schedules.some((s) => s.isDemo),
    [crops, reports, schedules]
  );

  // Stable Handlers
  const handleAddCrop = useCallback((crop: CropRecord) => {
    setCrops((prev) => [crop, ...prev]);
  }, []);

  const handleUpdateCrop = useCallback((updated: CropRecord) => {
    setCrops((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }, []);

  const handleDeleteCrop = useCallback((id: string) => {
    setCrops((prev) => prev.filter((c) => c.id !== id));
    setSchedules((prev) => prev.filter((s) => s.cropId !== id));
  }, []);

  const handleToggleCropIrrigation = useCallback((id: string) => {
    setCrops((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              irrigationActive: !c.irrigationActive,
              lastIrrigated: !c.irrigationActive
                ? new Date().toISOString()
                : c.lastIrrigated,
            }
          : c
      )
    );
  }, []);

  const handleApplyMoistureBoost = useCallback(
    (cropId: string, newMoisture: number) => {
      setCrops((prev) =>
        prev.map((c) =>
          c.id === cropId
            ? {
                ...c,
                soilMoisture: newMoisture,
                irrigationActive: false,
                lastIrrigated: new Date().toISOString(),
              }
            : c
        )
      );
    },
    []
  );

  const handleSaveReport = useCallback((report: DiseaseScanReport) => {
    setReports((prev) => [report, ...prev]);
  }, []);

  const handleDeleteReport = useCallback((id: string) => {
    setReports((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const handleAddSchedule = useCallback((schedule: IrrigationSchedule) => {
    setSchedules((prev) => [schedule, ...prev]);
  }, []);

  const handleToggleScheduleStatus = useCallback((id: string) => {
    setSchedules((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "Running" ? "Paused" : "Running" }
          : s
      )
    );
  }, []);

  const handleDeleteSchedule = useCallback((id: string) => {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleAddCustomCatalogCrop = useCallback((spec: GlobalCropSpec) => {
    setCustomCatalogCrops((prev) => [spec, ...prev]);
  }, []);

  const handleDeleteCustomCatalogCrop = useCallback((id: string) => {
    setCustomCatalogCrops((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const handleRegisterFromCatalog = useCallback((spec: GlobalCropSpec) => {
    setPreselectedCropSpec(spec);
    setActiveSection("crops");
  }, []);

  const handleCreateAgriBotSession = useCallback(
    (specialty: AgriBotSpecialty = "All Domains", title?: string): string => {
      const newSession = {
        ...createNewAgriBotSession(
          title || `Consultation ${agriBotSessions.length + 1}`
        ),
        specialty,
      };
      setAgriBotSessions((prev) => [newSession, ...prev]);
      setActiveSessionId(newSession.id);
      return newSession.id;
    },
    [agriBotSessions.length]
  );

  const handleUpdateSessionMessages = useCallback(
    (sessionId: string, messages: ChatMessage[]) => {
      setAgriBotSessions((prev) =>
        prev.map((s) => {
          if (s.id !== sessionId) return s;
          const firstUserMsg = messages.find((m) => m.role === "user");
          const derivedTitle =
            firstUserMsg && s.title.startsWith("Consultation")
              ? firstUserMsg.text.slice(0, 36) +
                (firstUserMsg.text.length > 36 ? "…" : "")
              : s.title;
          return {
            ...s,
            title: derivedTitle,
            updatedAt: new Date().toISOString(),
            messages,
          };
        })
      );
    },
    []
  );

  const handleUpdateSessionSpecialty = useCallback(
    (sessionId: string, specialty: AgriBotSpecialty) => {
      setAgriBotSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, specialty } : s))
      );
    },
    []
  );

  const handleDeleteSession = useCallback(
    (id: string) => {
      setAgriBotSessions((prev) => {
        const next = prev.filter((s) => s.id !== id);
        if (next.length === 0) {
          const fresh = createNewAgriBotSession("Farm Operations Thread");
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (activeSessionId === id) {
          setActiveSessionId(next[0].id);
        }
        return next;
      });
    },
    [activeSessionId]
  );

  const handleConsumeQueuedPrompt = useCallback(() => {
    setQueuedAgriBotPrompt(null);
  }, []);

  const handleAskAgriBot = useCallback(
    (prompt: {
      text: string;
      specialty?: AgriBotSpecialty;
      imageDataUrl?: string;
      mimeType?: string;
    }) => {
      setQueuedAgriBotPrompt(prompt);
      setActiveSection("assistant");
    },
    []
  );

  const handleClearDemoData = useCallback(() => {
    const current = latestRecordsRef.current;
    const { realCrops, realReports, realSchedules } = clearDemoRecordsOnly(
      current.crops,
      current.reports,
      current.schedules
    );
    setCrops(realCrops);
    setReports(realReports);
    setSchedules(realSchedules);
  }, []);

  const handleRestoreDemoData = useCallback(() => {
    resetAllDemoData();
    setCrops(loadCrops());
    setReports(loadReports());
    setSchedules(loadSchedules());
    const freshSessions = loadAgriBotSessions();
    setAgriBotSessions(freshSessions);
    setActiveSessionId(freshSessions[0]?.id ?? "");
    setReadNotifIds([]);
  }, []);

  const handleOpenMobileMenu = useCallback(() => setMobileMenuOpen(true), []);
  const handleCloseMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const handleToggleTheme = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  }, []);

  const handleMarkAllNotificationsRead = useCallback(() => {
    setReadNotifIds(notifications.map((n) => n.id));
  }, [notifications]);

  const handleSelectCropFromSearch = useCallback((cropId: string) => {
    setHighlightedCropId(cropId);
    setActiveSection("crops");
  }, []);

  const handleConsumePreselectedSpec = useCallback(() => {
    setPreselectedCropSpec(null);
  }, []);

  const handleOpenDatabase = useCallback(() => {
    setActiveSection("database");
  }, []);

  const handleRefreshWeather = useCallback(() => {
    void fetchWeather(true);
  }, [fetchWeather]);

  const handleUpdateLocation = useCallback(
    (loc: { locationName: string; latitude: number; longitude: number }) => {
      setSettings((prev) => ({ ...prev, ...loc }));
    },
    []
  );

  return (
    <div className="min-h-screen flex overflow-x-clip bg-[#F6F8F6] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={handleCloseMobileMenu}
        settings={settings}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onOpenMobileMenu={handleOpenMobileMenu}
          settings={settings}
          onToggleTheme={handleToggleTheme}
          crops={crops}
          reports={reports}
          notifications={notifications}
          readNotificationIds={readNotifIds}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
          onSelectCropFromSearch={handleSelectCropFromSearch}
        />

        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {activeSection === "dashboard" && (
            <DashboardView
              crops={crops}
              reports={reports}
              schedules={schedules}
              weather={weather}
              weatherLoading={weatherLoading}
              settings={settings}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection !== "dashboard" && (
            <Suspense fallback={<ViewLoadingFallback />}>
              {activeSection === "disease" && (
                <PlantDiseaseView
                  crops={crops}
                  catalog={fullCropCatalog}
                  aiConfigured={aiConfigured}
                  onSaveReport={handleSaveReport}
                  onAskAgriBot={handleAskAgriBot}
                />
              )}

              {activeSection === "crops" && (
                <CropMonitoringView
                  crops={crops}
                  catalog={fullCropCatalog}
                  preselectedSpec={preselectedCropSpec}
                  onConsumePreselectedSpec={handleConsumePreselectedSpec}
                  onOpenDatabase={handleOpenDatabase}
                  settings={settings}
                  highlightedCropId={highlightedCropId}
                  onAddCrop={handleAddCrop}
                  onUpdateCrop={handleUpdateCrop}
                  onDeleteCrop={handleDeleteCrop}
                  onToggleIrrigation={handleToggleCropIrrigation}
                  onAskAgriBot={handleAskAgriBot}
                />
              )}

              {activeSection === "database" && (
                <GlobalCropDatabaseView
                  catalog={fullCropCatalog}
                  settings={settings}
                  onAddCustomCrop={handleAddCustomCatalogCrop}
                  onDeleteCustomCrop={handleDeleteCustomCatalogCrop}
                  onRegisterCropToFarm={handleRegisterFromCatalog}
                  onAskAgriBot={handleAskAgriBot}
                />
              )}

              {activeSection === "weather" && (
                <WeatherInsightsView
                  weather={weather}
                  loading={weatherLoading}
                  error={weatherError}
                  settings={settings}
                  onRefreshWeather={handleRefreshWeather}
                  onUpdateLocation={handleUpdateLocation}
                />
              )}

              {activeSection === "irrigation" && (
                <SmartIrrigationView
                  crops={crops}
                  schedules={schedules}
                  weather={weather}
                  settings={settings}
                  onToggleCropIrrigation={handleToggleCropIrrigation}
                  onApplyMoistureBoost={handleApplyMoistureBoost}
                  onAddSchedule={handleAddSchedule}
                  onToggleScheduleStatus={handleToggleScheduleStatus}
                  onDeleteSchedule={handleDeleteSchedule}
                />
              )}

              {activeSection === "assistant" && (
                <AiAssistantView
                  sessions={agriBotSessions}
                  activeSessionId={activeSessionId}
                  onSelectSession={setActiveSessionId}
                  onCreateSession={handleCreateAgriBotSession}
                  onUpdateSessionMessages={handleUpdateSessionMessages}
                  onUpdateSessionSpecialty={handleUpdateSessionSpecialty}
                  onDeleteSession={handleDeleteSession}
                  queuedPrompt={queuedAgriBotPrompt}
                  onConsumeQueuedPrompt={handleConsumeQueuedPrompt}
                  crops={crops}
                  reports={reports}
                  schedules={schedules}
                  weather={weather}
                  settings={settings}
                  aiConfigured={aiConfigured}
                />
              )}

              {activeSection === "reports" && (
                <ReportsHistoryView
                  reports={reports}
                  crops={crops}
                  schedules={schedules}
                  onDeleteReport={handleDeleteReport}
                />
              )}

              {activeSection === "settings" && (
                <SettingsView
                  settings={settings}
                  onSaveSettings={setSettings}
                  onClearDemoData={handleClearDemoData}
                  onRestoreDemoData={handleRestoreDemoData}
                  hasDemoRecords={hasDemoRecords}
                />
              )}
            </Suspense>
          )}
        </main>
      </div>

      {/* Quick-access floating AgriBot button when browsing other modules */}
      {activeSection !== "assistant" && (
        <button
          type="button"
          onClick={() => setActiveSection("assistant")}
          className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium shadow-lg transition-transform hover:scale-[1.02] min-h-[42px]"
        >
          <Bot className="h-4 w-4" />
          <span>Ask AgriBot</span>
        </button>
      )}
    </div>
  );
}
