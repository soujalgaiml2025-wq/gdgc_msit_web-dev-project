/**
 * Auth utilities — zero dependencies.
 * Passwords: scrypt (node:crypto) with per-user salt  (equivalent security to bcrypt)
 * Tokens:    HMAC-SHA256 signed JWT-style tokens     (equivalent to jsonwebtoken)
 */
const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET || 'gdgc_msit_dev_secret_change_me_in_env';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

// ---------- Password hashing (scrypt) ----------
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password, stored) {
  try {
    const [scheme, salt, hash] = String(stored).split('$');
    if (scheme !== 'scrypt' || !salt || !hash) return false;
    const candidate = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hash, 'hex');
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
  } catch (_) { return false; }
}

// ---------- Signed tokens (JWT-style, HS256) ----------
function b64url(input) {
  return Buffer.from(input).toString('base64url');
}
function signToken(user) {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({
    id: user.id, email: user.email, role: user.role, name: user.full_name,
    exp: Date.now() + TOKEN_TTL_MS
  }));
  const sig = crypto.createHmac('sha256', SECRET).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}
function verifyToken(token) {
  try {
    const [h, p, s] = String(token).split('.');
    if (!h || !p || !s) return null;
    const expected = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest();
    const given = Buffer.from(s, 'base64url');
    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch (_) { return null; }
}

module.exports = { hashPassword, verifyPassword, signToken, verifyToken };
