import { memo, useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  CropRecord,
  DiseaseScanReport,
  IrrigationSchedule,
} from "../../types/agriculture";
import { formatShortDate } from "../../utils/weatherCodes";

interface ReportsHistoryViewProps {
  reports: DiseaseScanReport[];
  crops: CropRecord[];
  schedules: IrrigationSchedule[];
  onDeleteReport: (id: string) => void;
}

export const ReportsHistoryView = memo(function ReportsHistoryView({
  reports,
  crops,
  schedules,
  onDeleteReport,
}: ReportsHistoryViewProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "healthy" | "issues"
  >("all");
  const [selectedReport, setSelectedReport] =
    useState<DiseaseScanReport | null>(null);

  const filteredReports = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      const matchesQuery =
        !q ||
        r.suspectedDisease.toLowerCase().includes(q) ||
        r.cropName.toLowerCase().includes(q) ||
        r.plantIdentified.toLowerCase().includes(q);
      if (!matchesQuery) return false;
      if (statusFilter === "healthy") return r.healthStatus === "Healthy";
      if (statusFilter === "issues") return r.healthStatus !== "Healthy";
      return true;
    });
  }, [reports, query, statusFilter]);

  function handleDownloadCsv() {
    const headers = [
      "Report ID",
      "Date",
      "Crop / Zone",
      "Plant Identified",
      "Health Status",
      "Suspected Disease",
      "Severity",
      "Confidence (%)",
      "Demo Record",
    ];
    const rows = reports.map((r) => [
      r.id,
      r.analyzedAt,
      `"${r.cropName.replace(/"/g, '""')}"`,
      `"${r.plantIdentified.replace(/"/g, '""')}"`,
      r.healthStatus,
      `"${r.suspectedDisease.replace(/"/g, '""')}"`,
      r.severity,
      String(r.confidenceScore),
      r.isDemo ? "Yes" : "No",
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fieldsense-pathology-reports-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleExportJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      crops,
      diseaseReports: reports,
      irrigationSchedules: schedules,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `fieldsense-farm-backup-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            Reports & Diagnostic History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            {reports.length} archived pathology scans · {crops.length} active
            crop blocks · {schedules.length} irrigation records
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={reports.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#111A15] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 disabled:opacity-50 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Export Farm JSON
          </button>
        </div>
      </div>

      {/* Filter Strip */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-4 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B120E] rounded-lg overflow-x-auto">
          {(
            [
              { id: "all", label: "All Scans" },
              { id: "issues", label: "Issues Detected" },
              { id: "healthy", label: "Healthy Specimens" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search disease or crop..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Reports Grid */}
      {filteredReports.length === 0 ? (
        <div className="p-10 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 text-center">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            No diagnostic reports match your filter.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Run a new scan in Plant Disease Detection to record pathology history.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredReports.map((rep) => (
            <div
              key={rep.id}
              className="rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="h-44 bg-slate-100 dark:bg-[#0B120E] overflow-hidden">
                  <img
                    src={rep.imageDataUrl}
                    alt={rep.suspectedDisease}
                    width={480}
                    height={176}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {formatShortDate(rep.analyzedAt)}
                      {rep.isDemo ? " · Demo sample" : ""}
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        rep.healthStatus === "Healthy"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {rep.healthStatus} · {Math.round(rep.confidenceScore)}%
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-display font-semibold text-slate-900 dark:text-slate-100">
                    {rep.suspectedDisease}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {rep.cropName}
                  </p>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300 line-clamp-3">
                    {rep.summary}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-100 dark:border-emerald-950/60 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedReport(rep)}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Open Full Report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedReport?.id === rep.id) setSelectedReport(null);
                    onDeleteReport(rep.id);
                  }}
                  aria-label={`Delete report ${rep.suspectedDisease}`}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detail Modal */}
      {selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-xs">
          <div className="w-full max-w-2xl rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-900/70 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-emerald-950/70 gap-3">
              <div className="min-w-0">
                <h2 className="text-lg font-display font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {selectedReport.suspectedDisease}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedReport.cropName} · Confidence{" "}
                  {Math.round(selectedReport.confidenceScore)}% · Severity{" "}
                  {selectedReport.severity}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                aria-label="Close report"
                className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-5 overflow-y-auto">
              <img
                src={selectedReport.imageDataUrl}
                alt={selectedReport.suspectedDisease}
                width={640}
                height={224}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-52 sm:h-56 object-cover rounded-lg border border-slate-200 dark:border-emerald-950/70"
              />
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {selectedReport.summary}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-3 border-t border-slate-100 dark:border-emerald-950/60">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Visible Symptoms
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {selectedReport.visibleSymptoms.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Possible Causes
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {selectedReport.possibleCauses.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Preventive Measures
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {selectedReport.preventiveMeasures.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                    Treatment Plan
                  </h3>
                  <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-200 list-disc pl-4">
                    {selectedReport.treatmentPlan.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>

                {selectedReport.organicTreatments &&
                  selectedReport.organicTreatments.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                        Organic Treatments
                      </h3>
                      <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {selectedReport.organicTreatments.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {selectedReport.chemicalTreatments &&
                  selectedReport.chemicalTreatments.length > 0 && (
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                        Chemical Options & Safety
                      </h3>
                      <ul className="mt-2 space-y-1 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {selectedReport.chemicalTreatments.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>

              {selectedReport.whenToConsultExpert && (
                <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-[#0B120E] border border-slate-200 dark:border-emerald-950/70">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    When to Consult an Agricultural Expert
                  </h3>
                  <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                    {selectedReport.whenToConsultExpert}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
