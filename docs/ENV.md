# Vercel environment variables

Supabase values can be provisioned automatically by the Supabase-Vercel integration. The server API expects:

| Variable | Required | Notes |
|---|---|---|
| SUPABASE_URL | Yes | Supabase project URL. |
| SUPABASE_SECRET_KEY | Yes | Preferred server-only secret key; never expose to browser. |
| SUPABASE_SERVICE_ROLE_KEY | Alternative | Legacy server-only service role key. |
| ADMIN_USERNAME | Optional | Defaults to `admin`. |
| ADMIN_PASSWORD | Yes for password login | Use a long random value. |
| ADMIN_MPIN | Yes for MPIN login | 4-6 digits. |
| ADMIN_SESSION_SECRET | Recommended | Long random value, different from the admin password and MPIN. |

The app supports `SUPABASE_URL` or `NEXT_PUBLIC_SUPABASE_URL` for the project URL. Do not expose the Supabase secret/service-role key in any `NEXT_PUBLIC_*` variable.

After changing environment variables, redeploy. Existing deployments do not automatically receive updated values.
