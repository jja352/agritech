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
const JPEG_QUALITY = 0.82;
const SKIP_COMPRESSION_THRESHOLD = 180 * 1024; // 180 KB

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

  if (file.size <= SKIP_COMPRESSION_THRESHOLD) {
    const dims = await getImageDimensions(rawDataUrl);
    return {
      dataUrl: rawDataUrl,
      mimeType: normalizedMime,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: dims.width,
      height: dims.height,
      processingMs: Math.round(performance.now() - start),
    };
  }

  const img = await loadHtmlImage(rawDataUrl);
  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > MAX_DIMENSION || targetH > MAX_DIMENSION) {
    const scale = MAX_DIMENSION / Math.max(targetW, targetH);
    targetW = Math.max(1, Math.round(targetW * scale));
    targetH = Math.max(1, Math.round(targetH * scale));
  }

  const canvas = document.createElement("canvas");
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      mimeType: normalizedMime,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: targetW,
      height: targetH,
      processingMs: Math.round(performance.now() - start),
    };
  }

  ctx.drawImage(img, 0, 0, targetW, targetH);

  // Use WebP when supported and smaller, otherwise JPEG (preserves crisp lesions)
  const outputMime =
    normalizedMime === "image/webp" ? "image/webp" : "image/jpeg";
  const compressedUrl = canvas.toDataURL(outputMime, JPEG_QUALITY);
  const approxBytes = Math.round((compressedUrl.length * 3) / 4);

  if (approxBytes >= file.size) {
    return {
      dataUrl: rawDataUrl,
      mimeType: normalizedMime,
      originalBytes: file.size,
      compressedBytes: file.size,
      width: targetW,
      height: targetH,
      processingMs: Math.round(performance.now() - start),
    };
  }

  return {
    dataUrl: compressedUrl,
    mimeType: outputMime,
    originalBytes: file.size,
    compressedBytes: approxBytes,
    width: targetW,
    height: targetH,
    processingMs: Math.round(performance.now() - start),
  };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid image file."));
    img.src = src;
  });
}

async function getImageDimensions(
  src: string
): Promise<{ width: number; height: number }> {
  try {
    const img = await loadHtmlImage(src);
    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
    };
  } catch {
    return { width: 0, height: 0 };
  }
}
