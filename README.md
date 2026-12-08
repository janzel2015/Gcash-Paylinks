# Paylinks
Mobile-first manual GCash payment verification. Merchant creates link-to-pay pages, customer uploads proof + 13-digit GCash ref, admin verifies/rejects.

## Structure
See below. Run: `vercel dev` (uses .env.local) or `vercel --prod`.

## Admin login
Admin Password = `ADMIN_PASSWORD` (or `SUPER_ADMIN_PASSWORD`)
MPIN = `ADMIN_MPIN` (4-6 digits, different from password)
Both checked server-side in `api/admin-login.js`. Never put them in frontend code.

## Deploy
```powershell
vercel link
vercel env add ADMIN_USERNAME production
vercel env add ADMIN_PASSWORD production
vercel env add ADMIN_MPIN production
vercel env add ADMIN_SESSION_SECRET production
vercel --prod
```
