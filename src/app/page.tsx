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

  const supabase =
    createServiceRoleClient() ?? (await createServerSupabaseClient());

  if (supabase) {
    const { data } = await supabase
      .from("certificate_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (data) {
      const normalized = normalizeCertificateSettings(
        data as Record<string, unknown>
      );
      sportsContacts = normalized.sports_contacts;
    }
  }

  return <ParticipantPortal sportsContacts={sportsContacts} />;
}
