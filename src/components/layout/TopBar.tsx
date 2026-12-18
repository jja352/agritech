import { memo, useMemo, useRef, useState, useEffect } from "react";
import {
  Bell,
  CheckCheck,
  Menu,
  Moon,
  Search,
  Sun,
  User,
  X,
} from "lucide-react";
import {
  AppNotification,
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  NavSection,
} from "../../types/agriculture";
import { NAV_ITEMS } from "./Sidebar";
import avatarUrl from "../../assets/images/avatar_agronomist_1797419733950.webp";

interface TopBarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenMobileMenu: () => void;
  settings: FarmSettings;
  onToggleTheme: () => void;
  crops: CropRecord[];
  reports: DiseaseScanReport[];
  notifications: AppNotification[];
  readNotificationIds: string[];
  onMarkAllNotificationsRead: () => void;
  onSelectCropFromSearch: (cropId: string) => void;
}

const AVATAR_URL = avatarUrl;

export const TopBar = memo(function TopBar({
  activeSection,
  onSelectSection,
  onOpenMobileMenu,
  settings,
  onToggleTheme,
  crops,
  reports,
  notifications,
  readNotificationIds,
  onMarkAllNotificationsRead,
  onSelectCropFromSearch,
}: TopBarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      const inDesktopSearch = searchRef.current?.contains(target);
      const inMobileSearch = mobileSearchRef.current?.contains(target);
      if (!inDesktopSearch && !inMobileSearch) {
        setSearchFocused(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentTitle =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? "Dashboard";

  const unreadCount = notifications.filter(
    (n) => !readNotificationIds.includes(n.id)
  ).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { pages: [], crops: [], reports: [] };

    const matchingPages = NAV_ITEMS.filter((item) =>
      item.label.toLowerCase().includes(q)
    ).slice(0, 3);

    const matchingCrops = crops
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.fieldZone.toLowerCase().includes(q) ||
          c.variety.toLowerCase().includes(q)
      )
      .slice(0, 4);

    const matchingReports = reports
      .filter(
        (r) =>
          r.suspectedDisease.toLowerCase().includes(q) ||
          r.cropName.toLowerCase().includes(q) ||
          r.plantIdentified.toLowerCase().includes(q)
      )
      .slice(0, 3);

    return {
      pages: matchingPages,
      crops: matchingCrops,
      reports: matchingReports,
    };
  }, [searchQuery, crops, reports]);

  const hasResults =
    searchResults.pages.length > 0 ||
    searchResults.crops.length > 0 ||
    searchResults.reports.length > 0;

  const searchDropdown =
    searchFocused && searchQuery.trim().length > 0 ? (
      <div className="absolute right-0 left-0 md:left-auto mt-2 md:w-80 rounded-xl bg-white dark:bg-[#131E18] border border-slate-200 dark:border-emerald-900/70 shadow-lg py-2 z-50">
        {!hasResults ? (
          <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
            No matching crops, reports, or pages found.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60">
            {searchResults.crops.length > 0 && (
              <div className="py-1">
                <p className="px-3 py-1 text-xs font-medium text-slate-400">
                  Registered Crops
                </p>
                {searchResults.crops.map((crop) => (
                  <button
                    key={crop.id}
                    type="button"
                    onClick={() => {
                      onSelectCropFromSearch(crop.id);
                      setSearchFocused(false);
                      setMobileSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-emerald-950/40 flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {crop.name}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                      {crop.fieldZone}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {searchResults.reports.length > 0 && (
              <div className="py-1">
                <p className="px-3 py-1 text-xs font-medium text-slate-400">
                  Disease Diagnostics
                </p>
                {searchResults.reports.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => {
                      onSelectSection("reports");
                      setSearchFocused(false);
                      setMobileSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {rep.suspectedDisease}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {rep.cropName}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {searchResults.pages.length > 0 && (
              <div className="py-1">
                <p className="px-3 py-1 text-xs font-medium text-slate-400">
                  Modules
                </p>
                {searchResults.pages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(p.id);
                      setSearchFocused(false);
                      setMobileSearchOpen(false);
                      setSearchQuery("");
                    }}
                    className="w-full px-3 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    ) : null;

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#111A15]/95 backdrop-blur-sm border-b border-slate-200 dark:border-emerald-950/60">
      <div className="h-16 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/50 min-h-[40px] min-w-[40px] flex items-center justify-center"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <p className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
            {currentTitle}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Mobile Search Toggle (< md) */}
        <button
          type="button"
          onClick={() => setMobileSearchOpen((v) => !v)}
          aria-label={mobileSearchOpen ? "Close search" : "Open search"}
          className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/40 min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
        >
          {mobileSearchOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Search className="h-4 w-4" />
          )}
        </button>

        {/* Global Search (Desktop) */}
        <div ref={searchRef} className="relative hidden md:block w-64 lg:w-80">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search crops, zones, diseases..."
              aria-label="Search farm records"
              className="w-full pl-9 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:border-emerald-600"
            />
          </div>
          {searchDropdown}
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative p-2 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/40 min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-emerald-700 text-white text-[10px] font-mono font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[4.25rem] sm:top-auto sm:mt-2 sm:w-96 rounded-xl bg-white dark:bg-[#131E18] border border-slate-200 dark:border-emerald-900/70 shadow-lg z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-emerald-950/60">
                <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Farm Alerts ({notifications.length})
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllNotificationsRead}
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60">
                {notifications.length === 0 ? (
                  <p className="px-4 py-6 text-sm text-center text-slate-500 dark:text-slate-400">
                    All field parameters are within nominal range.
                  </p>
                ) : (
                  notifications.map((n) => {
                    const isRead = readNotificationIds.includes(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          onSelectSection(n.targetSection);
                          setNotifOpen(false);
                        }}
                        className={`w-full px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-emerald-950/40 transition-colors ${
                          isRead ? "opacity-70" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {n.title}
                          </span>
                          <span
                            className={`text-[11px] font-medium shrink-0 ${
                              n.severity === "critical"
                                ? "text-red-600 dark:text-red-400"
                                : n.severity === "warning"
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-emerald-700 dark:text-emerald-400"
                            }`}
                          >
                            {n.severity === "critical"
                              ? "Action Needed"
                              : n.severity === "warning"
                              ? "Advisory"
                              : "Update"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                          {n.detail}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Light/Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={
            settings.theme === "dark"
              ? "Switch to light mode"
              : "Switch to dark mode"
          }
          className="p-2 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/40 min-h-[40px] min-w-[40px] flex items-center justify-center transition-colors"
        >
          {settings.theme === "dark" ? (
            <Sun className="h-4 w-4" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </button>

        {/* User Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((prev) => !prev)}
            aria-label="Open farm manager menu"
            className="flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-1.5 sm:pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] hover:bg-slate-50 dark:hover:bg-emerald-950/40 min-h-[40px] transition-colors"
          >
            {!avatarError ? (
              <img
                src={AVATAR_URL}
                alt={settings.managerName}
                width={28}
                height={28}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-7 w-7 rounded-md object-cover shrink-0"
              />
            ) : (
              <span className="h-7 w-7 rounded-md bg-emerald-700 text-white flex items-center justify-center shrink-0">
                <User className="h-4 w-4" />
              </span>
            )}
            <span className="hidden sm:inline text-sm font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap max-w-[130px] truncate">
              {settings.managerName}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-60 max-w-[calc(100vw-1.5rem)] rounded-xl bg-white dark:bg-[#131E18] border border-slate-200 dark:border-emerald-900/70 shadow-lg py-2 z-50">
              <div className="px-4 py-2.5 border-b border-slate-100 dark:border-emerald-950/60">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {settings.managerName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {settings.managerRole} · {settings.farmName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectSection("crops");
                  setProfileOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
              >
                Manage Crop Registry
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectSection("settings");
                  setProfileOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
              >
                Farm Settings
              </button>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* Collapsible Mobile Search Bar (< md) */}
      {mobileSearchOpen && (
        <div
          ref={mobileSearchRef}
          className="md:hidden px-3 pb-3 pt-1 border-t border-slate-100 dark:border-emerald-950/50 relative"
        >
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              placeholder="Search crops, zones, diseases..."
              aria-label="Search farm records"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 focus:border-emerald-600"
            />
          </div>
          {searchDropdown}
        </div>
      )}
    </header>
  );
});
