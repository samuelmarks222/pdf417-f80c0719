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
