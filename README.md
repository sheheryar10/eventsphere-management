# EventSphere Management

A full-stack **MERN** (MongoDB, Express, React, Node.js) expo & event management platform that brings **organizers, exhibitors and attendees** together in one place — from creating an expo and allocating booths on an interactive floor plan, to verifying accounts by email, reviewing exhibitor applications, reserving booths, booking sessions, chatting in real time and tracking live analytics.

> **New here?**
> - **`EventSphere-Run-Setup-Guide.txt`** — complete step-by-step instructions to install and run this project on any other computer (Node.js, MongoDB local or Atlas, backend/frontend setup, email/SMTP configuration, changing ports, production notes, troubleshooting, checklist).
> - **`EventSphere-User-Guide.txt`** — a complete, step-by-step manual covering the public home page, account verification and password reset, Organizer/Admin, Exhibitor and Attendee features, seeded accounts, a full walkthrough, tips and troubleshooting.
> - **`PROJECT-FILES.txt`** — a complete index of every file in this project and what each one does.

---

## Table of Contents

1. [Live Deployment](#live-deployment)
2. [Highlights](#highlights)
3. [Tech Stack](#tech-stack)
4. [Screens & Roles](#screens--roles)
5. [Project Structure](#project-structure)
6. [Quick Start](#quick-start)
7. [Environment Variables](#environment-variables)
8. [Email Delivery & Account Verification](#email-delivery--account-verification)
9. [Authentication & Session Model](#authentication--session-model)
10. [Seeded Accounts](#seeded-accounts)
11. [Seed Data](#seed-data)
12. [API Reference](#api-reference)
13. [Real-Time Layer (Socket.IO)](#real-time-layer-socketio)
14. [File Uploads](#file-uploads)
15. [Database Backup & Restore](#database-backup--restore)
16. [Security Notes](#security-notes)
17. [Manual Test Checklist](#manual-test-checklist)
18. [Troubleshooting](#troubleshooting)

---

## Live Deployment

A public live deployment is running on **Bonto** (free plan) with **MongoDB Atlas** as the production database:

| Part | Public URL | Notes |
| --- | --- | --- |
| Web app | <https://sheheryar-eventsphere-web-7k3x.bonto.page> | Static Vite production build |
| REST API | <https://sheheryar-eventsphere-api-7k3x.bonto.page/api> | Node.js app (Express 5 + Socket.IO) |
| Health check | <https://sheheryar-eventsphere-api-7k3x.bonto.page/api/health> | Returns `{"status":"ok",...}` |
| Uploaded files | `https://sheheryar-eventsphere-api-7k3x.bonto.page/uploads/<filename>` | Stored in MongoDB Atlas GridFS |

Production configuration used by the live apps:

- **Database** — MongoDB Atlas (`eventsphere` database), seeded with the same 230-document sample data via `npm run seed`. Configure the connection string in `MONGODB_URI`.
- **Email** — real Gmail SMTP (`smtp.gmail.com:465`, secure) sent from the configured `MAIL_FROM` sender (`EventSphere Management`). Verification, welcome, password-reset and password-changed emails are delivered to real inboxes. The Brevo HTTPS API (`BREVO_API_KEY`) remains available as an alternative for hosts that block outbound SMTP. SMTP credentials live only in the host's environment variables.
- **Uploads** — `UPLOAD_STORAGE=gridfs` stores expo covers, company logos and application documents in MongoDB Atlas GridFS, so files survive restarts and redeploys without a persistent disk.
- **Routing** — the client uses `HashRouter` (`/#/login`, `/#/verify-email/<token>`, `/#/reset-password/<token>`), and every link inside transactional emails uses the same `/#/...` form. Deep links therefore work on any static host without SPA rewrite rules.
- **Sessions & real-time** — production cookies are `HttpOnly; Secure; SameSite=None`, CORS is restricted to the live frontend origin, and Socket.IO authenticates from the same cookie (or `handshake.auth.token`) for live chat and notifications.
- **Free-tier wake gate** — Bonto sleeps the API app after 30 minutes of inactivity. `client/src/components/ServerWakeGate.jsx` probes `/api/health` before mounting the app, showing a branded "Waking up the live server…" screen and retrying automatically until the API answers with JSON (usually 3–10 seconds), so the first visit after idle works without a manual refresh.
- **Free-plan limits** — the Bonto free plan allows 3 apps, 75 usage hours/month for the API app, 1 shared CPU / 512 MB RAM and a 30-minute idle sleep; static sites do not consume usage hours. For always-on production without cold starts, upgrade the host or move the API to a VPS/paid host with the same environment variables.
- **Secrets** — Atlas URI, `JWT_SECRET`, SMTP credentials and host logins are stored only in the host's environment variables and a local untracked `server/.env`; they are never committed to Git or included in the project ZIP.
- **Live end-to-end verification (28–30 Dec 2026)** — the public deployment was clicked through in a real browser with real inbox emails and Atlas data: attendee registration + verification/welcome emails, expo registration/cancel, session booking/cancel, bookmarks, `.ics` export, feedback submit + organizer reply/resolve (with attendee notification), exhibitor registration/profile/logo upload/application with document upload, approval + rejection emails, booth reserve/release, organizer expo create/edit + cover upload, booth grid generate/edit/assign/release/delete, session add/edit/delete, expo analytics, user block/unblock/resend-verification/manual-verify/delete, and expo delete cascade. All temporary UAT records were removed afterwards and the seeded baseline was restored. One bug found during UAT was fixed: `GET /api/expos/:expoId/booths` now uses `optionalAuth`, so organizers can load the workspace of a draft expo.

---

## Highlights

- **Role-based access control** — three roles (`admin` / organizer, `exhibitor`, `attendee`) enforced on every API route and React route.
- **Verified-account authentication** — bcrypt-hashed passwords, **email verification required before login**, a 24-hour single-use verification link, resend with a 60-second cooldown, a **15-minute single-use password reset link**, and confirmation emails after password changes.
- **Real transactional email** — Nodemailer (SMTP) with a branded HTML template (company name, inline CID logo `server/src/assets/logo.png`, gradient header, CTA button, plain-text fallback), plus an optional **Brevo HTTPS API** mode (`BREVO_API_KEY`, port 443) for hosts that block outbound SMTP ports. In development it uses a Nodemailer **Ethereal** test inbox (with preview URL) and always saves the rendered HTML to `server/emails-outbox/` — so you can open and test every email locally even with no credentials.
- **Secure sessions** — JWT stored in an **httpOnly cookie** (`es_token`, `Secure` + `SameSite=None` in production, `SameSite=Lax` in development), `withCredentials` on Axios and Socket.IO. Old tokens are rejected after a password change; blocked accounts are rejected immediately.
- **Expo management (CRUD)** — draft → published → ongoing → completed / cancelled workflow, registration-open flag, cover image **upload** (JPG/PNG/WEBP/GIF up to 3 MB) or URL, theme and description.
- **Interactive booth floor plan** — organizers generate booth grids per expo (`rows × cols`), edit booth number / hall / size / price, add or delete booths, **assign / release** booths for approved exhibitors, and view a colour-coded floor plan (Available · Reserved · Allocated). Exhibitors with an approved application reserve/release an available booth themselves.
- **Exhibitor application workflow with real document uploads** — apply with company details, products/services, website and up to 8 supporting documents (PDF, DOC, DOCX, TXT or images up to 8 MB each). Organizers approve or reject with a note; both sides receive notifications.
- **Exhibitor portal** — dashboard with applications and allocated booths, company profile with **logo upload** (or URL), description, category, products, staff list, website, email status and change password; booth details editor (description, products, staff) and profile views counter.
- **Attendee experience** — register/cancel expo registration, search expos, browse the exhibitor directory (keyword / category / expo), view exhibitor profiles with private contact details for signed-in users, book or cancel sessions (requires expo registration, capacity and open expo), bookmark sessions, and manage everything from **My Schedule**.
- **Session booking rules enforced end-to-end** — sessions can only be booked when the expo is published/ongoing, you are registered for that expo, the session has not ended and capacity remains. The UI explains why a button is disabled; the API returns 403/400 otherwise.
- **Messaging (real-time 1-to-1 chat)** — paginated conversation list, paginated chat history ("Load earlier messages"), a **New chat** directory picker (verified, active users only), unread counters and live **read receipts** (single tick = sent, double tick = read). Messages and notifications are delivered live through Socket.IO.
- **Persisted Notification Center** — notifications are stored in MongoDB per user (latest 50), not just in the browser. Bell badge with unread count, click-to-navigate deep links, mark one/all read, delete one, clear all, refresh, and a welcome notification when an email is verified.
- **Admin user management** — account overview (total, verified, awaiting verification, blocked), search by name/email/company, filters by role and status, resend verification email, manual verify, block/unblock (blocks login and open sessions), delete with cascade cleanup, and message any user. Organizer accounts cannot be blocked or deleted.
- **Analytics & reports** — organizer dashboard with **7 / 30 / 90 / 365-day** range selector, **CSV export** (`/api/analytics/export?days=`), KPI cards (including unverified-account hint), registration trend chart, top sessions, open-feedback and platform-user shortcuts, expo performance table; per-expo analytics (session popularity, booth status breakdown, booth traffic).
- **Smart real-time updates** — Socket.IO pushes notifications, new messages, read receipts and data-change events (`data:changed` with scopes) so open pages re-fetch automatically without a page reload.
- **Public landing page** — auto-playing hero slideshow with dot controls, live countdown to the next expo, animated count-up statistics, scroll-reveal sections (respecting reduced motion), pulsing announcement bar, photo gallery with hover zoom and a back-to-top button. `/` always opens this public page, with Login / Sign up for visitors and a Dashboard button for signed-in users.
- **Custom brand identity** — handcrafted gradient SVG logo (`client/public/logo.svg`), rasterised PNG favicon/apple-touch (`client/public/logo.png`) and the same mark embedded as the inline CID logo in every transactional email. The logo appears in the public navbar, footer, login/register/verification screens, workspace sidebar, mobile header and User Guide modal.
- **Built-in User Guide modal** — role-aware "How to use EventSphere" quick-start steps with Organizer / Exhibitor / Attendee tabs (your own role marked "YOU"), available from the header and sidebar on every workspace page.
- **Calendar export (.ics)** — attendees can download any upcoming booked session or their whole upcoming schedule (`eventsphere-my-schedule.ics`) as standard iCalendar files with a 30-minute reminder alarm, ready for Google Calendar, Outlook, Apple Calendar or phones.
- **Delightful micro-interactions** — confetti celebrations on session booking, expo registration, booth reservation and application approval, plus polished buttons/tabs/modals and toasts for every action and live event.
- **Polished responsive UI** — Tailwind CSS v4, custom design system, accessible modals/tabs/badges (modals rendered via portals), responsive desktop topbar with page titles, mobile drawer navigation and loading/empty states.
- **Hardened API** — Helmet security headers, rate limiting, Zod request validation, MIME + size validation for uploads, uploads delete ownership checks, CORS restricted to the client origin, no account enumeration in resend/reset responses.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4, Axios, Socket.IO Client, Recharts, lucide-react, date-fns |
| Backend | Node.js (ES Modules), Express 5, Mongoose 9, Socket.IO 4, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `cors`, `dotenv`, `helmet`, `express-rate-limit`, `zod`, `multer`, `nodemailer` |
| Database | MongoDB (local `mongodb://127.0.0.1:27017/eventsphere` or Atlas) |
| Email | Nodemailer SMTP or Brevo HTTPS API in production, Ethereal test inbox + local HTML outbox in development |
| Dev Tools | nodemon, Vite dev server |

---

## Screens & Roles

### Public
| Route | Description |
| --- | --- |
| `/` | Public home page (always shown first, even when logged in) — announcement bar, brand navbar, hero with slideshow + animated stats, featured upcoming expo banner with live countdown, features, role cards, gallery, upcoming expos, CTA, footer and back-to-top. Shows **Log in / Sign up** for visitors and **Dashboard** for signed-in users |
| `/login` | Login form; unverified accounts get a clear message with a **Resend verification email** action; blocked accounts see a blocked notice. No demo credentials are shown or auto-filled on this page |
| `/register` | Register as **Attendee** or **Exhibitor**; creates an unverified account and sends the verification email (no auto-login) |
| `/verify-email/:token` | Verifies the emailed token, signs the user in, creates a welcome notification and sends a welcome email. Invalid/expired links let the user resend the verification email |
| `/forgot-password` | Sends a branded password reset email (invalid/unknown emails get the same generic response); in development the page shows preview/dev links |
| `/reset-password/:token` | Set a new password from the reset link (single use, 15-minute expiry) and sends a password-changed confirmation email |
| `/404` | Friendly not-found page with a link home |

### Attendee (`/app/...`)
| Route | Description |
| --- | --- |
| `/app` | Dashboard: stats, next booked sessions, my expos, recommended expos |
| `/app/expos` | Browse & search expos; open an expo to register / cancel registration |
| `/app/expos/:id` | Expo detail — Overview, Exhibitors, Floor plan, Schedule. Registering unlocks session booking; ended/full sessions and inactive expos are clearly disabled with reasons; bookmarking is available to all signed-in users |
| `/app/exhibitors` | Exhibitor directory with search, expo and category filters |
| `/app/exhibitors/:id` | Exhibitor profile + contact details (for signed-in users) + "Message" action |
| `/app/schedule` | My Schedule — booked sessions & bookmarks; **Add to calendar** per upcoming session and **Export all (.ics)** |
| `/app/messages` | Real-time chat with read receipts and new-chat picker (`?to=<userId>` opens a specific conversation) |
| `/app/feedback` | Submit feedback and view organizer replies/status |

> Every page inside `/app` also has the header **Guide** button (role-aware quick-start modal) and the **notification bell** (persisted Notification Center). The sidebar offers a "User Guide" button on desktop.

### Exhibitor (`/app/...`)
| Route | Description |
| --- | --- |
| `/app` | Exhibitor hub: stats, my booths (edit booth details, release), company profile card, applications with status/notes and withdraw action |
| `/app/expos` | Browse expos |
| `/app/expos/:id` | Expo detail — apply to exhibit (with document uploads), reserve / release a booth on the floor plan once approved |
| `/app/profile` | Company profile editor (description, products, website, **logo upload**, staff, account & email status) + change password |
| `/app/messages`, `/app/feedback` | Chat (with read receipts) and feedback |

### Organizer / Admin (`/app/...`)
| Route | Description |
| --- | --- |
| `/app` | Analytics dashboard: 7/30/90/365-day range, **Export CSV**, KPIs, registration trend, top sessions, open feedback & platform users shortcuts, expo performance table |
| `/app/expos` | Expo management list — create, edit, delete, search, filter; create form uses **cover image upload** or URL |
| `/app/expos/:id` | Expo workspace: **Overview** settings & cover upload, **Floor plan** manager, **Applications** review (with uploaded documents), **Schedule** CRUD, **Analytics** |
| `/app/users` | Platform accounts: counts, search, role/status filters, resend verification, manual verify, block/unblock, delete, message |
| `/app/messages`, `/app/feedback` | Chat (with read receipts) and feedback inbox with replies |

---

## Project Structure

```
sh ep/
├── client/                      # React + Vite frontend
│   ├── public/
│   │   ├── logo.svg, logo.png   # Handcrafted brand mark (favicon / apple-touch-icon)
│   │   └── images/              # Local hero, banner, gallery and CTA photos (bundled with the app)
│   ├── src/
│   │   ├── api/client.js        # Axios instance (cookies), upload helpers, downloadFile, API/Socket URLs
│   │   ├── components/          # Layout, ui kit, FloorPlan, ExpoCard, Motion (Reveal/CountUp),
│   │   │                        # BackToTop, NotificationCenter, GuideModal, PublicNavbar,
│   │   │                        # ProtectedRoute, Logo, UploadField (ImageUpload/DocumentUpload),
│   │   │                        # ServerWakeGate (free-tier cold-start screen)
│   │   ├── context/             # AuthContext (cookie session + socket + server notifications), ToastContext
│   │   ├── hooks/useRefresh.js  # Re-run loaders on real-time data events
│   │   ├── pages/
│   │   │   ├── admin/           # Dashboard, Expos, ExpoManage, Users
│   │   │   ├── attendee/        # Dashboard, BrowseExpos, ExpoDetail, Exhibitors, ExhibitorDetail, MySchedule
│   │   │   ├── exhibitor/       # Dashboard, Profile
│   │   │   ├── shared/          # Messages, Feedback
│   │   │   └── Landing, Login, Register, VerifyEmail, ForgotPassword, ResetPassword, NotFound
│   │   └── utils/               # format.js (dates, badges, cover images), calendar.js (.ics export), confetti.js
│   ├── .env.example
│   └── package.json
├── server/                      # Express + MongoDB REST API + Socket.IO
│   ├── src/
│   │   ├── assets/logo.png      # Inline CID logo attached to transactional emails
│   │   ├── config/db.js
│   │   ├── controllers/         # analytics, application, auth, booth, exhibitor, expo, feedback,
│   │   │                        # message, notification, registration, session, upload, user
│   │   ├── middleware/          # auth (protect, authorize, optionalAuth), error, rateLimit, upload (multer), validate (zod)
│   │   ├── models/              # User, Expo, Booth, ExhibitorApplication, Session, Registration,
│   │   │                        # Bookmark, Message, Feedback, Notification, BoothView
│   │   ├── routes/              # /api/* route definitions (incl. notifications and uploads)
│   │   ├── utils/               # asyncHandler, email (branded templates + Nodemailer + Brevo HTTPS API),
│   │   │                        # fileStore (disk / MongoDB GridFS upload storage), expoStatus,
│   │   │                        # generateToken, notify (socket events + persisted notifications)
│   │   ├── backup.js            # Database backup / restore utility
│   │   ├── seed.js              # Database seeder (realistic sample accounts, expos and activity)
│   │   └── server.js            # Express app + Socket.IO server
│   ├── .env                     # Local environment config (safe local defaults)
│   ├── .env.example
│   ├── uploads/                 # Runtime uploads (created automatically, excluded from ZIP)
│   ├── emails-outbox/           # Dev email HTML copies (created automatically, excluded from ZIP)
│   └── package.json
├── database/
│   └── eventsphere-backup/      # JSON backup of the seeded database (Extended JSON)
├── EventSphere-User-Guide.txt   # Complete step-by-step user manual for all roles
├── EventSphere-Run-Setup-Guide.txt  # Step-by-step guide to run the project on any computer
├── PROJECT-FILES.txt            # Index of every project file with its purpose
└── README.md
```

---

## Quick Start

### Prerequisites

- **Node.js** 20.19+ or 22.12+ (Node 22 LTS or 24 LTS recommended; Vite 8 requires it)
- **MongoDB** running locally on `127.0.0.1:27017` (MongoDB Community Server or Atlas — update `MONGODB_URI` if using Atlas)

### 1. Install dependencies

```bash
# Terminal 1 — backend
cd server
npm install

# Terminal 2 — frontend
cd client
npm install
```

### 2. Configure environment

`server/.env` ships with working local defaults. Copy `server/.env.example` if it is missing.

```env
# server/.env (local development defaults)
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/eventsphere
JWT_SECRET=eventsphere_super_secret_key_change_me_2026
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
SERVER_URL=http://localhost:5000
MAIL_COMPANY_NAME=EventSphere Management
MAIL_FROM="EventSphere Management" <no-reply@eventsphere.com>

# Leave SMTP blank in development: Ethereal + server/emails-outbox/ are used automatically.
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
# Optional (production): BREVO_API_KEY= sends email over Brevo's HTTPS API (for hosts that block SMTP ports).
# Optional: UPLOAD_STORAGE=gridfs|disk (default: disk in development, gridfs in production).
```

```env
# client/.env (optional — defaults to http://localhost:5000/api)
VITE_API_URL=http://localhost:5000/api
```

### 3. Seed the database

```bash
cd server
npm run seed        # or: npm run restore  (imports database/eventsphere-backup)
```

### 4. Run the app

```bash
# Terminal 1 — API server + Socket.IO (http://localhost:5000)
cd server
npm run dev         # nodemon; or: npm start

# Terminal 2 — React app (http://localhost:5173)
cd client
npm run dev
```

Open **http://localhost:5173** and log in with any seeded account below (all seeded accounts are already verified and active).

### Production build

```bash
cd client
npm run build       # outputs client/dist
npm run preview -- --port 5173
```

---

## Environment Variables

| Variable | Where | Default | Description |
| --- | --- | --- | --- |
| `PORT` | server | `5000` | API + Socket.IO port |
| `MONGODB_URI` | server | `mongodb://127.0.0.1:27017/eventsphere` | MongoDB connection string (local or Atlas) |
| `JWT_SECRET` | server | `dev_secret` fallback | Secret used to sign JWTs — **set a strong random value in production** |
| `JWT_EXPIRES_IN` | server | `7d` | Token lifetime (also matches the session cookie max-age) |
| `CLIENT_URL` | server | `http://localhost:5173` | Allowed CORS origin + base URL used in email links |
| `NODE_ENV` | server | `development` | `production` enables secure cross-site cookies, hides dev email links, stores uploads in GridFS and expects an email provider (`SMTP_*` or `BREVO_API_KEY`) |
| `SERVER_URL` | server | request host | Public base URL used to build uploaded file URLs (`<SERVER_URL>/uploads/<file>`) and the hosted email logo (`<SERVER_URL>/api/branding/logo`) |
| `TRUST_PROXY` | server | unset | Set to `true` behind a reverse proxy (Render/Railway/Nginx) so rate limiting sees real client IPs |
| `MAIL_COMPANY_NAME` | server | `EventSphere Management` | Company/brand name shown in email headers, footer and copy |
| `MAIL_FROM` | server | `"EventSphere Management" <no-reply@eventsphere.com>` | Sender name + address for transactional emails (must be allowed/verified with your email provider) |
| `SMTP_HOST` | server | blank | SMTP server host (e.g. `smtp.gmail.com`, `smtp-relay.brevo.com`) — not needed when `BREVO_API_KEY` is set |
| `SMTP_PORT` | server | `587` | SMTP port (`587` STARTTLS or `465` TLS) |
| `SMTP_SECURE` | server | `false` | `true` for implicit TLS (port 465); ignored/auto-true when port is 465 |
| `SMTP_USER` | server | blank | SMTP username |
| `SMTP_PASS` | server | blank | SMTP password / app password / API key |
| `BREVO_API_KEY` | server | blank | Optional. Brevo transactional API key (v3). When set it takes priority over SMTP and sends email over HTTPS (port 443), which works on hosts that block outbound SMTP ports such as Render free web services |
| `UPLOAD_STORAGE` | server | blank | `gridfs` or `disk`. Blank = `disk` in development (`server/uploads/`) and `gridfs` in production (MongoDB). Use `disk` on a VPS or paid host with a persistent disk |
| `VITE_API_URL` | client | `http://localhost:5000/api` | Base URL of the API; Socket.IO uses the same host without `/api` |

Real SMTP delivery activates when `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS` are all set (`SMTP_SECURE=true` or `SMTP_PORT=465` selects TLS). If `BREVO_API_KEY` is set, email goes through Brevo's HTTPS API instead — no SMTP ports are needed.

---

## Email Delivery & Account Verification

Emails are built in `server/src/utils/email.js` with a responsive branded HTML template (gradient header, inline CID logo from `server/src/assets/logo.png`, header eyebrow, heading, details table, CTA button, fallback link, note box, dark footer) plus a plain-text alternative. Plain-text links are generated from `CLIENT_URL` so they point to the React pages.

### Transactional emails sent

| Trigger | Email | Notes |
| --- | --- | --- |
| Register (`POST /api/auth/register`) | **Verify your email address** | Link valid 24 hours; the account is created unverified and **cannot log in** until verified |
| Resend verification (`POST /api/auth/resend-verification`) | **Verify your email address** | Same template; a new token replaces the old one; 60-second cooldown per unverified account |
| Verify email (`POST /api/auth/verify-email/:token`) | **Welcome to EventSphere** | Sent after successful verification; also creates a persisted welcome notification |
| Forgot password (`POST /api/auth/forgot-password`) | **Reset your password** | Link valid 15 minutes, single use |
| Reset password (`PUT /api/auth/reset-password/:token`) | **Your password was updated** | Security confirmation to the account email |
| Change password (`PUT /api/auth/password`) | **Your password was updated** | Sent in the background; cookies are re-issued so the current browser stays signed in |

### How delivery mode is chosen

1. **Brevo HTTPS API configured** (`BREVO_API_KEY`): every email is sent through `POST https://api.brevo.com/v3/smtp/email` over port 443 (the logo is loaded from `<SERVER_URL>/api/branding/logo`). Use this on hosts that block outbound SMTP ports (e.g. Render free web services). `MAIL_FROM` must be a verified sender in Brevo.
2. **SMTP configured** (`SMTP_HOST` + `SMTP_USER` + `SMTP_PASS`): every email is delivered through your provider (Gmail app password, Brevo SMTP, SendGrid, Mailgun, Zoho, Amazon SES SMTP, etc.). If delivery fails the error is logged and the API response reports `emailSent: false`; the stored account/token flow still works.
3. **No email provider + `NODE_ENV=development`**: a Nodemailer **Ethereal** test account is created automatically; emails are accepted by Ethereal and the preview URL is logged and returned to the dev UI. Every rendered email is also saved as an HTML file in `server/emails-outbox/` (created on demand), so you can open it offline — no real inbox is used.
4. **No email provider + production**: sending is skipped (the server logs a startup warning). Configure `BREVO_API_KEY` or SMTP before deploying.

### Development helpers (never exposed in production)

In development the API adds these fields so the UI can show clickable links; in production (`NODE_ENV=production`) they are omitted entirely by `devMailFields()`:

| Endpoint | Extra dev fields |
| --- | --- |
| `POST /auth/register` | `devVerifyUrl`, `devPreviewUrl` |
| `POST /auth/resend-verification` | `devVerifyUrl`, `devPreviewUrl` |
| `POST /auth/forgot-password` | `devResetUrl`, `devPreviewUrl` (`emailSent` is always present) |

The Register page shows a "LOCAL DEVELOPMENT — EMAIL PREVIEW" panel with **Verify email now** and **View sent email**; the Verify Email page shows **Open verification link (dev)** on failures/resends; Forgot Password shows **Open reset page** and **View sent email**.

### SMTP examples

```env
# Gmail (enable 2-Step Verification and create an App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=youraddress@gmail.com
SMTP_PASS=your_16_char_app_password
MAIL_FROM="EventSphere Management" <youraddress@gmail.com>

# Brevo (free tier SMTP)
SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_brevo_login
SMTP_PASS=your_brevo_smtp_key
MAIL_FROM="EventSphere Management" <no-reply@yourverifieddomain.com>

# Brevo HTTPS API (works on hosts that block SMTP ports, e.g. Render free web services)
BREVO_API_KEY=xkeysib-your-brevo-api-key
MAIL_FROM="EventSphere Management" <youraddress@gmail.com>
```

> Set `MAIL_FROM` to an address/domain your email provider allows. With Gmail, the From address should normally match the authenticated Gmail account. With Brevo, verify the sender address/domain in Brevo first. When `BREVO_API_KEY` is set it takes priority over the `SMTP_*` variables.

---

## Authentication & Session Model

- **Registration** (`POST /api/auth/register`): validates with Zod (name 2–80 chars, valid email, password ≥ 8 chars with at least one letter and one number), hashes the password with bcrypt, stores a **SHA-256 hash** of the verification token with a 24-hour expiry and `verificationSentAt`, sends the verification email, and returns `201 { message, requiresVerification: true, email, emailSent, dev... }`. It does **not** log the user in.
- **Verification** (`POST /api/auth/verify-email/:token`): looks up the user by token hash + unexpired expiry, sets `isVerified`, `verifiedAt`, clears the token (single use), creates a persisted welcome notification, sets the session cookie, sends the welcome email asynchronously and returns `{ message, user }`.
- **Resend verification** (`POST /api/auth/resend-verification`): always returns a generic message (no account enumeration). For an existing unverified, unblocked account it rotates the token and resends — unless the previous email was sent less than 60 seconds ago. Dev builds receive the new preview/dev links.
- **Login** (`POST /api/auth/login`): checks email + password, then:
  - blocked account → `403 { code: "ACCOUNT_BLOCKED", message }`
  - unverified account → `403 { code: "EMAIL_NOT_VERIFIED", message }` (the Login page shows a **Resend verification email** button when this happens)
  - success → updates `lastLoginAt`, sets the session cookie, returns `{ user, message }`.
- **Session cookie**: `es_token` — `httpOnly`, `path=/`, 7 days; in production `Secure` + `SameSite=None`, in development `SameSite=Lax`. Axios and Socket.IO send it via `withCredentials: true`. API clients may instead send `Authorization: Bearer <token>` (supported by `extractToken`).
- **Session boot**: `AuthContext` always calls `GET /api/auth/me` on load (the cookie is the source of truth), keeps a non-sensitive profile cache in `localStorage` (`es_user`) for instant paint, and removes legacy `es_token` keys.
- **Password reset**: `POST /api/auth/forgot-password` stores a hashed token with a 15-minute expiry (always returns a generic message); `PUT /api/auth/reset-password/:token` validates the new password, consumes the token, sets `passwordChangedAt`, verifies an unverified account if the emailed link was clicked, clears the cookie and sends a confirmation email.
- **Change password** (`PUT /api/auth/password`): verifies the current password, requires the new password to differ, sets `passwordChangedAt`, re-issues the current session cookie and emails a confirmation. Tokens issued before `passwordChangedAt` are rejected by `protect` with 401.
- **Blocking**: `protect` rejects blocked users on every request (403), so existing sessions stop working immediately; login also refuses them.
- **Logout** (`POST /api/auth/logout`): clears the cookie; the frontend clears `es_user` and notifications.

---

## Seeded Accounts

All seeded accounts are **email-verified and active** with realistic names, phone numbers and (for exhibitors) company profiles. Passwords are case-sensitive. New accounts created through `/register` still have to verify their email before their first login.

> The login page does **not** show demo cards or auto-fill any credentials — the full list lives here in the README.

### Organizer

| Role | Name | Email | Password | Notes |
| --- | --- | --- | --- | --- |
| **Organizer (Admin)** | Ayesha Khan | `admin@eventsphere.com` | `Admin@123` | Full access: expo management, floor plans, applications, users, analytics, feedback inbox. Also listed as the organizer on every expo and handles the exhibitor/attendee messages addressed to the organizer |

### Exhibitors (password: `Exhibitor@123`)

| Name | Company (category) | Email | Applications and booths |
| --- | --- | --- | --- |
| Asad Mehmood | Optix Technologies (Technology) | `asad@optixtech.pk` | Approved: TechFest Karachi (**A-01**, Hall A) and Auto & Mobility Expo (**C-01**, Hall C); rejected for Lahore Health & Care Expo. Speaker at two sessions; 2 booth staff, 47 + 18 profile views |
| Dr. Hira Shaikh | Medixa Diagnostics (Healthcare) | `hira@medixa.pk` | Approved: Lahore Health & Care Expo (**B-01**, Hall B); pending for TechFest Karachi. Speaks in the rural-clinics demo session |
| Usman Tariq | Zaiqa Foods (Food & Agriculture) | `usman@zaiqafoods.pk` | Approved: AgriFresh Expo (**A-01**, Hall A, tasting counter); pending for Lahore Health & Care Expo; rejected for TechFest Karachi |
| Maryam Javed | Verde Farms (Food & Agriculture) | `maryam@verdefarms.pk` | Approved: AgriFresh Expo (**A-02**, Hall A); rejected for Lahore Health & Care Expo. Speaks in the rooftop-hydroponics session |
| Kamran Qureshi | SkillBridge (Education) | `kamran@skillbridge.pk` | Pending: TechFest Karachi; rejected for Lahore Health & Care Expo. No booth yet |
| Faisal Naveed | Kaya Build Studio (Manufacturing) | `faisal@kayabuild.pk` | Approved: Auto & Mobility Expo (**C-02**, Hall C, booth reserved); pending for TechFest Karachi; rejected for AgriFresh Expo |

### Attendees (password: `Attendee@123`)

| Name | Email | Activity in the seed |
| --- | --- | --- |
| Areeba Nadeem | `areeba.nadeem@gmail.com` | Registered for TechFest Karachi + AgriFresh Expo; 5 sessions booked; 2 bookmarks; chats with Optix, Zaiqa Foods and Danish; one feedback suggestion |
| Danish Iqbal | `danish.iqbal92@outlook.com` | Registered for Lahore Health & Care Expo + AgriFresh Expo; 5 sessions booked; chat with Areeba; one feedback suggestion |
| Zoya Zahid | `zoya.zahid@gmail.com` | Registered for TechFest Karachi + Lahore Health & Care Expo; 5 sessions booked; 1 bookmark; chat with Medixa; one resolved feedback question |
| Sameer Abbasi | `sameer.abbasi@gmail.com` | Registered for TechFest Karachi + Auto & Mobility Expo; 4 sessions booked; chat with Optix about the fleet tracker |
| Anum Farooq | `anum.farooq@hotmail.com` | Registered for Lahore Health & Care Expo; 2 sessions booked; chat with Medixa; 1 bookmark |
| Taimoor Sheikh | `taimoor.sheikh@gmail.com` | Registered for TechFest Karachi + AgriFresh Expo; 5 sessions booked |
| Rabia Aslam | `rabia.aslam88@gmail.com` | Registered for Lahore Health & Care Expo; 3 sessions booked; 1 bookmark |
| Junaid Akhtar | `junaid.akhtar@outlook.com` | Registered for TechFest Karachi + Auto & Mobility Expo; 5 sessions booked; chat with the organizer about AgriFresh recordings |
| Nimra Yousaf | `nimra.yousaf@gmail.com` | Registered for Lahore Health & Care Expo + AgriFresh Expo; 4 sessions booked; 1 bookmark |
| Shayan Malik | `shayan.malik@gmail.com` | Registered for TechFest Karachi + Auto & Mobility Expo; 5 sessions booked; 1 bookmark |
| Mehwish Qadir | `mehwish.qadir@yahoo.com` | Registered for Lahore Health & Care Expo + Auto & Mobility Expo; 4 sessions booked; has not logged in yet |
| Hassan Raza | `hassan.raza21@gmail.com` | Registered for TechFest Karachi + Lahore Health & Care Expo; 3 sessions booked; 1 bookmark |

The seed is designed to be run repeatedly: it wipes the 11 collections first, then rebuilds exactly the 19 accounts listed above together with the expos, booths, applications and activity.

---

## Seed Data

`npm run seed` wipes and recreates the database with a realistic sample dataset. Dates are generated **relative to the day you run the seed**, so countdowns, "upcoming" labels and charts always make sense:

- **19 users** — 1 organizer, 6 exhibitors (each with a company profile: description, category, website, products and staff) and 12 attendees. All are verified with `verifiedAt` and `lastLoginAt`; `createdAt` / `verifiedAt` / `lastLoginAt` are back-dated over the past six months so the Users table reads like an account history (Mehwish Qadir is the one attendee who has not logged in yet)
- **5 expos**
  - *TechFest Karachi* — Published, starts in 14 days (3-day show), Expo Centre, Karachi — 12 booths in Hall A (3×4 grid), 4 sessions, 7 expo registrations
  - *Lahore Health & Care Expo* — Published, starts in 28 days (2-day show), Expo Centre, Lahore — 12 booths in Hall B (3×4 grid), 4 sessions, 7 expo registrations
  - *AgriFresh Expo* — Completed (ran 6 to 4 days ago), Jinnah Convention Centre, Islamabad — 6 booths in Hall A (2×3 grid), 3 sessions, 4 expo registrations
  - *Auto & Mobility Expo* — Published, starts in 38 days (3-day show), Expo Centre, Karachi — 9 booths in Hall C (3×3 grid), 4 sessions, 4 expo registrations
  - *Startup Chowk* — Draft, starts in 52 days (2-day show), Arfa Software Technology Park, Lahore — 6 booths in Hall A (2×3 grid), 1 session (hidden from public/attendee views)
- **45 booths** — 5 allocated and 1 reserved (6 of 45 filled), 39 available; held booths include descriptions, products and staff lists
- **15 exhibitor applications** — 6 approved (each tied to a booth), 4 pending and 5 rejected, with organizer notes and review timestamps
- **16 sessions** — 4 at TechFest Karachi, 4 at Lahore Health & Care Expo, 3 at AgriFresh Expo, 4 at Auto & Mobility Expo, 1 at Startup Chowk; each `registeredCount` matches the real bookings
- **72 registrations** — 22 expo registrations and 50 session bookings, stamped between 2 and 22 days ago so the analytics trend chart is populated
- **8 bookmarks**, **18 messages** (9 conversations with read/unread states and receipts, a few in Roman Urdu), **5 feedback submissions** (2 open, 1 in progress, 2 resolved with replies), **27 notifications** (including unread items for the organizer, attendees and exhibitors)
- Total: **230 documents across 10 populated collections** (11 collections are backed up, including an empty `boothviews` collection for unique booth traffic tracking)

The seed prints a short summary of the accounts and counts when it finishes.

---

## API Reference

Base URL: `http://localhost:5000/api`

- All API responses are JSON. Errors return `{ "message": "..." }` (login errors also include `code`).
- Private routes accept the `es_token` cookie (browser) **or** `Authorization: Bearer <token>`.
- Access labels: `[admin]`, `[exhibitor]`, `[attendee]`, `[logged-in]`, `[public]`.
- Health check (outside `/api` routes but under `/api`): `GET /api/health` → `{ status: "ok", service, time }`.
- Uploaded files are served statically from `GET /uploads/:filename` (not under `/api`).

### Auth — `/api/auth`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/register` | Public | Create unverified attendee/exhibitor (`name, email, password, role?, phone?, companyName?, companyCategory?`) and send verification email → `{ message, requiresVerification: true, email, emailSent, dev...? }` |
| POST | `/verify-email/:token` | Public | Verify email with token hash; sets session cookie, creates welcome notification, sends welcome email → `{ message, user }` |
| POST | `/resend-verification` | Public | `{ email }` → generic `{ message, devVerifyUrl?, devPreviewUrl? }`; 60-second cooldown per account |
| POST | `/login` | Public | `{ email, password }` → `{ user, message }` + cookie. Errors: 401 invalid; 403 `EMAIL_NOT_VERIFIED` or `ACCOUNT_BLOCKED` |
| POST | `/logout` | Public | Clears the session cookie |
| POST | `/forgot-password` | Public | `{ email }` → generic `{ message, emailSent, devResetUrl?, devPreviewUrl? }`; sends 15-minute reset email |
| PUT | `/reset-password/:token` | Public | `{ password }` → consumes token, sets new password, sends confirmation email |
| GET | `/me` | Logged-in | Current user profile |
| PUT | `/profile` | Logged-in | Update name, phone, company profile (incl. `logoUrl` = uploaded `/uploads/...` or https URL, products, staff) |
| PUT | `/password` | Logged-in | `{ currentPassword, newPassword }` → changes password, re-issues cookie, emails confirmation |

### Expos — `/api/expos`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | Public (optional auth) | List expos (drafts hidden from non-admins); supports `?status=&search=` |
| POST | `/` | [admin] | Create expo |
| GET | `/:id` | Public (optional auth) | Expo detail with stats, organizer, `myRegistration` (attendee) and `myApplication` (exhibitor). Draft expos return 404 to non-admins |
| PUT | `/:id` | [admin] | Update expo |
| DELETE | `/:id` | [admin] | Delete expo + cascade booths, booth views, sessions, applications, registrations, bookmarks |
| POST | `/:id/register` | [attendee] | Register for expo (requires published/ongoing + registration open; idempotent) |
| DELETE | `/:id/register` | [attendee] | Cancel expo registration (also removes that expo's session bookings) |
| GET | `/:expoId/booths` | Public | Booths for expo (with exhibitor/company info) |
| POST | `/:expoId/booths` | [admin] | Create a single booth |
| POST | `/:expoId/booths/generate` | [admin] | Generate a grid `{ rows, cols, hall, size, price }` |
| GET | `/:expoId/sessions` | Public (optional auth) | Sessions for expo with registration counts and attendee flags |
| POST | `/:expoId/sessions` | [admin] | Create session |

### Booths — `/api/booths`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| PUT | `/:id` | [admin] | Update number, hall, size, price |
| DELETE | `/:id` | [admin] | Delete booth |
| POST | `/:id/reserve` | [exhibitor] | Reserve an available booth (requires an approved application for that expo; 403 otherwise) |
| POST | `/:id/assign` | [admin] | Assign booth to an approved exhibitor `{ exhibitorId }` |
| POST | `/:id/release` | [admin, exhibitor] | Release booth (exhibitor: own booth only) |
| PUT | `/:id/details` | [admin, exhibitor] | Update booth `description`, `products`, `staff` |
| POST | `/:id/view` | [logged-in] | Record a unique booth view for analytics |

### Applications — `/api/applications`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | [admin, exhibitor] | List applications (admin: all or `?expo=`; exhibitor: own) |
| POST | `/` | [exhibitor] | Apply to an expo (`expo`, `companyName`, `description`, `productsServices`, `website`, `documents[]`) |
| PUT | `/:id/status` | [admin] | Approve / reject / reset with `adminNote` |
| DELETE | `/:id` | [exhibitor] | Withdraw own pending application |

### Sessions & Schedule — `/api/sessions` · `/api/registrations`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api/sessions/mine` | [logged-in] | `{ registered: [...], bookmarked: [...] }` for current user |
| PUT | `/api/sessions/:id` | [admin] | Update session |
| DELETE | `/api/sessions/:id` | [admin] | Delete session |
| POST | `/api/sessions/:id/register` | [attendee] | Book a session — requires attendee expo registration, expo published/ongoing, session not ended, capacity available |
| DELETE | `/api/sessions/:id/register` | [attendee] | Cancel session booking |
| POST | `/api/sessions/:id/bookmark` | [logged-in] | Bookmark session |
| DELETE | `/api/sessions/:id/bookmark` | [logged-in] | Remove bookmark |
| GET | `/api/registrations/mine` | [logged-in] | `{ expos: [...], sessions: [...] }` for current user |

### Exhibitors — `/api/exhibitors`
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | Public (optional auth) | Directory of exhibitors with approved/pending applications; `?search=&expo=&category=` |
| GET | `/:id` | Public (optional auth) | Exhibitor profile with company details and active expo participation. Email/phone are included only for authenticated users |

### Messages — `/api/messages` (all require login)
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/conversations?page=&limit=` | Paginated conversation list with peer info, last message and unread count. With `page` → `{ items, page, pages, total, hasMore }`; without `page` → array |
| GET | `/unread/count` | Total unread messages `{ count }` |
| GET | `/:userId?before=&limit=` | Chat history with a user (oldest→newest), marks their messages read, emits `message:read` → `{ user, messages, hasMore, oldest }` |
| POST | `/` | Send a message `{ to, content }` (max 2000 chars); emits `message:new` to both parties and creates a notification for the receiver. Blocked recipients are rejected |

### Notifications — `/api/notifications` (all require login)
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/?limit=50` | `{ items, unread }` — newest first, persisted per user |
| PUT | `/read-all` | Mark all my notifications read |
| PUT | `/:id/read` | Mark one notification read |
| DELETE | `/:id` | Delete one notification |
| DELETE | `/` | Clear all my notifications |

### Feedback — `/api/feedback` (login required)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/` | [logged-in] | Submit `{ type: suggestion|issue|question, subject, message, expo? }` |
| GET | `/` | [logged-in] | Admin: all feedback with user; others: own submissions |
| PUT | `/:id` | [admin] | Update `status` (open / in-progress / resolved) and `adminReply`; resolving notifies the author |

### Users — `/api/users` (login required)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/directory?search=&role=` | [logged-in] | New-chat picker: verified, unblocked users except yourself (max 40) |
| GET | `/` | [admin] | List users; without `page`/`limit` returns an array, with pagination returns `{ items, page, pages, total }`; filters `role, search, verified, blocked` |
| GET | `/:id` | [logged-in] | Minimal profile info of any user (chat header) |
| PUT | `/:id` | [admin] | Update name / phone / company name |
| PATCH | `/:id/block` | [admin] | `{ blocked: true|false }` — cannot block admins or yourself; notifies the user |
| PATCH | `/:id/verify` | [admin] | Manually verify an account (clears token, notifies user) |
| DELETE | `/:id` | [admin] | Delete a non-admin user and cascade their applications, bookings, bookmarks, messages, notifications, feedback, booth views; releases held booths |

### Uploads — `/api/uploads` (login required)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/image` | [admin, exhibitor] | `multipart/form-data` field `file`; JPG/PNG/WEBP/GIF up to **3 MB** → `{ url, filename, originalName, size, mimetype }` |
| POST | `/document` | [admin, exhibitor] | Field `file`; PDF/DOC/DOCX/TXT/JPG/PNG/WEBP/GIF up to **8 MB** → same shape |
| DELETE | `/:filename` | [logged-in] | Delete an uploaded file. Admins can delete any upload; other users only files they uploaded in this server run or that are referenced by their own company logo / applications (403 otherwise) |

Upload success returns `201` with `url = <SERVER_URL>/uploads/<filename>`. Disallowed MIME types return `400`; files larger than the limit return `400` from the error handler.

### Analytics — `/api/analytics` ([admin] only)
| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/overview?days=7\|30\|90\|365` | Platform totals (incl. `unverifiedUsers`, `openFeedback`), registration trend for the chosen range, top sessions, expo performance. Invalid `days` falls back to 7 |
| GET | `/export?days=7\|30\|90\|365` | Downloads `eventsphere-analytics-<range>.csv` (`text/csv` attachment) with summary, expo performance and top-session sections |
| GET | `/expo/:id` | Per-expo analytics: registrations, approved/pending exhibitors, booth stats, session popularity, booth traffic |

---

## Real-Time Layer (Socket.IO)

The Socket.IO server runs on the same HTTP server/port as the REST API (`http://localhost:5000`).

- **Authentication** — the browser connects with `withCredentials: true`; the `es_token` cookie is read from the handshake headers. Non-browser clients may pass `auth: { token }`. Invalid tokens are rejected; blocked users are rejected on their next API call.
- **Rooms** — each authenticated socket joins `user:<userId>`.
- **Server → client events**
  - `notification` — personal notification payload `{ _id, title, message, link, type, createdAt }`. A matching row is persisted in the `notifications` collection so it survives refresh and appears on other devices.
  - `message:new` — new chat message, emitted to **both** the receiver's and sender's rooms (the UI dedupes by `_id`, and the sidebar unread badge only increments for incoming messages).
  - `message:read` — `{ by, readAt }` sent to the original sender when the peer opens the chat; updates the tick from sent (single check) to read (double check in sky blue).
  - `data:changed` — broadcast when expos, booths, sessions, applications, users, feedback or registrations change (`{ scope, ... }`).
- **Client behavior** — `AuthContext` re-broadcasts events as window custom events:
  - `es:refresh` → pages re-fetch via the `useRefresh(callback, scopes)` hook (analytics listens to `expos, applications, sessions, booths, users, registrations, feedback`; admin users listens to `users`; feedback page to `feedback, expos, users`; messages list to `messages, notifications`).
  - `es:message` → `Messages.jsx` appends messages live (dedupe by `_id`) and marks the active chat read.
  - `es:read` → `Messages.jsx` applies read receipts live.
  - `notification` events also prepend to the notification state, show a toast and trigger `es:refresh { scope: "notifications" }` so `Layout` refreshes the unread message badge.

---

## File Uploads

- **Storage location** — `UPLOAD_STORAGE` selects it: in development files go to `server/uploads/` (default) and are served by Express static middleware with a 7-day cache. In production (`NODE_ENV=production`) the default is **MongoDB GridFS** (`uploads.files` + `uploads.chunks` in the app database), streamed from `/uploads/<filename>` with the same cache header — so uploads survive restarts and redeploys on hosts without a persistent disk. Set `UPLOAD_STORAGE=disk` to force local disk storage (VPS, or a paid host with a mounted disk); `UPLOAD_STORAGE=gridfs` forces GridFS in development too. Both modes share the same `/uploads/<filename>` URLs and API.
- Filenames are generated as `img_<timestamp>_<randomhex><ext>` or `doc_<timestamp>_<randomhex><ext>`.
- **Images** (expo covers, company logos): JPG, PNG, WEBP, GIF — max **3 MB**, single file.
- **Documents** (exhibitor applications): PDF, DOC, DOCX, TXT, JPG, PNG, WEBP, GIF — max **8 MB** each; the UI attaches up to **8** files per application.
- MIME type is validated both on the client and by Multer's `fileFilter`; invalid types are rejected with `400`.
- The `ImageUpload` component in `client/src/components/UploadField.jsx` supports drag & drop, live preview, compact square preview (company logo), a **Change** button, remove (best-effort server cleanup) and an optional **Use an image URL** fallback. `DocumentUpload` supports multi-file upload, per-file progress and removal.
- `DELETE /api/uploads/:filename` checks ownership: admins can delete any upload; other logged-in users can delete files they uploaded in the current server process or that are referenced by their own company logo or exhibitor application documents.
- `server/uploads/` and `server/emails-outbox/` are runtime folders and are excluded from the submission ZIP.

---

## Database Backup & Restore

A ready-to-use JSON backup of the seeded database lives in **`database/eventsphere-backup/`** (11 collections, 230 documents, MongoDB Extended JSON, plus `manifest.json`).

```bash
cd server

npm run backup     # export current DB  -> ../database/eventsphere-backup/*.json + manifest.json
npm run restore    # wipe + re-import collections from that folder
npm run seed       # wipe and rebuild fresh sample data (then optionally npm run backup)
```

- `backup.js` uses the raw MongoDB driver with Extended JSON so `ObjectId` and `Date` values survive a round trip.
- Collections covered: `users`, `expos`, `booths`, `exhibitorapplications`, `sessions`, `registrations`, `bookmarks`, `messages`, `feedbacks`, `notifications`, `boothviews`.
- `seed.js` wipes all of those collections (including `boothviews` and any GridFS uploads) before inserting fresh sample data.
- Run `npm run backup` after customising the sample data if you want `npm run restore` to bring those changes back later. The JSON backup covers database records; uploaded files live in `server/uploads/` (disk mode) or GridFS (production) and are not part of the JSON export.

---

## Security Notes

- **Passwords** are salted and hashed with bcrypt (cost 10); `password` is `select: false` and never returned. Password rule: at least 8 characters with at least one letter and one number.
- **Sessions** use a signed JWT stored in an httpOnly cookie (`es_token`). `Secure` + `SameSite=None` in production, `SameSite=Lax` in development. Bearer tokens are accepted for API clients. `passwordChangedAt` invalidates older tokens; blocked accounts are rejected immediately.
- **Email verification** is mandatory before login; verification tokens are random 32-byte values stored only as SHA-256 hashes with a 24-hour expiry and cleared on use. Resend has a 60-second cooldown and generic responses prevent account enumeration.
- **Password reset tokens** are stored hashed, expire after 15 minutes and are single use; reset/forgot responses for unknown emails are generic. Password-change requests send confirmation emails.
- **Role guards** — React `ProtectedRoute` prevents opening pages outside your role; the API independently enforces `protect` + `authorize(...roles)` on every private route.
- **Input validation** — Zod schemas (`middleware/validate.js`) validate auth payloads; controllers validate ids, required fields, ownership, application status, booth availability, session capacity/timing, duplicate applications/bookings, recipient blocks and message length. Mongoose errors are formatted by the central error handler.
- **Uploads** — MIME + size validated by Multer, files stored outside the web root and served statically, deletion ownership enforced. Image URLs in profiles must be uploaded files (`/uploads/...`) or `http(s)` URLs.
- **HTTP hardening** — Helmet security headers (with cross-origin resource policy allowing `/uploads` embedding), CORS restricted to `CLIENT_URL` + local dev origins, JSON body limit 2 MB, `cookie-parser`, and rate limiting: 1500 requests / 15 min per API IP, 120 registrations / 15 min, 25 failed logins / 15 min, 40 sensitive requests (resend, forgot, reset) / 15 min. Set `TRUST_PROXY=true` behind a reverse proxy.
- **Privacy** — exhibitor email/phone are only returned to authenticated users; the user directory only lists verified, unblocked accounts; `/users/:id` exposes only minimal chat header fields.
- **Before deploying:** replace `JWT_SECRET` with a long random value; set `NODE_ENV=production`; set `CLIENT_URL` and `SERVER_URL` to your real HTTPS URLs; configure `SMTP_HOST/PORT/SECURE/USER/PASS` and `MAIL_FROM`; set `TRUST_PROXY=true` if behind a proxy; serve frontend + API over HTTPS (required for `Secure` cookies); keep `server/.env` private.

---

## Manual Test Checklist

| Area | Steps | Expected |
| --- | --- | --- |
| Landing | Open `/` logged out and logged in | Public home page always renders; logo and favicon show; Login / Sign up for visitors, Dashboard when signed in; countdown, stats, slideshow animate |
| Register + verify | Register a new attendee → check pending screen → open dev "Verify email now" (or click link in delivered email) | Account created unverified; login attempt before verification returns 403 `EMAIL_NOT_VERIFIED`; pending screen shows resend countdown (60s) and dev links; verification page succeeds, signs you in, dashboard opens, welcome notification + welcome email exist |
| Unverified login UX | Try logging in before verifying | Login page shows the verification message and a **Resend verification email** button with a dev link |
| Resend cooldown | Click resend immediately twice | Second attempt does not send (60s cooldown); UI countdown matches |
| Forgot / reset password | `/forgot-password` → enter email → open dev reset link (or delivered email link) → set new password → log in | Branded reset email sent; link works once and expires after 15 min; old password rejected; new password works; confirmation email saved |
| Auth guards | While logged in as attendee open `/app/users` | Redirected back to `/app` |
| Admin – analytics | Login `admin@eventsphere.com` → Dashboard → switch 7 / 30 / 90 / 365 days → Export CSV | Chart updates for each range; `eventsphere-analytics-<days>d.csv` downloads with headers, summary, expo rows and top sessions; unverified hint reflects real accounts |
| Admin – expo CRUD | Create an expo (Draft), upload a cover image, edit, publish, delete | Cover preview uploads via `/api/uploads/image` and displays; expo appears in lists; delete cascades and confirms |
| Admin – floor plan | Workspace → Floor plan → Generate booths (e.g., 2×3) → assign approved exhibitor → edit → delete a booth → Release | Grid added; booth turns Available → Allocated/Reserved → Available; exhibitor notified |
| Admin – applications | Applications tab → Review an application with uploaded documents → Approve / Reject with note | Documents open from `/uploads/...`; status updates live; exhibitor notified with note |
| Admin – schedule | Schedule tab → Add / edit / delete a session | Session appears in the schedule and is bookable under the rules |
| Admin – users | Users → search/filter by role/status → resend verification for an unverified user → Verify → Block → Unblock → Delete | Counts update; blocked user cannot log in (403 `ACCOUNT_BLOCKED`); admins have no block/delete actions; verify confirms dialog and updates badges |
| Exhibitor – apply | Login `maryam@verdefarms.pk` → Expos → open TechFest Karachi → Apply with a document upload | Application listed as Pending; document link works; admin can review it |
| Exhibitor – booth | Login `hira@medixa.pk` → Lahore Health & Care Expo → Floor plan → Release B-01 → Reserve an available booth | Booth status changes Allocated ↔ Available ↔ Reserved; requires an approved application |
| Exhibitor – profile | Login `asad@optixtech.pk` → My Profile → upload company logo → Save → open attendee Exhibitor directory | Logo appears in directory/profile; email status shows Verified; change password works and sends confirmation email |
| Attendee – register | Login `areeba.nadeem@gmail.com` → Expos → TechFest Karachi → Cancel registration → Register | Button toggles; stats update; session booking unlocks only while registered |
| Attendee – sessions | Schedule → book an unbooked session, bookmark another, try an ended/full/unregistered case | Valid booking succeeds with confetti/toast; blocked cases show disabled state with reason tooltip; "Ended" / "Full" labels show |
| Attendee – schedule/calendar | My Schedule → "Add to calendar" on an upcoming booked session → "Export all (.ics)" | Valid `.ics` files download with summary, timing, location and a 30-minute reminder alarm |
| Attendee – directory | Exhibitors → filter → open profile → Message | Contact details visible to signed-in users; chat opens with selected exhibitor |
| Messaging | Send messages both ways between attendee and exhibitor; open the chat | Conversation list shows unread count + preview; chat loads, "Load earlier messages" appears only when older messages exist; read receipts switch from single to double check live; "New chat" picker lists verified active users and filters by search; sidebar unread badge updates |
| Notifications | Trigger events (message, approval, feedback resolved); open bell → click item / mark all read / delete one / clear all / reload | Persisted in MongoDB across reload and re-login; badge counts update; deep links navigate to the right page; empty state shows |
| Feedback | Submit feedback as attendee → respond & resolve as admin | Author receives reply + "Feedback resolved" notification linking to Feedback |
| User Guide modal | Click **Guide** (header) / **User Guide** (sidebar) → switch tabs → Got it | Modal renders above page; own role marked "YOU"; closes via button/Escape/backdrop |
| Email dev previews | Check `server/emails-outbox/` after register/reset | Branded HTML emails saved with working links; Ethereal preview URLs appear in the backend log and UI |
| Responsive | Narrow the window / mobile width | Sidebar becomes a drawer; header buttons do not wrap; tables scroll horizontally; chat list ↔ chat panel switch works |

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| API fails to start / `MongoDB connection error` | Ensure MongoDB is running on `127.0.0.1:27017` or update `MONGODB_URI` in `server/.env` |
| Login says invalid credentials | Run `npm run seed` in `server/` to restore the seeded accounts and default passwords |
| Login says email is not verified | Open the verification link from the email (or from `server/emails-outbox/` in dev, or the dev "Verify email now" link), or use **Resend verification email**. In dev, you can also check the backend log for the Ethereal preview URL |
| Account blocked | An organizer blocked the account in **Users**. Unblock it from the same page to restore access |
| No email arrives in a real inbox | In development emails go to Ethereal + `server/emails-outbox/` (not a real inbox). For real delivery configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` and restart the backend; check the server log for `[email] Failed to send ...` |
| Emails fail with Gmail/Outlook | Use an app password (2-Step Verification required for Gmail); make `MAIL_FROM` match the mailbox/verified domain; port 465 uses `SMTP_SECURE=true`, port 587 uses `false` |
| `devVerifyUrl` / `devResetUrl` missing from API response | `NODE_ENV=production` hides dev links by design; use `development` for local testing or read the email inbox |
| "Too many requests" / 429 | Rate limits protect auth endpoints (25 failed logins / 15 min, 40 sensitive requests / 15 min). Wait a few minutes or restart the backend during local testing |
| CORS or network error in browser | Confirm API is on `http://localhost:5000` and client on `http://localhost:5173`; check `CLIENT_URL` and `VITE_API_URL`; cookies require matching origins (use `localhost` consistently) |
| Login succeeds but next refresh logs out (production) | Cookies are `Secure; SameSite=None` in production, so both frontend and API must be served over **HTTPS** with correct `CLIENT_URL` / CORS credentials |
| Empty dashboards / no expos | Run `npm run seed` in `server/` (or `npm run restore`) |
| Upload rejected | Images must be JPG/PNG/WEBP/GIF ≤ 3 MB; documents must be PDF/DOC/DOCX/TXT/images ≤ 8 MB; ensure the `server/uploads/` folder is writable and `SERVER_URL` is correct |
| Uploaded image shows broken link | Check `SERVER_URL` in `server/.env` (e.g. `http://localhost:5000`) and that the backend is running; files are served from `/uploads/<filename>` |
| Socket.IO not connecting | Make sure the API server is running; Socket.IO uses `VITE_API_URL` without the `/api` suffix; cookies must be sent (`withCredentials: true` is already configured) |
| Emails/Ethereal slow first time | Ethereal account creation needs internet and can take a few seconds; if it fails the backend falls back to saving HTML in `server/emails-outbox/` |

---

## License

Developed as an academic eProject — **EventSphere Management**. Free to use and adapt for learning purposes.
