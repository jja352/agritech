export interface CompressedImageResult {
  dataUrl: string;
  mimeType: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
  processingMs: number;
}

const MAX_DIMENSION = 1280;
const FALLBACK_MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.82;
const FALLBACK_JPEG_QUALITY = 0.72;
const SKIP_COMPRESSION_THRESHOLD = 180 * 1024; // 180 KB
const TARGET_MAX_DATAURL_CHARS = 2_400_000; // ~1.8 MB binary, well under 4.5 MB serverless limits

export async function compressPlantImage(
  file: File
): Promise<CompressedImageResult> {
  const start = performance.now();

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed to read image file."));
    };
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.readAsDataURL(file);
  });

  const normalizedMime =
    file.type.toLowerCase() === "image/jpg"
      ? "image/jpeg"
      : file.type.toLowerCase() || "image/jpeg";

  const img = await loadHtmlImage(rawDataUrl);
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;

  if (naturalW <= 0 || naturalH <= 0) {
    throw new Error("Image appears empty or corrupted.");
  }

  if (
    file.size <= SKIP_COMPRESSION_THRESHOLD &&
    naturalW <= MAX_DIMENSION &&
    naturalH <= MAX_DIMENSION &&
    rawDataUrl.length <= TARGET_MAX_DATAURL_CHARS
  ) {
    return {
      dataUrl: rawDataUrl,
      mimeType: normalizedMime,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: naturalW,
      height: naturalH,
      processingMs: Math.round(performance.now() - start),
    };
  }

  const pass1 = encodeResized(
    img,
    naturalW,
    naturalH,
    MAX_DIMENSION,
    normalizedMime === "image/webp" ? "image/webp" : "image/jpeg",
    JPEG_QUALITY
  );

  let finalUrl = pass1.dataUrl;
  let finalMime = pass1.mimeType;
  let finalW = pass1.width;
  let finalH = pass1.height;

  // Adaptive second pass if payload is still too large for serverless limits
  if (finalUrl.length > TARGET_MAX_DATAURL_CHARS) {
    const pass2 = encodeResized(
      img,
      naturalW,
      naturalH,
      FALLBACK_MAX_DIMENSION,
      "image/jpeg",
      FALLBACK_JPEG_QUALITY
    );
    if (pass2.dataUrl.length < finalUrl.length) {
      finalUrl = pass2.dataUrl;
      finalMime = pass2.mimeType;
      finalW = pass2.width;
      finalH = pass2.height;
    }
  }

  const approxBytes = Math.round((finalUrl.length * 3) / 4);

  if (
    approxBytes >= file.size &&
    rawDataUrl.length <= TARGET_MAX_DATAURL_CHARS
  ) {
    return {
      dataUrl: rawDataUrl,
      mimeType: normalizedMime,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: naturalW,
      height: naturalH,
      processingMs: Math.round(performance.now() - start),
    };
  }

  return {
    dataUrl: finalUrl,
    mimeType: finalMime,
    originalBytes: file.size,
    compressedBytes: approxBytes,
    width: finalW,
    height: finalH,
    processingMs: Math.round(performance.now() - start),
  };
}

function encodeResized(
  img: HTMLImageElement,
  naturalW: number,
  naturalH: number,
  maxDim: number,
  outputMime: string,
  quality: number
): { dataUrl: string; mimeType: string; width: number; height: number } {
  let targetW = naturalW;
  let targetH = naturalH;

  if (targetW > maxDim || targetH > maxDim) {
    const scale = maxDim / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas image processor unavailable.");
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);
  const dataUrl = canvas.toDataURL(outputMime, quality);
  return { dataUrl, mimeType: outputMime, width: targetW, height: targetH };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid or corrupted image file."));
    img.src = src;
  });
}
