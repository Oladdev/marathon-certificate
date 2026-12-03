import { CertificateSettings, DEFAULT_CERTIFICATE_SETTINGS } from "./types";

export function normalizeCertificateSettings(
  raw: Record<string, unknown> | null | undefined
): CertificateSettings {
  if (!raw) {
    return { ...DEFAULT_CERTIFICATE_SETTINGS };
  }

  return {
    id: 1,
    template_url:
      typeof raw.template_url === "string" && raw.template_url.trim()
        ? raw.template_url.trim()
        : DEFAULT_CERTIFICATE_SETTINGS.template_url,
    template_width: toFiniteNumber(
      raw.template_width,
      DEFAULT_CERTIFICATE_SETTINGS.template_width
    ),
    template_height: toFiniteNumber(
      raw.template_height,
      DEFAULT_CERTIFICATE_SETTINGS.template_height
    ),
    name_x_percent: toFiniteNumber(
      raw.name_x_percent,
      DEFAULT_CERTIFICATE_SETTINGS.name_x_percent
    ),
    name_y_percent: toFiniteNumber(
      raw.name_y_percent,
      DEFAULT_CERTIFICATE_SETTINGS.name_y_percent
    ),
    name_max_width_percent: toFiniteNumber(
      raw.name_max_width_percent,
      DEFAULT_CERTIFICATE_SETTINGS.name_max_width_percent
    ),
    font_family:
      typeof raw.font_family === "string" && raw.font_family.trim()
        ? raw.font_family.trim()
        : DEFAULT_CERTIFICATE_SETTINGS.font_family,
    font_size: toFiniteNumber(
      raw.font_size,
      DEFAULT_CERTIFICATE_SETTINGS.font_size
    ),
    font_weight:
      typeof raw.font_weight === "string" && raw.font_weight.trim()
        ? raw.font_weight.trim()
        : DEFAULT_CERTIFICATE_SETTINGS.font_weight,
    font_style: raw.font_style === "italic" ? "italic" : "normal",
    letter_spacing: toFiniteNumber(
      raw.letter_spacing,
      DEFAULT_CERTIFICATE_SETTINGS.letter_spacing
    ),
    text_color:
      typeof raw.text_color === "string" && raw.text_color.trim()
        ? raw.text_color.trim()
        : DEFAULT_CERTIFICATE_SETTINGS.text_color,
    text_transform:
      raw.text_transform === "uppercase" || raw.text_transform === "capitalize"
        ? raw.text_transform
        : "none",
    text_shadow:
      typeof raw.text_shadow === "boolean"
        ? raw.text_shadow
        : DEFAULT_CERTIFICATE_SETTINGS.text_shadow,
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
  };
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}
