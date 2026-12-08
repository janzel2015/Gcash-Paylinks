# Supabase backend for GCash Paylinks

The application uses Supabase through server-side Vercel API routes. Browser code never receives the Supabase secret/service-role key.

## Database setup

The migration `supabase/migrations/20261208000000_create_paylinks.sql` creates:

- `payment_links` and `payments` with RLS enabled.
- A trigger that validates active/unexpired links, enforces the link amount, and forces public submissions to `pending`.
- A unique index preventing reuse of a GCash reference number.
- A private `payment-proofs` Storage bucket (5 MB max; JPG, PNG, WebP).

Apply the migration in the Supabase SQL Editor or with the Supabase CLI. If the tables already exist, the migration's SQL is written to be re-runnable for the objects it manages; inspect any existing custom policies before applying it.

## Vercel environment

The Supabase/Vercel integration can provision these automatically. The server routes require:

- `SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`)
- `SUPABASE_SECRET_KEY` (preferred) or `SUPABASE_SERVICE_ROLE_KEY`

The secret/service-role key must remain server-only. Never place it in a `NEXT_PUBLIC_*` variable. Admin credentials remain `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_MPIN`, and a strong `ADMIN_SESSION_SECRET`.

## Application API

- `GET /api/payment-links?ref=PL-...` — public active link lookup.
- `GET /api/payment-links` — admin list (signed admin cookie required).
- `POST /api/payment-links` — admin creates a link.
- `PATCH /api/payment-links` — admin activates/deactivates a link.
- `POST /api/payments` — public payment submission; proof is uploaded to private Storage and the database trigger forces pending status.
- `GET /api/payments` — admin payment list with one-hour signed proof URLs.
- `PATCH /api/payments` — admin verifies or rejects a payment.
- `POST /api/admin-login` and `POST /api/admin-logout` — secure admin session lifecycle.
- `GET /api/health` — reports whether required server environment variables are present (never returns their values).

The app constructs shareable URLs as `/?ref=PL-...#pay`. Payment proof images are stored privately and are not exposed as public bucket URLs.
