import { memo, useMemo, useState } from "react";
import {
  Bot,
  Plus,
  Search,
  Sprout,
  Trash2,
  X,
} from "lucide-react";
import {
  CROP_CATEGORIES,
  CropCategory,
  GlobalCropSpec,
} from "../../data/globalCropDatabase";
import { AgriBotSpecialty, FarmSettings } from "../../types/agriculture";
import { formatTemp } from "../../utils/weatherCodes";

interface GlobalCropDatabaseViewProps {
  catalog: GlobalCropSpec[];
  settings: FarmSettings;
  onAddCustomCrop: (crop: GlobalCropSpec) => void;
  onDeleteCustomCrop: (id: string) => void;
  onRegisterCropToFarm: (spec: GlobalCropSpec) => void;
  onAskAgriBot: (prompt: { text: string; specialty?: AgriBotSpecialty }) => void;
}

export const GlobalCropDatabaseView = memo(function GlobalCropDatabaseView({
  catalog,
  settings,
  onAddCustomCrop,
  onDeleteCustomCrop,
  onRegisterCropToFarm,
  onAskAgriBot,
}: GlobalCropDatabaseViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"All" | CropCategory>(
    "All"
  );
  const [regionFilter, setRegionFilter] = useState<
    "All" | "Pakistan" | "Custom"
  >("All");
  const [waterFilter, setWaterFilter] = useState<
    "All" | "Low" | "Moderate" | "High"
  >("All");
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newName, setNewName] = useState("");
  const [newScientific, setNewScientific] = useState("");
  const [newCategory, setNewCategory] = useState<CropCategory>("Vegetables");
  const [newRegions, setNewRegions] = useState("Pakistan, Global");
  const [newSeason, setNewSeason] = useState("Rabi / Kharif");
  const [newMoistMin, setNewMoistMin] = useState("40");
  const [newMoistMax, setNewMoistMax] = useState("65");
  const [newPhMin, setNewPhMin] = useState("6.0");
  const [newPhMax, setNewPhMax] = useState("7.5");
  const [newTempMin, setNewTempMin] = useState("15");
  const [newTempMax, setNewTempMax] = useState("30");
  const [newMaturity, setNewMaturity] = useState("90–120 days");
  const [newWater, setNewWater] = useState<"Low" | "Moderate" | "High">(
    "Moderate"
  );
  const [newNpk, setNewNpk] = useState("100-50-50 kg/ha");
  const [newDiseases, setNewDiseases] = useState("Leaf Spot, Powdery Mildew");

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((crop) => {
      if (categoryFilter !== "All" && crop.category !== categoryFilter) {
        return false;
      }
      if (regionFilter === "Pakistan") {
        const hasPk = crop.regions.some((r) =>
          r.toLowerCase().includes("pakistan")
        );
        if (!hasPk) return false;
      } else if (regionFilter === "Custom" && !crop.isCustom) {
        return false;
      }
      if (waterFilter !== "All" && crop.waterRequirement !== waterFilter) {
        return false;
      }
      if (!q) return true;
      return (
        crop.name.toLowerCase().includes(q) ||
        crop.scientificName.toLowerCase().includes(q) ||
        crop.category.toLowerCase().includes(q) ||
        crop.season.toLowerCase().includes(q) ||
        crop.regions.some((r) => r.toLowerCase().includes(q)) ||
        crop.commonDiseases.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [catalog, search, categoryFilter, regionFilter, waterFilter]);

  function handleCreateCustomCrop(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;

    const custom: GlobalCropSpec = {
      id: `custom-crop-${Date.now()}`,
      name: newName.trim(),
      scientificName: newScientific.trim() || "Cultivated variety",
      category: newCategory,
      regions: newRegions
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      season: newSeason.trim() || "Seasonal",
      optimalMoistureMin: Math.max(10, Math.min(90, Number(newMoistMin) || 40)),
      optimalMoistureMax: Math.max(20, Math.min(95, Number(newMoistMax) || 65)),
      optimalPhMin: Math.max(3.5, Math.min(8.5, Number(newPhMin) || 6.0)),
      optimalPhMax: Math.max(4.5, Math.min(9.5, Number(newPhMax) || 7.5)),
      optimalTempMinC: Number(newTempMin) || 15,
      optimalTempMaxC: Number(newTempMax) || 30,
      daysToMaturity: newMaturity.trim() || "90 days",
      waterRequirement: newWater,
      fertilizerNpk: newNpk.trim() || "Balanced NPK",
      commonDiseases: newDiseases
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      isCustom: true,
    };

    onAddCustomCrop(custom);
    setAddModalOpen(false);
    setNewName("");
    setNewScientific("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Global & Pakistan Crop Database
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {catalog.length} agricultural crops indexed across cereals, cash
            crops, pulses, fruits, vegetables, oilseeds, spices, and tree nuts.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Crop to Database
        </button>
      </div>

      {/* Filters Panel */}
      <div className="p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by crop, scientific name, Pakistan region, season, or disease..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B120E] rounded-lg overflow-x-auto max-w-full">
              {(["All", "Pakistan", "Custom"] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    regionFilter === reg
                      ? "bg-white dark:bg-[#18261E] text-slate-900 dark:text-slate-100 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {reg === "All"
                    ? "All Regions"
                    : reg === "Pakistan"
                    ? "Pakistan Crops"
                    : "Custom Added"}
                </button>
              ))}
            </div>

            <select
              value={waterFilter}
              onChange={(e) =>
                setWaterFilter(
                  e.target.value as "All" | "Low" | "Moderate" | "High"
                )
              }
              aria-label="Filter by water demand"
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-700 dark:text-slate-200"
            >
              <option value="All">Water Demand: All</option>
              <option value="Low">Low Water</option>
              <option value="Moderate">Moderate Water</option>
              <option value="High">High Water</option>
            </select>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
          <button
            type="button"
            onClick={() => setCategoryFilter("All")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === "All"
                ? "bg-emerald-700 text-white"
                : "bg-slate-100 dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-emerald-950/50"
            }`}
          >
            All ({catalog.length})
          </button>
          {CROP_CATEGORIES.map((cat) => {
            const count = catalog.filter((c) => c.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === cat
                    ? "bg-emerald-700 text-white"
                    : "bg-slate-100 dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-emerald-950/50"
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Summary */}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Showing <strong className="font-mono">{filteredCatalog.length}</strong>{" "}
        crop profiles
      </p>

      {/* Crop Grid */}
      {filteredCatalog.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No crops match your search criteria.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            You can clear filters or expand the database with a custom crop entry.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredCatalog.map((crop) => (
            <div
              key={crop.id}
              className="p-5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      {crop.category} · {crop.season}
                      {crop.isCustom ? " · Custom" : ""}
                    </p>
                    <h2 className="mt-0.5 text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                      {crop.name}
                    </h2>
                    <p className="text-xs italic text-slate-500 dark:text-slate-400">
                      {crop.scientificName}
                    </p>
                  </div>

                  {crop.isCustom && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomCrop(crop.id)}
                      aria-label={`Remove ${crop.name}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-2 border-t border-slate-100 dark:border-emerald-950/60 text-xs">
                  <div>
                    <span className="text-slate-400 block">Target Moisture</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {crop.optimalMoistureMin}–{crop.optimalMoistureMax}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Optimal Soil pH</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {crop.optimalPhMin.toFixed(1)}–{crop.optimalPhMax.toFixed(1)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Temp Range</span>
                    <span className="font-mono font-medium text-slate-800 dark:text-slate-200 tabular-nums">
                      {formatTemp(crop.optimalTempMinC, settings.temperatureUnit)}–
                      {formatTemp(crop.optimalTempMaxC, settings.temperatureUnit)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Water / Maturity</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {crop.waterRequirement} · {crop.daysToMaturity}
                    </span>
                  </div>
                </div>

                <div className="text-xs space-y-1 pt-1">
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="text-slate-400">NPK Guide:</span>{" "}
                    <span className="font-mono">{crop.fertilizerNpk}</span>
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="text-slate-400">Regions:</span>{" "}
                    {crop.regions.join(" · ")}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 line-clamp-2">
                    <span className="text-slate-400">Watchlist Diseases:</span>{" "}
                    {crop.commonDiseases.join(", ")}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-emerald-950/60 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onRegisterCropToFarm(crop)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors"
                >
                  <Sprout className="h-3.5 w-3.5" />
                  Register to Farm
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskAgriBot({
                      text: `Provide an actionable cultivation & disease prevention guide for ${crop.name} (${crop.scientificName}) suited to ${crop.regions[0] || "our farm"}, including irrigation at ${crop.optimalMoistureMin}-${crop.optimalMoistureMax}% moisture and managing ${crop.commonDiseases.join(", ")}.`,
                      specialty: "All Domains",
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                >
                  <Bot className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                  Ask AgriBot
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Expandable Database Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-900/70 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-emerald-950/70">
              <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100">
                Add Custom Crop to Global Database
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateCustomCrop}
              className="p-4 sm:p-6 space-y-4 overflow-y-auto"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Crop Common Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Persimmon (Amlok)"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Scientific Name
                  </label>
                  <input
                    type="text"
                    value={newScientific}
                    onChange={(e) => setNewScientific(e.target.value)}
                    placeholder="e.g., Diospyros kaki"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as CropCategory)
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  >
                    {CROP_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Growing Season
                  </label>
                  <input
                    type="text"
                    value={newSeason}
                    onChange={(e) => setNewSeason(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Moist Min %
                  </label>
                  <input
                    type="number"
                    value={newMoistMin}
                    onChange={(e) => setNewMoistMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Moist Max %
                  </label>
                  <input
                    type="number"
                    value={newMoistMax}
                    onChange={(e) => setNewMoistMax(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    pH Min
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newPhMin}
                    onChange={(e) => setNewPhMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    pH Max
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={newPhMax}
                    onChange={(e) => setNewPhMax(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Temp Min (°C)
                  </label>
                  <input
                    type="number"
                    value={newTempMin}
                    onChange={(e) => setNewTempMin(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Temp Max (°C)
                  </label>
                  <input
                    type="number"
                    value={newTempMax}
                    onChange={(e) => setNewTempMax(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Water Demand
                  </label>
                  <select
                    value={newWater}
                    onChange={(e) =>
                      setNewWater(e.target.value as "Low" | "Moderate" | "High")
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  >
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Maturity
                  </label>
                  <input
                    type="text"
                    value={newMaturity}
                    onChange={(e) => setNewMaturity(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Regions (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={newRegions}
                    onChange={(e) => setNewRegions(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    NPK Guideline
                  </label>
                  <input
                    type="text"
                    value={newNpk}
                    onChange={(e) => setNewNpk(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Common Diseases (comma-separated)
                </label>
                <input
                  type="text"
                  value={newDiseases}
                  onChange={(e) => setNewDiseases(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-emerald-950/70">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
                >
                  Save to Catalog
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});
