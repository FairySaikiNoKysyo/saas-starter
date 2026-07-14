import Stripe from "stripe";

// Lazy singleton — instantiated on first use, NOT at module load, so the build
// (which has no env vars) doesn't try to construct it without a key.
let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) _stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
  return _stripe;
}
