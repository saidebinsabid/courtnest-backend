<div align="center">

# 🎾 CourtNest — Backend API Server

**A production-grade RESTful API built with Express.js and MongoDB, powering the CourtNest sports court booking platform. Features Firebase ID-token auth, server-side Stripe payments, signed webhook booking confirmation, Nodemailer transactional emails, and layered security hardening.**

<br/>

[![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=node.js)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.x-000000?style=for-the-badge&logo=express)](https://expressjs.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-7.x-47a248?style=for-the-badge&logo=mongodb)](https://www.mongodb.com/)
[![Firebase Admin](https://img.shields.io/badge/Firebase_Admin-13.x-ffca28?style=for-the-badge&logo=firebase)](https://firebase.google.com/docs/admin/setup)
[![Stripe](https://img.shields.io/badge/Stripe-22.x-635bff?style=for-the-badge&logo=stripe)](https://stripe.com/)
[![Nodemailer](https://img.shields.io/badge/Nodemailer-8.x-22b5f5?style=for-the-badge&logo=gmail)](https://nodemailer.com/)

<br/>

[🔗 Frontend Repository](https://github.com/saidebinsabid/courtnest-client-next) · [📮 Report Issue](https://github.com/saidebinsabid/courtnest-backend/issues)

</div>

---

## 📋 Table of Contents

- [🌟 Project Overview](#-project-overview)
- [✨ Key Features](#-key-features)
- [🛠️ Tech Stack & Packages](#️-tech-stack--packages)
- [📁 Folder Structure](#-folder-structure)
- [🔐 Authentication & Authorization](#-authentication--authorization)
- [📡 API Endpoints](#-api-endpoints)
- [⚙️ Local Setup](#️-local-setup)
- [📧 Email Configuration](#-email-configuration)
- [🚧 Development Challenges](#-development-challenges)

---

## 🌟 Project Overview

This is the **backend server** for CourtNest — a sports court booking platform. It exposes a RESTful JSON API consumed by the Next.js frontend through `next.config.mjs` API proxy rewrites.

The server is architected in layers: **routes → controllers → lib/utils**, with centralized middleware for auth, error handling, rate limiting, and sanitization. All booking lifecycle logic (request → approval → payment → confirmation) runs through this server, ensuring the client never controls business-critical data like prices or payment amounts.

**Base URL (local):** `http://localhost:5000/api`

---

## ✨ Key Features

### 🔐 Security-First Design
- **Firebase ID Token Verification** — `/api/jwt` verifies the Firebase ID token before issuing a JWT. No email-only tokens.
- **JWT in httpOnly Cookie** — Session token stored in a `Secure; SameSite=Strict` httpOnly cookie, inaccessible to JavaScript.
- **Role Middleware** — `verifyJWT`, `verifyAdmin`, `verifyMember`, `verifyUserOrMember`, `verifyAdminOrMember` guard every sensitive endpoint.
- **IDOR Protection** — All member-scoped queries use `req.decoded.email` (from verified JWT), never client-supplied query params.
- **Helmet** — Sets 14 security HTTP headers automatically.
- **Rate Limiting** — Global 100 req/15min + auth 20 req/15min (`express-rate-limit`).
- **NoSQL Injection Prevention** — `express-mongo-sanitize` strips `$` and `.` from request bodies/params.
- **CORS** — Configurable via `CORS_ORIGINS` env var; defaults to `localhost:3000` in development.
- **Body Size Limit** — 1 MB cap on JSON payloads.

### 💳 Stripe Payments (Server-Side)
- Payment intent amount computed **server-side** from `booking.totalPrice + validated coupon` — client never sends the amount.
- **Signed Stripe Webhook** at `/api/stripe-webhook` — Stripe-signed `payment_intent.succeeded` event is the **source of truth** for confirming bookings.
- Webhook is mounted **before** `express.json()` so the raw body is preserved for signature verification.

### 📧 Transactional Email (Nodemailer + Gmail SMTP)
- **Welcome Email** — Sent on first sign-up.
- **Booking Request Email** — Sent immediately when a user submits a booking request.
- **Booking Approved Email** — Sent when admin approves, includes a direct "Pay Now" link.
- **Booking Confirmed Email** — Sent after successful Stripe payment.
- All emails use branded HTML templates and are **fire-and-forget** (never block the response).
- Credentials read **lazily at send-time** (not module-level) to survive nodemon restarts.

### 🗃️ Layered Architecture
- **controllers/** — Pure business logic, no framework coupling.
- **routes/** — Thin routers; only wire middleware + controller.
- **lib/** — Reusable services: `email.js`, `firebaseAdmin.js`, `payments.js`.
- **middlewares/** — `auth.js` (JWT/role chain) + `errorHandler.js` (404 + central error catcher).
- **utils/** — `asyncHandler.js` (eliminates try/catch boilerplate) + `ApiError.js` (structured error class).

### 📊 Multi-Role Support
Three roles — `admin`, `member`, `user` — with fine-grained endpoint-level authorization. Role is stored in MongoDB and verified server-side on every request.

---

## 🛠️ Tech Stack & Packages

| Package | Version | Purpose |
|---------|---------|---------|
| `express` | ^4.21 | HTTP server, routing, middleware |
| `mongodb` | ^7.2 | Native MongoDB driver (no Mongoose overhead) |
| `dotenv` | ^16.4 | Environment variable loading |
| `jsonwebtoken` | ^9.0 | JWT sign/verify for session management |
| `cookie-parser` | ^1.4 | Parse httpOnly cookie from requests |
| `cors` | ^2.8 | Cross-Origin Resource Sharing with env-configurable origins |
| `firebase-admin` | ^13.10 | Server-side Firebase ID token verification |
| `stripe` | ^22.2 | Payment intent creation + signed webhook verification |
| `nodemailer` | ^8.0 | Gmail SMTP transactional emails |
| `helmet` | ^8.2 | HTTP security headers (CSP, HSTS, X-Frame-Options, etc.) |
| `express-rate-limit` | ^8.5 | Brute-force and DDoS protection |
| `express-mongo-sanitize` | ^2.2 | NoSQL injection prevention |
| `nodemon` *(dev)* | ^3.1 | Auto-restart on file changes during development |

---

## 📁 Folder Structure

```
courtnest-backend/
│
├── config/
│   └── db.js                    # MongoDB connection + singleton client
│
├── controllers/                 # Business logic — one file per domain
│   ├── authController.js        # POST /jwt, GET /logout
│   ├── userController.js        # Users CRUD, role management, profile update
│   ├── courtController.js       # Courts CRUD + public availability query
│   ├── bookingController.js     # Full booking lifecycle (create → approve → confirm)
│   ├── paymentController.js     # Stripe payment intent + record payment
│   ├── couponController.js      # Coupon CRUD + apply coupon validation
│   ├── announcementController.js# Announcements CRUD + public feeds
│   ├── serviceController.js     # Services CRUD + home/public listing
│   ├── reviewController.js      # Reviews CRUD per role
│   ├── statsController.js       # Admin dashboard aggregation stats
│   └── webhookController.js     # Stripe signed webhook handler
│
├── lib/                         # Shared service modules
│   ├── email.js                 # Nodemailer transporter + all email templates
│   ├── firebaseAdmin.js         # Firebase Admin SDK init + verifyIdToken helper
│   └── payments.js              # resolveCouponDiscount + confirmBookingFromIntent
│
├── middlewares/
│   ├── auth.js                  # verifyJWT / verifyAdmin / verifyMember / etc.
│   └── errorHandler.js          # notFound (404) + centralErrorHandler
│
├── routes/                      # Thin routers — wire middleware + controller only
│   ├── index.js                 # Aggregator — mounts all routers under /api
│   ├── auth.routes.js
│   ├── user.routes.js
│   ├── court.routes.js
│   ├── booking.routes.js
│   ├── payment.routes.js
│   ├── coupon.routes.js
│   ├── announcement.routes.js
│   ├── service.routes.js
│   └── review.routes.js
│
├── seed/
│   └── services.js              # Standalone seed script for initial services data
│
├── utils/
│   ├── asyncHandler.js          # Wraps async controllers — no try/catch boilerplate
│   └── ApiError.js              # Structured error class (statusCode + message)
│
├── .env                         # ← NOT committed (see setup below)
├── .env.example                 # Template with all required variable names
├── .gitignore
├── app.js                       # Middleware mounting + route registration
├── index.js                     # Entry point — MongoDB connect + server.listen
└── package.json
```

---

## 🔐 Authentication & Authorization

### Flow

```
Client (Firebase)  →  POST /api/jwt  →  Backend verifies Firebase ID token
                   ←  JWT in httpOnly cookie (7 days)

Subsequent requests → Cookie sent automatically (credentials: 'include')
                   → verifyJWT decodes token → req.decoded.email / .role
```

### Middleware Chain

| Middleware | Guards |
|------------|--------|
| `verifyJWT` | Any authenticated endpoint |
| `verifyAdmin` | Admin-only operations (must follow verifyJWT) |
| `verifyMember` | Member-only operations |
| `verifyUserOrMember` | Both user and member role |
| `verifyAdminOrMember` | Either admin or member |

> In development, when `FIREBASE_*` env vars are not set, the backend issues JWT without verifying the Firebase ID token (dev convenience fallback). A warning is logged: `[auth] FIREBASE_* not set — issuing JWT without verifying the ID token (dev only)`.

---

## 📡 API Endpoints

All endpoints are prefixed with `/api`. 🔓 = public · 🔑 = authenticated · 👑 = admin only · 🏅 = member only

---

### 🔑 Authentication

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/jwt` | 🔓 Public | Verify Firebase ID token → issue JWT in httpOnly cookie |
| `GET` | `/api/logout` | 🔓 Public | Clear the JWT cookie |

---

### 👤 Users

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/users` | 👑 Admin | List all users |
| `POST` | `/api/users` | 🔓 Public | Create or upsert user (called on sign-up) |
| `GET` | `/api/users/role/:email` | 🔑 Auth | Get role of a user by email |
| `PATCH` | `/api/users/profile` | 🔑 Auth | Update authenticated user's profile |
| `GET` | `/api/users/:idOrEmail` | 🔑 Auth (self/admin) | Get user by ID or email |
| `DELETE` | `/api/users/:id` | 👑 Admin | Delete user permanently |

---

### 🏟️ Courts

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/courts/details` | 🔓 Public | Get all available courts (public listing) |
| `GET` | `/api/courts` | 👑 Admin | List all courts (including inactive) |
| `POST` | `/api/courts` | 👑 Admin | Create a new court |
| `PATCH` | `/api/courts/:id` | 👑 Admin | Update court details |
| `DELETE` | `/api/courts/:id` | 👑 Admin | Delete a court |

---

### 📅 Bookings

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/bookings-request` | 👑 Admin | All pending booking requests |
| `GET` | `/api/bookings/approved` | 👑 Admin | All approved bookings (admin view) |
| `GET` | `/api/bookings/confirmed` | 👑 Admin | All confirmed/paid bookings (admin view) |
| `GET` | `/api/bookings/member-approved` | 🏅 Member | Logged-in member's approved bookings |
| `GET` | `/api/bookings/member-confirmed` | 🏅 Member | Logged-in member's confirmed bookings |
| `GET` | `/api/bookings/payments` | 🏅 Member | Member's payment history |
| `GET` | `/api/bookings/approved/:id` | 🏅 Member | Single approved booking by ID (for payment page) |
| `PATCH` | `/api/bookings/approve/:id` | 👑 Admin | Approve a booking → triggers approval email |
| `PATCH` | `/api/bookings/reject/:id` | 👑 Admin | Reject a booking |
| `GET` | `/api/bookings` | 🔑 Auth | Get current user's bookings |
| `POST` | `/api/bookings` | 🔑 User/Member | Create a booking request → triggers request email |
| `DELETE` | `/api/bookings/:id` | 🔑 User/Member | Delete own booking (ownership-gated) |

---

### 💳 Payments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/create-payment-intent` | 🏅 Member | Create Stripe PaymentIntent (amount computed server-side) |
| `POST` | `/api/payments` | 🏅 Member | Record payment after client-side Stripe confirmation |
| `POST` | `/api/stripe-webhook` | 🔓 Stripe-signed | Stripe webhook — confirms booking as source of truth |

---

### 🎟️ Coupons

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/coupons` | 👑 Admin | List all coupons |
| `POST` | `/api/coupons` | 👑 Admin | Create a new coupon |
| `PATCH` | `/api/coupons/:id` | 👑 Admin | Update coupon |
| `DELETE` | `/api/coupons/:id` | 👑 Admin | Delete coupon |
| `GET` | `/api/active-coupon` | 🔓 Public | Get currently active coupons (for display) |
| `POST` | `/api/apply-coupon` | 🏅 Member | Validate + apply coupon to a booking |

---

### 📢 Announcements

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/announcements/home` | 🔓 Public | Latest announcements for home page |
| `GET` | `/api/announcements` | 🔑 Admin/Member | Full announcements list (dashboard) |
| `POST` | `/api/announcements` | 👑 Admin | Create announcement |
| `PATCH` | `/api/announcements/:id` | 👑 Admin | Update announcement |
| `DELETE` | `/api/announcements/:id` | 👑 Admin | Delete announcement |
| `GET` | `/api/public-announcements` | 🔓 Public | Public announcements listing |
| `GET` | `/api/public-announcements/:id` | 🔓 Public | Single public announcement by ID |
| `GET` | `/api/upadte-announcements` | 🔓 Public | Announcements filtered by category |
| `GET` | `/api/recent-event-announcements` | 🔓 Public | Recent event-type announcements |

---

### 🏋️ Services

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/services/home` | 🔓 Public | Featured services for home page |
| `GET` | `/api/services` | 🔓 Public | All services listing |
| `GET` | `/api/services/:id` | 🔓 Public | Single service by ID |
| `POST` | `/api/services` | 👑 Admin | Create service |
| `PATCH` | `/api/services/:id` | 👑 Admin | Update service |
| `DELETE` | `/api/services/:id` | 👑 Admin | Delete service |

---

### ⭐ Reviews

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/reviews/home` | 🔓 Public | Featured reviews for home page |
| `GET` | `/api/reviews/my` | 🏅 Member | Logged-in member's own reviews |
| `POST` | `/api/reviews` | 🏅 Member | Submit a new review |
| `GET` | `/api/reviews` | 👑 Admin | All reviews (admin moderation) |
| `PATCH` | `/api/reviews/:id` | 👑 Admin | Update a review |
| `DELETE` | `/api/reviews/:id` | 👑 Admin | Delete a review |

---

### 📊 Stats

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/admin-stats` | 👑 Admin | Aggregated stats: users, members, courts, revenue, monthly chart data |

---

## ⚙️ Local Setup

### Prerequisites
- Node.js **v18+**
- npm **v9+**
- A MongoDB Atlas cluster (or local MongoDB instance)
- Firebase project with a service account
- Stripe account (test mode is fine)
- Gmail account with App Password for Nodemailer

### 1. Clone the repository

```bash
git clone https://github.com/saidebinsabid/courtnest-backend.git
cd courtnest-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
# ── MongoDB ───────────────────────────────────────────────────────────────
MONGO_URI=mongodb+srv://<user>:<password>@cluster.mongodb.net/courtnest?retryWrites=true

# ── JWT ───────────────────────────────────────────────────────────────────
JWT_SECRET=your_super_secret_jwt_key_at_least_32_chars
JWT_EXPIRES_IN=7d

# ── Firebase Admin (leave blank for dev fallback) ─────────────────────────
FIREBASE_PROJECT_ID=your_firebase_project_id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxx@your_project.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_KEY\n-----END PRIVATE KEY-----\n"

# ── Stripe ────────────────────────────────────────────────────────────────
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_signing_secret

# ── Nodemailer (Gmail SMTP) ───────────────────────────────────────────────
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_gmail_app_password_no_spaces
EMAIL_FROM=CourtNest <your_gmail@gmail.com>

# ── App ───────────────────────────────────────────────────────────────────
APP_URL=http://localhost:3000
PORT=5000

# ── CORS ──────────────────────────────────────────────────────────────────
CORS_ORIGINS=http://localhost:3000
```

### 4. Start the development server

```bash
npm run dev
```

> ⚠️ **Always use `npm run dev`** (nodemon) during development — never `npm start` (node). Nodemon hot-reloads env changes; a stale `node` process will cache old env values, causing email failures and silent auth issues.

The server will be available at **[http://localhost:5000](http://localhost:5000)**

### 5. Verify the server

```bash
curl http://localhost:5000/api/courts/details
# → 200 OK with courts JSON
```

---

## 📧 Email Configuration

CourtNest uses **Gmail SMTP** via Nodemailer. To set up:

1. Enable **2-Step Verification** on your Gmail account
2. Go to **Google Account → Security → 2-Step Verification → App Passwords**
3. Generate an App Password for "Mail"
4. Copy the 16-character password (without spaces) into `EMAIL_PASS` in `.env`

> Emails are **fire-and-forget** — a send failure logs an error but never crashes the server or blocks the API response. If `EMAIL_USER`/`EMAIL_PASS` are not set, sending is silently skipped with a console warning.

---

## 🚧 Development Challenges

### 1. 🔒 Firebase Admin — No Service Account in Dev
In production, Firebase Admin verifies ID tokens server-side. In development, the service account keys are not committed to the repo. The solution: a **guarded fallback** in `lib/firebaseAdmin.js` — if `FIREBASE_*` env vars are absent, the server logs a warning and skips verification (dev only). In production, missing keys return a `503` immediately.

### 2. 📦 Module-Level `process.env` Caching
The original `email.js` destructured `process.env` at module load time: `const { EMAIL_USER, EMAIL_PASS } = process.env`. When the process started before `.env` was loaded (common with `npm start`), the values cached as `undefined` and `isConfigured = false` was permanently baked in — emails never sent. The fix: a `getTransporter()` function that reads `process.env` **at call time**, meaning every nodemon restart picks up the latest env values without needing a full process restart.

### 3. 🏛️ Flat → Layered Architecture Refactor
The original codebase had 13 flat route files at the root, each mixing routing, DB queries, and business logic. Refactoring into `controllers/` + thin `routes/` without changing any external API paths required careful route-by-route migration and regression testing. Every existing path (including the intentional typo `/api/upadte-announcements`) was preserved for client compatibility.

### 4. 🔓 Unauthenticated Admin Stats Endpoint
`GET /api/admin-stats` was initially mounted with no auth middleware, using a client-supplied `?email=` query param to scope results. This meant anyone could read total users, members, courts, and revenue data without any authentication. Fixed by adding `verifyJWT + verifyAdmin` to the route and using `req.decoded.email` (from verified JWT) instead of the query param.

### 5. 💸 Client-Trusted Payment Amounts
The original payment flow accepted the `amount` from the client request body — a user could manipulate the DOM to pay ₹1 for a ₹5000 booking. Fixed by computing the amount **entirely server-side**: look up `booking.totalPrice` from MongoDB, validate the coupon server-side, and pass the computed total directly to Stripe.

### 6. 🎣 IDOR on Booking Endpoints
Several booking endpoints used `req.query.email` to scope results — any authenticated user could append `?email=victim@example.com` to read another user's bookings. Fixed by replacing all `req.query.email` references with `req.decoded.email`, which comes from the verified JWT and cannot be spoofed.

---

<div align="center">

**Built with 🎾 by [Saidebin Sabid](https://github.com/saidebinsabid)**

</div>
