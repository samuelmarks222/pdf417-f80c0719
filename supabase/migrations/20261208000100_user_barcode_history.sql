create table if not exists public.user_barcode_history (
  generation_id uuid primary key references public.barcode_generations(id) on delete cascade,
  user_id uuid not null references public.credit_profiles(id) on delete cascade,
  format text not null default 'pdf417' check (format in ('pdf417', 'code128')),
  state_code text,
  revision_id text,
  barcode_data text,
  created_at timestamptz not null default now(),
  check (barcode_data is null or length(barcode_data) between 1 and 12000)
);

create index if not exists user_barcode_history_user_created
  on public.user_barcode_history (user_id, created_at desc);

insert into public.user_barcode_history (generation_id, user_id, format, created_at)
select id, user_id, 'pdf417', created_at
from public.barcode_generations
on conflict (generation_id) do nothing;

alter table public.user_barcode_history enable row level security;

drop policy if exists "Users read own barcode history" on public.user_barcode_history;
create policy "Users read own barcode history"
  on public.user_barcode_history for select to authenticated
  using (user_id = auth.uid());

revoke all on public.user_barcode_history from public, anon, authenticated;
grant select on public.user_barcode_history to authenticated;
grant all on public.user_barcode_history to service_role;

create or replace function public.record_barcode_generation(
  p_generation_id uuid,
  p_data_digest text,
  p_barcode_data text,
  p_format text,
  p_state_code text,
  p_revision_id text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_balance bigint;
  v_is_admin boolean;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_data_digest is null or p_data_digest !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid barcode digest' using errcode = '22023';
  end if;
  if p_format is null or p_format not in ('pdf417', 'code128') then
    raise exception 'Invalid barcode format' using errcode = '22023';
  end if;
  if p_barcode_data is null or length(p_barcode_data) not between 1 and 12000 then
    raise exception 'Invalid barcode data' using errcode = '22023';
  end if;
  if p_format = 'pdf417' and (
    p_state_code is null
    or p_state_code !~ '^[A-Z]{2}$'
    or p_revision_id is null
    or p_revision_id !~ '^[A-Z0-9_-]{1,64}$'
  ) then
    raise exception 'Invalid barcode revision' using errcode = '22023';
  end if;
  if p_format = 'code128' and (p_state_code is not null or p_revision_id is not null) then
    raise exception 'Code 128 cannot include a state revision' using errcode = '22023';
  end if;

  insert into public.barcode_generations (id, user_id, data_digest)
  values (p_generation_id, v_user_id, p_data_digest)
  on conflict (id) do nothing;

  if not found then
    if not exists (
      select 1
      from public.barcode_generations
      where id = p_generation_id and user_id = v_user_id and data_digest = p_data_digest
    ) or not exists (
      select 1
      from public.user_barcode_history
      where generation_id = p_generation_id
        and user_id = v_user_id
        and format = p_format
        and barcode_data = p_barcode_data
        and state_code is not distinct from p_state_code
        and revision_id is not distinct from p_revision_id
    ) then
      raise exception 'Generation reference already used' using errcode = '23505';
    end if;

    select credit_balance into v_balance
    from public.credit_profiles
    where id = v_user_id;
    return v_balance;
  end if;

  insert into public.user_barcode_history (
    generation_id,
    user_id,
    format,
    state_code,
    revision_id,
    barcode_data
  )
  values (
    p_generation_id,
    v_user_id,
    p_format,
    p_state_code,
    p_revision_id,
    p_barcode_data
  );

  select is_admin, credit_balance into v_is_admin, v_balance
  from public.credit_profiles
  where id = v_user_id;
  if not found then
    raise exception 'Credit profile not found' using errcode = 'P0002';
  end if;

  if p_format = 'code128' or coalesce(v_is_admin, false) then
    return v_balance;
  end if;

  update public.credit_profiles
    set credit_balance = credit_balance - 1
    where id = v_user_id and credit_balance > 0
    returning credit_balance into v_balance;
  if not found then
    raise exception 'Insufficient credits' using errcode = 'P0001';
  end if;

  insert into public.credit_transactions
    (user_id, transaction_type, delta, balance_after, generation_id)
  values (v_user_id, 'generation', -1, v_balance, p_generation_id);

  return v_balance;
end;
$$;

revoke all on function public.record_barcode_generation(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.record_barcode_generation(uuid, text, text, text, text, text) to authenticated;
