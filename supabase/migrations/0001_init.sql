-- Multi-tenant AI SaaS — schema, multi-tenant RLS, Stripe + usage fields.
-- Run in Supabase: SQL Editor > paste > Run.

-- 1. Profiles -------------------------------------------------------------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Organizations (tenants) ---------------------------------------------
create table if not exists public.orgs (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null,
  owner_id             uuid not null references auth.users (id) on delete cascade,
  stripe_customer_id   text,
  stripe_subscription_id text,
  plan                 text not null default 'free' check (plan in ('free', 'pro')),
  plan_status          text not null default 'active',
  ai_messages_used     int  not null default 0,
  ai_messages_limit    int  not null default 20,
  created_at           timestamptz not null default now()
);

-- 3. Memberships (which users belong to which org, with a role) ------------
create table if not exists public.memberships (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.orgs (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  unique (org_id, user_id)
);

-- 4. Org-scoped AI chat messages -----------------------------------------
create table if not exists public.ai_messages (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.orgs (id) on delete cascade,
  user_id    uuid references auth.users (id) on delete set null,
  role       text not null check (role in ('user', 'assistant')),
  content    text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_messages_org_idx on public.ai_messages (org_id, created_at);

-- 5. Tenant-membership helpers -------------------------------------------
-- SECURITY DEFINER so they bypass RLS on memberships → no policy recursion.
create or replace function public.is_member(p_org uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.memberships
    where org_id = p_org and user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(p_org uuid)
returns boolean language sql security definer set search_path = '' stable as $$
  select exists (
    select 1 from public.memberships
    where org_id = p_org and user_id = auth.uid() and role in ('owner', 'admin')
  );
$$;

-- 6. Row Level Security — the multi-tenant isolation showcase -------------
alter table public.profiles    enable row level security;
alter table public.orgs        enable row level security;
alter table public.memberships enable row level security;
alter table public.ai_messages enable row level security;

-- profiles: read your own row only.
drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select using (auth.uid() = id);

-- orgs: members can read; admins/owners can update. (Creation is bootstrapped
-- server-side with the service-role key, which bypasses RLS.)
drop policy if exists "members read orgs" on public.orgs;
create policy "members read orgs" on public.orgs
  for select using (public.is_member(id));

drop policy if exists "admins update orgs" on public.orgs;
create policy "admins update orgs" on public.orgs
  for update using (public.is_org_admin(id));

-- memberships: members of an org can see its members; admins can add/remove.
drop policy if exists "members read memberships" on public.memberships;
create policy "members read memberships" on public.memberships
  for select using (public.is_member(org_id));

drop policy if exists "admins add members" on public.memberships;
create policy "admins add members" on public.memberships
  for insert with check (public.is_org_admin(org_id));

drop policy if exists "admins remove members" on public.memberships;
create policy "admins remove members" on public.memberships
  for delete using (public.is_org_admin(org_id));

-- ai_messages: only members of the org can read/write its messages.
drop policy if exists "members read ai_messages" on public.ai_messages;
create policy "members read ai_messages" on public.ai_messages
  for select using (public.is_member(org_id));

drop policy if exists "members write ai_messages" on public.ai_messages;
create policy "members write ai_messages" on public.ai_messages
  for insert with check (public.is_member(org_id));

-- NOTE: org creation, plan changes (Stripe webhook), and AI usage increments
-- run server-side with the service-role key (bypasses RLS). Everything the
-- browser does is gated by the policies above.
