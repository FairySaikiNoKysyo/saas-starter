// Plan definitions. The Free limit lives here; Pro is granted by the Stripe
// webhook when a subscription becomes active.
export const PLANS = {
  free: { name: "Free", aiMessagesLimit: 20 },
  pro: { name: "Pro", aiMessagesLimit: 1000 },
} as const;

export type PlanId = keyof typeof PLANS;
