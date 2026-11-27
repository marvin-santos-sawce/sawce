create table if not exists public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,40}$'),
  discount_type text not null check (discount_type in ('fixed', 'percentage')),
  discount_value integer not null check (
    (discount_type = 'fixed' and discount_value > 0)
    or (discount_type = 'percentage' and discount_value between 1 and 100)
  ),
  minimum_purchase_cents integer not null default 0
    constraint coupons_minimum_purchase_cents_check check (minimum_purchase_cents >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'coupons'
      and column_name = 'minimum_purchase_cents'
  ) then
    alter table public.coupons
      add column minimum_purchase_cents integer not null default 0;

    update public.coupons
    set minimum_purchase_cents = 20000
    where code = 'SAWCEFRIDAY';
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.coupons'::regclass
      and conname = 'coupons_minimum_purchase_cents_check'
  ) then
    alter table public.coupons
      add constraint coupons_minimum_purchase_cents_check
      check (minimum_purchase_cents >= 0);
  end if;
end
$$;

alter table public.coupons enable row level security;

grant select on public.coupons to anon, authenticated;
grant insert, update, delete on public.coupons to authenticated;

drop policy if exists "Anyone can read active coupons" on public.coupons;
create policy "Anyone can read active coupons"
  on public.coupons for select
  to anon, authenticated
  using (is_active);

drop policy if exists "Admins can manage coupons" on public.coupons;
create policy "Admins can manage coupons"
  on public.coupons for all
  to authenticated
  using (
    exists (
      select 1
      from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );

insert into public.coupons (code, discount_type, discount_value, minimum_purchase_cents, is_active)
values
  ('SAWCEFRIDAY', 'fixed', 5000, 20000, true),
  ('SAWCE15', 'percentage', 15, 0, true)
on conflict (code) do nothing;
