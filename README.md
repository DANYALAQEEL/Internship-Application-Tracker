# InternTrack v4.0 — Internship Application & Placement Platform (MERN)

| | |
| :--- | :--- |
| **Course** | CS 344 — Web Engineering (Fall 2026) · Group Project (100 Marks) |
| **Approved Topic** | **Idea #11 — Internship Application Tracker** (*Full-Stack Group Product Extension*) |
| **Instructor & Class** | Dr. Khurram Shahzad · BESE-15B (NUST SEECS) |
| **Live Group Project (v4.0)** | **[https://interntrack-v4.onrender.com](https://interntrack-v4.onrender.com)** · Health: [`/api/health`](https://interntrack-v4.onrender.com/api/health) |
| **Repository & Release Tag** | [https://github.com/DANYALAQEEL/Internship-Application-Tracker](https://github.com/DANYALAQEEL/Internship-Application-Tracker) · Tag: `v4-group-project` |

**InternTrack v4.0** is a full-stack **MongoDB, Express 4, React 19, and Node.js (MERN)** web product built to solve the chaos of university internship hunting. Extending the individual semester stages (`assignment-1/` → `assignment-2/` → `assignment-3/`) into a unified team product in [`project/`](project/), v4.0 delivers a **7-stage Kanban pipeline with transition audit history**, **per-application document readiness checklists with resume callback analytics**, an **overdue/72h deadlines & reminders action center with snoozing**, **strict owner-only private notes shielded even from administrators**, and **formula-mitigated CSV, JSON, and printable PDF reports** — backed by **50 / 50 automated Supertest integration tests** and deployed live on **Render + MongoDB Atlas**.

---

## Team Members & Traceable Ownership

| Member | CMS ID | GitHub | Owned Module & Traceable Artifacts |
| :--- | :---: | :--- | :--- |
| **Danyal Aqeel** | `503823` | [`@DANYALAQEEL`](https://github.com/DANYALAQEEL) | **Lead Architect & Stage Pipeline:** `project/` workspace scaffold, 7-stage `Application` schema, `KanbanBoard.jsx`, `StageHistoryModal.jsx`, follow-up reminder sync, audit hardening, Render/Atlas deployment · [Issue #1](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/1), [Issue #2](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/2) · `api.test.js` (25) + `stages.test.js` (5) + `hardening-regressions.test.js` (11) |
| **Murshad Aziz** | `508792` | [`@murshadaziz`](https://github.com/murshadaziz) | **Document Readiness & Resume Analytics:** `/api/checklists/*` CRUD & 5-item template, `ChecklistModal.jsx`, live readiness `%`, `resumeVersion` callback conversion (`ResumeAnalyticsPanel.jsx`) · **[PR #7](https://github.com/DANYALAQEEL/Internship-Application-Tracker/pull/7)** · [Issue #3](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/3), [Issue #4](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/4) · `checklist.test.js` (5) |
| **Manahil Faran** | `511190` | [`@manahilfaran`](https://github.com/manahilfaran) | **Deadlines/Reminders, Private Notes Vault & Exports:** `/api/reminders/*` urgency & `+2d` snooze, `RemindersPage.jsx`, strict owner-only `privateNotes` + admin field minimization, `/api/exports/*` CSV/JSON/Print · **[PR #8](https://github.com/DANYALAQEEL/Internship-Application-Tracker/pull/8)** · [Issue #5](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/5), [Issue #6](https://github.com/DANYALAQEEL/Internship-Application-Tracker/issues/6) · `reminders-privacy-export.test.js` (4) |

---

## Semester Evolution & Preserved Stages

All four stages of Idea #11 remain intact and runnable in this repository:

| Stage | Directory | Stack & Key Milestones | Documentation | Live Deployment |
| :--- | :--- | :--- | :--- | :--- |
| **Group Project (v4.0)** | [`project/`](project/) | **MERN v4.0:** 7-stage Kanban & Audit Trail, Document Checklist & Resume Analytics, Deadlines/Reminders Center, Owner-Only Private Notes, Safe CSV/JSON/Print Exports, **50/50 tests** | [`project/README.md`](project/README.md) | **[interntrack-v4.onrender.com](https://interntrack-v4.onrender.com)** |
| **Assignment 3** | [`assignment-3/`](assignment-3/) | **MERN Baseline:** MongoDB Atlas, Express REST API, React 19 frosted-glass UI, Public Opportunities Board, Multi-Round Interviews, Admin RBAC (`25/25` tests) | [`assignment-3/README.md`](assignment-3/README.md) | [interntrack-a3.onrender.com](https://interntrack-a3.onrender.com) |
| **Assignment 2** | [`assignment-2/`](assignment-2/) | **PHP 8.5 + PDO SQLite:** Async `fetch()`, server-side validation, HTML output encoding, session auth, CSRF protection (`245/245` tests) | [`assignment-2/README.md`](assignment-2/README.md) | [interntrack-a2.onrender.com](https://interntrack-a2.onrender.com) |
| **Assignment 1** | [`assignment-1/`](assignment-1/) | **Client-Side Web App:** Semantic HTML5, responsive CSS Grid/Flexbox, vanilla ES6+ JavaScript, wireframes & WDLC design notes | [`assignment-1/README.md`](assignment-1/README.md) | [GitHub Pages](https://danyalaqeel.github.io/Internship-Application-Tracker/) |

### Group Members' Individual Assignments (A1–A3) & Collective Project Matrix

| Group Member & Assigned Idea | Stage | GitHub Repository | Live Deployed Link |
| :--- | :--- | :--- | :--- |
| **Danyal Aqeel** (`503823`)<br>Idea #11 — *Internship Application Tracker* | **Assignment 1** (HTML/CSS/JS) | [DANYALAQEEL/Internship-Application-Tracker (`assignment-1`)](https://github.com/DANYALAQEEL/Internship-Application-Tracker/tree/main/assignment-1) | [https://danyalaqeel.github.io/Internship-Application-Tracker/](https://danyalaqeel.github.io/Internship-Application-Tracker/) |
| **Danyal Aqeel** (`503823`) | **Assignment 2** (PHP 8.5 + SQLite) | [DANYALAQEEL/Internship-Application-Tracker (`assignment-2`)](https://github.com/DANYALAQEEL/Internship-Application-Tracker/tree/main/assignment-2) | [https://interntrack-a2.onrender.com](https://interntrack-a2.onrender.com) |
| **Danyal Aqeel** (`503823`) | **Assignment 3** (MERN) | [DANYALAQEEL/Internship-Application-Tracker (`assignment-3`)](https://github.com/DANYALAQEEL/Internship-Application-Tracker/tree/main/assignment-3) | [https://interntrack-a3.onrender.com](https://interntrack-a3.onrender.com) |
| **Murshad Aziz** (`508792`)<br>Idea #22 — *Student Club Equipment Lending* | **Assignment 1** (HTML/CSS/JS) | [murshadaziz/Student-Club-Equipment-Lending (`assignment-1`)](https://github.com/murshadaziz/Student-Club-Equipment-Lending/tree/assignment-1) | None *(Local static app)* |
| **Murshad Aziz** (`508792`) | **Assignment 2** (PHP + SQLite) | [murshadaziz/Student-Club-Equipment-Lending (`assignment-2`)](https://github.com/murshadaziz/Student-Club-Equipment-Lending/tree/assignment-2) | None *(Local PHP demo)* |
| **Murshad Aziz** (`508792`) | **Assignment 3** (MERN) | [murshadaziz/Student-Club-Equipment-Lending (`main`)](https://github.com/murshadaziz/Student-Club-Equipment-Lending/tree/main) | [https://student-club-equipment-lending.onrender.com/](https://student-club-equipment-lending.onrender.com/) |
| **Manahil Faran** (`511190`)<br>Idea #27 — *Restaurant Menu & Allergy Guide* | **Assignment 1** (HTML/CSS/JS) | [manahilfaran/Restaurant-Menu-And-Allergy-Guide](https://github.com/manahilfaran/Restaurant-Menu-And-Allergy-Guide) | [https://manahilfaran.github.io/Restaurant-Menu-And-Allergy-Guide/](https://manahilfaran.github.io/Restaurant-Menu-And-Allergy-Guide/) |
| **Manahil Faran** (`511190`) | **Assignment 2** (PHP 8.5 + SQLite) | [manahilfaran/Margalla-Table-Assignment-2](https://github.com/manahilfaran/Margalla-Table-Assignment-2) | None *(Local PHP demo)* |
| **Manahil Faran** (`511190`) | **Assignment 3** (MERN) | [manahilfaran/Margalla-Table-Assignment-3](https://github.com/manahilfaran/Margalla-Table-Assignment-3) | [https://margalla-table.onrender.com](https://margalla-table.onrender.com) |
| **All 3 Group Members** *(Danyal, Murshad & Manahil)*<br>Idea #11 Extension — *InternTrack v4.0* | **Collective Group Project** (MERN v4.0) | [DANYALAQEEL/Internship-Application-Tracker (`project/`, Tag `v4-group-project`)](https://github.com/DANYALAQEEL/Internship-Application-Tracker/tree/main/project) | **[https://interntrack-v4.onrender.com](https://interntrack-v4.onrender.com)** |

> *(Note: Render free-tier web services sleep after 15 minutes of inactivity; the first visit after an idle period may take ~45–50 seconds to wake up.)*

---

## Key Features in InternTrack v4.0 (`project/`)

1. **Public Placement Portal (`/`) & One-Click Opportunity Tracking:** Live anonymized MongoDB cohort metrics and a searchable Curated Internships Board (`SadaPay`, `Motive`, `Bazaar`, `Educative`, `10Pearls`, `NayaPay`) that students can copy into their `Wishlist` pipeline in one click (`409` duplicate protection, auto-seeded `0/5` checklist, and deadline reminder).
2. **7-Stage Pipeline (Table + Interactive Kanban Board) & Transition Audit Trail:** Seamless switching between Table and Kanban views across `Wishlist → Applied → Online Assessment → Under Review → Interview → Offered → Rejected`, backed by `PATCH /api/applications/:id/stage` and `GET /api/applications/:id/history` computing hours/days spent per stage.
3. **Document Readiness Checklist & Resume Callback Analytics:** Per-application checklist (*Tailored Resume, Cover Letter, Transcript, Portfolio, Referral* + custom `http/https` links), live `checklistSummary` readiness `%`, `resumeVersion` tags, and dashboard conversion charts comparing callback rates by resume version.
4. **Deadlines & Reminders Action Center (`/reminders`):** Auto-synchronized `followUpDate` reminders (`source: 'followUp'`) plus custom deadlines, server-side urgency classification (`overdue`, `due_today`, `due_soon`, `upcoming`, `completed`), live sidebar alert counter, and `+2d` snoozing.
5. **Owner-Only Private Notes & Multi-Format Exports (`/report`):** Strict owner-scoped `privateNotes` (`app.userId === req.user._id` + explicit field allow-list minimization on `/api/admin/overview` so even Admins never receive private notes), plus formula-injection-mitigated **CSV**, **JSON** (opt-in private notes), and **Print / Save as PDF**.

---

## Quick Preview (`project/docs/screenshots/`)

| Dashboard & Resume Analytics | 7-Stage Kanban Pipeline |
| :---: | :---: |
| ![Dashboard](project/docs/screenshots/group-dashboard.png) | ![Kanban](project/docs/screenshots/group-kanban.png) |

| Document Readiness Checklist | Deadlines & Reminders Action Center |
| :---: | :---: |
| ![Checklist](project/docs/screenshots/group-checklist-modal.png) | ![Reminders](project/docs/screenshots/group-reminders.png) |

| Stage Transition Audit Trail | Export & Report View (CSV / JSON / Print) |
| :---: | :---: |
| ![Stage History](project/docs/screenshots/group-stage-history.png) | ![Report](project/docs/screenshots/group-export-report.png) |

---

## Quickstart — Run InternTrack v4.0 Locally (`:5050`)

**Prerequisites:** Node.js 20+ and MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI).

```bash
# 1. Build the React 19 production bundle
cd project/client
npm ci
npm run build

# 2. Configure, seed, test (50/50), and start the Express server
cd ../server
npm ci
cp .env.example .env      # set a 32+ char JWT_SECRET & ENABLE_DEMO_LOGIN=true for local demo
npm run seed:reset        # WARNING: wipes existing collections; run only on a disposable local/demo DB
npm test                  # runs 5 test files / 9 suites / 50 integration tests
npm start                 # serves API + React app on http://127.0.0.1:5050
```

> **Safety & Demo Note:** `npm run seed:reset` resets collections and must only be executed against a disposable local or demonstration database — never against real user data. Public demo accounts (`ENABLE_DEMO_LOGIN=true`) contain synthetic records strictly for academic evaluation.

### Demo Accounts (Local & Live Demo Password: `InternTrack#2026`)
- **`danyal`** — Danyal Aqeel (`student`, 6 applications across stages, checklists, reminders & private notes)
- **`murshad`** — Murshad Aziz (`student`, 2 applications with backend/cloud resume tags)
- **`manahil`** — Manahil Faran (`student`, 2 applications with offer deadlines & private vault notes)
- **`admin`** — Career Placement Office (`admin`, minimized cohort overview & public board publishing)

See [`project/README.md`](project/README.md) for the full REST API reference, schema documentation, and security details.

---

## AI Assistance Disclosure & Attribution

Generative AI tools (Antigravity and ChatGPT Pro / Claude for code and report auditing) were used in a supportive engineering capacity in accordance with CS-344 course guidelines. All code, security controls, database schemas, 50 automated integration tests, and live deployments were reviewed, executed, and verified by the team. No secrets or private credentials are stored in this repository.
