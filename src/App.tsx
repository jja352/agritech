import { useCallback, useEffect, useMemo, useState } from "react";
import { Bot } from "lucide-react";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { DashboardView } from "./components/views/DashboardView";
import { CropMonitoringView } from "./components/views/CropMonitoringView";
import { GlobalCropDatabaseView } from "./components/views/GlobalCropDatabaseView";
import { WeatherInsightsView } from "./components/views/WeatherInsightsView";
import { PlantDiseaseView } from "./components/views/PlantDiseaseView";
import { SmartIrrigationView } from "./components/views/SmartIrrigationView";
import { AiAssistantView } from "./components/views/AiAssistantView";
import { ReportsHistoryView } from "./components/views/ReportsHistoryView";
import { SettingsView } from "./components/views/SettingsView";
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
  loadCrops,
  loadCustomCatalogCrops,
  loadReadNotifications,
  loadReports,
  loadSchedules,
  loadSettings,
  resetAllDemoData,
  saveAgriBotSessions,
  saveCrops,
  saveCustomCatalogCrops,
  saveReadNotifications,
  saveReports,
  saveSchedules,
  saveSettings,
} from "./utils/storage";
import { createNewAgriBotSession } from "./data/demoData";
import { GLOBAL_CROP_DATABASE, GlobalCropSpec } from "./data/globalCropDatabase";

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [crops, setCrops] = useState<CropRecord[]>(() => loadCrops());
  const [customCatalogCrops, setCustomCatalogCrops] = useState<
    GlobalCropSpec[]
  >(() => loadCustomCatalogCrops());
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
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const fullCropCatalog = useMemo(
    () => [...customCatalogCrops, ...GLOBAL_CROP_DATABASE],
    [customCatalogCrops]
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

  // Fetch live weather for farm coordinates
  const fetchWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const params = new URLSearchParams({
        lat: String(settings.latitude),
        lon: String(settings.longitude),
        locationName: settings.locationName,
      });
      const res = await fetch(`/api/weather?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to fetch live weather.");
      }
      setWeather(data as WeatherData);
    } catch (err: unknown) {
      setWeatherError(
        err instanceof Error ? err.message : "Failed to load weather data."
      );
    } finally {
      setWeatherLoading(false);
    }
  }, [settings.latitude, settings.longitude, settings.locationName]);

  useEffect(() => {
    fetchWeather();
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

  // Handlers
  function handleAddCrop(crop: CropRecord) {
    setCrops((prev) => [crop, ...prev]);
  }

  function handleUpdateCrop(updated: CropRecord) {
    setCrops((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
  }

  function handleDeleteCrop(id: string) {
    setCrops((prev) => prev.filter((c) => c.id !== id));
    setSchedules((prev) => prev.filter((s) => s.cropId !== id));
  }

  function handleToggleCropIrrigation(id: string) {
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
  }

  function handleApplyMoistureBoost(cropId: string, newMoisture: number) {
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
  }

  function handleSaveReport(report: DiseaseScanReport) {
    setReports((prev) => [report, ...prev]);
  }

  function handleDeleteReport(id: string) {
    setReports((prev) => prev.filter((r) => r.id !== id));
  }

  function handleAddSchedule(schedule: IrrigationSchedule) {
    setSchedules((prev) => [schedule, ...prev]);
  }

  function handleToggleScheduleStatus(id: string) {
    setSchedules((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: s.status === "Running" ? "Paused" : "Running" }
          : s
      )
    );
  }

  function handleDeleteSchedule(id: string) {
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  }

  function handleAddCustomCatalogCrop(spec: GlobalCropSpec) {
    setCustomCatalogCrops((prev) => [spec, ...prev]);
  }

  function handleDeleteCustomCatalogCrop(id: string) {
    setCustomCatalogCrops((prev) => prev.filter((c) => c.id !== id));
  }

  function handleRegisterFromCatalog(spec: GlobalCropSpec) {
    setPreselectedCropSpec(spec);
    setActiveSection("crops");
  }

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

  function handleClearDemoData() {
    const { realCrops, realReports, realSchedules } = clearDemoRecordsOnly(
      crops,
      reports,
      schedules
    );
    setCrops(realCrops);
    setReports(realReports);
    setSchedules(realSchedules);
  }

  function handleRestoreDemoData() {
    resetAllDemoData();
    setCrops(loadCrops());
    setReports(loadReports());
    setSchedules(loadSchedules());
    const freshSessions = loadAgriBotSessions();
    setAgriBotSessions(freshSessions);
    setActiveSessionId(freshSessions[0]?.id ?? "");
    setReadNotifIds([]);
  }

  return (
    <div className="min-h-screen flex bg-[#F6F8F6] dark:bg-[#0B120E] text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        settings={settings}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          settings={settings}
          onToggleTheme={() =>
            setSettings((prev) => ({
              ...prev,
              theme: prev.theme === "dark" ? "light" : "dark",
            }))
          }
          crops={crops}
          reports={reports}
          notifications={notifications}
          readNotificationIds={readNotifIds}
          onMarkAllNotificationsRead={() =>
            setReadNotifIds(notifications.map((n) => n.id))
          }
          onSelectCropFromSearch={(cropId) => {
            setHighlightedCropId(cropId);
            setActiveSection("crops");
          }}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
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
              onConsumePreselectedSpec={() => setPreselectedCropSpec(null)}
              onOpenDatabase={() => setActiveSection("database")}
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
              onRefreshWeather={fetchWeather}
              onUpdateLocation={(loc) =>
                setSettings((prev) => ({ ...prev, ...loc }))
              }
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
        </main>
      </div>

      {/* Quick-access floating AgriBot button when browsing other modules */}
      {activeSection !== "assistant" && (
        <button
          type="button"
          onClick={() => setActiveSection("assistant")}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium shadow-lg transition-transform hover:scale-[1.02]"
        >
          <Bot className="h-4 w-4" />
          <span>Ask AgriBot</span>
        </button>
      )}
    </div>
  );
}
