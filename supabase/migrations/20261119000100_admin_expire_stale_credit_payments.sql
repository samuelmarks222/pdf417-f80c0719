create or replace function public.admin_expire_stale_credit_payments()
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_expired_count integer;
begin
  if not public.is_credit_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  update public.credit_payments
    set status = 'expired',
        updated_at = now()
    where status = 'pending'
      and created_at <= now() - interval '3 hours'
      and not (provider = 'manual_crypto' and provider_reference is not null);

  get diagnostics v_expired_count = row_count;
  return v_expired_count;
end;
$$;

revoke all on function public.admin_expire_stale_credit_payments() from public, anon;
grant execute on function public.admin_expire_stale_credit_payments() to authenticated;
