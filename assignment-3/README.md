# Internship Application Tracker — Assignment 3 (Full-Stack MERN)

| | |
| :--- | :--- |
| **Course** | CS 344 — Web Engineering · Assignment 3: Full-Stack MERN Application |
| **Assigned idea** | #11 — Internship Application Tracker |
| **Individual rule / data variant** | Idea #11 — Internship Application Tracker (no extra data variant assigned) |
| **Author** | DANYAL AQEEL |
| **Roll Number** | 503823 |
| **Class / Instructor** | BESE-15AB · Dr. Khurram Shahzad |
| **GitHub repository** | [https://github.com/DANYALAQEEL/Internship-Application-Tracker](https://github.com/DANYALAQEEL/Internship-Application-Tracker) |
| **Assignment 1 live URL** | [https://danyalaqeel.github.io/Internship-Application-Tracker/](https://danyalaqeel.github.io/Internship-Application-Tracker/) |
| **Assignment 2 live URL** | [https://interntrack-a2.onrender.com/](https://interntrack-a2.onrender.com/) |
| **Assignment 3 live URL** | [https://interntrack-a3.onrender.com](https://interntrack-a3.onrender.com) (Render free tier + MongoDB Atlas M0; first request after idle may take ~50 s) |

A full-stack **MongoDB, Express, React, and Node.js (MERN)** evolution of **InternTrack**. It carries forward every core workflow from Assignments 1 and 2, replaces the frontend with a dark frosted-glass telemetry interface inspired by BlurAdmin, adds an **attractive Public Portal** with a live curated internship board, introduces **multi-round Interview Scheduling**, and enforces **role-aware authorization (`student` vs `admin`)** backed by Mongoose validation and automated API tests.

---

## Table of Contents

1. [What Changed from Assignments 1 & 2](#1-what-changed-from-assignments-1--2)
2. [PHP SQLite to MongoDB Data Model Mapping](#2-php-sqlite-to-mongodb-data-model-mapping)
3. [Project Structure](#3-project-structure)
4. [Express REST API Reference](#4-express-rest-api-reference)
5. [Authentication, Role-Aware Authorization & Safe Config](#5-authentication-role-aware-authorization--safe-config)
6. [Local Setup, Seeding & Run Steps](#6-local-setup-seeding--run-steps)
7. [Automated API Tests & Live Browser Verification](#7-automated-api-tests--live-browser-verification)
8. [Screenshots](#8-screenshots)
9. [AI Assistance Disclosure](#9-ai-assistance-disclosure)
10. [References & Attributions](#10-references--attributions)

---

## 1. What Changed from Assignments 1 & 2

| Capability | Assignment 1 (Static) | Assignment 2 (PHP + SQLite) | Assignment 3 (MERN) |
| :--- | :--- | :--- | :--- |
| **Frontend** | Vanilla HTML/CSS/JS | Server shell + Vanilla Fetch | **React 19 + Vite + Tailwind CSS v4 + Recharts** dark frosted-glass UI |
| **Public Interface** | None | Sign-in gate only | **Public Portal (`/`)** with live anonymized MongoDB cohort metrics & searchable **Curated Internship Opportunities Board** |
| **Backend & DB** | In-memory JS array | PHP 8.5 + PDO SQLite | **Node.js + Express + Mongoose (MongoDB)** REST API |
| **Auth & Roles** | None | Session cookies (`student` only) | **JWT in `HttpOnly` cookies / Bearer tokens**, `bcryptjs` hashing, ownership checks + **Role-Aware Admin Portal (`/admin`)** |
| **New Feature 1** | — | — | **Multi-Round Interview Scheduler** (`interviews` embedded subdocuments + dedicated `/interviews` timeline + auto-advancing status) |
| **New Feature 2** | — | — | **Admin Curated Opportunities Manager** with 1-click **"Track Role"** from the Public Board directly into a student's pipeline |
| **Testing** | Manual checks | PHP test runner | **25/25 automated API tests** (`node --test` + `supertest`) covering normal, validation, cross-user `403`, and non-admin `403` cases |

---

## 2. PHP SQLite to MongoDB Data Model Mapping

The relational SQLite schema from Assignment 2 (`assignment-2/sql/schema.sql`) was migrated to three Mongoose collections in `assignment-3/server/src/models/`:

| Assignment 2 (SQLite Table / Columns) | Assignment 3 (MongoDB Collection / Schema) | Key Modeling Change |
| :--- | :--- | :--- |
| `users` (`id`, `username`, `display_name`, `email`, `password_hash`, `role`, `created_at`) | `users` (`_id`, `username`, `displayName`, `email`, `passwordHash`, `role`, `university`, `graduationYear`, `createdAt`, `updatedAt`) | Converted snake_case to camelCase; `passwordHash` marked `select: false` so hashes never serialize; `role` strictly validated as `student \| admin`. |
| `applications` (`id`, `user_id` FK, `company`, `position`, `location`, `application_date`, `status`, `job_url`, `notes`, `created_at`, `updated_at`) | `applications` (`_id`, `userId` `ObjectId` ref `User`, `company`, `position`, `location`, `applicationDate`, `status`, `jobUrl`, `notes`, `priority`, `workMode`, `stipend`, `followUpDate`, `sourceOpportunityId`, **`interviews: [interviewSchema]`**) | Preserved all A1/A2 validation rules (2–50 chars, ISO date ≤ 30 days ahead, `http/https` URL, 300-char notes) while **embedding `interviews` subdocuments** directly inside each application for atomic reads and single-query schedule rendering. Indexed on `{ userId: 1, status: 1 }` and `{ userId: 1, applicationDate: -1 }`. |
| *(Not in Assignment 2)* | `opportunities` (`_id`, `company`, `position`, `location`, `workMode`, `category`, `stipend`, `deadline`, `applyUrl`, `description`, `tags`, `featured`, `isActive`, `postedBy` ref `User`) | New collection powering the **Public Internship Board (`/`)** and managed exclusively by `admin` accounts in `/admin`. |

---

## 3. Project Structure

```text
assignment-3/
├── server/
│   ├── .env.example                 # Safe environment variable template (no secrets committed)
│   ├── package.json
│   ├── src/
│   │   ├── app.js                   # Express app (helmet, cors, rate-limit, cookie-parser, routes)
│   │   ├── server.js                # Entry point (connects MongoDB, auto-seeds if empty, listens)
│   │   ├── config/db.js             # Mongoose connection helper
│   │   ├── middleware/
│   │   │   ├── auth.js              # JWT sign/verify, requireAuth, optionalAuth, requireRole
│   │   │   └── errorHandler.js      # Maps Mongoose ValidationError (422), Duplicate (409), CastError (404)
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Application.js       # Includes embedded interviewSchema + A2-compatible validators
│   │   │   └── Opportunity.js
│   │   ├── routes/
│   │   │   ├── public.js            # GET /api/public/overview, /api/public/opportunities
│   │   │   ├── auth.js              # register, login, demo, me, logout
│   │   │   ├── applications.js      # CRUD, inline PATCH, interviews sub-routes, 1-click track
│   │   │   └── admin.js             # Role-protected cohort analytics, user roles, opportunity CRUD
│   │   └── seed/seed.js             # Idempotent seeder (--reset supported)
│   └── tests/api.test.js            # 25 automated Supertest integration tests
├── client/
│   ├── .env.example
│   ├── index.html                   # Outfit + Plus Jakarta Sans + JetBrains Mono fonts
│   ├── vite.config.js               # React + Tailwind CSS v4 + /api dev proxy
│   └── src/
│       ├── index.css                # Obsidian-teal aurora canvas + frosted glass utilities
│       ├── lib/api.js               # Fetch wrapper with AbortController & structured ApiError
│       ├── context/AuthContext.jsx  # Session state & auth actions
│       ├── components/              # AppShell, GlassUI (KPI rings, skeletons, badges), Charts, Modals
│       └── pages/                   # PublicPortalPage, AuthPage, DashboardPage, ApplicationsPage, InterviewsPage, ReportPage, AdminPortalPage
├── docs/screenshots/                # 11 verified desktop, tablet, and mobile screenshots
└── README.md
```

---

## 4. Express REST API Reference

All endpoints return JSON and use standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `422`, `500`).

### Public & Health Endpoints

| Method | Path | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Service health check (`200`) |
| `GET` | `/api/public/overview` | Public | Anonymized cohort metrics + featured internships (`200`) |
| `GET` | `/api/public/opportunities` | Public | Searchable & filterable (`q`, `category`, `workMode`) public internship board (`200`, `400`) |

### Authentication Endpoints (`/api/auth`)

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/auth/me` | Restore current session | `200` |
| `POST` | `/api/auth/register` | Create student account (always assigns `student` role) | `201`, `409`, `422` |
| `POST` | `/api/auth/login` | Authenticate with username/email + password | `200`, `400`, `401` |
| `POST` | `/api/auth/demo` | One-click demo sign-in (`danyal`, `ayesha`, `admin`) | `200`, `403`, `404` |
| `POST` | `/api/auth/logout` | Clear auth cookie | `200` |

### Applications & Interview Rounds (`/api/applications` — `requireAuth`)

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/applications` | List user's applications (`q`, `status`, `priority`, `sort`) + unfiltered KPI stats & timeline | `200`, `400`, `401` |
| `GET` | `/api/applications/interviews/upcoming` | Chronological feed of all interview rounds for the signed-in student | `200`, `401` |
| `POST` | `/api/applications` | Create application | `201`, `401`, `422` |
| `POST` | `/api/applications/from-opportunity/:opportunityId` | 1-click track a curated public opportunity into student workspace | `201`, `404`, `409` |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/applications/:id` | Read, replace, inline-update, or delete an owned application | `200`, `401`, `403`, `404`, `422` |
| `POST` | `/api/applications/:id/interviews` | Add interview round (auto-advances `Applied`/`Under Review` to `Interview`) | `201`, `403`, `404`, `422` |
| `PATCH` / `DELETE` | `/api/applications/:id/interviews/:interviewId` | Update round outcome or remove round | `200`, `403`, `404` |

### Role-Aware Admin Endpoints (`/api/admin` — `requireAuth` + `requireRole('admin')`)

| Method | Path | Purpose | Status Codes |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/admin/overview` | Cohort KPIs, status distribution, top companies, user list, opportunities, recent cohort apps | `200`, `401`, `403` |
| `PATCH` | `/api/admin/users/:id/role` | Promote/demote user role (`student` ↔ `admin`; blocks self-demotion) | `200`, `400`, `403`, `404`, `422` |
| `POST` / `PATCH` / `DELETE` | `/api/admin/opportunities[/:id]` | Publish, update, or remove curated public internship postings | `201`/`200`, `403`, `404`, `422` |

---

## 5. Authentication, Role-Aware Authorization & Safe Config

- **Password hashing:** `bcryptjs` with 10 salt rounds and timing-safe dummy-hash comparison for unknown usernames.
- **Session transport:** Signed JWT stored in an `HttpOnly` cookie (`SameSite=Lax` in dev, `SameSite=None; Secure` in production) with `Authorization: Bearer` support for API clients and automated tests.
- **Ownership enforcement:** Every `/api/applications/:id*` read and write checks `application.userId === req.user._id` (returning `403 Forbidden` for another student's record and `404 Not Found` for invalid/missing IDs).
- **Role-aware access:** `/api/admin/*` routes enforce `requireRole('admin')`, returning `403 Forbidden` to `student` accounts. On the frontend, `/admin` displays a dedicated `403 — Admin Role Required` screen if visited by a student.
- **Secrets management:** All runtime secrets (`MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`) live in `.env` files that are **gitignored**; only `.env.example` templates are committed.

### Demo Accounts (Password: `InternTrack#2026`)

| Username | Display Name | Role | Seeded Data |
| :--- | :--- | :--- | :--- |
| `danyal` | Danyal Aqeel | `student` | 6 internship applications + 5 interview rounds |
| `ayesha` | Ayesha Tariq | `student` | 2 internship applications + 1 interview round |
| `admin` | Career Placement Office | `admin` | Full cohort visibility + 6 curated public opportunities |

---

## 6. Local Setup, Seeding & Run Steps

**Prerequisites:** Node.js 20+ (verified on Node `v24.22.3`) and MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI in `server/.env`).

> **Live deployment:** the Express API serves the built React app from one Render web service (see `render.yaml`) backed by MongoDB Atlas. Local steps below.

### 1. Configure & Start the Express API (`:5000`)

```bash
cd assignment-3/server
cp .env.example .env        # edit JWT_SECRET / MONGODB_URI if needed
npm install
npm run seed:reset          # seeds 3 users, 8 applications, 6 public opportunities
npm start                   # listens on http://127.0.0.1:5000
```

### 2. Start the React Frontend (`:5173`)

```bash
cd assignment-3/client
npm install
npm run dev                 # listens on http://127.0.0.1:5173 (proxies /api -> :5000)
```

Open **http://127.0.0.1:5173/** to view the Public Portal, or click **Student Sign In** / **Admin Portal** to enter the role-aware workspaces.

---

## 7. Automated API Tests & Live Browser Verification

### Automated API Test Suite (`25 / 25` Passing)

```bash
cd assignment-3/server
npm test
```

Runs `node --test tests/api.test.js` against an isolated `interntrack_a3_test` database and verifies:
- Public overview & opportunity filtering (`4` tests)
- Registration validation (`422`), duplicate rejection (`409`), forced `student` role, login (`401`/`200`), demo allow-list (`403`), session check (`7` tests)
- Unauthenticated `401`, Applications CRUD, validation `422`, inline `PATCH`, **cross-user `403` isolation** (GET/PATCH/DELETE), invalid ID `404` (`7` tests)
- Interview rounds creation + auto-status advance, upcoming feed, deletion (`4` tests)
- **Role-aware `403`** when a student calls `/api/admin/*`, admin `200`, admin publishing a public opportunity + student 1-click tracking (`201` → `409` duplicate) (`3` tests)

### Live Browser Verification

Verified in Chromium across **1440 × 900 (desktop)**, **768 × 1024 (tablet)**, and **375 × 812 (mobile)**:
- **0** console errors and **0** unexpected 4xx/5xx network failures
- **0 px** horizontal overflow across all tested viewports (`scrollWidth <= innerWidth`)
- Verified Public Portal live telemetry + opportunity cards, Auth demo flows, Student Dashboard charts, Applications table/mobile cards, Interview Rounds modal, Student `403` guard on `/admin`, and Admin Portal cohort analytics

---

## 8. Screenshots

All screenshots are stored in [`docs/screenshots/`](docs/screenshots/).

| View | File | Description |
| :--- | :--- | :--- |
| Public Portal Hero | [`public-hero.png`](docs/screenshots/public-hero.png) | Dark frosted-glass public landing with live MongoDB cohort telemetry and portal entry buttons |
| Public Opportunities Board | [`public-opportunities.png`](docs/screenshots/public-opportunities.png) | Searchable, category-filtered curated internship cards with 1-click Track Role |
| Sign-In & Demo Selector | [`auth-login.png`](docs/screenshots/auth-login.png) | Frosted auth card with Sign In / Create Account tabs and Student/Admin demo buttons |
| Student Dashboard (1440px) | [`student-dashboard-1440.png`](docs/screenshots/student-dashboard-1440.png) | BlurAdmin-inspired cockpit: 4 KPI rings, Pipeline Channels donut, Submission Velocity chart, Interview Feed |
| Applications Workspace (1440px) | [`student-applications-1440.png`](docs/screenshots/student-applications-1440.png) | Search, filter, sort, inline status `PATCH`, and Rounds counter |
| Interview Rounds Modal | [`interview-rounds-modal.png`](docs/screenshots/interview-rounds-modal.png) | Multi-round interview scheduler and outcome tracker |
| Student Role Guard (`403`) | [`student-admin-403.png`](docs/screenshots/student-admin-403.png) | Role-aware `403 — Admin Role Required` screen when a student visits `/admin` |
| Admin Portal (1440px) | [`admin-portal-1440.png`](docs/screenshots/admin-portal-1440.png) | Cohort KPIs, Pipeline Health donut, Top Companies bar chart, Opportunity Manager & User Roles |
| Tablet Dashboard (768px) | [`tablet-dashboard-768.png`](docs/screenshots/tablet-dashboard-768.png) | Responsive 2x2 KPI grid with collapsible sidebar drawer |
| Mobile Dashboard (375px) | [`mobile-dashboard-375.png`](docs/screenshots/mobile-dashboard-375.png) | Single-column mobile telemetry layout with zero horizontal overflow |
| Mobile Applications (375px) | [`mobile-applications-375.png`](docs/screenshots/mobile-applications-375.png) | Applications rendered as stacked frosted mobile cards |

---

## 9. AI Assistance Disclosure

Generative AI assistance was used in a supportive engineering capacity in accordance with CS-344 course guidelines:
- **Architecture & Data Modeling:** Assisted with translating the Assignment 2 SQLite schema into Mongoose collections with embedded `interviews` subdocuments and role-aware Express middleware.
- **UI Redesign & Verification:** Assisted with drafting the React + Tailwind CSS v4 frosted-glass component architecture, Recharts data visualizations, and Supertest integration tests.
- **Author Verification:** All code was executed, tested (`25/25` API tests passing, `vite build` passing, live Chromium verification across 3 viewports), and reviewed by the author.

**Student Declaration:** The author (**DANYAL AQEEL**, Roll No. **503823**) understands the full MERN architecture, Mongoose schemas, JWT/RBAC security controls, and React components in this repository and is ready to explain, defend, and perform a live modification during the walkthrough.

---

## 10. References & Attributions

- Course specification: *CS 344 Web Engineering — Assignments 1–3, Fall 2026*, Idea #11.
- Libraries: React 19, React Router, Vite, Tailwind CSS v4, Recharts, Phosphor Icons, Express, Mongoose, bcryptjs, jsonwebtoken, Helmet, Supertest.
- Sample Pakistani tech company names (`Systems Limited`, `Techlogix`, `Arbisoft`, `Contour Software`, `NetSol Technologies`, `Afiniti`, `SadaPay`, `Motive`, `Bazaar Technologies`, `Educative`, `10Pearls`, `NayaPay`) are used strictly as realistic educational examples.
