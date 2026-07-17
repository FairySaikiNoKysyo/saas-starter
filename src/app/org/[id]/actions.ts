"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe, stripeEnabled } from "@/lib/stripe";
import { PLANS } from "@/lib/plans";

function baseUrl() {
  return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
}

async function requireRole(orgId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase
    .from("memberships")
    .select("role")
    .eq("org_id", orgId)
    .eq("user_id", user.id)
    .single();
  if (!data) redirect("/"); // not a member
  return { user, role: data.role as "owner" | "admin" | "member" };
}

function isAdmin(role: string) {
  return role === "owner" || role === "admin";
}

export async function inviteMember(formData: FormData) {
  const orgId = String(formData.get("orgId"));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const { role } = await requireRole(orgId);
  if (!isAdmin(role)) redirect(`/org/${orgId}?error=Admins only`);
  if (!email) redirect(`/org/${orgId}?error=Email required`);

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", email)
    .single();
  if (!profile) {
    redirect(
      `/org/${orgId}?error=` +
        encodeURIComponent("No user with that email — they must sign up first"),
    );
  }

  const { error } = await admin
    .from("memberships")
    .insert({ org_id: orgId, user_id: profile.id, role: "member" });
  if (error) {
    redirect(`/org/${orgId}?error=` + encodeURIComponent(error.message));
  }
  revalidatePath(`/org/${orgId}`);
  redirect(`/org/${orgId}?message=Member added`);
}

export async function removeMember(formData: FormData) {
  const orgId = String(formData.get("orgId"));
  const userId = String(formData.get("userId"));
  const { role } = await requireRole(orgId);
  if (!isAdmin(role)) redirect(`/org/${orgId}?error=Admins only`);

  const admin = createAdminClient();
  // Never remove the owner.
  const { data: org } = await admin
    .from("orgs")
    .select("owner_id")
    .eq("id", orgId)
    .single();
  if (org?.owner_id === userId) {
    redirect(`/org/${orgId}?error=Cannot remove the owner`);
  }
  await admin
    .from("memberships")
    .delete()
    .eq("org_id", orgId)
    .eq("user_id", userId);
  revalidatePath(`/org/${orgId}`);
  redirect(`/org/${orgId}?message=Member removed`);
}

export async function startCheckout(formData: FormData) {
  const orgId = String(formData.get("orgId"));
  const { user, role } = await requireRole(orgId);
  if (!isAdmin(role)) redirect(`/org/${orgId}?error=Admins only`);

  const admin = createAdminClient();

  // Demo billing mode (no Stripe account — Stripe isn't available in every
  // country). Grant Pro directly, mirroring what the webhook does on a real
  // checkout.session.completed. The live Stripe path below is untouched.
  if (!stripeEnabled()) {
    await admin
      .from("orgs")
      .update({
        plan: "pro",
        plan_status: "active",
        ai_messages_limit: PLANS.pro.aiMessagesLimit,
      })
      .eq("id", orgId);
    revalidatePath(`/org/${orgId}`);
    redirect(`/org/${orgId}?billing=success`);
  }

  const stripe = getStripe();
  const { data: org } = await admin
    .from("orgs")
    .select("id, name, stripe_customer_id")
    .eq("id", orgId)
    .single();
  if (!org) redirect(`/org/${orgId}?error=Org not found`);

  // Ensure a Stripe customer exists for this org.
  let customerId = org.stripe_customer_id as string | null;
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: user.email ?? undefined,
      name: org.name,
      metadata: { org_id: orgId },
    });
    customerId = customer.id;
    await admin
      .from("orgs")
      .update({ stripe_customer_id: customerId })
      .eq("id", orgId);
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer: customerId,
    line_items: [{ price: process.env.STRIPE_PRICE_ID!, quantity: 1 }],
    success_url: `${baseUrl()}/org/${orgId}?billing=success`,
    cancel_url: `${baseUrl()}/org/${orgId}?billing=cancel`,
    metadata: { org_id: orgId },
    subscription_data: { metadata: { org_id: orgId } },
  });
  redirect(session.url!);
}

export async function openBillingPortal(formData: FormData) {
  const orgId = String(formData.get("orgId"));
  const { role } = await requireRole(orgId);
  if (!isAdmin(role)) redirect(`/org/${orgId}?error=Admins only`);

  const admin = createAdminClient();

  // Demo billing mode: "Manage billing" downgrades back to Free so the full
  // upgrade ↔ cancel round-trip is demoable without Stripe.
  if (!stripeEnabled()) {
    await admin
      .from("orgs")
      .update({
        plan: "free",
        plan_status: "canceled",
        ai_messages_limit: PLANS.free.aiMessagesLimit,
      })
      .eq("id", orgId);
    revalidatePath(`/org/${orgId}`);
    redirect(
      `/org/${orgId}?message=` +
        encodeURIComponent("Downgraded to Free (demo billing)"),
    );
  }

  const stripe = getStripe();
  const { data: org } = await admin
    .from("orgs")
    .select("stripe_customer_id")
    .eq("id", orgId)
    .single();
  if (!org?.stripe_customer_id) {
    redirect(`/org/${orgId}?error=No billing account yet — upgrade first`);
  }
  const session = await stripe.billingPortal.sessions.create({
    customer: org.stripe_customer_id,
    return_url: `${baseUrl()}/org/${orgId}`,
  });
  redirect(session.url);
}
