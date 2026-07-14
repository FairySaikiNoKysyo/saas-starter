# Team SaaS Starter — multi-tenant + Stripe + metered AI

A production-shaped SaaS foundation: **organizations (tenants)** with **team
roles**, strict **per-tenant data isolation via Supabase RLS**, **Stripe
subscriptions** (Checkout + webhook + billing portal), and an **AI assistant
metered against each org's plan**.

The flagship of this portfolio — it shows the ability to ship a complete,
monetizable product, not just an AI demo. Companion projects:
[`support-assistant`](../support-assistant) (RAG),
[`ai-agent`](../ai-agent) (tool-calling), [`doc-extractor`](../doc-extractor)
(vision).

## What it demonstrates

- **Multi-tenancy** — users create orgs, invite teammates, assign roles
  (owner/admin/member). All data is scoped to an org.
- **RLS isolation (the security core)** — Postgres Row Level Security guarantees
  one org can never read another's data; membership is checked by
  `SECURITY DEFINER` helpers (`is_member`, `is_org_admin`) to avoid policy
  recursion.
- **Billing** — Stripe Checkout to upgrade, a signature-verified webhook to sync
  plan/limits, and the customer billing portal to manage/cancel.
- **Product ↔ billing tie-in** — the AI assistant is metered; Free plans hit a
  message cap and are prompted to upgrade; Pro raises the limit via the webhook.

## Stack

Next.js 16 (App Router) · TypeScript · Tailwind v4 · Supabase (Auth, Postgres,
RLS) · Stripe · Google Gemini. All free tiers (Stripe in test mode).

## How it fits together

```
Auth (Supabase) ──▶ Dashboard: create org (bootstrapped server-side)
        │
        ▼
   /org/[id]  ── RLS: members only ──┬─ Team: invite/remove (admins)
                                     ├─ Billing: Upgrade → Stripe Checkout
                                     │           Stripe webhook → plan/limit
                                     │           Manage → billing portal
                                     └─ AI assistant → /api/ai (metered)
```

- Browser access is **always** RLS-gated (anon key).
- Trusted operations use the **service-role key, server-side only**: org
  creation, Stripe webhook plan changes, AI usage metering.

## Setup

### 1. Supabase
Create a project → SQL Editor → run `supabase/migrations/0001_init.sql` →
copy Project URL, `anon` key, `service_role` key.

### 2. Gemini
Free key at [aistudio.google.com](https://aistudio.google.com).

### 3. Stripe (test mode)
1. [dashboard.stripe.com](https://dashboard.stripe.com) → **Test mode**.
2. Create a **Product** with a recurring **Price** → copy the price id
   (`price_...`) into `STRIPE_PRICE_ID`.
3. Copy your **test secret key** (`sk_test_...`) into `STRIPE_SECRET_KEY`.
4. Forward webhooks locally:
   ```bash
   stripe login
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```
   Copy the printed `whsec_...` into `STRIPE_WEBHOOK_SECRET`.

### 4. Run
```bash
cp .env.local.example .env.local   # fill everything in
npm install
npm run dev
```

Sign up two accounts to test inviting a teammate. Use Stripe's test card
`4242 4242 4242 4242` (any future date / CVC) to upgrade.

> After signing up, the first org you create makes you its **owner**
> automatically.

## Deploy

Push to a public GitHub repo → Vercel (add all env vars, set
`NEXT_PUBLIC_APP_URL` to your domain) → in Stripe, add a webhook endpoint
pointing at `https://your-domain/api/stripe/webhook` and use that signing secret.

## Project layout

```
src/
  app/
    page.tsx                dashboard (list/create orgs)
    actions.ts              createOrg (bootstrap owner)
    login/                  auth
    org/[id]/page.tsx       org workspace (team, billing, AI)
    org/[id]/actions.ts     invite/remove, checkout, billing portal
    api/ai/route.ts         metered AI endpoint
    api/stripe/webhook/     Stripe → plan/limit sync
  components/               Header, AiChat
  lib/
    supabase/               client / server / admin / middleware
    stripe.ts  gemini.ts  plans.ts
supabase/migrations/0001_init.sql   schema + multi-tenant RLS
```
