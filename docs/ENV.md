# Vercel env
| Var | Required | Notes |
|---|---|---|
| ADMIN_USERNAME | no, default admin | |
| ADMIN_PASSWORD / SUPER_ADMIN_PASSWORD | yes for password login | long random |
| ADMIN_MPIN | yes for MPIN login | 4-6 digits, different from password |
| ADMIN_SESSION_SECRET | recommended | different from both |
After changing env: Redeploy. Env does NOT apply to old deployments.
