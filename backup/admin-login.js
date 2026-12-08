// POST /api/admin-login  { password } OR { mpin }
// Both are NEVER in the frontend. They come from Vercel env:
// ADMIN_PASSWORD (long password) + ADMIN_MPIN (4-6 digit PIN, different from password)
// Optional: ADMIN_USERNAME (default: admin), ADMIN_SESSION_SECRET
const crypto = require("crypto");
function hmac(secret, v) { return crypto.createHmac("sha256", secret).update(v).digest("hex"); }
function safeEq(a, b) { return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b)); }

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "POST only" });
  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }

  const expectedUser = process.env.ADMIN_USERNAME || "admin";
  const expectedPass = process.env.ADMIN_PASSWORD || process.env.SUPER_ADMIN_PASSWORD || "";
  const expectedMpin = process.env.ADMIN_MPIN || "";

  // MPIN login: { mpin } - 4-6 digits only, must match ADMIN_MPIN exactly
  if (body.mpin != null) {
    const mpin = String(body.mpin).trim();
    if (!/^\d{4,6}$/.test(mpin)) return res.status(400).json({ ok: false, error: "MPIN must be 4-6 digits" });
    if (!expectedMpin) return res.status(500).json({ ok: false, error: "ADMIN_MPIN is not set in Vercel env. Set it, then redeploy." });
    if (!safeEq(mpin, expectedMpin)) return res.status(401).json({ ok: false, error: "Wrong MPIN" });
    const secret = process.env.ADMIN_SESSION_SECRET || expectedPass || expectedMpin;
    res.setHeader("Set-Cookie", `paylinks_admin=${hmac(secret, "mpin:" + Date.now())}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure`);
    return res.status(200).json({ ok: true, method: "mpin" });
  }

  // Password login: { username, password }
  const user = String(body.username || "admin");
  const pass = String(body.password || "");
  if (!expectedPass) return res.status(500).json({ ok: false, error: "ADMIN_PASSWORD is not set in Vercel env. Set it, then redeploy." });
  if (!safeEq(user, expectedUser) || !safeEq(pass, expectedPass)) return res.status(401).json({ ok: false, error: "Wrong username or password" });

  const secret = process.env.ADMIN_SESSION_SECRET || expectedPass;
  const token = hmac(secret, expectedUser + ":" + Date.now());
  res.setHeader("Set-Cookie", `paylinks_admin=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure`);
  return res.status(200).json({ ok: true, method: "password" });
};
