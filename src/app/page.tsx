import { ParticipantPortal } from "@/components/ParticipantPortal";
import { normalizeCertificateSettings } from "@/lib/settings-utils";
import {
  createServerSupabaseClient,
  createServiceRoleClient,
} from "@/lib/supabase/server";
import { DEFAULT_SPORTS_CONTACTS } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let sportsContacts = DEFAULT_SPORTS_CONTACTS;

  // Prefer the public server client first since certificate_settings has public SELECT RLS.
  // This ensures saved contacts always display even if SUPABASE_SERVICE_ROLE_KEY is misconfigured.
  const publicClient = await createServerSupabaseClient();
  const fallbackClient = createServiceRoleClient();

  let row: Record<string, unknown> | null = null;

  if (publicClient) {
    const { data } = await publicClient
      .from("certificate_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (data) row = data as Record<string, unknown>;
  }

  if (!row && fallbackClient) {
    const { data } = await fallbackClient
      .from("certificate_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (data) row = data as Record<string, unknown>;
  }

  if (row) {
    const normalized = normalizeCertificateSettings(row);
    sportsContacts = normalized.sports_contacts;
  }

  return <ParticipantPortal sportsContacts={sportsContacts} />;
}
