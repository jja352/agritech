import { memo, useEffect, useMemo, useState } from "react";
import {
  Bot,
  Database,
  Droplets,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  AgriBotSpecialty,
  CropRecord,
  FarmSettings,
  GrowthStage,
} from "../../types/agriculture";
import type { GlobalCropSpec } from "../../data/globalCropDatabase";
import { formatArea, formatShortTime } from "../../utils/weatherCodes";

interface CropMonitoringViewProps {
  crops: CropRecord[];
  catalog: GlobalCropSpec[];
  preselectedSpec: GlobalCropSpec | null;
  onConsumePreselectedSpec: () => void;
  onOpenDatabase: () => void;
  settings: FarmSettings;
  highlightedCropId: string | null;
  onAddCrop: (crop: CropRecord) => void;
  onUpdateCrop: (crop: CropRecord) => void;
  onDeleteCrop: (id: string) => void;
  onToggleIrrigation: (id: string) => void;
  onAskAgriBot: (prompt: { text: string; specialty?: AgriBotSpecialty }) => void;
}

const GROWTH_STAGES: GrowthStage[] = [
  "Seedling",
  "Vegetative",
  "Flowering",
  "Fruiting",
  "Ripening",
  "Harvest Ready",
];

type CropFormState = {
  name: string;
  variety: string;
  fieldZone: string;
  areaHectares: string;
  plantingDate: string;
  growthStage: GrowthStage;
  plantCount: string;
  diseasedPlants: string;
  soilMoisture: string;
  targetMoistureMin: string;
  targetMoistureMax: string;
  soilPh: string;
  nitrogenPpm: string;
  notes: string;
};

const EMPTY_FORM: CropFormState = {
  name: "",
  variety: "",
  fieldZone: "",
  areaHectares: "2.5",
  plantingDate: new Date().toISOString().slice(0, 10),
  growthStage: "Vegetative",
  plantCount: "500",
  diseasedPlants: "0",
  soilMoisture: "50",
  targetMoistureMin: "40",
  targetMoistureMax: "65",
  soilPh: "6.5",
  nitrogenPpm: "60",
  notes: "",
};

export const CropMonitoringView = memo(function CropMonitoringView({
  crops,
  catalog,
  preselectedSpec,
  onConsumePreselectedSpec,
  onOpenDatabase,
  settings,
  highlightedCropId,
  onAddCrop,
  onUpdateCrop,
  onDeleteCrop,
  onToggleIrrigation,
  onAskAgriBot,
}: CropMonitoringViewProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "attention" | "irrigating" | "healthy"
  >("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCrop, setEditingCrop] = useState<CropRecord | null>(null);
  const [form, setForm] = useState<CropFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [catalogPickQuery, setCatalogPickQuery] = useState("");

  function applySpecToForm(spec: GlobalCropSpec) {
    const midPh = ((spec.optimalPhMin + spec.optimalPhMax) / 2).toFixed(1);
    const midMoisture = Math.round(
      (spec.optimalMoistureMin + spec.optimalMoistureMax) / 2
    );
    setForm((prev) => ({
      ...prev,
      name: spec.name,
      variety: spec.scientificName,
      soilMoisture: String(midMoisture),
      targetMoistureMin: String(spec.optimalMoistureMin),
      targetMoistureMax: String(spec.optimalMoistureMax),
      soilPh: midPh,
      notes: `${spec.season} · NPK: ${spec.fertilizerNpk} · Watch: ${spec.commonDiseases
        .slice(0, 2)
        .join(", ")}`,
    }));
    setCatalogPickQuery("");
  }

  useEffect(() => {
    if (preselectedSpec) {
      setEditingCrop(null);
      setForm(EMPTY_FORM);
      applySpecToForm(preselectedSpec);
      setFormError(null);
      setModalOpen(true);
      onConsumePreselectedSpec();
    }
  }, [preselectedSpec, onConsumePreselectedSpec]);

  const matchingSpecs = useMemo(() => {
    const q = catalogPickQuery.trim().toLowerCase();
    if (!q) return [];
    return catalog
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.scientificName.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [catalog, catalogPickQuery]);

  const filteredCrops = useMemo(() => {
    const q = search.trim().toLowerCase();
    return crops.filter((c) => {
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.variety.toLowerCase().includes(q) ||
        c.fieldZone.toLowerCase().includes(q);
      if (!matchesQuery) return false;

      if (statusFilter === "attention") {
        return c.soilMoisture < c.targetMoistureMin || c.diseasedPlants > 0;
      }
      if (statusFilter === "irrigating") {
        return c.irrigationActive;
      }
      if (statusFilter === "healthy") {
        return c.soilMoisture >= c.targetMoistureMin && c.diseasedPlants === 0;
      }
      return true;
    });
  }, [crops, search, statusFilter]);

  const totals = useMemo(() => {
    const totalHa = crops.reduce((acc, c) => acc + c.areaHectares, 0);
    const avgPh =
      crops.length > 0
        ? (crops.reduce((acc, c) => acc + c.soilPh, 0) / crops.length).toFixed(1)
        : "—";
    const avgMoisture =
      crops.length > 0
        ? Math.round(
            crops.reduce((acc, c) => acc + c.soilMoisture, 0) / crops.length
          )
        : 0;
    return { totalHa, avgPh, avgMoisture };
  }, [crops]);

  function openAddModal() {
    setEditingCrop(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(crop: CropRecord) {
    setEditingCrop(crop);
    setForm({
      name: crop.name,
      variety: crop.variety,
      fieldZone: crop.fieldZone,
      areaHectares: String(crop.areaHectares),
      plantingDate: crop.plantingDate,
      growthStage: crop.growthStage,
      plantCount: String(crop.plantCount),
      diseasedPlants: String(crop.diseasedPlants),
      soilMoisture: String(crop.soilMoisture),
      targetMoistureMin: String(crop.targetMoistureMin),
      targetMoistureMax: String(crop.targetMoistureMax),
      soilPh: String(crop.soilPh),
      nitrogenPpm: String(crop.nitrogenPpm),
      notes: crop.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!form.name.trim() || !form.fieldZone.trim()) {
      setFormError("Crop name and field zone are required.");
      return;
    }

    const plantCount = Math.max(1, Math.round(Number(form.plantCount) || 0));
    const diseasedPlants = Math.min(
      plantCount,
      Math.max(0, Math.round(Number(form.diseasedPlants) || 0))
    );
    const healthyPlants = plantCount - diseasedPlants;
    const soilMoisture = Math.min(
      100,
      Math.max(0, Math.round(Number(form.soilMoisture) || 0))
    );
    const targetMoistureMin = Math.min(
      95,
      Math.max(5, Math.round(Number(form.targetMoistureMin) || 40))
    );
    const targetMoistureMax = Math.min(
      100,
      Math.max(targetMoistureMin + 5, Math.round(Number(form.targetMoistureMax) || 65))
    );

    const record: CropRecord = {
      id: editingCrop ? editingCrop.id : `crop-${Date.now()}`,
      name: form.name.trim(),
      variety: form.variety.trim() || "Standard Cultivar",
      fieldZone: form.fieldZone.trim(),
      areaHectares: Math.max(0.1, Number(form.areaHectares) || 1),
      plantingDate: form.plantingDate || new Date().toISOString().slice(0, 10),
      growthStage: form.growthStage,
      plantCount,
      healthyPlants,
      diseasedPlants,
      soilMoisture,
      targetMoistureMin,
      targetMoistureMax,
      soilPh: Math.min(9.5, Math.max(3.5, Number(form.soilPh) || 6.5)),
      nitrogenPpm: Math.max(0, Math.round(Number(form.nitrogenPpm) || 50)),
      irrigationActive: editingCrop ? editingCrop.irrigationActive : false,
      lastIrrigated: editingCrop
        ? editingCrop.lastIrrigated
        : new Date().toISOString(),
      notes: form.notes.trim(),
      isDemo: false,
    };

    if (editingCrop) {
      onUpdateCrop(record);
    } else {
      onAddCrop(record);
    }
    setModalOpen(false);
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Crop Health Monitoring
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {crops.length} active blocks · {formatArea(totals.totalHa, settings.areaUnit)} cultivated · Avg soil pH {totals.avgPh} · Avg moisture {totals.avgMoisture}%
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDatabase}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#111A15] hover:bg-slate-50 dark:hover:bg-emerald-950/40 text-slate-800 dark:text-slate-200 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Database className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            Crop Database ({catalog.length})
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Crop Block
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B120E] rounded-lg overflow-x-auto">
          {(
            [
              { id: "all", label: "All Crops" },
              { id: "attention", label: "Needs Attention" },
              { id: "irrigating", label: "Irrigating" },
              { id: "healthy", label: "Optimal" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? "bg-white dark:bg-[#18261E] text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by crop, variety, or zone..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40"
          />
        </div>
      </div>

      {/* Data Table */}
      {filteredCrops.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No crop records match your current filter.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Register a new crop block or clear your search filter to inspect all fields.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 text-white text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            Register Crop Block
          </button>
        </div>
      ) : (
        <div className="rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-emerald-950/70 bg-slate-50/70 dark:bg-[#0B120E]/60 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Crop & Zone</th>
                  <th className="py-3 px-4">Stage</th>
                  <th className="py-3 px-4 text-right">Area</th>
                  <th className="py-3 px-4 text-right">Healthy / Diseased</th>
                  <th className="py-3 px-4">Soil Moisture</th>
                  <th className="py-3 px-4 text-right">pH / N</th>
                  <th className="py-3 px-4">Irrigation</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-emerald-950/60 text-sm">
                {filteredCrops.map((crop) => {
                  const isLowMoisture = crop.soilMoisture < crop.targetMoistureMin;
                  const isHighlighted = highlightedCropId === crop.id;
                  return (
                    <tr
                      key={crop.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-emerald-950/30 transition-colors ${
                        isHighlighted ? "bg-emerald-50/70 dark:bg-emerald-950/50" : ""
                      }`}
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {crop.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {crop.fieldZone} · {crop.variety}
                          {crop.isDemo ? " · Demo" : ""}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {crop.growthStage}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatArea(crop.areaHectares, settings.areaUnit)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          {crop.healthyPlants.toLocaleString()}
                        </span>
                        <span className="text-slate-400 mx-1">/</span>
                        <span
                          className={
                            crop.diseasedPlants > 0
                              ? "text-amber-600 dark:text-amber-400 font-medium"
                              : "text-slate-500 dark:text-slate-400"
                          }
                        >
                          {crop.diseasedPlants}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 min-w-[150px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              isLowMoisture
                                ? "text-amber-600 dark:text-amber-400"
                                : "text-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {crop.soilMoisture}%
                          </span>
                          <span className="text-slate-400 tabular-nums">
                            Min {crop.targetMoistureMin}%
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-emerald-950 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              isLowMoisture ? "bg-amber-500" : "bg-emerald-600"
                            }`}
                            style={{ width: `${crop.soilMoisture}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {crop.soilPh.toFixed(1)} · {crop.nitrogenPpm} ppm
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleIrrigation(crop.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                            crop.irrigationActive
                              ? "bg-emerald-700 text-white hover:bg-emerald-800"
                              : "border border-slate-200 dark:border-emerald-900/70 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-950/50"
                          }`}
                        >
                          <Droplets className="h-3.5 w-3.5" />
                          {crop.irrigationActive ? "Active" : "Start"}
                        </button>
                        <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          Last {formatShortTime(crop.lastIrrigated)}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onAskAgriBot({
                                text: `Review my ${crop.name} (${crop.variety}) in ${crop.fieldZone}: stage ${crop.growthStage}, soil moisture ${crop.soilMoisture}% (target min ${crop.targetMoistureMin}%), pH ${crop.soilPh}, nitrogen ${crop.nitrogenPpm} ppm, ${crop.diseasedPlants} diseased out of ${crop.plantCount} plants. What should I prioritize this week?`,
                                specialty: "All Domains",
                              })
                            }
                            aria-label={`Consult AgriBot about ${crop.name}`}
                            title="Consult AgriBot"
                            className="p-2 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                          >
                            <Bot className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(crop)}
                            aria-label={`Edit ${crop.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-emerald-950/50"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCrop(crop.id)}
                            aria-label={`Delete ${crop.name}`}
                            className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Crop Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-900/70 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-emerald-950/70">
              <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100">
                {editingCrop ? `Edit ${editingCrop.name}` : "Register Crop Block"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-6 space-y-4 overflow-y-auto"
            >
              {formError && (
                <p className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-sm">
                  {formError}
                </p>
              )}

              {!editingCrop && (
                <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 space-y-2">
                  <label className="block text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                    Auto-Calibrate from Global Crop Database ({catalog.length} species)
                  </label>
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={catalogPickQuery}
                      onChange={(e) => setCatalogPickQuery(e.target.value)}
                      placeholder="Type Mango, Chickpea, Turmeric, Cotton, Avocado..."
                      className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  {matchingSpecs.length > 0 && (
                    <div className="rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#0B120E] divide-y divide-slate-100 dark:divide-emerald-950/60 max-h-40 overflow-y-auto">
                      {matchingSpecs.map((spec) => (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() => applySpecToForm(spec)}
                          className="w-full px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/50 flex items-center justify-between gap-2 text-xs"
                        >
                          <span>
                            <strong className="text-slate-900 dark:text-slate-100">
                              {spec.name}
                            </strong>{" "}
                            <span className="text-slate-400 italic">
                              ({spec.scientificName})
                            </span>
                          </span>
                          <span className="text-emerald-700 dark:text-emerald-400 shrink-0 font-mono">
                            {spec.optimalMoistureMin}–{spec.optimalMoistureMax}% · pH {spec.optimalPhMin}–{spec.optimalPhMax}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Crop Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Roma Tomatoes"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Cultivar / Variety
                  </label>
                  <input
                    type="text"
                    value={form.variety}
                    onChange={(e) => setForm({ ...form, variety: e.target.value })}
                    placeholder="e.g., San Marzano II"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Field Zone / Plot *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fieldZone}
                    onChange={(e) =>
                      setForm({ ...form, fieldZone: e.target.value })
                    }
                    placeholder="e.g., North Greenhouse B"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Growth Stage
                  </label>
                  <select
                    value={form.growthStage}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        growthStage: e.target.value as GrowthStage,
                      })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                  >
                    {GROWTH_STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {stage}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Area (ha)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={form.areaHectares}
                    onChange={(e) =>
                      setForm({ ...form, areaHectares: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Total Plants
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.plantCount}
                    onChange={(e) =>
                      setForm({ ...form, plantCount: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Diseased Count
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.diseasedPlants}
                    onChange={(e) =>
                      setForm({ ...form, diseasedPlants: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Planting Date
                  </label>
                  <input
                    type="date"
                    value={form.plantingDate}
                    onChange={(e) =>
                      setForm({ ...form, plantingDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Soil Moisture (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={form.soilMoisture}
                    onChange={(e) =>
                      setForm({ ...form, soilMoisture: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Min Target (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="95"
                    value={form.targetMoistureMin}
                    onChange={(e) =>
                      setForm({ ...form, targetMoistureMin: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Soil pH
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="3.5"
                    max="9.5"
                    value={form.soilPh}
                    onChange={(e) =>
                      setForm({ ...form, soilPh: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Nitrogen (ppm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.nitrogenPpm}
                    onChange={(e) =>
                      setForm({ ...form, nitrogenPpm: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Agronomy Notes
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Observations, fertigation schedule, or scouting notes..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-emerald-950/70">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium"
                >
                  {editingCrop ? "Save Changes" : "Save Crop Block"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
});
