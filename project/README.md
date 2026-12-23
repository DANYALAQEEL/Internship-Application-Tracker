# InternTrack — CS-344 Web Engineering Group Project (v4.0)

| Field | Details |
| :--- | :--- |
| **Course** | CS 344 — Web Engineering (Fall 2026) · Group Project (100 Marks) |
| **Approved Idea** | **#11 — Internship Application Tracker** (*Group-Level Product Extension*) |
| **Instructor / Class** | Dr. Khurram Shahzad · BESE-15B |
| **Team Members** | **Danyal Aqeel** (`503823`, `@DANYALAQEEL`, Lead Architect · Issues #1–#2) · **Murshad Aziz** (`508792`, `@murshadaziz`, Document Readiness & Analytics · PR #7, Issues #3–#4) · **Manahil Faran** (`511190`, `@manahilfaran`, Deadlines, Privacy Vault & Exports · PR #8, Issues #5–#6) |
| **Live Group Project URL** | **[https://interntrack-v4.onrender.com](https://interntrack-v4.onrender.com)** (Render Free Web Service + MongoDB Atlas `interntrack_project`; first request after idle may take ~50 s) |
| **Health Check Endpoint** | [https://interntrack-v4.onrender.com/api/health](https://interntrack-v4.onrender.com/api/health) (`version: "4.0.0"`) |
| **Baseline Extended** | Extends Assignment 3 (`assignment-3/`, tag `v3-assignment-3`) while preserving `assignment-1/`, `assignment-2/`, and `assignment-3/` untouched |

---

## 1. Group-Level Extensions Implemented (Row #11 Specification)

The CS-344 Group Project specification for **Idea #11** requires:
> *"Add application stages, deadlines, reminders, document checklist and private notes visible only to the owner. Course concepts: Authentication/authorization; owner-scoped queries; secure data handling; REST; validation; export/report view."*

InternTrack v4.0 delivers four integrated product upgrades over Assignment 3:

| Module | Owner | Added Workflows & Course Concepts |
| :--- | :--- | :--- |
| **1. Interactive Kanban Stage Pipeline & Stage Transition Audit Trail** | **Danyal Aqeel** | Expands stages to a 7-stage pipeline (`Wishlist` → `Applied` → `Online Assessment` → `Under Review` → `Interview` → `Offered` → `Rejected`), adds a Table ↔ Kanban board switcher, validates state transitions via `PATCH /api/applications/:id/stage`, and records an application-managed, append-only `stageHistory[]` transition log with computed hours/days spent per stage (`GET /api/applications/:id/history`). |
| **2. Document & Readiness Checklist + Resume Version Analytics** | **Murshad** | Adds a per-application `checklist[]` subdocument array (*Tailored Resume, Cover Letter, Transcript, Portfolio Link, Referral* + custom items with validated `http/https` URLs), computes live `checklistSummary` readiness scores (`0–100%`), tags `resumeVersion` (`SWE_Backend_v3.pdf`), and aggregates interview callback conversion by resume version (`GET /api/checklists/analytics/resumes`). |
| **3. Deadlines & Reminders Action Center** | **Manahil** | Adds typed `reminders[]` subdocuments (*Deadline, Assessment, Follow-up, Interview Prep, Offer Decision*), computes server-side urgency (`overdue`, `due_today`, `due_soon`, `upcoming`, `completed`), surfaces a live urgent-alert badge in the sidebar, and supports 1-click completion and `+2d` snoozing (`POST /api/reminders/:appId/:remId/snooze`). |
| **4. Strict Owner-Only Private Notes Vault & Safe CSV/JSON/PDF Export** | **Manahil Faran** | Separates public progress `notes` from confidential **`privateNotes`** (stipend floors, personal interview reflections, referral contacts). Enforces owner-scoped visibility via `Application.methods.toSafeJSON(viewerId)` and explicit field allow-list minimization (`.select('userId company position status applicationDate workMode priority interviews._id')`) on Admin cohort queries so **even Admins never receive student private notes**. Adds `GET /api/exports/applications.csv` (with CSV formula-injection mitigation) and `GET /api/exports/applications.json` alongside printable PDF reports. |

---

## 2. Architecture & Data Flow

```text
React 19 Client (Vite + Tailwind v4 + Recharts)
   │  Async fetch() + AbortController + HttpOnly JWT Cookie
   ▼
Express REST API (Helmet, Same-Origin CORS, Rate Limit, Cookie Parser)
   ├── /api/public/*        -> Anonymized cohort telemetry & Curated Opportunities Board
   ├── /api/auth/*          -> bcryptjs login/register, demo accounts, JWT session restore
   ├── /api/applications/*  -> Owner-scoped CRUD, Kanban stage transitions, stageHistory, interviews
   ├── /api/checklists/*    -> Document readiness items, 5-item template, resume callback analytics
   ├── /api/reminders/*     -> Urgency classification, overdue filter, +2d snooze, completion toggle
   ├── /api/exports/*       -> Formula-safe CSV & JSON downloads (opt-in owner privateNotes)
   └── /api/admin/*         -> requireRole('admin') minimized cohort overview (explicit field allow-list) & postings
   │
   ▼
MongoDB (Mongoose 8 Schemas + Validators + Compound Indexes)
   ├── users          (username, email, passwordHash [select:false], role: student | admin)
   ├── applications   (userId, 7-stage status, privateNotes, resumeVersion, interviews[], stageHistory[], checklist[], reminders[])
   └── opportunities  (curated public listings managed by admin role)
```

---

## 3. REST API Summary

| Endpoint | Methods | Access | Status Codes |
| :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | Public | `200` |
| `/api/public/overview`, `/api/public/opportunities` | `GET` | Public | `200`, `400` |
| `/api/auth/register`, `/login`, `/demo`, `/me`, `/logout` | `GET`, `POST` | Public / Auth | `200`, `201`, `400`, `401`, `403`, `409`, `422` |
| `/api/applications` | `GET`, `POST` | `requireAuth` (Owner) | `200`, `201`, `400`, `401`, `422` |
| `/api/applications/:id` | `GET`, `PUT`, `PATCH`, `DELETE` | Strict Owner Only | `200`, `401`, `403`, `404`, `422` |
| `/api/applications/:id/stage`, `/history` | `PATCH`, `GET` | Strict Owner Only | `200`, `400`, `403`, `404`, `422` |
| `/api/applications/:id/interviews[/:ivId]` | `POST`, `PATCH`, `DELETE` | Strict Owner Only | `200`, `201`, `403`, `404`, `422` |
| `/api/checklists/:id/items[/:itemId]`, `/template` | `POST`, `PATCH`, `DELETE` | Strict Owner Only | `200`, `201`, `403`, `404`, `422` |
| `/api/checklists/analytics/resumes` | `GET` | `requireAuth` (Owner) | `200`, `401` |
| `/api/reminders`, `/api/reminders/:appId[/:remId[/snooze]]` | `GET`, `POST`, `PATCH`, `DELETE` | Strict Owner Only | `200`, `201`, `400`, `403`, `404`, `422` |
| `/api/exports/applications.csv`, `/applications.json` | `GET` | `requireAuth` (Owner) | `200`, `400`, `401` |
| `/api/admin/overview`, `/users/:id/role`, `/opportunities[/:id]` | `GET`, `POST`, `PATCH`, `DELETE` | `requireRole('admin')` | `200`, `201`, `400`, `401`, `403`, `404`, `422` |

---

## 4. Local Setup, Seeding & Running Automated Tests

### 1. Single-Service Production Mode (Recommended Demo — `http://127.0.0.1:5050`)
Requires Node.js 20+ and MongoDB running locally on `127.0.0.1:27017`.

```bash
cd project/client
npm ci
npm run build

cd ../server
npm ci
cp .env.example .env   # set a 32+ char JWT_SECRET and ENABLE_DEMO_LOGIN=true for local demo
npm run seed:reset     # WARNING: destructive reset; run only on a disposable local/demo database
npm start              # serves both API (/api/*) and built React client on http://127.0.0.1:5050
```

> **Note:** `npm run seed:reset` deletes existing records in the configured database and should only be used on disposable development/demo databases. Shared demo logins (`ENABLE_DEMO_LOGIN=true`) use synthetic academic sample data.

### 2. Development Mode (Two Terminals)
Run `npm run dev` in `project/server` (`:5050`) and `npm run dev` in `project/client` (`:5174`, proxying `/api` to `:5050`).

### 3. Run All 5 Automated Test Files (`50 / 50` Integration Tests Across 9 Suites)
```bash
cd project/server
npm test
```
Executes 5 isolated Supertest files against dedicated test databases:
- `tests/api.test.js` (25 core auth, CRUD, interview, RBAC & public board tests)
- `tests/stages.test.js` (5 Kanban stage transition, no-op `400`, invalid `422`, duration history & `403` tests)
- `tests/checklist.test.js` (5 default checklist, URL validation `422`, toggle/delete, cross-user `403`, and resume callback analytics tests)
- `tests/reminders-privacy-export.test.js` (4 strict owner-only `privateNotes` vs Admin/peer `403` isolation, overdue urgency + snooze, CSV formula-injection mitigation, and JSON export tests)
- `tests/hardening-regressions.test.js` (11 regression tests `T40–T50`: `0/5` initial readiness, `followUpDate` reminder sync/clear, reminder `403` & snooze `422`, JSON default/opt-in private notes, `HttpOnly` cookie lifecycle, Admin data minimization, upcoming-only interviews, and strict boolean validation)

### Demo Accounts (Shared Password: `InternTrack#2026`)
- `danyal` — Danyal Aqeel, Team Lead (`503823`, 6 applications across stages, checklists, reminders, private notes)
- `murshad` — Murshad Aziz (`508792`, 2 applications with tailored backend/cloud resume tags)
- `manahil` — Manahil Faran (`511190`, 2 applications with offer deadline reminders & private vault notes)
- `admin` — Career Placement Office (department-wide analytics & public board management; cannot read student `privateNotes`)

---

## 5. AI Assistance Disclosure

Generative AI tools were used in an assistive engineering capacity for component scaffolding, Supertest test drafting, and documentation formatting, in accordance with CS-344 guidelines. Every team member reviewed, executed, tested, and verified their owned module and understands the end-to-end system architecture.
