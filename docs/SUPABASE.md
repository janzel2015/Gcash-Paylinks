# Supabase backend for GCash Paylinks

This migration adds payment_links and payments, indexes, constraints, RLS policies, and a database trigger that forces public submissions to remain pending and uses the payment link's stored amount.

## Apply the migration

1. Create a Supabase project.
2. Open SQL Editor in the Supabase dashboard.
3. Run supabase/migrations/20261208000000_create_paylinks.sql.
4. Alternatively, link the project with the Supabase CLI and run supabase db push.

## Environment variables

Configure these in Vercel Project Settings > Environment Variables:

- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (server-only; never expose to browser)

The anon/publishable key is for browser requests governed by RLS. The service_role secret bypasses RLS and must only be used by trusted server routes after validating the admin session.

## REST API examples

Base URL: SUPABASE_URL + /rest/v1

### Get a payment link by reference (public)

~~~js
const url = new URL(SUPABASE_URL + "/rest/v1/payment_links");
url.searchParams.set("ref", "eq." + ref);
url.searchParams.set(
  "select",
  "id,ref,package_name,amount,gcash_qr_url,status,expires_at"
);

const response = await fetch(url, {
  headers: {
    apikey: SUPABASE_ANON_KEY,
    Authorization: "Bearer " + SUPABASE_ANON_KEY
  }
});
if (!response.ok) throw new Error(await response.text());
const [paymentLink] = await response.json();
~~~

### Submit a payment (public)

Upload the proof image to a private Storage bucket through a controlled upload flow first. Then submit the storage path or a short-lived signed URL.

~~~js
const response = await fetch(SUPABASE_URL + "/rest/v1/payments", {
  method: "POST",
  headers: {
    apikey: SUPABASE_ANON_KEY,
    Authorization: "Bearer " + SUPABASE_ANON_KEY,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  },
  body: JSON.stringify({
    payment_link_id: paymentLinkId,
    customer_name: customerName,
    amount: paymentLink.amount,
    gcash_reference: gcashReference,
    proof_image_url: proofImageUrl
  })
});
if (!response.ok) throw new Error(await response.text());
const [payment] = await response.json();
~~~

The database trigger checks that the link is active and unexpired, replaces the submitted amount with the link amount, and forces status to pending. Public callers cannot set verified or rejected status or write merchant notes.

### Create a payment link (admin server route only)

Authenticate the existing application admin session before making this privileged request. Example uses Node.js crypto in a server runtime.

~~~js
const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
const ref = "PL-" + date + "-" + crypto.randomInt(10000, 99999);

const response = await fetch(SUPABASE_URL + "/rest/v1/payment_links", {
  method: "POST",
  headers: {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
    "Content-Type": "application/json",
    Prefer: "return=representation"
  },
  body: JSON.stringify({
    ref,
    package_name: packageName,
    amount,
    gcash_qr_url: gcashQrUrl || null,
    status: "active",
    expires_at: expiresAt || null,
    notes: notes || null
  })
});
if (!response.ok) throw new Error(await response.text());
const [createdLink] = await response.json();
~~~

### Verify or reject a payment (admin server route only)

~~~js
const nextStatus = "verified"; // or "rejected"
if (!["verified", "rejected"].includes(nextStatus)) {
  throw new Error("Invalid payment status");
}

const response = await fetch(
  SUPABASE_URL + "/rest/v1/payments?id=eq." + encodeURIComponent(paymentId),
  {
    method: "PATCH",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    },
    body: JSON.stringify({
      status: nextStatus,
      merchant_notes: adminNote || null,
      verified_at: nextStatus === "verified" ? new Date().toISOString() : null
    })
  }
);
if (!response.ok) throw new Error(await response.text());
const updatedPayments = await response.json();
~~~

## Security decisions

- There is intentionally no public SELECT policy on payments. Unrestricted public reads would expose customer names, GCash references, proof URLs, and merchant notes. Only admins should list payment records.
- Public link SELECT is limited by RLS to active, unexpired links. Column grants prevent public reads of internal notes.
- Public payment INSERT is limited to customer-submittable columns. The trigger forces the amount to the linked package amount and status to pending.
- Admin RLS policies use the trusted Supabase Auth app_metadata claim role=admin. Never use user_metadata for authorization because users can edit it.
- The existing GCash Paylinks admin login uses a custom password/MPIN cookie, not a Supabase Auth JWT. That cookie does not satisfy the Supabase authenticated-user policies automatically. Server routes using service_role must independently validate the existing admin session.
- Store proof images in a private Storage bucket. Add file type/size validation, rate limiting, duplicate GCash-reference checks, and idempotency handling before production use.

## Scope of this commit

This commit adds the SQL migration and setup/API guide. It does not configure a Supabase project, add Vercel secrets, create Storage buckets, or switch the live app to Supabase automatically.
