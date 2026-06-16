-- ============================================================
-- FindMyAts — Supabase schema
-- ============================================================
-- How to use:
--   1. Supabase Dashboard → SQL Editor → New query
--   2. Paste this entire file → Run
--
-- Notes:
--   • auth.users is managed by Supabase automatically.
--   • We add a public.profiles row per user (plan + premium status),
--     auto-created via a trigger on signup.
--   • Row Level Security (RLS) ensures users only see their own data.
-- ============================================================

-- ── 1. PROFILES ─────────────────────────────────────────────
-- One row per user. Tracks plan + premium expiry.
create table if not exists public.profiles (
	id          uuid primary key references auth.users (id) on delete cascade,
	email       text,
	full_name   text,
	plan        text not null default 'free' check (plan in ('free', 'pro')),
	pro_until   timestamptz,                       -- when the Pro plan expires (null = not pro)
	created_at  timestamptz not null default now(),
	updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can read their own profile
create policy "profiles_select_own"
	on public.profiles for select
	using (auth.uid() = id);

-- Users can update their own profile (but plan/pro_until are set server-side)
create policy "profiles_update_own"
	on public.profiles for update
	using (auth.uid() = id);

-- ── 2. PAYMENTS ─────────────────────────────────────────────
-- One row per Razorpay transaction.
create table if not exists public.payments (
	id                   uuid primary key default gen_random_uuid(),
	user_id              uuid not null references auth.users (id) on delete cascade,
	razorpay_order_id    text,
	razorpay_payment_id  text,
	razorpay_signature   text,
	amount               integer not null,          -- in paise (19900 = ₹199)
	currency             text not null default 'INR',
	status               text not null default 'created'
	                       check (status in ('created', 'paid', 'failed')),
	created_at           timestamptz not null default now()
);

create index if not exists payments_user_idx on public.payments (user_id);

alter table public.payments enable row level security;

-- Users can read their own payment history
create policy "payments_select_own"
	on public.payments for select
	using (auth.uid() = user_id);

-- ── 3. SCANS (optional history / versioning) ────────────────
-- Stores saved ATS analysis results so Pro users can revisit/compare.
create table if not exists public.scans (
	id           uuid primary key default gen_random_uuid(),
	user_id      uuid not null references auth.users (id) on delete cascade,
	title        text,
	score        integer,
	company      text,
	jd_snippet   text,
	result       jsonb,                              -- full AnalysisResult
	created_at   timestamptz not null default now()
);

create index if not exists scans_user_idx on public.scans (user_id, created_at desc);

alter table public.scans enable row level security;

create policy "scans_select_own"
	on public.scans for select
	using (auth.uid() = user_id);

create policy "scans_insert_own"
	on public.scans for insert
	with check (auth.uid() = user_id);

create policy "scans_delete_own"
	on public.scans for delete
	using (auth.uid() = user_id);

-- ── 4. AUTO-CREATE PROFILE ON SIGNUP ────────────────────────
-- When a new auth.users row is created, insert a matching profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
	insert into public.profiles (id, email, full_name)
	values (
		new.id,
		new.email,
		coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
	)
	on conflict (id) do nothing;
	return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
	after insert on auth.users
	for each row execute function public.handle_new_user();

-- ── 5. KEEP updated_at FRESH ────────────────────────────────
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
	new.updated_at = now();
	return new;
end;
$$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch
	before update on public.profiles
	for each row execute function public.touch_updated_at();

-- ============================================================
-- Done. Verify in Table Editor: profiles, payments, scans.
-- ============================================================
