create table if not exists public.coupons (
  code text primary key check (code ~ '^[A-Z0-9_-]{3,40}$'),
  discount_type text not null check (discount_type in ('fixed', 'percentage')),
  discount_value integer not null check (
    (discount_type = 'fixed' and discount_value > 0)
    or (discount_type = 'percentage' and discount_value between 1 and 100)
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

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

insert into public.coupons (code, discount_type, discount_value, is_active)
values
  ('SAWCEFRIDAY', 'fixed', 5000, true),
  ('SAWCE15', 'percentage', 15, true)
on conflict (code) do nothing;
