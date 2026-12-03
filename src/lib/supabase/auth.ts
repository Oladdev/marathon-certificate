import { isSupabaseConfigured } from "./config";
import { createServerSupabaseClient } from "./server";

export async function requireAdmin(): Promise<
  | { authorized: true; userEmail: string | null }
  | { authorized: false; error: string }
> {
  if (!isSupabaseConfigured()) {
    return {
      authorized: false,
      error: "Supabase is not configured. Add your Supabase keys to .env.local.",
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
    return {
      authorized: false,
      error: "Unauthorized. Please sign in with your admin account.",
    };
  }

  return {
    authorized: true,
    userEmail: user.email ?? null,
  };
}
