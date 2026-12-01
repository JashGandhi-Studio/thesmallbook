-- ============================================================
-- THE SMALL BOOK · SQL UPDATE v423 · CASE FILE KIT ORDERS
-- Run ONCE in the Supabase SQL editor (after v419/v420 if pending).
-- Safe to run twice.
--
-- What this does: creates the order book for kit.html checkouts.
-- The browser (anon key) may ONLY insert a well-formed order.
-- Nobody can read, edit or delete orders with the anon key -
-- the operator works in the Supabase dashboard (service role).
-- Pricing sanity is enforced here as well as in the app:
--   kit ₹129/₹159 (or ₹99 referral), delivery ₹0/₹30/₹60,
--   so a total is between ₹99 and ₹219.
-- ============================================================

create table if not exists public.kit_orders (
  order_id       text primary key,
  created_at     timestamptz not null default now(),
  buyer_name     text not null check (char_length(buyer_name) between 3 and 60),
  phone          text not null check (phone ~ '^[6-9][0-9]{9}$'),
  address        text not null check (char_length(address) between 12 and 300),
  pincode        text not null check (pincode ~ '^[0-9]{6}$'),
  device         text not null check (device in ('android', 'iphone')),
  band           text not null check (band in ('near', 'mid', 'far')),
  base_paise     integer not null check (base_paise in (9900, 12900, 15900)),
  delivery_paise integer not null check (delivery_paise in (0, 3000, 6000)),
  total_paise    integer not null check (total_paise = base_paise + delivery_paise),
  coupon_used    boolean not null default false,
  payment        text not null check (payment in ('COD', 'UPI')),
  status         text not null default 'placed' check (status in ('placed', 'confirmed', 'shipped', 'delivered', 'cancelled'))
);

alter table public.kit_orders enable row level security;

-- buyers may place an order, nothing more.
drop policy if exists "kit orders: public insert" on public.kit_orders;
create policy "kit orders: public insert" on public.kit_orders
  for insert to anon, authenticated
  with check (status = 'placed');

-- no select / update / delete policies for anon or authenticated:
-- order status is managed only with the service role (dashboard).

create index if not exists kit_orders_phone_idx on public.kit_orders (phone);
create index if not exists kit_orders_created_idx on public.kit_orders (created_at desc);

-- Operator cheat sheet (run in the dashboard when needed):
--   select order_id, created_at, buyer_name, phone, device, band,
--          total_paise / 100.0 as rupees, payment, status
--   from public.kit_orders order by created_at desc;
--   update public.kit_orders set status = 'shipped' where order_id = 'TSBK-...';
