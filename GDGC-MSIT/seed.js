/**
 * Seeds the admin account (+ demo members for testing).
 * Auto-runs on server start; can also run directly:  node seed.js
 *
 * ADMIN:  admin@gdgcmsit.org / Admin@123   (override via .env)
 */
const { hashPassword } = require('./auth');
const db = require('./db');

const adminEmail = (process.env.ADMIN_EMAIL || 'admin@gdgcmsit.org').toLowerCase();
const adminPass = process.env.ADMIN_PASSWORD || 'Admin@123';

function seed() {
  const existing = db.prepare('SELECT id FROM users WHERE lower(email)=lower(?)').get(adminEmail);
  if (!existing) {
    db.prepare(`
      INSERT INTO users (full_name, email, password_hash, phone, college, domain, year, branch, skills, why_join, role)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'admin')
    `).run('GDGC Admin', adminEmail, hashPassword(adminPass), '9999999999', 'MSIT', 'Management', 'Faculty', 'Management', 'Community Management', 'GDGC MSIT Administrator');
    console.log(`✅ Admin created: ${adminEmail} / ${adminPass}`);
  }

  const count = db.prepare("SELECT COUNT(*) AS c FROM users WHERE role='member'").get().c;
  if (count === 0) {
    const demos = [
      ['Aarav Sharma', 'aarav.demo@example.com', '9876543210', 'MSIT', 'Web Development', '2nd Year', 'CSE', 'React, Node.js', 'I want to build for the web and learn React + Next.js.'],
      ['Priya Patel', 'priya.demo@example.com', '9876543211', 'MSIT', 'AI / ML', '3rd Year', 'CSE-AI', 'Python, TensorFlow', 'Passionate about AI and want hands-on ML projects.'],
      ['Rohan Mehta', 'rohan.demo@example.com', '9876543212', 'MSIT', 'App Development', '2nd Year', 'IT', 'Flutter, Firebase', 'Building apps with Flutter and Firebase.'],
      ['Sneha Iyer', 'sneha.demo@example.com', '9876543213', 'MSIT', 'UI/UX Design', '1st Year', 'ECE', 'Figma', 'I love designing clean, user-friendly interfaces.'],
    ];
    const stmt = db.prepare(`
      INSERT INTO users (full_name, email, password_hash, phone, college, domain, year, branch, github, linkedin, skills, why_join, role)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'member')
    `);
    const hash = hashPassword('Demo@123');
    for (const [name, email, phone, college, domain, year, branch, skills, why] of demos) {
      stmt.run(name, email, hash, phone, college, domain, year, branch, 'https://github.com/', 'https://linkedin.com/', skills, why);
    }
    console.log('✅ 4 demo members created (password: Demo@123)');
  }
}

if (require.main === module) seed();
module.exports = seed;
