import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { PLANS } from "@/lib/plans";

export const runtime = "nodejs";

// Stripe → us. Verifies the signature, then updates the org's plan/limits.
// This endpoint is public (see proxy.ts) and trusted via signature only.
export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");
  if (!sig) return new Response("Missing signature", { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET!,
    );
  } catch (e) {
    return new Response(`Webhook error: ${(e as Error).message}`, {
      status: 400,
    });
  }

  const admin = createAdminClient();

  async function setPlan(
    customerId: string,
    plan: "free" | "pro",
    status: string,
    subscriptionId?: string | null,
  ) {
    await admin
      .from("orgs")
      .update({
        plan,
        plan_status: status,
        ai_messages_limit: PLANS[plan].aiMessagesLimit,
        stripe_subscription_id: subscriptionId ?? null,
      })
      .eq("stripe_customer_id", customerId);
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.customer) {
        await setPlan(
          String(s.customer),
          "pro",
          "active",
          s.subscription ? String(s.subscription) : null,
        );
      }
      break;
    }
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const active = sub.status === "active" || sub.status === "trialing";
      await setPlan(
        String(sub.customer),
        active ? "pro" : "free",
        sub.status,
        sub.id,
      );
      break;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      await setPlan(String(sub.customer), "free", "canceled", null);
      break;
    }
  }

  return Response.json({ received: true });
}
