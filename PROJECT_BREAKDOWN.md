# Apex Auto — Car Showroom Project Breakdown & Credentials

## 1. User Types & Demo Credentials

| User Type | Email | Password | Access & Visible UI |
|---|---|---|---|
| **Guest** *(Not logged in)* | *N/A* | *N/A* | Browse showroom, search/filter/sort cars, view car details, toggle Light/Dark mode, use AI Car Assistant (car finder & FAQs), Login / Register |
| **Customer** | `customer@showroom.com` | `Customer123!` | All Guest features + **My Account**, save/remove favorites, book/cancel test drives, place/cancel orders, open **Support Tickets** & view staff replies in chat, live notifications |
| **Staff** | `staff@showroom.com` | `Staff123!` | Showroom + **Staff Panel** (add/edit/delete cars, upload photos, add brands/categories, approve/reject/complete test drives, confirm/cancel orders, **Support Requests**) + **Dashboard** (KPIs, charts, **Support Requests**) |
| **Admin** | `admin@showroom.com` | `Admin123!` | Full Staff access + Admin-only **User Role Management** on the Dashboard (change user roles between `customer`, `staff`, and `admin`) |

> **Security Note:** Role permissions are enforced in the backend (`backend/src/middleware/auth.js` via `auth` and `allow(...roles)`). The login page only accepts email and password with no exposed Staff/Admin quick-login buttons.

---

## 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 19, Vite, React Router, Recharts, Socket.IO Client | Component-based UI, protected routes, charts, AI chatbot widget, live notifications |
| **Backend** | Node.js, Express 5, Zod, bcryptjs, JWT, Socket.IO, node-cron | Versioned REST API (`/api/v1`), validation, RBAC, chatbot & support tickets, WebSockets, hourly job |
| **Database** | PostgreSQL (`pg` pool, parameterized SQL) | 10 relational tables, foreign keys, `CHECK` constraints, transactions |
| **Testing & CI/CD** | Jest, Supertest, GitHub Actions | 29 API integration tests + automated test/build pipeline |

---

## 3. Database Schema (10 Tables — `backend/src/db/schema.sql`)

| Table | Purpose | Key Relationships & Constraints |
|---|---|---|
| `users` | Accounts for customers, staff, and admins | Unique `email`, `role` check (`admin`, `staff`, `customer`) |
| `brands` | Vehicle manufacturers | Unique `name` |
| `categories` | Body styles (`Sedan`, `SUV`, `Hatchback`, `Coupe`) | Unique `name` |
| `cars` | Showroom vehicle inventory | FK to `brands` & `categories`, `price > 0`, `status` (`available`, `reserved`, `sold`) |
| `favorites` | Saved customer vehicles | Many-to-many PK `(user_id, car_id)` with `ON DELETE CASCADE` |
| `test_drives` | Customer test-drive bookings | FK to `users` & `cars`, `status` (`pending`, `approved`, `rejected`, `cancelled`, `completed`) |
| `orders` | Car purchase/reservation orders | FK to `users` & `cars`, `status` (`pending`, `confirmed`, `cancelled`) |
| `refresh_tokens` | Hashed refresh tokens for JWT rotation | FK to `users`, unique `token_hash`, `expires_at` |
| `notifications` | User & staff notification history | FK to `users`, `is_read` flag |
| `support_tickets` | Customer support requests opened in chatbot | FK to `users` (`user_id`, `replied_by`), `status` (`open`, `answered`, `closed`) |

---

## 4. Backend Architecture (`backend/src/`)

- **Server & App Setup:**
  - `server.js`: Starts the HTTP server, initializes Socket.IO (`socket.js`), and starts the hourly cron job (`jobs.js`).
  - `app.js`: Configures `helmet`, `cors`, rate limiting (`300` req / 15 min general, `20` req / 15 min for auth), `/uploads` static serving, XSS input sanitization (`sanitize.js`), `/api/health`, `/api/v1/*` routes, and global error handling (`errorHandler.js`).
- **Database & Seed Scripts:**
  - `db.js`: Shared PostgreSQL pool + `withTransaction()` helper.
  - `migrate.js`: Runs `db/schema.sql` (`npm run migrate`).
  - `seed.js`: Seeds the 3 role accounts, 6 brands, 4 categories, 12 verified modern vehicles with real photo URLs, and a sample open support ticket (`npm run seed`).
- **API Routes (`/api/v1`):**
  - `routes/auth.js`: Register, login, logout, and hashed refresh-token rotation (`/auth/refresh`).
  - `routes/cars.js`: Server-side pagination, multi-criteria filtering (`search`, `brandId`, `categoryId`, `minPrice`, `maxPrice`, `status`), whitelisted sorting, and Staff/Admin CRUD.
  - `routes/lookups.js`: List and create `/brands` and `/categories` (`staff`/`admin`).
  - `routes/favorites.js`: Customer favorite list, add, and remove.
  - `routes/orders.js`: Transactional order creation with `SELECT ... FOR UPDATE` row locking (prevents double-buying), customer cancel, and staff confirm/cancel.
  - `routes/testDrives.js`: Future-date validation, 1-hour car booking conflict check, customer cancel, and staff status updates.
  - `routes/uploads.js`: Image upload endpoint (`POST /api/v1/uploads`, `staff`/`admin`, PNG/JPG/WEBP/GIF up to 5 MB).
  - `routes/chatbot.js`: Showroom assistant (`POST /api/v1/chatbot`) recommending comfortable, performance, or reliable everyday vehicles from live inventory, answering FAQs, or triggering support ticket creation.
  - `routes/supportTickets.js`: Customer ticket creation (`POST /api/v1/support-tickets`), role-scoped ticket listing (`GET`), and Staff/Admin replies (`PATCH /:id/reply`) with live customer notification.
  - `routes/notifications.js` & `services/notify.js`: Saves notifications in PostgreSQL and emits live updates via Socket.IO.
  - `routes/dashboard.js`: SQL aggregations (`COUNT`, `GROUP BY`, `SUM`, including `openTickets`) for `staff`/`admin` KPIs and charts.
  - `routes/users.js`: Paginated user list and role updates (`admin` only).

---

## 5. Frontend Architecture (`frontend/src/`)

- **App Core:**
  - `main.jsx` & `styles.css`: Applies Light/Dark theme (`data-theme`) before first render, responsive grid breakpoints (`1440px`, `960px`, `680px`), WCAG AA contrast tokens, keyboard focus outlines, and floating chatbot/ticket styles.
  - `api.js`: Fetch wrapper attaching JWT bearer tokens and auto-refreshing expired tokens once on `401`.
  - `AuthContext.jsx`: Stores current session state and exposes `login`, `register`, and `logout`.
  - `App.jsx`: Route configuration with `ProtectedRoute` guards by role plus global `<Chatbot />` widget.
- **Shared Components (`frontend/src/components/`):**
  - `Navbar.jsx`: Sticky responsive header, Light/Dark mode toggle, role-gated links, and mobile menu toggle.
  - `CarImage.jsx`: Renders vehicle photo URLs or `/uploads/...` files with automatic fallback to a color- and category-matched studio SVG.
  - `Chatbot.jsx`: Floating AI assistant with quick recommendation chips (`Comfortable`, `Performance`, `Reliable everyday`), FAQ answers, inline support ticket submission, and `My Tickets` live reply view.
  - `SupportRequestsTab.jsx`: Shared Staff/Admin component listing support tickets with inline reply form and status selector (`answered`/`closed`).
  - `CarCard.jsx`, `Pagination.jsx`, `Notifications.jsx` (Socket.IO bell dropdown), `ProtectedRoute.jsx`.
- **Pages (`frontend/src/pages/`):**
  - `Cars.jsx`: Hero banner, quick category chips, 6-control filter bar, result counter, and paginated car grid.
  - `CarDetails.jsx`: Vehicle photo, 6-item spec grid, favorite toggle, buy/reserve button, and future-date test drive form.
  - `Login.jsx` & `Register.jsx`: Clean email/password forms with real-time validation.
  - `MyAccount.jsx`: Customer summary stats, saved favorites grid, test drive bookings, and order management.
  - `Staff.jsx`: Tabbed management panel for Cars Inventory (manual form, inline `+ New` brand/category, photo URL/upload + live preview), Test Drives, Orders, and Support Requests.
  - `Dashboard.jsx`: Analytics & Overview tab (6 KPI stat cards including Open Support Tickets, 3 Recharts bar charts, Admin-only User Role Management) + Support Requests tab.

---

## 6. Testing, CI/CD & Local Run Commands

- **Automated Tests (`cd backend && npm test`):** 29 Jest + Supertest integration tests in `backend/tests/api.test.js` covering health, auth/refresh rotation, cars, favorites, orders, test drives, cron job expiration, RBAC, chatbot recommendations/FAQ, and support tickets.
- **CI Pipeline (`.github/workflows/ci.yml`):** Runs backend Jest tests against a PostgreSQL 16 service container and verifies `frontend` Vite production build on push/PR.
- **Start Locally (requires PostgreSQL running on port `5432`):**
  1. Start PostgreSQL and ensure `showroom` & `showroom_test` databases exist.
  2. Backend: `cd backend && npm run migrate && npm run seed && npm start` (`http://localhost:5000`)
  3. Frontend: `cd frontend && npm run dev` (`http://localhost:5173`)
