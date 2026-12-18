import { memo, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  FileCheck2,
  FlaskConical,
  HelpCircle,
  Leaf,
  Loader2,
  Printer,
  RotateCcw,
  ScanSearch,
  ShieldAlert,
  Sprout,
  Stethoscope,
  Upload,
  X,
} from "lucide-react";
import {
  AgriBotSpecialty,
  CropRecord,
  DiseaseAnalysisResult,
  DiseaseScanReport,
} from "../../types/agriculture";
import type { GlobalCropSpec } from "../../data/globalCropDatabase";
import { compressPlantImage } from "../../utils/imageOptimizer";

interface PlantDiseaseViewProps {
  crops: CropRecord[];
  catalog: GlobalCropSpec[];
  aiConfigured: boolean | null;
  onSaveReport: (report: DiseaseScanReport) => void;
  onAskAgriBot: (prompt: {
    text: string;
    specialty?: AgriBotSpecialty;
    imageDataUrl?: string;
    mimeType?: string;
  }) => void;
}

const SAMPLE_SPECIMENS = [
  {
    label: "Early Blight Leaf Sample",
    cropHint: "Roma Tomatoes",
    url: "/src/assets/images/leaf_blight_sample_1797419736484.webp",
  },
  {
    label: "Powdery Mildew Sample",
    cropHint: "Butternut Squash",
    url: "/src/assets/images/leaf_powdery_mildew_1797419735897.webp",
  },
  {
    label: "Healthy Foliage Sample",
    cropHint: "Bell Peppers",
    url: "/src/assets/images/leaf_healthy_sample_1797419734857.webp",
  },
];

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_CLIENT_DATAURL_CHARS = 3_600_000;
const DISEASE_REQUEST_TIMEOUT_MS = 45_000;

function formatApiErrorMessage(
  status: number,
  code?: string,
  serverMsg?: string
): string {
  if (code === "INVALID_API_KEY" || status === 401 || status === 403) {
    return (
      serverMsg ||
      "Invalid or unauthorized GEMINI_API_KEY. Verify your API key configuration in Settings > Secrets."
    );
  }
  if (code === "QUOTA_EXCEEDED" || status === 429) {
    return (
      serverMsg ||
      "AI API quota exceeded. Please wait briefly and click Retry without re-uploading."
    );
  }
  if (
    code === "UNSUPPORTED_IMAGE" ||
    code === "INVALID_IMAGE" ||
    code === "IMAGE_TOO_LARGE" ||
    status === 400 ||
    status === 413
  ) {
    return (
      serverMsg ||
      "Unsupported or oversized image. Please upload a clear JPG, PNG, or WEBP leaf photo under 4 MB."
    );
  }
  if (code === "ENDPOINT_NOT_FOUND" || status === 404) {
    return "Diagnostic API endpoint (/api/disease/analyze) was not found on the server. Ensure backend/serverless routes are deployed.";
  }
  if (code === "REQUEST_TIMEOUT" || status === 408 || status === 504) {
    return (
      serverMsg ||
      "The diagnostic request timed out waiting for AI analysis. Click Retry to try again."
    );
  }
  if (code === "INVALID_AI_RESPONSE" || status === 502) {
    return (
      serverMsg ||
      "The AI model returned an invalid response format. Please click Retry."
    );
  }
  if (
    code === "AI_NOT_CONFIGURED" ||
    code === "AI_UNAVAILABLE" ||
    status === 503
  ) {
    return (
      serverMsg ||
      "AI diagnostic service is currently unavailable. Check GEMINI_API_KEY configuration and retry."
    );
  }
  return (
    serverMsg ||
    `Diagnostic endpoint returned HTTP ${status}. Please retry.`
  );
}

export const PlantDiseaseView = memo(function PlantDiseaseView({
  crops,
  catalog,
  aiConfigured,
  onSaveReport,
  onAskAgriBot,
}: PlantDiseaseViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const analyzingRef = useRef(false);

  const [selectedCropId, setSelectedCropId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>("image/jpeg");
  const [fileName, setFileName] = useState<string>("");
  const [imageMeta, setImageMeta] = useState<string>("");
  const [processingImage, setProcessingImage] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DiseaseAnalysisResult | null>(null);
  const [analyzedAt, setAnalyzedAt] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  async function handleFile(file: File) {
    if (analyzingRef.current) return;
    setError(null);
    setResult(null);

    const type = file.type.toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const validExt = ["jpg", "jpeg", "png", "webp"].includes(ext);

    if (!ALLOWED_TYPES.has(type) && !validExt) {
      setError(
        "Unsupported image type. Please upload a JPG, JPEG, PNG, or WEBP plant photo."
      );
      return;
    }

    if (file.size === 0) {
      setError("The selected image file is empty. Please choose a valid photo.");
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setError(
        "Image exceeds the 15 MB upload limit. Please select a smaller file."
      );
      return;
    }

    setProcessingImage(true);
    try {
      const optimized = await compressPlantImage(file);
      if (optimized.dataUrl.length > MAX_CLIENT_DATAURL_CHARS) {
        setError(
          "Image remains too large after optimization. Please upload a smaller or cropped leaf image."
        );
        return;
      }
      setPreviewUrl(optimized.dataUrl);
      setMimeType(optimized.mimeType);
      setFileName(file.name);
      const kb = Math.max(1, Math.round(optimized.compressedBytes / 1024));
      setImageMeta(
        `${optimized.width && optimized.height ? `${optimized.width}×${optimized.height} · ` : ""}${kb} KB (${optimized.processingMs} ms)`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read or decode the selected image file."
      );
    } finally {
      setProcessingImage(false);
    }
  }

  async function loadSampleSpecimen(sample: (typeof SAMPLE_SPECIMENS)[number]) {
    if (analyzingRef.current) return;
    setError(null);
    setResult(null);
    setProcessingImage(true);
    try {
      const response = await fetch(sample.url);
      if (!response.ok) {
        throw new Error(`Sample image request failed (${response.status}).`);
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        throw new Error("Sample asset did not return a valid image.");
      }
      const sampleFile = new File([blob], `${sample.label}.webp`, {
        type: blob.type || "image/webp",
      });
      const optimized = await compressPlantImage(sampleFile);
      setPreviewUrl(optimized.dataUrl);
      setMimeType(optimized.mimeType);
      setFileName(sample.label);
      const kb = Math.max(1, Math.round(optimized.compressedBytes / 1024));
      setImageMeta(
        `${optimized.width && optimized.height ? `${optimized.width}×${optimized.height} · ` : ""}${kb} KB`
      );
      const matchingCrop = crops.find((c) =>
        c.name.toLowerCase().includes(sample.cropHint.toLowerCase())
      );
      if (matchingCrop) {
        setSelectedCropId(matchingCrop.id);
      }
    } catch {
      setError("Unable to load sample botanical specimen image. Please try uploading a file.");
    } finally {
      setProcessingImage(false);
    }
  }

  async function handleAnalyze() {
    if (analyzingRef.current || processingImage) return;
    if (!previewUrl) {
      setError("Please upload or select a plant leaf image first.");
      return;
    }

    analyzingRef.current = true;
    setAnalyzing(true);
    setError(null);
    setResult(null);

    const linkedCrop = crops.find((c) => c.id === selectedCropId);
    const linkedCatalogCrop = !linkedCrop
      ? catalog.find((c) => c.id === selectedCropId)
      : undefined;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      DISEASE_REQUEST_TIMEOUT_MS
    );

    try {
      const res = await fetch("/api/disease/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          cropName: linkedCrop
            ? `${linkedCrop.name} (${linkedCrop.variety})`
            : linkedCatalogCrop
            ? `${linkedCatalogCrop.name} (${linkedCatalogCrop.scientificName})`
            : "",
          notes,
        }),
      });

      const rawBody = await res.text();
      let data: {
        code?: string;
        error?: string;
        analysis?: DiseaseAnalysisResult;
        analyzedAt?: string;
      } | null = null;

      if (rawBody) {
        try {
          data = JSON.parse(rawBody);
        } catch {
          data = null;
        }
      }

      if (!res.ok) {
        setError(formatApiErrorMessage(res.status, data?.code, data?.error));
        return;
      }

      if (!data?.analysis || typeof data.analysis.suspectedDisease !== "string") {
        setError(
          "The AI diagnostic endpoint returned an unexpected or incomplete response. Please click Retry."
        );
        return;
      }

      const analysis = data.analysis;
      const timestamp = data.analyzedAt || new Date().toISOString();
      setResult(analysis);
      setAnalyzedAt(timestamp);

      const newReport: DiseaseScanReport = {
        ...analysis,
        id: `scan-${Date.now()}`,
        cropId: linkedCrop?.id,
        cropName: linkedCrop
          ? `${linkedCrop.name} · ${linkedCrop.fieldZone}`
          : linkedCatalogCrop
          ? linkedCatalogCrop.name
          : analysis.plantIdentified || fileName || "Uploaded Specimen",
        imageDataUrl: previewUrl,
        analyzedAt: timestamp,
        isDemo: false,
      };
      onSaveReport(newReport);
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError(
          "Request timeout: AI image analysis took too long to respond. Click Retry without re-uploading."
        );
      } else if (typeof navigator !== "undefined" && !navigator.onLine) {
        setError(
          "You appear to be offline. Reconnect to the internet and click Retry."
        );
      } else {
        setError(
          "Network failure while contacting /api/disease/analyze. Check your connection or backend availability and click Retry."
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      analyzingRef.current = false;
      setAnalyzing(false);
    }
  }

  function clearImage() {
    if (analyzingRef.current) return;
    setPreviewUrl(null);
    setFileName("");
    setImageMeta("");
    setResult(null);
    setError(null);
    setAnalyzedAt(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  const showUncertaintyNotice =
    Boolean(result) &&
    (Boolean(result?.isUncertain) ||
      !result?.isPlantLeaf ||
      result?.healthStatus === "Inconclusive" ||
      (result?.confidenceScore ?? 0) < 60);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
          AI Plant Disease Detection
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
          Upload a clear photograph of affected leaves or stems (JPG, JPEG, PNG,
          or WEBP) for real-time AI pathology screening and treatment guidance.
        </p>
      </div>

      {aiConfigured === false && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-semibold">AI Diagnostic Service Not Configured</p>
            <p className="mt-0.5 text-xs">
              No GEMINI_API_KEY is detected on the server. Add your key in{" "}
              <span className="font-semibold">Settings &gt; Secrets</span> (or
              Vercel Environment Variables) to run live image diagnostics.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Upload & Controls */}
        <div className="lg:col-span-5 p-4 sm:p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 space-y-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              1. Associate with Registered or Global Crop (Optional)
            </label>
            <select
              value={selectedCropId}
              onChange={(e) => setSelectedCropId(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
            >
              <option value="">Unassigned / Auto-detect species</option>
              {crops.length > 0 && (
                <optgroup label="My Registered Farm Crops">
                  {crops.map((crop) => (
                    <option key={crop.id} value={crop.id}>
                      {crop.name} — {crop.fieldZone}
                    </option>
                  ))}
                </optgroup>
              )}
              <optgroup label={`Global Crop Database (${catalog.length})`}>
                {catalog.map((spec) => (
                  <option key={spec.id} value={spec.id}>
                    {spec.name} ({spec.category})
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              2. Leaf Specimen Image (JPG, JPEG, PNG, WEBP)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
              }}
              className="hidden"
            />

            {!previewUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    fileInputRef.current?.click();
                  }
                }}
                className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  dragActive
                    ? "border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40"
                    : "border-slate-300 dark:border-emerald-900/70 hover:border-emerald-600 bg-slate-50/60 dark:bg-[#0B120E]"
                }`}
              >
                {processingImage ? (
                  <>
                    <Loader2 className="h-8 w-8 mx-auto text-emerald-700 dark:text-emerald-400 animate-spin" />
                    <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                      Optimizing image for AI inspection...
                    </p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 mx-auto text-emerald-700 dark:text-emerald-400" />
                    <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                      Click to upload or drag leaf photo here
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Supports JPG, JPEG, PNG, WEBP up to 15 MB (auto-optimized)
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-emerald-900/70 bg-slate-100 dark:bg-[#0B120E]">
                <img
                  src={previewUrl}
                  alt="Uploaded plant specimen preview"
                  width={960}
                  height={717}
                  decoding="async"
                  className="w-full h-56 sm:h-64 object-cover"
                />
                <button
                  type="button"
                  onClick={clearImage}
                  disabled={analyzing}
                  aria-label="Remove image"
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-slate-950/70 text-white hover:bg-slate-950 disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
                <div className="px-3 py-2 bg-white/95 dark:bg-[#111A15]/95 border-t border-slate-200 dark:border-emerald-950/70 flex items-center justify-between text-xs gap-2">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {fileName}
                  </span>
                  <span className="font-mono tabular-nums text-slate-400 uppercase shrink-0">
                    {imageMeta ? `${imageMeta} · ` : ""}
                    {mimeType.replace("image/", "")}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Or load a sample botanical specimen for live AI inspection:
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_SPECIMENS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  disabled={analyzing || processingImage}
                  onClick={() => void loadSampleSpecimen(sample)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-slate-50 dark:bg-[#0B120E] hover:border-emerald-600 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-50"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              3. Field Observations (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Spots began on lower leaves after 3 days of morning fog..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleAnalyze()}
            disabled={!previewUrl || analyzing || processingImage}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing Foliage with AI...
              </>
            ) : (
              <>
                <ScanSearch className="h-4 w-4" />
                Run AI Disease Analysis
              </>
            )}
          </button>
        </div>

        {/* Right Diagnostic Report */}
        <div className="lg:col-span-7 p-4 sm:p-6 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold">Analysis Unavailable</p>
                  <p className="mt-1 break-words">{error}</p>
                </div>
              </div>
              {previewUrl && (
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={analyzing}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium shrink-0 disabled:opacity-50 self-start"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              )}
            </div>
          )}

          {!result && !analyzing && !error && (
            <div className="py-16 text-center max-w-md mx-auto">
              <Sprout className="h-10 w-10 mx-auto text-emerald-700/60 dark:text-emerald-400/60" />
              <h2 className="mt-4 text-lg font-display font-semibold text-slate-900 dark:text-slate-100">
                Pathology Diagnostic Report
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Upload a leaf photograph or load one of the botanical samples on
                the left, then run AI analysis to generate a clinical crop
                health report with symptoms, organic and chemical treatments,
                and prevention steps.
              </p>
            </div>
          )}

          {analyzing && (
            <div className="py-16 text-center">
              <Loader2 className="h-9 w-9 mx-auto text-emerald-700 dark:text-emerald-400 animate-spin" />
              <p className="mt-4 text-sm font-medium text-slate-900 dark:text-slate-100">
                Inspecting leaf lesions, chlorosis patterns, and fungal markers...
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Results are generated live from the visual pathology model.
              </p>
            </div>
          )}

          {result && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-emerald-950/70">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span>{result.plantIdentified}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {analyzedAt
                        ? new Date(analyzedAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Just now"}
                    </span>
                  </div>
                  <h2 className="mt-1 text-xl font-display font-bold text-slate-900 dark:text-slate-100">
                    {result.suspectedDisease}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-4 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 font-semibold ${
                        result.healthStatus === "Healthy"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : result.healthStatus === "Inconclusive" ||
                            !result.isPlantLeaf
                          ? "text-slate-600 dark:text-slate-300"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {result.healthStatus === "Healthy" ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <AlertTriangle className="h-4 w-4" />
                      )}
                      Status: {result.healthStatus}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300">
                      Severity:{" "}
                      <strong className="font-semibold">{result.severity}</strong>
                    </span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      Confidence:{" "}
                      <strong>{Math.round(result.confidenceScore)}%</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    <FileCheck2 className="h-4 w-4" />
                    Saved
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAgriBot({
                        text: `I just scanned ${result.plantIdentified} and received a diagnosis of "${result.suspectedDisease}" (Severity: ${result.severity}, Confidence: ${Math.round(result.confidenceScore)}%, Status: ${result.healthStatus}). What immediate field steps, spray intervals, and organic vs. chemical options do you recommend?`,
                        specialty: "Plant Pathology",
                        imageDataUrl: previewUrl ?? undefined,
                        mimeType,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    Ask AgriBot Follow-up
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-900/70 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print
                  </button>
                </div>
              </div>

              {showUncertaintyNotice && (
                <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/70 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                  <HelpCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-semibold text-xs uppercase tracking-wide">
                      {!result.isPlantLeaf
                        ? "Non-Foliage / Unclear Specimen"
                        : "Diagnostic Uncertainty Notice"}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed">
                      {!result.isPlantLeaf
                        ? "The uploaded image does not clearly depict plant foliage or crop tissue. Please capture a sharp, well-lit close-up of the affected leaf for accurate pathology screening."
                        : "Visual indicators are partially ambiguous or confidence is below 60%. Avoid high-risk chemical sprays until you confirm with a sharper daylight photo or local agricultural extension test."}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                  Diagnostic Summary
                </h3>
                <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {result.summary}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-emerald-950/60">
                <div>
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                    Visual Symptoms Detected
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {result.visibleSymptoms.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                    Possible Causes
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {result.possibleCauses.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-display font-semibold text-emerald-800 dark:text-emerald-400">
                    Recommended Treatment Plan
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-disc pl-4">
                    {result.treatmentPlan.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100">
                    Prevention Methods
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {result.preventiveMeasures.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>

                {result.organicTreatments && result.organicTreatments.length > 0 && (
                  <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50">
                    <h3 className="text-sm font-display font-semibold text-emerald-800 dark:text-emerald-400 inline-flex items-center gap-1.5">
                      <Leaf className="h-4 w-4" />
                      Organic Treatment Options
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-200 list-disc pl-4">
                      {result.organicTreatments.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.chemicalTreatments && result.chemicalTreatments.length > 0 && (
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B120E] border border-slate-200 dark:border-emerald-950/70">
                    <h3 className="text-sm font-display font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                      <FlaskConical className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      Chemical Options & Safety Precautions
                    </h3>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-4">
                      {result.chemicalTreatments.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {result.whenToConsultExpert && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B120E] border border-slate-200 dark:border-emerald-950/70 flex items-start gap-2.5">
                  <Stethoscope className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                      When to Consult an Agricultural Expert
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {result.whenToConsultExpert}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
