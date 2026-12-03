import { ParticipantPortal } from "@/components/ParticipantPortal";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { DEFAULT_SPORTS_DIRECTORS, SportsDirector } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let directors: SportsDirector[] = DEFAULT_SPORTS_DIRECTORS;

  const supabase = await createServerSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("sports_directors")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (!error && data && data.length > 0) {
      directors = data as SportsDirector[];
    }
  }

  return <ParticipantPortal directors={directors} />;
}
