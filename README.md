# 🚗 Apex Auto — Car Showroom Full-Stack Web Application

A full-stack car showroom website built for our Level 3 Web Engineering Capstone Project. Customers browse and filter cars, save favorites, book test drives, place orders, and use an AI assistant (for car recommendations, FAQs, and opening support tickets). Staff manage vehicles (with photo URL or upload), handle bookings/orders, and reply to support requests. Admin accesses analytics and manages user roles.

- **Live frontend:** `https://YOUR-APP.vercel.app` *(fill after deploying)*
- **Live backend / health check:** `https://YOUR-API.onrender.com/api/health` *(fill after deploying)*
- **Repository:** `https://github.com/karimtheaidirector/cars-showroom`

## Team Members & Assigned Roles

| Member | Name | Student ID | Role & Responsibilities |
|---|---|---|---|
| **Member 1** | Yassmin Mohamed Ahmed | `692400546` | **Database Architect & Seed Lead** — PostgreSQL 10-table schema, connection pool & transactions, migrations, seed data, shared SQL helpers |
| **Member 2** | Mohamed abdelhalim radwan | `692400518` | **Authentication, Security & RBAC Engineer** — Register/login, bcrypt, JWT + refresh-token rotation, RBAC middleware, Zod validation, XSS sanitization, error handling |
| **Member 3** | Karim Sherif Ibrahim | `692400523` | **Backend Workflows, API & Real-Time Engineer** — Express API, cars/lookups/favorites/uploads, transactional orders, test-drive rules, AI chatbot, support tickets, Socket.IO, cron jobs |
| **Member 4** | Khaled mohamed youssef | `692400559` | **UI/UX Designer & Public Showroom Developer** — Responsive Light/Dark design system, Navbar, CarCard/CarImage (URL + SVG fallback), Showroom catalog & CarDetails pages |
| **Member 5** | Mohamed ahmed Ali elbayoumi | `692400529` | **Role Dashboards, Auth Client & Staff Panel Developer** — API client (401 refresh), AuthContext, ProtectedRoute, Notifications, AI Chatbot UI, Support Requests tab, Login/Register, MyAccount, Staff & Dashboard |
| **Member 6** | Ibrahim mohamed abdelaziz | `692400082` | **QA Testing, CI/CD & Cloud Deployment Lead** — 29 Jest + Supertest integration tests, GitHub Actions CI/CD, Vercel/Render/Neon deployment, project docs |

## Test credentials

| Role | Email | Password |
|---|---|---|
| Admin | admin@showroom.com | Admin123! |
| Staff | staff@showroom.com | Staff123! |
| Customer | customer@showroom.com | Customer123! |

## Tech stack (kept simple on purpose)

| Layer | Technology | Why |
|---|---|---|
| Frontend | React + Vite, React Router, Recharts | Components, client routing, analytics charts, Light/Dark mode |
| Backend | Node.js + Express (plain JavaScript) | Easy to read, one file per feature |
| Database | PostgreSQL, raw SQL with `pg` (no ORM) | Clear parameterized queries and transactions |
| Auth | bcrypt + JWT access token + refresh-token rotation | Secure stateless auth + RBAC |
| Real-time & AI | socket.io (WebSocket) + rule-based AI assistant | Live notifications + car recommendations, FAQs & support tickets |
| Tests | Jest + Supertest (29 tests) | Real API calls against a test DB |
| Hosting | Vercel (frontend), Render (backend), Neon (database) | Free tiers |

## Architecture

```mermaid
flowchart LR
  U[Browser: React app] -- HTTPS REST /api/v1 --> B[Express API on Render]
  U -- WebSocket --> B
  B -- SQL --> D[(PostgreSQL on Neon)]
  B -. hourly cron job .-> D
  G[GitHub push to main] --> CI[GitHub Actions: tests + build] --> B
  G --> V[Vercel builds frontend]
```

### Database (10 tables)

```mermaid
erDiagram
  users ||--o{ favorites : has
  cars ||--o{ favorites : "is in"
  users ||--o{ test_drives : books
  cars ||--o{ test_drives : "is booked in"
  users ||--o{ orders : places
  cars ||--o{ orders : "is sold in"
  brands ||--o{ cars : has
  categories ||--o{ cars : groups
  users ||--o{ refresh_tokens : owns
  users ||--o{ notifications : receives
  users ||--o{ support_tickets : opens
```

`favorites` is the many-to-many table (users ↔ cars). Foreign keys, CHECK constraints (roles, statuses, price > 0) and indexes are in `backend/src/db/schema.sql`.

## Roles

| Action | Customer | Staff | Admin |
|---|:-:|:-:|:-:|
| Browse / filter cars & AI Car Assistant | ✅ | ✅ | ✅ |
| Favorites, book test drive, buy a car, open support tickets | ✅ | | |
| Add / edit / delete cars, brands, categories & upload photos | | ✅ | ✅ |
| Approve test drives, confirm orders, reply to support requests | | ✅ | ✅ |
| Dashboard charts | | ✅ | ✅ |
| Change user roles | | | ✅ |

Roles are enforced in the **backend** (`middleware/auth.js` → `allow('staff','admin')`). The frontend only hides restricted navigation/buttons.

## Run locally

Requirements: Node 20+, PostgreSQL.

```bash
# 1) Database: create two empty databases
#    showroom (the app) and showroom_test (the tests - tests wipe their database!)

# 2) Backend
cd backend
cp .env.example .env        # then edit DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET
npm install
npm run migrate             # creates tables
npm run seed                # demo users + 12 modern cars + sample ticket
npm start                   # API on http://localhost:5000

# 3) Frontend (new terminal)
cd frontend
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Run tests: `cd backend && npm test`

## Deploy (all free)

1. **Database – Neon:** create a project, copy the connection string.
2. **Backend – Render:** New Web Service from the GitHub repo, *Root Directory* `backend`,
   *Build* `npm install`, *Start* `npm run migrate && npm start`, *Health Check Path* `/api/health`.
   Environment variables: `DATABASE_URL` (Neon string), `DB_SSL=true`, `JWT_SECRET` (long random text),
   `CLIENT_URL` (your Vercel URL, no trailing slash). Then run `npm run seed` once (Render Shell, or locally with the Neon `DATABASE_URL`).
3. **Frontend – Vercel:** import the repo, *Root Directory* `frontend`, env `VITE_API_URL` = your Render URL.
4. **CI/CD:** `.github/workflows/ci.yml` runs tests + build on every push. Render: copy its *Deploy Hook* URL into the GitHub secret `RENDER_DEPLOY_HOOK`. Vercel deploys automatically on push to `main`.

## Project structure (where to find things)

```
backend/src/
  server.js          starts HTTP server + WebSocket + cron job
  app.js             builds Express app: security middleware, routes, error handler
  config.js, db.js   settings from .env, PostgreSQL pool (+ withTransaction helper)
  migrate.js, seed.js, db/schema.sql
  middleware/        auth.js (JWT + roles), validate.js (zod), sanitize.js (XSS), errorHandler.js
  routes/            auth, cars, lookups, favorites, testDrives, orders, chatbot, supportTickets, uploads, notifications, dashboard, users
  services/notify.js saves a notification + pushes it via WebSocket
  socket.js, jobs.js WebSocket setup, hourly background job
backend/tests/api.test.js   29 integration tests
frontend/src/
  api.js             fetch wrapper: adds token, auto-refreshes on 401
  AuthContext.jsx    login state    App.jsx  routes + global Chatbot
  pages/             Cars, CarDetails, Login, Register, MyAccount, Staff, Dashboard
  components/        Navbar, Notifications, Chatbot, SupportRequestsTab, CarCard, CarImage, Pagination, ProtectedRoute
```

## How the important parts work (for the defense)

- **Register/login:** password hashed with bcrypt (salted). Login returns a JWT access token (15 min) and a random refresh token (7 days). Only the *hash* of the refresh token is stored in the DB.
- **Refresh rotation:** `POST /auth/refresh` deletes the old refresh token and issues a new one in one query. Reusing an old token returns 401. The frontend (`api.js`) does this automatically when it gets a 401.
- **RBAC:** `auth` verifies the JWT; `allow(...roles)` checks the role. Everyone who registers is a `customer`; only an admin can change roles.
- **SQL injection:** every value goes through `$1, $2...` parameters. The only dynamic SQL is `ORDER BY`, which comes from a fixed whitelist (`SORTS` in `cars.js`).
- **XSS:** `sanitize.js` strips `<` `>` from input, helmet sets security headers, React escapes output.
- **Other security:** CORS only allows `CLIENT_URL`, rate limiting (300 req/15 min, 20 for auth), secrets only in environment variables (`.env` is git-ignored), request validation with zod.
- **Advanced workflow 1 – Orders (transaction):** buying a car creates the order and marks the car `reserved` in one transaction; `SELECT ... FOR UPDATE` stops two people buying the same car. Staff confirm → car `sold`; cancel → car `available`.
- **Advanced workflow 2 – Test drive booking rules:** future date only, sold cars rejected, same car cannot be booked twice within one hour.
- **Advanced workflow 3 – Real-time notifications (WebSocket):** `notify()` saves a row and emits to the user's socket room; the bell in the navbar updates instantly (e.g. staff are told about new orders/tickets, customers about approvals/replies).
- **Advanced workflow 4 – Background job:** every hour `node-cron` cancels pending test drives whose time has already passed (`jobs.js`).
- **AI Assistant & Support Tickets:** `POST /chatbot` recommends available cars by preference (`comfortable`, `performance`, `reliable everyday`) and answers FAQs; customers can open support tickets in-chat (`POST /support-tickets`) and staff/admin reply via the Support Requests tab (`PATCH /support-tickets/:id/reply`).
- **Dashboard:** `GET /dashboard/stats` uses `COUNT`, `GROUP BY`, `SUM` and shows 6 KPI cards + 3 charts. Cars list has server-side pagination + filters; users table has pagination.

## Known simplifications

- Uploaded car photos are stored locally in `backend/uploads/` (or pasted as external image URLs).
- Tokens are kept in `localStorage` (simple; httpOnly cookies are safer but need extra cross-site setup).
- The JWT role is read at login/refresh, so a role change applies after the user's next token refresh (≤15 min).
