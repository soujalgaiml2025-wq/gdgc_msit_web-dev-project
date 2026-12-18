/**
 * GDGC MSIT — Backend Server  (ZERO dependencies: runs on plain Node 22+)
 * Node http + built-in SQLite (node:sqlite) + scrypt password hashing + signed tokens.
 *
 * Roles:
 *  - member : registered student (login, member dashboard)
 *  - admin  : restricted (can view/manage ALL members in admin dashboard)
 *
 * Run:  node server.js   →   http://localhost:3000
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { hashPassword, verifyPassword, signToken, verifyToken } = require('./auth');
const db = require('./db');
const seed = require('./seed');

const PORT = process.env.PORT || 3000;

// Auto-detect public folder (handles Render/GitHub folder nesting)
function findPublicDir() {
  const candidates = [
    path.join(__dirname, 'public'),
    path.join(__dirname, 'GDGC-MSIT', 'public'),
    path.join(process.cwd(), 'public'),
    path.join(process.cwd(), 'GDGC-MSIT', 'public'),
    path.join(process.cwd(), 'src', 'public'),
  ];
  for (const dir of candidates) {
    try { if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) return dir; } catch (_) {}
  }
  return path.join(__dirname, 'public'); // fallback
}
const PUBLIC_DIR = findPublicDir();

// ---------- tiny .env loader (no dotenv dependency) ----------
(function loadEnv() {
  const envPath = path.join(__dirname, '.env');
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(line => {
    const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
})();

// Auto-create admin + demo members on first start so the project runs out-of-the-box
seed();

// ---------- helpers ----------
function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...safe } = u;
  return safe;
}
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => { data += chunk; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}
function getAuthUser(req) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return null;
  return verifyToken(token);
}
function validateRegistration(b) {
  const errors = [];
  if (!b.full_name || String(b.full_name).trim().length < 2) errors.push('Full name is required.');
  if (!b.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.email).trim())) errors.push('A valid email is required.');
  if (!b.password || String(b.password).length < 6) errors.push('Password must be at least 6 characters.');
  if (!b.phone || String(b.phone).trim().length < 10) errors.push('A valid phone number is required.');
  if (!b.college || String(b.college).trim().length < 2) errors.push('College / institution is required.');
  if (!b.domain || String(b.domain).trim().length < 2) errors.push('Please choose a domain of interest.');
  if (!b.year || String(b.year).trim().length < 1) errors.push('Please select your year of study.');
  return errors;
}

// ---------- routes ----------
const ROUTES = {
  '/': 'index.html',
  '/index.html': 'index.html',
  '/login': 'login.html',
  '/register': 'register.html',
  '/admin-login': 'admin-login.html',
  '/member-dashboard': 'member-dashboard.html',
  '/admin': 'admin-dashboard.html',
  '/admin-dashboard': 'admin-dashboard.html'
};
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg' };

async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method;

  // Health
  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, service: 'GDGC-MSIT API', time: new Date().toISOString() });
  }

  // Register
  if (pathname === '/api/auth/register' && method === 'POST') {
    const b = await readBody(req).catch(() => null);
    if (b === null) return sendJson(res, 400, { error: 'Invalid request body.' });
    const errors = validateRegistration(b);
    if (errors.length) return sendJson(res, 400, { error: errors[0], errors });
    const email = String(b.email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(email);
    if (existing) return sendJson(res, 409, { error: 'An account with this email already exists. Please login instead.' });
    const hash = hashPassword(b.password);
    const info = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, phone, college, domain, year, branch, github, linkedin, skills, why_join, role)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'member')
    `).run(
      String(b.full_name).trim(), email, hash,
      String(b.phone || '').trim(), String(b.college || '').trim(), String(b.domain || '').trim(),
      String(b.year || '').trim(), String(b.branch || '').trim(), String(b.github || '').trim(),
      String(b.linkedin || '').trim(), String(b.skills || '').trim(), String(b.why_join || '').trim()
    );
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(info.lastInsertRowid));
    return sendJson(res, 201, { message: 'Registration successful. Welcome to GDGC MSIT!', token: signToken(user), user: publicUser(user) });
  }

  // Login (member + admin share endpoint; role decides access)
  if (pathname === '/api/auth/login' && method === 'POST') {
    const b = await readBody(req).catch(() => ({}));
    const { email, password } = b || {};
    if (!email || !password) return sendJson(res, 400, { error: 'Email and password are required.' });
    const user = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(email).trim());
    if (!user || !verifyPassword(password, user.password_hash)) {
      return sendJson(res, 401, { error: 'Invalid email or password.' });
    }
    db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    return sendJson(res, 200, { message: `Welcome back, ${fresh.full_name}!`, token: signToken(fresh), user: publicUser(fresh) });
  }

  // Current user
  if (pathname === '/api/auth/me' && method === 'GET') {
    const auth = getAuthUser(req);
    if (!auth) return sendJson(res, 401, { error: 'Please login first.' });
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.id);
    if (!user) return sendJson(res, 404, { error: 'User not found.' });
    return sendJson(res, 200, { user: publicUser(user) });
  }

  // Update own profile
  if (pathname === '/api/member/profile' && method === 'PUT') {
    const auth = getAuthUser(req);
    if (!auth) return sendJson(res, 401, { error: 'Please login first.' });
    const b = await readBody(req).catch(() => ({}));
    const current = db.prepare('SELECT * FROM users WHERE id = ?').get(auth.id);
    if (!current) return sendJson(res, 404, { error: 'User not found.' });
    const pick = (k) => (b[k] !== undefined ? String(b[k]).trim() : current[k]);
    db.prepare(`
      UPDATE users SET full_name=?, phone=?, college=?, domain=?, year=?, branch=?, github=?, linkedin=?, skills=?, why_join=?
      WHERE id=?
    `).run(pick('full_name'), pick('phone'), pick('college'), pick('domain'), pick('year'), pick('branch'), pick('github'), pick('linkedin'), pick('skills'), pick('why_join'), current.id);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(current.id);
    return sendJson(res, 200, { message: 'Profile updated.', user: publicUser(user) });
  }

  // Public stats
  if (pathname === '/api/stats' && method === 'GET') {
    const total = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='member'").get().c;
    const byDomain = db.prepare("SELECT domain, COUNT(*) AS c FROM users WHERE role='member' GROUP BY domain ORDER BY c DESC").all();
    return sendJson(res, 200, { totalMembers: total, byDomain });
  }

  // Admin: list members
  if (pathname === '/api/admin/members' && method === 'GET') {
    const auth = getAuthUser(req);
    if (!auth) return sendJson(res, 401, { error: 'Please login first.' });
    if (auth.role !== 'admin') return sendJson(res, 403, { error: 'Access denied. Admin login required.' });
    const q = (url.searchParams.get('q') || '').trim();
    const domain = (url.searchParams.get('domain') || '').trim();
    let sql = `SELECT id, full_name, email, phone, college, domain, year, branch, github, linkedin, skills, why_join, role, created_at, last_login FROM users WHERE role='member'`;
    const params = [];
    const clauses = [];
    if (q) { clauses.push('(full_name LIKE ? OR email LIKE ? OR phone LIKE ? OR college LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
    if (domain) { clauses.push('domain = ?'); params.push(domain); }
    if (clauses.length) sql += ' AND ' + clauses.join(' AND ');
    sql += ' ORDER BY created_at DESC';
    const members = db.prepare(sql).all(...params);
    const stats = db.prepare(`
      SELECT COUNT(*) AS total, COUNT(DISTINCT domain) AS domains,
        COUNT(CASE WHEN date(created_at) = date('now') THEN 1 END) AS joinedToday
      FROM users WHERE role='member'
    `).get();
    const byDomain = db.prepare("SELECT domain, COUNT(*) AS c FROM users WHERE role='member' GROUP BY domain ORDER BY c DESC").all();
    return sendJson(res, 200, { members, stats, byDomain });
  }

  // Admin: export CSV
  if (pathname === '/api/admin/members/export.csv' && method === 'GET') {
    const auth = getAuthUser(req);
    if (!auth) return sendJson(res, 401, { error: 'Please login first.' });
    if (auth.role !== 'admin') return sendJson(res, 403, { error: 'Access denied. Admin login required.' });
    const members = db.prepare(`SELECT id, full_name, email, phone, college, domain, year, branch, github, linkedin, skills, why_join, created_at FROM users WHERE role='member' ORDER BY created_at DESC`).all();
    const header = ['ID', 'Full Name', 'Email', 'Phone', 'College', 'Domain', 'Year', 'Branch', 'GitHub', 'LinkedIn', 'Skills', 'Why Join', 'Registered On'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [header.map(esc).join(',')];
    members.forEach(m => lines.push([m.id, m.full_name, m.email, m.phone, m.college, m.domain, m.year, m.branch, m.github, m.linkedin, m.skills, m.why_join, m.created_at].map(esc).join(',')));
    res.writeHead(200, { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="gdgc-msit-members.csv"' });
    return res.end(lines.join('\n'));
  }

  // Admin: delete member
  const delMatch = pathname.match(/^\/api\/admin\/members\/(\d+)$/);
  if (delMatch && method === 'DELETE') {
    const auth = getAuthUser(req);
    if (!auth) return sendJson(res, 401, { error: 'Please login first.' });
    if (auth.role !== 'admin') return sendJson(res, 403, { error: 'Access denied. Admin login required.' });
    const target = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(delMatch[1]));
    if (!target) return sendJson(res, 404, { error: 'Member not found.' });
    if (target.role === 'admin') return sendJson(res, 400, { error: 'Admin accounts cannot be deleted.' });
    db.prepare('DELETE FROM users WHERE id = ?').run(target.id);
    return sendJson(res, 200, { message: 'Member deleted.' });
  }

  return sendJson(res, 404, { error: 'API route not found.' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);

    // Clean page routes
    let file = ROUTES[url.pathname];
    if (!file) {
      // static assets under /css, /js (+ anything else inside public/)
      const rel = url.pathname.replace(/^\//, '');
      const abs = path.join(PUBLIC_DIR, rel);
      if (abs.startsWith(PUBLIC_DIR) && fs.existsSync(abs) && fs.statSync(abs).isFile()) file = rel;
    }
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('404 — Page not found'); }
    const absPath = path.join(PUBLIC_DIR, file);
    const ext = path.extname(absPath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    return fs.createReadStream(absPath).pipe(res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) sendJson(res, 500, { error: 'Something went wrong on the server.' });
    else res.end();
  }
});

server.listen(PORT, () => {
  console.log(`\n🚀 GDGC MSIT running at http://localhost:${PORT}`);
  console.log(`   Landing page : http://localhost:${PORT}/`);
  console.log(`   Member login : http://localhost:${PORT}/login`);
  console.log(`   Admin login  : http://localhost:${PORT}/admin-login`);
  console.log(`   Admin panel  : http://localhost:${PORT}/admin\n`);
});
