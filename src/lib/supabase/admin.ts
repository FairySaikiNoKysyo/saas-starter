import { createClient } from "@supabase/supabase-js";

// Service-role client. BYPASSES RLS — server-side only. Used for trusted
// operations: org creation bootstrap, Stripe webhook plan changes, AI usage
// increments. Never import into a client component.
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
