# GDGC MSIT — Official Landing Page, Membership System & Admin Dashboard

**Google Developer Groups on Campus · Maharaja Surajmal Institute of Technology**

A complete, submission-ready web application: a polished, fully responsive landing page with a working **light/dark mode**, a real **SQLite database**, **member registration & login**, and a restricted **admin dashboard** that lists every registered member.

> Concept: **"Built by students. Powered by Google tech."** — an original Google-inspired visual identity (blue / red / yellow / green) with bold Sora typography, rounded cards, gradient accents and playful micro-interactions.

---

## 🚀 How to Run (30 seconds — no install needed!)

**Requirement:** Node.js 22 or newer ([nodejs.org](https://nodejs.org)) — that's the only thing you need.

**Step 1 — Unzip & open the project folder.** After unzipping `GDGC-MSIT-Submission.zip`, you'll get a folder named **`GDGC-MSIT`**. This is "this folder" — the one that directly contains `server.js`, `package.json`, `README.md` (this file) and the `public/` folder. All commands below must be run from *inside* that folder.

**Step 2 — Open a terminal inside that folder.** Pick whichever is easiest:

- **Windows (fastest):** Open the `GDGC-MSIT` folder in File Explorer → click the address bar → type `powershell` → press Enter. A terminal opens already inside the folder.
- **Windows (alternative):** Right-click inside the `GDGC-MSIT` folder → *"Open in Terminal"* (Windows 11).
- **macOS:** Open the folder in Finder → right-click → *"New Terminal at Folder"* (enable it in System Settings → Keyboard → Shortcuts → Services if missing), or open Terminal.app and run `cd /path/to/GDGC-MSIT`.
- **Linux:** Inside the folder, right-click → *"Open Terminal"*, or run `cd /path/to/GDGC-MSIT` in your terminal.

**Step 3 — Start the server, then open it in your browser:**

```bash
node server.js
# → then open http://localhost:3000 in your browser
```

> ℹ️ "Open a terminal in this folder" simply means: make sure the terminal's current directory is the `GDGC-MSIT` folder (you'll see `server.js` when you run `ls` / `dir`), so Node can find the file. Leave the terminal running while you use the site; press `Ctrl+C` to stop the server.

That's it. **Zero `npm install`** — the project uses only Node.js built-ins (`node:http`, `node:sqlite`, `node:crypto`), so it can never fail on a missing package. The database auto-creates with seed data on first run.

Optional config via `.env` (see `.env.example`): `PORT`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`.

---

## 🔑 Test Accounts (already in the database)

| Role   | Email                    | Password   | Where to login |
| ------ | ------------------------ | ---------- | -------------- |
| Admin  | `admin@gdgcmsit.org`     | `Admin@123`| `/admin-login` |
| Member | `aarav.demo@example.com` | `Demo@123` | `/login`       |

Demo members in the DB: Aarav Sharma (Web), Priya Patel (AI/ML), Rohan Mehta (App), Sneha Iyer (UI/UX). You can also register brand-new accounts from **Join GDGC** (`/register`) — try it, then check they appear in the admin dashboard!

---

## ✨ Features

### Landing Page (`/`)
- **Hero** — animated gradient blobs, live member counter, "Community Growth" dashboard card with animated skill bars, floating achievement badges
- **Stats band** — scroll-triggered animated counters (500+ members, 30+ events…)
- **Tech marquee** — infinite scrolling pill strip (pauses on hover)
- **About** — split layout with photo + code-window accent, checklist
- **Domains** — 6 cards: Web, App, AI/ML, UI/UX, Cloud & DevOps, Cybersecurity
- **Events** — 3 featured event cards + 2 activity highlights with photos
- **Achievements** — vertical gradient timeline (2023 → 2025)
- **Team Highlights** — 6 core-team cards with avatars & socials
- **Testimonials** — member stories with star ratings
- **FAQ** — smooth accordion
- **CTA band + full footer** with social links
- **Light / Dark mode toggle** — persisted in `localStorage`, respects OS preference, **no flash** on reload
- **Fully responsive** — mobile / tablet / desktop, hamburger menu, touch-friendly targets
- Scroll-reveal animations, hover lifts, transitions throughout (`prefers-reduced-motion` respected)

### Member System (`/register`, `/login`, `/member-dashboard`)
- Registration form: name, email, password, phone, college, domain, year, branch, GitHub, LinkedIn, skills, "why join"
- Passwords hashed with **scrypt + per-user salt** (never stored in plain text, never displayed)
- Login with signed tokens (7-day sessions), duplicate-email protection, input validation
- Member dashboard: view full profile, **edit & save** details (writes back to the DB)

### Admin System (`/admin-login`, `/admin`) 🔒
- Separate admin login — **server-side role check**: member tokens get `403 Forbidden` on every admin API
- Dashboard KPIs (total members, domains, joined today), members-by-domain chart bars
- **Complete member table**: name, contact, college/branch, domain/year, skills, GitHub/LinkedIn, registration date
- Live **search** (name/email/phone/college) + **domain filter**, **CSV export**, member **delete**
- Admin accounts themselves cannot be deleted

### Database (SQLite)
- Real relational DB at `data/gdgc.db` (auto-created), WAL mode, indexed
- `users` table: `id, full_name, email (unique), password_hash, phone, college, domain, year, branch, github, linkedin, skills, why_join, role, created_at, last_login`

---

## 🗂️ Project Structure

```
GDGC-MSIT/
├── server.js          # HTTP server + all API routes (zero dependencies)
├── db.js              # SQLite setup (node:sqlite) + schema
├── auth.js            # scrypt hashing + signed tokens (node:crypto)
├── seed.js            # Creates admin + 4 demo members (auto-runs on start)
├── test.js            # End-to-end smoke test  →  node test.js
├── .env.example       # Config template
├── data/gdgc.db       # The database (auto-created)
└── public/
    ├── index.html     # Landing page
    ├── login.html · register.html · admin-login.html
    ├── member-dashboard.html · admin-dashboard.html
    ├── css/style.css  # Design system (light/dark themes, responsive)
    └── js/main.js     # Theme toggle, nav, animations, API client, auth state
```

## 🧪 Verify Everything Works

```bash
node server.js     # terminal 1
node test.js       # terminal 2 → expect "22 passed, 0 failed"
```

## 🔌 API Reference

| Method | Route                     | Access | Description                        |
| ------ | ------------------------- | ------ | ---------------------------------- |
| GET    | `/api/health`             | public | Health check                       |
| POST   | `/api/auth/register`      | public | Register a member                  |
| POST   | `/api/auth/login`         | public | Login (member or admin)            |
| GET    | `/api/auth/me`            | member+| Current user profile               |
| PUT    | `/api/member/profile`     | member+| Update own profile                 |
| GET    | `/api/stats`              | public | Member counts (landing page)       |
| GET    | `/api/admin/members`      | admin  | List/search/filter members + stats |
| GET    | `/api/admin/members/export.csv` | admin | Download members CSV          |
| DELETE | `/api/admin/members/:id`  | admin  | Delete a member                    |

## 🛠️ Tech Stack

Vanilla **HTML/CSS/JavaScript** frontend · **Node.js** backend (built-in HTTP server) · **SQLite** database (`node:sqlite`) · **scrypt** password hashing · **HMAC-signed tokens** · Sora + Inter typography · Unsplash photography.

> Note: The brief allowed *"any suitable database"*. SQLite via Node's built-in driver was chosen deliberately — it is a real, persistent, queryable database (the standard choice for coursework), yet needs zero installation, so evaluators can run the project reliably in seconds.

---

© 2026 GDGC MSIT · Maharaja Surajmal Institute of Technology · Made with ❤️ by students, for students.
