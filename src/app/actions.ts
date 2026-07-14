"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS } from "@/lib/plans";

// Create an org and make the creator its owner. Bootstrapped with the
// service-role client (the owner's membership must exist before RLS policies
// would let them touch the org).
export async function createOrg(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) redirect("/?error=" + encodeURIComponent("Org name is required"));

  const admin = createAdminClient();
  const { data: org, error } = await admin
    .from("orgs")
    .insert({
      name,
      owner_id: user.id,
      plan: "free",
      ai_messages_limit: PLANS.free.aiMessagesLimit,
    })
    .select("id")
    .single();
  if (error || !org) {
    redirect("/?error=" + encodeURIComponent(error?.message ?? "Create failed"));
  }

  const { error: memErr } = await admin
    .from("memberships")
    .insert({ org_id: org.id, user_id: user.id, role: "owner" });
  if (memErr) {
    await admin.from("orgs").delete().eq("id", org.id); // roll back
    redirect("/?error=" + encodeURIComponent(memErr.message));
  }

  redirect(`/org/${org.id}`);
}
