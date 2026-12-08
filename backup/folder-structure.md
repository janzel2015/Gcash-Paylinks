paylinks/
├── public/
│   ├── index.html          ← was index-improved.html, now split
│   ├── css/style.css       ← all <style> moved here
│   └── js/app.js           ← all <script> moved here
├── api/
│   ├── admin-login.js      ← password OR MPIN, env only
│   ├── health.js           ← GET /api/health, checks env is set
│   └── _lib/auth.js        ← safeEq / parseBody / sessionCookie
├── docs/ENV.md             ← env table + redeploy note
├── scripts/setup-env.ps1   ← vercel env add × 4 + deploy
├── vercel.json
├── package.json
├── .env.example            ← no real secrets
├── .gitignore              ← blocks .env.local / .env
└── README.md