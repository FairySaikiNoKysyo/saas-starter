import Stripe from "stripe";

// Lazy singleton — instantiated on first use, NOT at module load, so the build
// (which has no env vars) doesn't try to construct it without a key.
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return _stripe;
}

// Whether live Stripe billing is wired up. When STRIPE_SECRET_KEY is unset the
// app runs in a self-contained "demo billing" mode: Upgrade/Manage flip the
// org's plan server-side (exactly what the Stripe webhook would do) so the
// billing flow is fully demoable without a Stripe account. Set the key and the
// real Checkout + webhook path takes over unchanged.
export function stripeEnabled(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}
