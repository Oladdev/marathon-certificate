import {
  CertificateSettings,
  DEFAULT_CERTIFICATE_SETTINGS,
  DEFAULT_SPORTS_CONTACTS,
  SportsContact,
} from "./types";

export function normalizeSportsContacts(raw: unknown): SportsContact[] {
  if (!Array.isArray(raw)) {
    return DEFAULT_SPORTS_CONTACTS.map((c) => ({ ...c }));
  }

  const cleaned: SportsContact[] = [];
  raw.forEach((item, index) => {
    if (!item || typeof item !== "object") return;
    const record = item as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const role = typeof record.role === "string" ? record.role.trim() : "";
    if (!name && !role) return;

    cleaned.push({
      id:
        typeof record.id === "string" && record.id.trim()
          ? record.id.trim()
          : `contact-${index + 1}`,
      name: name || "BUSA Sports Official",
      role: role || "Directorate of Sports",
      campus: typeof record.campus === "string" ? record.campus.trim() : "",
      phone: typeof record.phone === "string" ? record.phone.trim() : "",
      email: typeof record.email === "string" ? record.email.trim() : "",
    });
  });

  return cleaned.length > 0
    ? cleaned
    : DEFAULT_SPORTS_CONTACTS.map((c) => ({ ...c }));
}

export function normalizeCertificateSettings(
  raw: Record<string, unknown> | null | undefined
): CertificateSettings {
  if (!raw) {
    return {
      ...DEFAULT_CERTIFICATE_SETTINGS,
      sports_contacts: DEFAULT_SPORTS_CONTACTS.map((c) => ({ ...c })),
    };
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
    sports_contacts: normalizeSportsContacts(raw.sports_contacts),
    updated_at: typeof raw.updated_at === "string" ? raw.updated_at : undefined,
  };
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}
