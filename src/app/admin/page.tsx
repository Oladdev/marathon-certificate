import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabaseConfigured = isSupabaseConfigured();

  if (!supabaseConfigured) {
    return (
      <AdminDashboard
        supabaseConfigured={false}
        adminEmail="local-preview@busa.local"
      />
    );
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = supabase ? await supabase.auth.getUser() : { data: { user: null } };

  if (!user) {
    return <AdminLoginForm />;
  }

  return (
    <AdminDashboard
      supabaseConfigured={true}
      adminEmail={user.email ?? null}
    />
  );
}
