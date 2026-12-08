-- One-time Supabase setup for shared sale status and the private administrator.
-- Before running, replace __ADMIN_EMAIL__ in the INSERT with the owner's login email.

create table if not exists public.shop_sale_state (
  item_id text primary key,
  is_sold boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

alter table public.shop_sale_state enable row level security;
revoke all on public.shop_sale_state from anon, authenticated;
grant select on public.shop_sale_state to anon, authenticated;

drop policy if exists "Anyone can read shop sale state" on public.shop_sale_state;
create policy "Anyone can read shop sale state"
on public.shop_sale_state for select to anon, authenticated
using (true);

create table if not exists public.shop_admin_allowlist (
  email text primary key
);
alter table public.shop_admin_allowlist enable row level security;
revoke all on public.shop_admin_allowlist from anon, authenticated;

create or replace function public.is_shop_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.shop_admin_allowlist
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_shop_admin() from public, anon;
grant execute on function public.is_shop_admin() to authenticated;

create or replace function public.set_shop_item_sold(p_item_id text, p_is_sold boolean)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_shop_admin() then
    raise exception 'Only the registered shop administrator may update sale status';
  end if;

  insert into public.shop_sale_state (item_id, is_sold, updated_at, updated_by)
  values (p_item_id, p_is_sold, now(), auth.uid())
  on conflict (item_id) do update
    set is_sold = excluded.is_sold,
        updated_at = excluded.updated_at,
        updated_by = excluded.updated_by;
end;
$$;
revoke all on function public.set_shop_item_sold(text, boolean) from public, anon;
grant execute on function public.set_shop_item_sold(text, boolean) to authenticated;

-- Replace the placeholder and uncomment this line to register the owner:
-- insert into public.shop_admin_allowlist (email) values ('__ADMIN_EMAIL__') on conflict do nothing;
