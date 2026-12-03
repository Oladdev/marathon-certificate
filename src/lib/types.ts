export type TextTransformOption = "none" | "uppercase" | "capitalize";

export interface SportsDirector {
  id: string;
  name: string;
  role: string;
  campus: string;
  phone: string;
  email: string;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export const DEFAULT_SPORTS_DIRECTORS: SportsDirector[] = [
  {
    id: "main-campus-director",
    name: "Ojonta Uzuoma",
    role: "Director of Sports",
    campus: "Main Campus (Ilishan-Remo)",
    phone: "",
    email: "",
    display_order: 0,
  },
  {
    id: "iperu-campus-director",
    name: "Oba Adedeji",
    role: "Director of Sports",
    campus: "Iperu Campus",
    phone: "",
    email: "",
    display_order: 1,
  },
];

export interface CertificateSettings {
  id: number;
  template_url: string;
  template_width: number;
  template_height: number;
  name_x_percent: number;
  name_y_percent: number;
  name_max_width_percent: number;
  font_family: string;
  font_size: number;
  font_weight: string;
  font_style: "normal" | "italic";
  letter_spacing: number;
  text_color: string;
  text_transform: TextTransformOption;
  text_shadow: boolean;
  updated_at?: string;
}

export interface Participant {
  id: string;
  full_name: string;
  matric_number: string;
  download_count: number;
  first_downloaded_at: string | null;
  last_downloaded_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface CertificateClaim {
  id: string;
  participant_id: string;
  full_name: string;
  matric_number: string;
  format: "pdf" | "png";
  claimed_at: string;
}

export interface PublicParticipant {
  id: string;
  full_name: string;
  matric_number: string;
  download_count: number;
}

export const DEFAULT_CERTIFICATE_SETTINGS: CertificateSettings = {
  id: 1,
  template_url: "/default-certificate.png",
  template_width: 1080,
  template_height: 721,
  name_x_percent: 50,
  name_y_percent: 47.0,
  name_max_width_percent: 60,
  font_family: "Playfair Display",
  font_size: 46,
  font_weight: "700",
  font_style: "normal",
  letter_spacing: 0.5,
  text_color: "#FFFFFF",
  text_transform: "none",
  text_shadow: true,
};

export interface CertificateFontOption {
  label: string;
  family: string;
  category: string;
  cssVariable: string;
}

export const CERTIFICATE_FONTS: CertificateFontOption[] = [
  {
    label: "Playfair Display",
    family: "Playfair Display",
    category: "Classic Serif",
    cssVariable: "var(--font-playfair)",
  },
  {
    label: "Cormorant Garamond",
    family: "Cormorant Garamond",
    category: "Editorial Serif",
    cssVariable: "var(--font-cormorant)",
  },
  {
    label: "Cinzel",
    family: "Cinzel",
    category: "Engraved Serif",
    cssVariable: "var(--font-cinzel)",
  },
  {
    label: "Great Vibes",
    family: "Great Vibes",
    category: "Calligraphy",
    cssVariable: "var(--font-great-vibes)",
  },
  {
    label: "Alex Brush",
    family: "Alex Brush",
    category: "Signature Script",
    cssVariable: "var(--font-alex-brush)",
  },
  {
    label: "Montserrat",
    family: "Montserrat",
    category: "Modern Sans",
    cssVariable: "var(--font-montserrat)",
  },
  {
    label: "Plus Jakarta Sans",
    family: "Plus Jakarta Sans",
    category: "Clean Sans",
    cssVariable: "var(--font-jakarta)",
  },
];

export const PRESET_COLORS = [
  { label: "Pure White", value: "#FFFFFF" },
  { label: "BUSA Gold", value: "#E5C267" },
  { label: "Soft Champagne", value: "#F7E6B5" },
  { label: "Royal Navy", value: "#0E257E" },
  { label: "Charcoal", value: "#1E293B" },
];
