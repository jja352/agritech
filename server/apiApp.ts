import "dotenv/config";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { GoogleGenAI } from "@google/genai";

let cachedAiKey = "";
let cachedAiClient: GoogleGenAI | null = null;

export function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    cachedAiKey = "";
    cachedAiClient = null;
    return null;
  }
  if (cachedAiClient && cachedAiKey === apiKey) {
    return cachedAiClient;
  }
  cachedAiKey = apiKey;
  cachedAiClient = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
  return cachedAiClient;
}

function normalizeMimeType(mime: string): string {
  const clean = mime.toLowerCase().trim().split(";")[0] ?? "";
  if (clean === "image/jpg") return "image/jpeg";
  return clean;
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Stay comfortably under Vercel's 4.5 MB serverless body cap
const MAX_BASE64_CHARS = 3_800_000;
const MIN_BASE64_CHARS = 120;
const DISEASE_AI_TIMEOUT_MS = 35_000;

// Simple per-IP sliding-window rate limiter for AI routes (30 req/min)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;

// Bounded server-side TTL caches for weather & geocoding responses
interface TimedCacheEntry<T> {
  expiresAt: number;
  data: T;
}
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const GEO_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_WEATHER_CACHE_ENTRIES = 50;
const weatherCache = new Map<string, TimedCacheEntry<Record<string, unknown>>>();
const geoSearchCache = new Map<string, TimedCacheEntry<unknown[]>>();

function setBoundedCache<T>(
  cache: Map<string, TimedCacheEntry<T>>,
  key: string,
  data: T,
  ttlMs: number
) {
  if (cache.size >= MAX_WEATHER_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) ?? []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    const oldest = timestamps[0] ?? now;
    const retryAfterSec = Math.max(
      1,
      Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)
    );
    rateBuckets.set(ip, timestamps);
    return { allowed: false, retryAfterSec };
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  return { allowed: true, retryAfterSec: 0 };
}

function isTransientRetryable(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes("503") ||
    msg.includes("unavailable") ||
    msg.includes("etimedout") ||
    msg.includes("econnreset")
  );
}

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  shouldAbort: () => boolean,
  maxRetries = 1
): Promise<T> {
  let attempt = 0;
  while (true) {
    if (shouldAbort()) {
      throw new Error("Request cancelled by client.");
    }
    try {
      return await fn();
    } catch (err) {
      if (
        attempt >= maxRetries ||
        !isTransientRetryable(err) ||
        shouldAbort()
      ) {
        throw err;
      }
      const backoffMs = 400 * Math.pow(2, attempt);
      attempt += 1;
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
}

function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  timeoutMessage: string
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error(timeoutMessage);
      err.name = "TimeoutError";
      reject(err);
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function classifyUpstreamAiError(err: unknown): {
  status: number;
  code: string;
  error: string;
} {
  if (err instanceof Error && err.name === "TimeoutError") {
    return {
      status: 504,
      code: "REQUEST_TIMEOUT",
      error:
        "The AI image diagnostic request timed out. Please retry with a clearer or smaller leaf photo.",
    };
  }

  const rawMsg =
    err instanceof Error ? err.message : "Failed to analyze plant image.";
  const lower = rawMsg.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("invalid_api_key") ||
    lower.includes("401") ||
    lower.includes("403")
  ) {
    return {
      status: 401,
      code: "INVALID_API_KEY",
      error:
        "AI service authentication failed due to an invalid or unauthorized GEMINI_API_KEY. Please check your environment configuration in Settings > Secrets.",
    };
  }

  if (
    lower.includes("429") ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota")
  ) {
    return {
      status: 429,
      code: "QUOTA_EXCEEDED",
      error:
        "AI API quota exceeded. Please wait briefly before retrying or check your Gemini API plan limits.",
    };
  }

  if (
    lower.includes("503") ||
    lower.includes("unavailable") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("fetch failed")
  ) {
    return {
      status: 503,
      code: "AI_UNAVAILABLE",
      error:
        "The Gemini AI service is temporarily unavailable or unreachable. Please retry shortly.",
    };
  }

  return {
    status: 502,
    code: "AI_UPSTREAM_ERROR",
    error: rawMsg,
  };
}

function getModelAndThinking(mode: "fast" | "detailed" | "vision"): {
  model: string;
  thinkingLevel?: "low" | "medium";
} {
  if (mode === "vision") {
    const model =
      process.env.AGRIBOT_VISION_MODEL?.trim() || "gemini-3.5-flash-lite";
    return model === "gemini-3.5-flash-lite"
      ? { model }
      : { model, thinkingLevel: "low" };
  }
  if (mode === "detailed") {
    const model =
      process.env.AGRIBOT_DETAILED_MODEL?.trim() || "gemini-3.5-flash-lite";
    return model === "gemini-3.5-flash-lite"
      ? { model, thinkingLevel: "low" }
      : { model, thinkingLevel: "medium" };
  }
  const model =
    process.env.AGRIBOT_FAST_MODEL?.trim() || "gemini-3.5-flash-lite";
  return model === "gemini-3.5-flash-lite"
    ? { model }
    : { model, thinkingLevel: "low" };
}

function parseJsonResponse(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function toStringArray(val: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(val)) return fallback;
  return val
    .map((item) => (typeof item === "string" ? item.trim() : ""))
    .filter(Boolean);
}

function normalizeConfidence(val: unknown): number {
  const num = typeof val === "number" && Number.isFinite(val) ? val : 0;
  const pct = num > 0 && num <= 1 ? num * 100 : num;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function createApiApp(): express.Express {
  const app = express();
  app.set("trust proxy", true);

  app.use(express.json({ limit: "4.5mb" }));

  // Ensure malformed or oversized JSON payloads return structured JSON instead of HTML
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (
      req.path.startsWith("/api") &&
      err &&
      typeof err === "object" &&
      "type" in err &&
      (err as { type?: string }).type === "entity.too.large"
    ) {
      res.status(413).json({
        code: "IMAGE_TOO_LARGE",
        error:
          "Uploaded image payload exceeds the 4.5 MB limit. Please upload a smaller or lower-resolution photo.",
      });
      return;
    }
    if (req.path.startsWith("/api") && err instanceof SyntaxError) {
      res.status(400).json({
        code: "INVALID_REQUEST_JSON",
        error: "Malformed request payload received by diagnostic API.",
      });
      return;
    }
    next(err);
  });

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getAiClient()),
      models: {
        fast: process.env.AGRIBOT_FAST_MODEL?.trim() || "gemini-3.5-flash-lite",
        detailed:
          process.env.AGRIBOT_DETAILED_MODEL?.trim() || "gemini-3.5-flash-lite",
        vision:
          process.env.AGRIBOT_VISION_MODEL?.trim() || "gemini-3.5-flash-lite",
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.post("/api/disease/analyze", async (req, res) => {
    try {
      const rate = checkRateLimit(req.ip || "local");
      if (!rate.allowed) {
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        res.status(429).json({
          code: "QUOTA_EXCEEDED",
          error: `Too many diagnostic requests. Please wait ${rate.retryAfterSec}s before retrying.`,
        });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          code: "AI_NOT_CONFIGURED",
          error:
            "AI diagnostic service is unavailable: GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets or your deployment environment variables.",
        });
        return;
      }

      const { imageBase64, mimeType, cropName, notes } = req.body ?? {};
      if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
        res.status(400).json({
          code: "INVALID_IMAGE",
          error: "Image payload is required. Please upload a plant leaf photo.",
        });
        return;
      }

      const dataUriMatch = imageBase64
        .trim()
        .match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);

      const detectedMime = dataUriMatch?.[1] ?? (typeof mimeType === "string" ? mimeType : "");
      const normalizedMime = normalizeMimeType(detectedMime);

      if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
        res.status(400).json({
          code: "UNSUPPORTED_IMAGE",
          error:
            "Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP plant image.",
        });
        return;
      }

      const cleanBase64 = (dataUriMatch?.[2] ?? imageBase64).replace(/\s+/g, "");
      if (cleanBase64.length < MIN_BASE64_CHARS) {
        res.status(400).json({
          code: "INVALID_IMAGE",
          error: "The uploaded image appears empty or corrupted. Please select a valid leaf photo.",
        });
        return;
      }
      if (cleanBase64.length > MAX_BASE64_CHARS) {
        res.status(413).json({
          code: "IMAGE_TOO_LARGE",
          error:
            "Image is too large after encoding (limit 4 MB). Please upload a smaller photo.",
        });
        return;
      }

      const promptLines = [
        "Analyze this plant or leaf image as an expert agricultural plant pathologist.",
        cropName ? `Selected crop context: ${String(cropName).slice(0, 120)}` : "",
        notes ? `Farmer field observations: ${String(notes).slice(0, 400)}` : "",
        "Requirements:",
        "- Return confidenceScore as a whole number percentage from 0 to 100 (e.g., 88, NOT 0.88).",
        "- If the image is blurry, poorly lit, obstructed, not a plant/leaf, or symptoms are ambiguous, set isUncertain=true, healthStatus='Inconclusive' (if unclear), and explain honestly what is unclear instead of guessing.",
        "- Provide practical organicTreatments and chemicalTreatments (with PPE, safety precautions, and pre-harvest interval warnings).",
        "- Provide clear guidance in whenToConsultExpert.",
      ]
        .filter(Boolean)
        .join("\n");

      const { model, thinkingLevel } = getModelAndThinking("vision");

      const interaction = await withTimeout(
        withTransientRetry(
          () =>
            ai.interactions.create({
              model,
              input: [
                {
                  type: "image",
                  mime_type: normalizedMime,
                  data: cleanBase64,
                },
                {
                  type: "text",
                  text: promptLines,
                },
              ],
              system_instruction:
                "You are an expert agricultural plant pathologist. Inspect only what is visible in the image. Never fabricate certainty when visual evidence is weak. Output accurate JSON matching the requested schema.",
              ...(thinkingLevel
                ? { generation_config: { thinking_level: thinkingLevel } }
                : {}),
              store: false,
              response_format: {
                type: "text",
                mime_type: "application/json",
                schema: {
                  type: "object",
                  properties: {
                    isPlantLeaf: { type: "boolean" },
                    isUncertain: { type: "boolean" },
                    plantIdentified: { type: "string" },
                    healthStatus: {
                      type: "string",
                      enum: [
                        "Healthy",
                        "Diseased",
                        "Nutrient Deficiency",
                        "Pest Damage",
                        "Inconclusive",
                      ],
                    },
                    suspectedDisease: { type: "string" },
                    confidenceScore: {
                      type: "number",
                      description: "Confidence percentage between 0 and 100.",
                    },
                    severity: {
                      type: "string",
                      enum: ["None", "Low", "Moderate", "High", "Critical"],
                    },
                    visibleSymptoms: { type: "array", items: { type: "string" } },
                    possibleCauses: { type: "array", items: { type: "string" } },
                    preventiveMeasures: {
                      type: "array",
                      items: { type: "string" },
                    },
                    treatmentPlan: { type: "array", items: { type: "string" } },
                    organicTreatments: {
                      type: "array",
                      items: { type: "string" },
                    },
                    chemicalTreatments: {
                      type: "array",
                      items: { type: "string" },
                    },
                    whenToConsultExpert: { type: "string" },
                    summary: { type: "string" },
                  },
                  required: [
                    "isPlantLeaf",
                    "isUncertain",
                    "plantIdentified",
                    "healthStatus",
                    "suspectedDisease",
                    "confidenceScore",
                    "severity",
                    "visibleSymptoms",
                    "possibleCauses",
                    "preventiveMeasures",
                    "treatmentPlan",
                    "organicTreatments",
                    "chemicalTreatments",
                    "whenToConsultExpert",
                    "summary",
                  ],
                },
              },
            }),
          () => false
        ),
        DISEASE_AI_TIMEOUT_MS,
        "Plant disease diagnostic request timed out."
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          code: "INVALID_AI_RESPONSE",
          error:
            "AI diagnostic model returned an empty response. Please retry.",
        });
        return;
      }

      const parsed = parseJsonResponse(rawText);
      if (!parsed || typeof parsed.suspectedDisease !== "string") {
        res.status(502).json({
          code: "INVALID_AI_RESPONSE",
          error:
            "AI diagnostic model returned an invalid response format. Please retry.",
        });
        return;
      }

      const confidenceScore = normalizeConfidence(parsed.confidenceScore);
      const isPlantLeaf =
        typeof parsed.isPlantLeaf === "boolean" ? parsed.isPlantLeaf : true;
      const healthStatus =
        typeof parsed.healthStatus === "string"
          ? parsed.healthStatus
          : "Inconclusive";
      const isUncertain =
        Boolean(parsed.isUncertain) ||
        !isPlantLeaf ||
        healthStatus === "Inconclusive" ||
        confidenceScore < 60;

      const normalizedAnalysis = {
        isPlantLeaf,
        isUncertain,
        plantIdentified:
          typeof parsed.plantIdentified === "string" &&
          parsed.plantIdentified.trim()
            ? parsed.plantIdentified.trim()
            : "Unidentified Specimen",
        healthStatus,
        suspectedDisease: parsed.suspectedDisease.trim(),
        confidenceScore,
        severity:
          typeof parsed.severity === "string" ? parsed.severity : "Moderate",
        visibleSymptoms: toStringArray(parsed.visibleSymptoms, [
          "No distinct foliar lesions clearly resolved.",
        ]),
        possibleCauses: toStringArray(parsed.possibleCauses, [
          "Insufficient visual resolution to confirm exact pathogen.",
        ]),
        preventiveMeasures: toStringArray(parsed.preventiveMeasures),
        treatmentPlan: toStringArray(parsed.treatmentPlan),
        organicTreatments: toStringArray(parsed.organicTreatments),
        chemicalTreatments: toStringArray(parsed.chemicalTreatments),
        whenToConsultExpert:
          typeof parsed.whenToConsultExpert === "string" &&
          parsed.whenToConsultExpert.trim()
            ? parsed.whenToConsultExpert.trim()
            : "Consult a local agricultural extension officer or plant pathology lab if symptoms spread rapidly or do not improve within 5–7 days.",
        summary:
          typeof parsed.summary === "string" && parsed.summary.trim()
            ? parsed.summary.trim()
            : "Diagnostic summary unavailable.",
      };

      res.json({
        analysis: normalizedAnalysis,
        analyzedAt: new Date().toISOString(),
        modelUsed: model,
      });
    } catch (err: unknown) {
      const classified = classifyUpstreamAiError(err);
      console.error("Disease analysis error:", classified.code);
      res.status(classified.status).json({
        code: classified.code,
        error: classified.error,
      });
    }
  });

  app.post("/api/assistant/chat", async (req, res) => {
    const serverStartMs = Date.now();
    let clientDisconnected = false;
    res.on("close", () => {
      if (!res.writableEnded) {
        clientDisconnected = true;
      }
    });

    try {
      const rate = checkRateLimit(req.ip || "local");
      if (!rate.allowed) {
        res.setHeader("Retry-After", String(rate.retryAfterSec));
        res.status(429).json({
          code: "QUOTA_EXCEEDED",
          error: `Rate limit reached. Please wait ${rate.retryAfterSec}s before sending another message.`,
        });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          code: "AI_NOT_CONFIGURED",
          error:
            "AgriBot requires GEMINI_API_KEY configured in Settings > Secrets.",
        });
        return;
      }

      const {
        message,
        history,
        olderSummary,
        farmContext,
        imageBase64,
        mimeType,
        specialty,
        depthMode,
        mode,
      } = req.body ?? {};

      if (typeof message !== "string" || !message.trim()) {
        res.status(400).json({ error: "Message text is required." });
        return;
      }

      const trimmedMessage = message.trim().slice(0, 4000);

      let attachmentBlock: {
        type: "image";
        mime_type: string;
        data: string;
      } | null = null;

      if (typeof imageBase64 === "string" && imageBase64.trim()) {
        const dataUriMatch = imageBase64
          .trim()
          .match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/s);
        const normalizedMime = normalizeMimeType(
          dataUriMatch?.[1] ??
            (typeof mimeType === "string" ? mimeType : "image/jpeg")
        );
        if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
          res.status(400).json({
            error:
              "Unsupported attachment format. Please use JPG, JPEG, PNG, or WEBP.",
          });
          return;
        }
        const cleanData = (dataUriMatch?.[2] ?? imageBase64).replace(/\s+/g, "");
        if (cleanData.length > MAX_BASE64_CHARS) {
          res.status(413).json({
            error:
              "Attached image is too large. Please upload an image under 4 MB.",
          });
          return;
        }
        attachmentBlock = {
          type: "image",
          mime_type: normalizedMime,
          data: cleanData,
        };
      }

      const resolvedMode: "fast" | "detailed" | "vision" = attachmentBlock
        ? "vision"
        : mode === "detailed"
        ? "detailed"
        : "fast";

      const { model, thinkingLevel } = getModelAndThinking(resolvedMode);

      const depthLine =
        depthMode === "scientific"
          ? "Use scientific agronomy/pathology terminology with exact metrics."
          : "Use clear, practical language accessible to farmers while keeping scientific accuracy.";

      const lengthLine =
        resolvedMode === "fast"
          ? "Be concise and direct (2-5 short sentences or 3-4 bullets)."
          : resolvedMode === "vision"
          ? "Analyze the attached plant/pest/soil image carefully: list visible symptoms, likely cause, and practical treatment."
          : "Provide structured, thorough agronomic reasoning with concrete rates, timings, and prevention.";

      const specialtyLine =
        specialty && specialty !== "All Domains"
          ? `Focus: ${String(specialty).slice(0, 60)}.`
          : "";

      const compactContext =
        typeof farmContext === "string" && farmContext.trim()
          ? `\nFarm:\n${farmContext.trim().slice(0, 1800)}`
          : "";

      const summaryLine =
        typeof olderSummary === "string" && olderSummary.trim()
          ? `\nContext: ${olderSummary.trim().slice(0, 500)}`
          : "";

      const systemInstruction = [
        "You are AgriBot, an expert agricultural scientist, plant pathologist, soil & irrigation consultant.",
        "Reply in the exact language and script of the user's latest message (English, Urdu, Roman Urdu, Sindhi, Punjabi, Arabic, Pashto, etc.).",
        specialtyLine,
        depthLine,
        lengthLine,
        summaryLine,
        compactContext,
      ]
        .filter(Boolean)
        .join("\n");

      type InteractionTurn = {
        type: "user_input" | "model_output";
        content: Array<
          | { type: "text"; text: string }
          | { type: "image"; mime_type: string; data: string }
        >;
      };

      const priorTurns: InteractionTurn[] = [];
      let promptChars = systemInstruction.length + trimmedMessage.length;

      if (Array.isArray(history)) {
        for (const item of history.slice(-6)) {
          if (
            item &&
            typeof item.text === "string" &&
            item.text.trim() &&
            (item.role === "user" || item.role === "model")
          ) {
            const textSlice = item.text.slice(0, 750);
            promptChars += textSlice.length;
            priorTurns.push({
              type: item.role === "user" ? "user_input" : "model_output",
              content: [{ type: "text", text: textSlice }],
            });
          }
        }
      }

      const currentUserContent: InteractionTurn["content"] = [];
      if (attachmentBlock) {
        currentUserContent.push(attachmentBlock);
      }
      currentUserContent.push({ type: "text", text: trimmedMessage });

      const inputPayload =
        priorTurns.length > 0 || attachmentBlock
          ? [
              ...priorTurns,
              {
                type: "user_input" as const,
                content: currentUserContent,
              },
            ]
          : trimmedMessage;

      res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders?.();

      const stream = await withTransientRetry(
        () =>
          ai.interactions.create({
            model,
            input: inputPayload,
            system_instruction: systemInstruction,
            ...(thinkingLevel
              ? { generation_config: { thinking_level: thinkingLevel } }
              : {}),
            stream: true,
            store: false,
          }),
        () => clientDisconnected
      );

      let firstTokenMs: number | null = null;

      for await (const event of stream) {
        if (clientDisconnected) {
          break;
        }
        if (
          event.event_type === "step.delta" &&
          event.delta.type === "text" &&
          event.delta.text
        ) {
          if (firstTokenMs === null) {
            firstTokenMs = Date.now() - serverStartMs;
          }
          res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
        }
      }

      if (!clientDisconnected) {
        const totalMs = Date.now() - serverStartMs;
        res.write(
          `data: ${JSON.stringify({
            done: true,
            metrics: {
              modeUsed: resolvedMode,
              ttftMs: firstTokenMs ?? totalMs,
              totalMs,
              promptChars,
            },
          })}\n\n`
        );
        res.end();
      }
    } catch (err: unknown) {
      const classified = classifyUpstreamAiError(err);
      if (!clientDisconnected) {
        if (!res.headersSent) {
          res.status(classified.status).json({
            code: classified.code,
            error: classified.error,
          });
        } else {
          res.write(`data: ${JSON.stringify({ error: classified.error })}\n\n`);
          res.end();
        }
      }
    }
  });

  app.get("/api/weather/search", async (req, res) => {
    try {
      const q = String(req.query.q ?? "").trim();
      if (!q || q.length < 2) {
        res.json({ results: [] });
        return;
      }

      const normalizedKey = q.toLowerCase();
      const cached = geoSearchCache.get(normalizedKey);
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader(
          "Cache-Control",
          "public, max-age=600, stale-while-revalidate=1800"
        );
        res.setHeader("X-Cache", "HIT");
        res.json({ results: cached.data });
        return;
      }

      const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
        q
      )}&count=6&language=en&format=json`;
      const geoRes = await fetch(geoUrl);
      if (!geoRes.ok) {
        throw new Error(`Geocoding service responded with ${geoRes.status}`);
      }
      const data = (await geoRes.json()) as {
        results?: Array<{
          id: number;
          name: string;
          latitude: number;
          longitude: number;
          country?: string;
          admin1?: string;
          timezone?: string;
        }>;
      };

      const formattedResults = (data.results ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(", "),
        latitude: r.latitude,
        longitude: r.longitude,
        timezone: r.timezone ?? "auto",
      }));

      setBoundedCache(geoSearchCache, normalizedKey, formattedResults, GEO_CACHE_TTL_MS);
      res.setHeader(
        "Cache-Control",
        "public, max-age=600, stale-while-revalidate=1800"
      );
      res.setHeader("X-Cache", "MISS");
      res.json({ results: formattedResults });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Location search failed.";
      res.status(500).json({ error: message });
    }
  });

  app.get("/api/weather", async (req, res) => {
    try {
      let lat = req.query.lat ? Number(req.query.lat) : NaN;
      let lon = req.query.lon ? Number(req.query.lon) : NaN;
      let locationName = String(req.query.locationName ?? "").trim();

      if (Number.isNaN(lat) || Number.isNaN(lon)) {
        const city = String(req.query.city ?? "Salinas").trim();
        const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
          city
        )}&count=1&language=en&format=json`;
        const geoRes = await fetch(geoUrl);
        if (geoRes.ok) {
          const geoData = (await geoRes.json()) as {
            results?: Array<{
              name: string;
              admin1?: string;
              country?: string;
              latitude: number;
              longitude: number;
            }>;
          };
          const match = geoData.results?.[0];
          if (match) {
            lat = match.latitude;
            lon = match.longitude;
            locationName = [match.name, match.admin1, match.country]
              .filter(Boolean)
              .join(", ");
          }
        }
        if (Number.isNaN(lat) || Number.isNaN(lon)) {
          lat = 36.6777;
          lon = -121.6555;
          locationName = locationName || "Salinas, California, United States";
        }
      }

      const forceRefresh = req.query.refresh === "1";
      const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;
      const cached = !forceRefresh ? weatherCache.get(cacheKey) : undefined;
      if (cached && cached.expiresAt > Date.now()) {
        res.setHeader(
          "Cache-Control",
          "public, max-age=180, stale-while-revalidate=300"
        );
        res.setHeader("X-Cache", "HIT");
        res.json({
          ...cached.data,
          ...(locationName ? { locationName } : {}),
        });
        return;
      }

      const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
      forecastUrl.searchParams.set("latitude", String(lat));
      forecastUrl.searchParams.set("longitude", String(lon));
      forecastUrl.searchParams.set(
        "current",
        "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m"
      );
      forecastUrl.searchParams.set(
        "hourly",
        "temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,soil_moisture_0_to_1cm,et0_fao_evapotranspiration"
      );
      forecastUrl.searchParams.set(
        "daily",
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,et0_fao_evapotranspiration"
      );
      forecastUrl.searchParams.set("timezone", "auto");
      forecastUrl.searchParams.set("forecast_days", "7");

      const weatherRes = await fetch(forecastUrl.toString());
      if (!weatherRes.ok) {
        throw new Error(`Weather API responded with ${weatherRes.status}`);
      }
      const weatherJson = (await weatherRes.json()) as Record<string, unknown>;

      const payload: Record<string, unknown> = {
        locationName: locationName || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        latitude: lat,
        longitude: lon,
        fetchedAt: new Date().toISOString(),
        ...weatherJson,
      };

      setBoundedCache(weatherCache, cacheKey, payload, WEATHER_CACHE_TTL_MS);
      res.setHeader(
        "Cache-Control",
        "public, max-age=180, stale-while-revalidate=300"
      );
      res.setHeader("X-Cache", "MISS");
      res.json(payload);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to load live weather.";
      console.error("Weather fetch error:", message);
      res.status(502).json({ error: message });
    }
  });

  // Always return JSON for unknown /api routes (never HTML fallback)
  app.use("/api", (_req, res) => {
    res.status(404).json({
      code: "ENDPOINT_NOT_FOUND",
      error: "Diagnostic or telemetry API endpoint not found.",
    });
  });

  return app;
}
