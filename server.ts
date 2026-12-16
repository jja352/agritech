import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "6mb" }));

let cachedAiKey = "";
let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI | null {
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
  const clean = mime.toLowerCase().trim();
  if (clean === "image/jpg") return "image/jpeg";
  return clean;
}

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_BASE64_CHARS = 4_500_000; // ~3.3 MB binary max

// Simple per-IP sliding-window rate limiter for AI routes (30 req/min)
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;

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

function isRetryableStatus(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("resource_exhausted") ||
    msg.includes("unavailable") ||
    msg.includes("etimedout") ||
    msg.includes("econnreset")
  );
}

async function withTransientRetry<T>(
  fn: () => Promise<T>,
  shouldAbort: () => boolean,
  maxRetries = 2
): Promise<T> {
  let attempt = 0;
  while (true) {
    if (shouldAbort()) {
      throw new Error("Request cancelled by client.");
    }
    try {
      return await fn();
    } catch (err) {
      if (attempt >= maxRetries || !isRetryableStatus(err) || shouldAbort()) {
        throw err;
      }
      const backoffMs = 350 * Math.pow(3, attempt);
      attempt += 1;
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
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
        error: `Too many requests. Please wait ${rate.retryAfterSec}s before retrying.`,
      });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: "AI_NOT_CONFIGURED",
        error:
          "Gemini AI is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable plant disease diagnostics.",
      });
      return;
    }

    const { imageBase64, mimeType, cropName, notes } = req.body ?? {};
    if (typeof imageBase64 !== "string" || !imageBase64.trim()) {
      res.status(400).json({ error: "Image payload is required." });
      return;
    }
    if (typeof mimeType !== "string") {
      res.status(400).json({ error: "Image MIME type is required." });
      return;
    }

    const normalizedMime = normalizeMimeType(mimeType);
    if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
      res.status(400).json({
        error: "Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP.",
      });
      return;
    }

    const cleanBase64 = imageBase64.replace(
      /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
      ""
    );
    if (cleanBase64.length > MAX_BASE64_CHARS) {
      res.status(413).json({
        error: "Image is too large after encoding. Please upload an image under 4 MB.",
      });
      return;
    }

    const promptLines = [
      "Analyze this plant/leaf image as a plant pathologist.",
      cropName ? `Crop: ${String(cropName).slice(0, 120)}` : "",
      notes ? `Notes: ${String(notes).slice(0, 300)}` : "",
      "If not plant tissue, set isPlantLeaf=false. Do not fabricate certainty; give honest confidenceScore (0-100).",
    ]
      .filter(Boolean)
      .join("\n");

    const { model, thinkingLevel } = getModelAndThinking("vision");

    const interaction = await withTransientRetry(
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
            "Expert plant pathologist. Output accurate leaf diagnostics, symptoms, causes, prevention, and treatments.",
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
                confidenceScore: { type: "number" },
                severity: {
                  type: "string",
                  enum: ["None", "Low", "Moderate", "High", "Critical"],
                },
                visibleSymptoms: { type: "array", items: { type: "string" } },
                possibleCauses: { type: "array", items: { type: "string" } },
                preventiveMeasures: { type: "array", items: { type: "string" } },
                treatmentPlan: { type: "array", items: { type: "string" } },
                summary: { type: "string" },
              },
              required: [
                "isPlantLeaf",
                "plantIdentified",
                "healthStatus",
                "suspectedDisease",
                "confidenceScore",
                "severity",
                "visibleSymptoms",
                "possibleCauses",
                "preventiveMeasures",
                "treatmentPlan",
                "summary",
              ],
            },
          },
        }),
      () => false
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({
        error: "AI model returned an empty diagnostic response. Please retry.",
      });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      analysis: parsed,
      analyzedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to analyze plant image.";
    console.error("Disease analysis error");
    res.status(500).json({ error: message });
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
      const normalizedMime = normalizeMimeType(
        typeof mimeType === "string" ? mimeType : "image/jpeg"
      );
      if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
        res.status(400).json({
          error:
            "Unsupported attachment format. Please use JPG, JPEG, PNG, or WEBP.",
        });
        return;
      }
      const cleanData = imageBase64.replace(
        /^data:image\/[a-zA-Z0-9+.-]+;base64,/,
        ""
      );
      if (cleanData.length > MAX_BASE64_CHARS) {
        res.status(413).json({
          error: "Attached image is too large. Please upload an image under 4 MB.",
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
    const rawMsg =
      err instanceof Error ? err.message : "AgriBot request failed.";
    const safeMsg = rawMsg.includes("API_KEY")
      ? "AI authentication failed. Check GEMINI_API_KEY in Settings > Secrets."
      : rawMsg;
    if (!clientDisconnected) {
      if (!res.headersSent) {
        res.status(500).json({ error: safeMsg });
      } else {
        res.write(`data: ${JSON.stringify({ error: safeMsg })}\n\n`);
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

    res.json({
      results: (data.results ?? []).map((r) => ({
        id: r.id,
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(", "),
        latitude: r.latitude,
        longitude: r.longitude,
        timezone: r.timezone ?? "auto",
      })),
    });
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
    const weatherJson = await weatherRes.json();

    res.json({
      locationName: locationName || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
      latitude: lat,
      longitude: lon,
      fetchedAt: new Date().toISOString(),
      ...weatherJson,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load live weather.";
    console.error("Weather fetch error:", message);
    res.status(502).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      const indexHtml = path.join(distPath, "index.html");
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FieldSense server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
