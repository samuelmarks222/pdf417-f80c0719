create table if not exists public.vcam_plans (
  id text primary key,
  name text not null,
  duration_months integer not null check (duration_months in (1, 5, 12)),
  price_usd numeric(12, 2) not null check (price_usd > 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.vcam_plans (id, name, duration_months, price_usd, active, sort_order)
values
  ('vcam-monthly', '1 Month', 1, 100.00, true, 1),
  ('vcam-five-months', '5 Months', 5, 300.00, true, 2),
  ('vcam-yearly', '1 Year', 12, 700.00, true, 3)
on conflict (id) do update
  set name = excluded.name,
      duration_months = excluded.duration_months,
      price_usd = excluded.price_usd,
      active = excluded.active,
      sort_order = excluded.sort_order,
      updated_at = now();

create table if not exists public.vcam_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.credit_profiles(id),
  plan_id text not null references public.vcam_plans(id),
  duration_months integer not null check (duration_months in (1, 5, 12)),
  provider text not null default 'manual_crypto' check (provider = 'manual_crypto'),
  provider_reference text,
  amount_usd numeric(12, 2) not null check (amount_usd > 0),
  status text not null default 'pending'
    check (status in ('pending', 'successful', 'failed', 'cancelled')),
  provider_data jsonb not null default '{}'::jsonb,
  verification_error text,
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists vcam_payments_provider_reference
  on public.vcam_payments (provider_reference)
  where provider_reference is not null;
create index if not exists vcam_payments_user_created
  on public.vcam_payments (user_id, created_at desc);
create index if not exists vcam_payments_status_created
  on public.vcam_payments (status, created_at desc);

create table if not exists public.vcam_licenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.credit_profiles(id),
  payment_id uuid not null unique references public.vcam_payments(id),
  plan_id text not null references public.vcam_plans(id),
  starts_at timestamptz not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (expires_at > starts_at)
);

create index if not exists vcam_licenses_user_expiry
  on public.vcam_licenses (user_id, expires_at desc);

create table if not exists public.vcam_activation_codes (
  code_hash text primary key check (length(code_hash) = 64),
  user_id uuid not null references public.credit_profiles(id),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists vcam_activation_codes_user_created
  on public.vcam_activation_codes (user_id, created_at desc);

create table if not exists public.vcam_device_tokens (
  device_id uuid primary key,
  user_id uuid not null references public.credit_profiles(id),
  token_hash text not null unique check (length(token_hash) = 64),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.vcam_release_artifacts (
  version text primary key check (version ~ '^[0-9]+\.[0-9]+\.[0-9]+$'),
  storage_path text not null unique,
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vcam-releases', 'vcam-releases', false, 52428800, array['application/vnd.android.package-archive'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.admin_approve_vcam_payment(
  p_payment_id uuid,
  p_admin_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_payment public.vcam_payments%rowtype;
  v_existing_expiry timestamptz;
  v_starts_at timestamptz;
  v_expires_at timestamptz;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  select * into v_payment
  from public.vcam_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'VCAM PRO payment not found' using errcode = 'P0002';
  end if;

  if v_payment.status = 'successful' then
    select starts_at, expires_at into v_starts_at, v_expires_at
    from public.vcam_licenses
    where payment_id = p_payment_id;
    return jsonb_build_object('approved', false, 'starts_at', v_starts_at, 'expires_at', v_expires_at);
  end if;

  if v_payment.status <> 'pending' then
    raise exception 'Only pending VCAM PRO payments can be approved' using errcode = '22023';
  end if;

  perform 1
  from public.credit_profiles
  where id = v_payment.user_id
  for update;

  select max(expires_at) into v_existing_expiry
  from public.vcam_licenses
  where user_id = v_payment.user_id and expires_at > now();

  v_starts_at := greatest(now(), coalesce(v_existing_expiry, now()));
  v_expires_at := v_starts_at + make_interval(months => v_payment.duration_months);

  insert into public.vcam_licenses (user_id, payment_id, plan_id, starts_at, expires_at)
  values (v_payment.user_id, v_payment.id, v_payment.plan_id, v_starts_at, v_expires_at);

  update public.vcam_payments
  set status = 'successful',
      approved_by = p_admin_id,
      approved_at = now(),
      verification_error = null,
      updated_at = now()
  where id = v_payment.id;

  return jsonb_build_object('approved', true, 'starts_at', v_starts_at, 'expires_at', v_expires_at);
end;
$$;

create or replace function public.activate_vcam_device(
  p_code_hash text,
  p_device_id uuid,
  p_token_hash text
)
returns timestamptz
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
  v_expires_at timestamptz;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  select user_id into v_user_id
  from public.vcam_activation_codes
  where code_hash = p_code_hash
    and used_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception 'Activation code is invalid, expired, or already used' using errcode = 'P0002';
  end if;

  select max(expires_at) into v_expires_at
  from public.vcam_licenses
  where user_id = v_user_id and expires_at > now();

  if v_expires_at is null then
    raise exception 'No active VCAM PRO license was found' using errcode = '42501';
  end if;

  update public.vcam_activation_codes
  set used_at = now()
  where code_hash = p_code_hash;

  insert into public.vcam_device_tokens (device_id, user_id, token_hash)
  values (p_device_id, v_user_id, p_token_hash)
  on conflict (device_id) do update
    set user_id = excluded.user_id,
        token_hash = excluded.token_hash,
        created_at = now(),
        last_seen_at = now(),
        revoked_at = null;

  return v_expires_at;
end;
$$;

create or replace function public.check_vcam_device(
  p_device_id uuid,
  p_token_hash text
)
returns table (active boolean, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid;
  v_expires_at timestamptz;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Service role required' using errcode = '42501';
  end if;

  select user_id into v_user_id
  from public.vcam_device_tokens
  where device_id = p_device_id
    and token_hash = p_token_hash
    and revoked_at is null;

  if not found then
    return query select false, null::timestamptz;
    return;
  end if;

  update public.vcam_device_tokens
  set last_seen_at = now()
  where device_id = p_device_id;

  select max(licenses.expires_at) into v_expires_at
  from public.vcam_licenses as licenses
  where licenses.user_id = v_user_id and licenses.expires_at > now();

  return query select v_expires_at is not null, v_expires_at;
end;
$$;

alter table public.vcam_plans enable row level security;
alter table public.vcam_payments enable row level security;
alter table public.vcam_licenses enable row level security;
alter table public.vcam_activation_codes enable row level security;
alter table public.vcam_device_tokens enable row level security;
alter table public.vcam_release_artifacts enable row level security;

create policy "Active VCAM PRO plans are public"
  on public.vcam_plans for select to anon, authenticated
  using (active);
create policy "Admins can view all VCAM PRO plans"
  on public.vcam_plans for select to authenticated
  using (public.is_credit_admin());
create policy "Users read own VCAM PRO payments"
  on public.vcam_payments for select to authenticated
  using (user_id = auth.uid() or public.is_credit_admin());
create policy "Users read own VCAM PRO licenses"
  on public.vcam_licenses for select to authenticated
  using (user_id = auth.uid() or public.is_credit_admin());

grant select on public.vcam_plans to anon, authenticated;
grant select on public.vcam_payments, public.vcam_licenses to authenticated;
grant all on public.vcam_plans, public.vcam_payments, public.vcam_licenses,
  public.vcam_activation_codes, public.vcam_device_tokens, public.vcam_release_artifacts to service_role;

revoke all on function public.admin_approve_vcam_payment(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_approve_vcam_payment(uuid, uuid) to service_role;
revoke all on function public.activate_vcam_device(text, uuid, text) from public, anon, authenticated;
grant execute on function public.activate_vcam_device(text, uuid, text) to service_role;
revoke all on function public.check_vcam_device(uuid, text) from public, anon, authenticated;
grant execute on function public.check_vcam_device(uuid, text) to service_role;
