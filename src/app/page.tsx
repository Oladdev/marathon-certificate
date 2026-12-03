import { ParticipantPortal } from "@/components/ParticipantPortal";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const supabaseConfigured = isSupabaseConfigured();
  return <ParticipantPortal supabaseConfigured={supabaseConfigured} />;
}
