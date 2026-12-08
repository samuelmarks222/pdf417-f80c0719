create or replace function public.admin_cancel_pending_credit_payments()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cancelled_count integer;
begin
  if not public.is_credit_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  update public.credit_payments
    set status = 'cancelled',
        updated_at = now()
    where status = 'pending';

  get diagnostics v_cancelled_count = row_count;
  return v_cancelled_count;
end;
$$;

revoke all on function public.admin_cancel_pending_credit_payments() from public, anon;
grant execute on function public.admin_cancel_pending_credit_payments() to authenticated;
