-- GCash Paylinks Supabase schema
-- Apply with Supabase SQL Editor or Supabase CLI.
-- Public customers may read active links and create pending submissions.
-- Payment records are intentionally NOT publicly readable (customer PII/proof).

create extension if not exists "uuid-ossp";

create table if not exists public.payment_links (
  id uuid primary key default uuid_generate_v4(),
  ref text not null unique,
  package_name text not null,
  amount numeric(12,2) not null check (amount > 0),
  gcash_qr_url text,
  status text not null default 'active'
    check (status in ('active', 'inactive', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  notes text
);

create table if not exists public.payments (
  id uuid primary key default uuid_generate_v4(),
  payment_link_id uuid not null references public.payment_links(id) on delete cascade,
  customer_name text,
  amount numeric(12,2) not null check (amount > 0),
  gcash_reference text,
  proof_image_url text,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  merchant_notes text,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

create index if not exists idx_payment_links_ref on public.payment_links(ref);
create index if not exists idx_payment_links_status_expires on public.payment_links(status, expires_at);
create index if not exists idx_payment_links_created_at on public.payment_links(created_at desc);
create index if not exists idx_payments_payment_link_id on public.payments(payment_link_id);
create index if not exists idx_payments_status_created_at on public.payments(status, created_at desc);
create index if not exists idx_payments_gcash_reference on public.payments(gcash_reference);

alter table public.payment_links enable row level security;
alter table public.payments enable row level security;

-- Set app_metadata.role = 'admin' only through trusted admin tooling.
create or replace function public.is_paylinks_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false);
$$;

-- Validate active/unexpired link; enforce link amount and pending status.
create or replace function public.prepare_public_payment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  link_row public.payment_links%rowtype;
begin
  select * into link_row
  from public.payment_links
  where id = new.payment_link_id;

  if not found
     or link_row.status <> 'active'
     or (link_row.expires_at is not null and link_row.expires_at <= now()) then
    raise exception 'Payment link is unavailable';
  end if;

  new.amount := link_row.amount;
  new.status := 'pending';
  new.verified_at := null;
  new.merchant_notes := null;
  return new;
end;
$$;

drop trigger if exists trg_prepare_public_payment on public.payments;
create trigger trg_prepare_public_payment
before insert on public.payments
for each row execute function public.prepare_public_payment();

-- Public reads only active, unexpired links.
drop policy if exists "Public read active payment links" on public.payment_links;
create policy "Public read active payment links"
on public.payment_links for select to anon, authenticated
using (status = 'active' and (expires_at is null or expires_at > now()));

drop policy if exists "Admins read all payment links" on public.payment_links;
create policy "Admins read all payment links"
on public.payment_links for select to authenticated
using (public.is_paylinks_admin());

drop policy if exists "Admins create payment links" on public.payment_links;
create policy "Admins create payment links"
on public.payment_links for insert to authenticated
with check (public.is_paylinks_admin());

drop policy if exists "Admins update payment links" on public.payment_links;
create policy "Admins update payment links"
on public.payment_links for update to authenticated
using (public.is_paylinks_admin())
with check (public.is_paylinks_admin());

drop policy if exists "Admins delete payment links" on public.payment_links;
create policy "Admins delete payment links"
on public.payment_links for delete to authenticated
using (public.is_paylinks_admin());

-- Public can INSERT payments only. There is deliberately no public SELECT policy.
drop policy if exists "Public submit pending payments" on public.payments;
create policy "Public submit pending payments"
on public.payments for insert to anon, authenticated
with check (
  status = 'pending'
  and exists (
    select 1 from public.payment_links pl
    where pl.id = payment_link_id
      and pl.status = 'active'
      and (pl.expires_at is null or pl.expires_at > now())
  )
);

drop policy if exists "Admins read payments" on public.payments;
create policy "Admins read payments"
on public.payments for select to authenticated
using (public.is_paylinks_admin());

drop policy if exists "Admins update payments" on public.payments;
create policy "Admins update payments"
on public.payments for update to authenticated
using (public.is_paylinks_admin())
with check (public.is_paylinks_admin());

drop policy if exists "Admins delete payments" on public.payments;
create policy "Admins delete payments"
on public.payments for delete to authenticated
using (public.is_paylinks_admin());

-- Least-privilege grants. Public link readers cannot read internal notes.
revoke all on public.payment_links from anon, authenticated;
revoke all on public.payments from anon, authenticated;

grant select (id, ref, package_name, amount, gcash_qr_url, status, created_at, expires_at)
  on public.payment_links to anon;
grant select on public.payment_links to authenticated;
grant insert, update, delete on public.payment_links to authenticated;

grant insert (payment_link_id, customer_name, amount, gcash_reference, proof_image_url)
  on public.payments to anon, authenticated;
grant select, update, delete on public.payments to authenticated;

grant usage on schema public to anon, authenticated;


-- Prevent duplicate GCash transaction references, including concurrent submissions.
create unique index if not exists payments_gcash_reference_unique
on public.payments (gcash_reference)
where gcash_reference is not null and gcash_reference <> '';

-- The server stores proofs in a private bucket and serves short-lived signed URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Trigger function is only invoked by the database trigger, not directly by API roles.
revoke all on function public.prepare_public_payment() from public, anon, authenticated;
