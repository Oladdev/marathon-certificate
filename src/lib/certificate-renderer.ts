"use client";

import { jsPDF } from "jspdf";
import {
  CERTIFICATE_FONTS,
  CertificateSettings,
  TextTransformOption,
} from "./types";

const imageCache = new Map<string, HTMLImageElement>();

export function formatParticipantName(
  name: string,
  transform: TextTransformOption
): string {
  const trimmed = name.trim();
  if (transform === "uppercase") {
    return trimmed.toUpperCase();
  }
  if (transform === "capitalize") {
    return trimmed.replace(/\b\w/g, (char) => char.toUpperCase());
  }
  return trimmed;
}

export function resolveFontFamilyForCanvas(fontFamily: string): string {
  const fontOption = CERTIFICATE_FONTS.find((f) => f.family === fontFamily);
  if (fontOption) {
    const isScript =
      fontOption.category.includes("Script") ||
      fontOption.category.includes("Calligraphy");
    const isSans = fontOption.category.includes("Sans");
    const fallback = isScript
      ? "cursive"
      : isSans
        ? "sans-serif"
        : "Georgia, serif";
    return `"${fontOption.family}", ${fallback}`;
  }

  return `"${fontFamily}", Georgia, serif`;
}

export function loadTemplateImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const cached = imageCache.get(src);
    if (cached && cached.complete && cached.naturalWidth > 0) {
      resolve(cached);
      return;
    }

    const img = new Image();
    const isRemote = /^https?:\/\//i.test(src);
    if (isRemote) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      imageCache.set(src, img);
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error("Could not load certificate template image."));
    };

    // Append a lightweight query param on remote URLs to avoid stale non-CORS cached copies
    img.src = isRemote
      ? `${src}${src.includes("?") ? "&" : "?"}cors=1`
      : src;
  });
}

function measureTrackedTextWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacingPx: number
): number {
  if (!text) return 0;
  const baseWidth = ctx.measureText(text).width;
  if (letterSpacingPx === 0 || text.length <= 1) {
    return baseWidth;
  }
  return baseWidth + letterSpacingPx * (text.length - 1);
}

function drawTrackedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  centerY: number,
  letterSpacingPx: number
) {
  if (letterSpacingPx === 0 || text.length <= 1) {
    ctx.textAlign = "center";
    ctx.fillText(text, centerX, centerY);
    return;
  }

  const totalWidth = measureTrackedTextWidth(ctx, text, letterSpacingPx);
  let cursorX = centerX - totalWidth / 2;
  ctx.textAlign = "left";

  for (const char of Array.from(text)) {
    ctx.fillText(char, cursorX, centerY);
    cursorX += ctx.measureText(char).width + letterSpacingPx;
  }
}

export interface DrawOptions {
  targetWidth?: number;
  showGuideBox?: boolean;
}

export async function drawCertificateToCanvas(
  canvas: HTMLCanvasElement,
  participantName: string,
  settings: CertificateSettings,
  options: DrawOptions = {}
): Promise<{ width: number; height: number }> {
  const img = await loadTemplateImage(settings.template_url);
  const naturalWidth = img.naturalWidth || settings.template_width || 1080;
  const naturalHeight = img.naturalHeight || settings.template_height || 721;

  const width = options.targetWidth || naturalWidth;
  const height = Math.round((naturalHeight / naturalWidth) * width);

  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const formattedName = formatParticipantName(
    participantName,
    settings.text_transform
  );

  const scaleFactor = width / 1080;
  const resolvedFont = resolveFontFamilyForCanvas(settings.font_family);
  const fontStyle = settings.font_style === "italic" ? "italic" : "normal";
  const fontWeight = settings.font_weight || "700";

  let fontSizePx = Math.max(12, settings.font_size * scaleFactor);
  const letterSpacingPx = (settings.letter_spacing || 0) * scaleFactor;
  const maxWidthPx = width * ((settings.name_max_width_percent || 60) / 100);

  if (typeof document !== "undefined" && document.fonts) {
    try {
      await document.fonts.load(
        `${fontStyle} ${fontWeight} ${Math.round(fontSizePx)}px ${resolvedFont}`,
        formattedName
      );
      await document.fonts.ready;
    } catch {
      // Proceed with currently loaded font face
    }
  }

  const buildFontString = (size: number) =>
    `${fontStyle} ${fontWeight} ${size}px ${resolvedFont}`;

  ctx.font = buildFontString(fontSizePx);
  let measuredWidth = measureTrackedTextWidth(
    ctx,
    formattedName,
    letterSpacingPx
  );

  // Smoothly auto-fit long participant names inside the configured width
  if (measuredWidth > maxWidthPx && measuredWidth > 0) {
    const shrinkRatio = maxWidthPx / measuredWidth;
    fontSizePx = Math.max(14 * scaleFactor, fontSizePx * shrinkRatio);
    ctx.font = buildFontString(fontSizePx);
    measuredWidth = measureTrackedTextWidth(
      ctx,
      formattedName,
      letterSpacingPx
    );
  }

  const centerX = width * (settings.name_x_percent / 100);
  const centerY = height * (settings.name_y_percent / 100);

  if (options.showGuideBox) {
    ctx.save();
    ctx.strokeStyle = "rgba(229, 194, 103, 0.85)";
    ctx.lineWidth = Math.max(1.5, 1.5 * scaleFactor);
    ctx.setLineDash([6 * scaleFactor, 4 * scaleFactor]);
    const boxHeight = Math.max(fontSizePx * 1.4, 34 * scaleFactor);
    ctx.strokeRect(
      centerX - maxWidthPx / 2,
      centerY - boxHeight / 2,
      maxWidthPx,
      boxHeight
    );

    // Center crosshair dot
    ctx.setLineDash([]);
    ctx.fillStyle = "#E5C267";
    ctx.beginPath();
    ctx.arc(centerX, centerY, 4 * scaleFactor, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.font = buildFontString(fontSizePx);
  ctx.fillStyle = settings.text_color || "#FFFFFF";
  ctx.textBaseline = "middle";

  if (settings.text_shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 8 * scaleFactor;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2 * scaleFactor;
  }

  drawTrackedCenteredText(
    ctx,
    formattedName,
    centerX,
    centerY,
    letterSpacingPx
  );
  ctx.restore();

  return { width, height };
}

function slugifyFileName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "participant"
  );
}

export async function downloadCertificateAsPng(
  participantName: string,
  settings: CertificateSettings
): Promise<void> {
  const canvas = document.createElement("canvas");
  await drawCertificateToCanvas(canvas, participantName, settings, {
    targetWidth: 2160,
  });

  const fileName = `BUSA-Marathon-2026-Certificate-${slugifyFileName(participantName)}.png`;

  // Prefer Blob + Object URL over huge base64 Data URIs for mobile Safari & WhatsApp WebView reliability
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png", 1.0)
  );

  const link = document.createElement("a");
  if (blob) {
    const objectUrl = URL.createObjectURL(blob);
    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
    return;
  }

  link.href = canvas.toDataURL("image/png", 1.0);
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadCertificateAsPdf(
  participantName: string,
  settings: CertificateSettings
): Promise<void> {
  const canvas = document.createElement("canvas");
  const { width, height } = await drawCertificateToCanvas(
    canvas,
    participantName,
    settings,
    { targetWidth: 2160 }
  );

  const imgData = canvas.toDataURL("image/jpeg", 0.96);
  const isLandscape = width >= height;
  const pdfWidthMm = isLandscape ? 297 : 210;
  const pdfHeightMm = (height / width) * pdfWidthMm;

  const pdf = new jsPDF({
    orientation: isLandscape ? "landscape" : "portrait",
    unit: "mm",
    format: [pdfWidthMm, pdfHeightMm],
    compress: true,
  });

  pdf.addImage(imgData, "JPEG", 0, 0, pdfWidthMm, pdfHeightMm, undefined, "FAST");
  pdf.save(
    `BUSA-Marathon-2026-Certificate-${slugifyFileName(participantName)}.pdf`
  );
}
