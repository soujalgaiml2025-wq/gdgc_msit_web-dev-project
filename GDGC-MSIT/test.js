/* End-to-end smoke test: node test.js  (server must be running on PORT, default 3000) */
const BASE = `http://localhost:${process.env.PORT || 3000}`;
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log(`✅ ${name}`); }
  else { fail++; console.log(`❌ ${name} ${extra ? '— ' + extra : ''}`); }
}
async function req(method, path, body, token) {
  const r = await fetch(BASE + path, {
    method,
    headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: `Bearer ${token}` } : {}),
    body: body ? JSON.stringify(body) : undefined
  });
  let data = {};
  try { data = await r.json(); } catch (_) {}
  return { status: r.status, data };
}

(async () => {
  console.log('—— GDGC MSIT end-to-end test ——');
  let r = await req('GET', '/api/health');
  check('health', r.status === 200 && r.data.ok === true);

  const email = `tester.${Date.now()}@example.com`;
  r = await req('POST', '/api/auth/register', { full_name: 'Smoke Tester', email, password: 'Test@123', phone: '9876501234', college: 'MSIT', domain: 'AI / ML', year: '3rd Year', branch: 'CSE', skills: 'Python', why_join: 'Testing.' });
  check('register new member (201)', r.status === 201 && r.data.user.role === 'member', JSON.stringify(r.data).slice(0, 160));
  const memberToken = r.data.token;

  r = await req('POST', '/api/auth/register', { full_name: 'Smoke Tester', email, password: 'Test@123', phone: '9876501234', college: 'MSIT', domain: 'AI / ML', year: '3rd Year' });
  check('register duplicate (409)', r.status === 409);

  r = await req('POST', '/api/auth/login', { email, password: 'wrong-password' });
  check('login wrong password (401)', r.status === 401);

  r = await req('POST', '/api/auth/login', { email, password: 'Test@123' });
  check('login correct (200)', r.status === 200 && !!r.data.token);
  const mt = r.data.token || memberToken;

  r = await req('GET', '/api/auth/me', null, mt);
  check('GET /me with member token', r.status === 200 && r.data.user.email === email && !r.data.user.password_hash);

  r = await req('GET', '/api/auth/me');
  check('GET /me without token (401)', r.status === 401);

  r = await req('GET', '/api/admin/members', null, mt);
  check('member blocked from admin API (403)', r.status === 403);

  r = await req('POST', '/api/auth/login', { email: 'admin@gdgcmsit.org', password: 'Admin@123' });
  check('admin login (200, role=admin)', r.status === 200 && r.data.user.role === 'admin', JSON.stringify(r.data).slice(0, 160));
  const at = r.data.token;

  r = await req('GET', '/api/admin/members', null, at);
  check('admin lists members', r.status === 200 && Array.isArray(r.data.members) && r.data.members.length >= 1, r.status + '');
  check('admin stats present', r.data.stats && r.data.stats.total >= 1);
  check('new member visible to admin', r.data.members.some(m => m.email === email));

  r = await req('GET', '/api/admin/members?q=Smoke', null, at);
  check('admin search works', r.status === 200 && r.data.members.length >= 1 && r.data.members.every(m => (m.full_name + m.email).toLowerCase().includes('smoke')));

  r = await req('GET', '/api/admin/members?domain=' + encodeURIComponent('AI / ML'), null, at);
  check('admin domain filter works', r.status === 200 && r.data.members.every(m => m.domain === 'AI / ML') && r.data.members.length >= 1);

  // pages
  for (const p of ['/', '/login', '/register', '/admin-login', '/member-dashboard', '/admin', '/css/style.css', '/js/main.js']) {
    const res = await fetch(BASE + p);
    check(`page ${p} (200)`, res.status === 200);
    await res.text();
  }

  console.log(`\nResult: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH:', e.message); process.exit(1); });
