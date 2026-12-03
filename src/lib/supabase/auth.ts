import { isSupabaseConfigured } from "./config";
import { createServerSupabaseClient } from "./server";

export async function requireAdmin(): Promise<
  | { authorized: true; mode: "supabase" | "demo"; userEmail: string | null }
  | { authorized: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return {
      authorized: true,
      mode: "demo",
      userEmail: "local-preview@busa.local",
    };
  }

  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return { authorized: false, error: "Supabase client unavailable." };
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return { authorized: false, error: "Unauthorized. Please sign in as admin." };
  }

  return {
    authorized: true,
    mode: "supabase",
    userEmail: user.email ?? null,
  };
}
