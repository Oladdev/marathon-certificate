import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/auth";
import { isServiceRoleConfigured } from "@/lib/supabase/config";
import { createServiceRoleClient } from "@/lib/supabase/server";

export async function GET() {
  const auth = await requireAdmin();
  if (!auth.authorized) {
    return NextResponse.json({ error: auth.error }, { status: 401 });
  }

  if (!isServiceRoleConfigured()) {
    return NextResponse.json({
      serviceRoleOk: false,
      serviceRoleError:
        "SUPABASE_SERVICE_ROLE_KEY is missing in .env.local. Public runner lookups and claim tracking require it.",
    });
  }

  const serviceClient = createServiceRoleClient();
  if (!serviceClient) {
    return NextResponse.json({
      serviceRoleOk: false,
      serviceRoleError: "Unable to initialize Supabase service role client.",
    });
  }

  const { error } = await serviceClient
    .from("participants")
    .select("id")
    .limit(1);

  if (error) {
    return NextResponse.json({
      serviceRoleOk: false,
      serviceRoleError:
        error.message === "Invalid API key"
          ? "SUPABASE_SERVICE_ROLE_KEY in .env.local is invalid. Copy the Secret key (sb_secret_...) or legacy service_role JWT (eyJ...) from Supabase -> Project Settings -> API Keys."
          : `Service role check failed: ${error.message}`,
    });
  }

  return NextResponse.json({
    serviceRoleOk: true,
    serviceRoleError: null,
  });
}
