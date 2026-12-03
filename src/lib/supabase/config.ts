export function getSupabaseUrl(): string | undefined {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url || url.includes("your-project-id")) return undefined;
  return url;
}

export function getSupabasePublicKey(): string | undefined {
  const key = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY
  )?.trim();
  if (!key || key.includes("your-anon-public-key")) return undefined;
  return key;
}

export function getSupabaseServiceKey(): string | undefined {
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY
  )?.trim();
  if (!key || key.includes("your-service-role-secret-key")) return undefined;
  return key;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabasePublicKey());
}

export function isServiceRoleConfigured(): boolean {
  return Boolean(isSupabaseConfigured() && getSupabaseServiceKey());
}
