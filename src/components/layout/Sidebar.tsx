import { memo } from "react";
import {
  Bot,
  CloudSun,
  Database,
  Droplets,
  FileSpreadsheet,
  LayoutDashboard,
  ScanSearch,
  Settings,
  Sprout,
  X,
} from "lucide-react";
import { FarmSettings, NavSection } from "../../types/agriculture";

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  settings: FarmSettings;
}

export const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "disease", label: "Plant Disease Detection", icon: ScanSearch },
  { id: "crops", label: "Crop Health Monitoring", icon: Sprout },
  { id: "database", label: "Global Crop Database", icon: Database },
  { id: "weather", label: "Weather Insights", icon: CloudSun },
  { id: "irrigation", label: "Smart Irrigation", icon: Droplets },
  { id: "assistant", label: "AgriBot Assistant", icon: Bot },
  { id: "reports", label: "Reports & History", icon: FileSpreadsheet },
  { id: "settings", label: "Settings", icon: Settings },
];

export const Sidebar = memo(function Sidebar({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  settings,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#111A15] border-r border-slate-200 dark:border-emerald-950/60">
      <div>
        <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 dark:border-emerald-950/60">
          <button
            type="button"
            onClick={() => {
              onSelectSection("dashboard");
              onCloseMobile();
            }}
            className="flex items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-emerald-600 rounded-md"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white shrink-0">
              <Sprout className="h-4 w-4" />
            </span>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              FieldSense
            </span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-emerald-950/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap text-left min-h-[42px] ${
                  isActive
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 hover:text-emerald-900 dark:hover:text-emerald-200"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-white"
                      : "text-slate-400 dark:text-slate-500"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-slate-200 dark:border-emerald-950/60">
        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
          {settings.farmName}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
          {settings.locationName}
        </p>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-xl">
            {content}
          </aside>
        </div>
      )}
    </>
  );
});
