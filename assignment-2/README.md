# Internship Application Tracker — Assignment 2

| | |
| :--- | :--- |
| **Course** | CS 344 — Web Engineering · Assignment 2: PHP and Fetch Application |
| **Assigned idea** | #11 — Internship Application Tracker |
| **Individual rule / topic** | Idea #11 — Internship Application Tracker |
| **Author** | DANYAL AQEEL |
| **Roll Number** | 503823 |
| **GitHub repository** | [https://github.com/DANYALAQEEL/Internship-Application-Tracker](https://github.com/DANYALAQEEL/Internship-Application-Tracker) |
| **Assignment 1 live URL** | [https://danyalaqeel.github.io/Internship-Application-Tracker/](https://danyalaqeel.github.io/Internship-Application-Tracker/) |
| **Assignment 2 live URL** | [https://interntrack-a2.onrender.com](https://interntrack-a2.onrender.com) |

A server-backed version of the Assignment 1 tracker: PHP 8.5 with PDO and SQLite stores each student's applications, a JSON API serves them, and the browser talks to it with `fetch` and `async/await`.

---

## Table of Contents

1. [What Changed from Assignment 1](#1-what-changed-from-assignment-1)
2. [Project Structure](#2-project-structure)
3. [Database Schema and Seeding](#3-database-schema-and-seeding)
4. [JSON API Reference](#4-json-api-reference)
5. [Security and Protections](#5-security-and-protections)
6. [Local Setup and Run Steps](#6-local-setup-and-run-steps)
7. [Deployment on Render](#7-deployment-on-render)
8. [Automated and Browser Verification](#8-automated-and-browser-verification)
9. [Screenshots](#9-screenshots)
10. [AI Assistance Disclosure](#10-ai-assistance-disclosure)
11. [References and Attributions](#11-references-and-attributions)

---

## 1. What Changed from Assignment 1

| Area | Assignment 1 | Assignment 2 |
| :--- | :--- | :--- |
| Data storage | In-memory JavaScript array; lost on refresh | **SQLite database via PDO**; data persists between visits |
| Server | None (static files) | **PHP 8.5** with a JSON API: `api/auth.php` and `api/applications.php` |
| Client ↔ server | Not applicable | **Fetch + `async/await`** with loading, success, empty and error UI states |
| Validation | Browser only | **Server-side validation** on every write (client checks remain for usability) |
| Output safety | DOM text insertion | **HTML output encoding** with `e()` in `report.php` and `index.php` |
| Accounts | None | Login, registration, demo accounts, **session-based ownership** of every record |
| Request forgery | Not applicable | **CSRF protection** on all state-changing requests |
| Status changes | Edit dialog only | **Inline `PATCH` status updates** from the list |
| Delete | Browser `confirm()` | **Custom `<dialog>`** confirmation |
| Browser storage | None | `localStorage` for **UI preferences only** (`{theme, sort}`) |
| Appearance | Light only | **Light and Dark theme** |
| Reporting | None | Printable server-rendered **`report.php`** |

---

## 2. Project Structure

```text
assignment-2/
├── index.php              # Application page (server-rendered shell, CSP with nonce)
├── report.php             # Printable report for the signed-in student
├── router.php             # Routing/security rules for php -S (ignores .htaccess)
├── api/
│   ├── auth.php           # Session/auth JSON endpoint
│   └── applications.php   # Applications CRUD JSON endpoint
├── css/style.css
├── js/app.js
├── src/                   # bootstrap, db, csrf, validation (not web-accessible)
├── sql/
│   ├── schema.sql
│   └── seed.php
├── storage/               # SQLite file and sessions (not web-accessible)
├── tests/                 # run_tests.php (not web-accessible)
├── docs/screenshots/      # Screenshots referenced in §9
├── Dockerfile
├── .dockerignore
└── README.md
```

---

## 3. Database Schema and Seeding

The schema is in [`sql/schema.sql`](sql/schema.sql). It uses `IF NOT EXISTS`, so it is safe to run repeatedly. The database file and schema are created automatically on first use by `getPdo()`.

**`users`**

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `username` | TEXT NOT NULL UNIQUE | `CHECK`: 3–30 characters, only `a-z`, `0-9`, `_` |
| `display_name` | TEXT NOT NULL | |
| `email` | TEXT NOT NULL UNIQUE | |
| `password_hash` | TEXT NOT NULL | Output of `password_hash()` |
| `role` | TEXT NOT NULL DEFAULT `'student'` | |
| `created_at` | TEXT NOT NULL | Defaults to `CURRENT_TIMESTAMP` |

**`applications`**

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `user_id` | INTEGER NOT NULL | `REFERENCES users(id) ON DELETE CASCADE` |
| `company`, `position`, `location` | TEXT NOT NULL | |
| `application_date` | TEXT NOT NULL | ISO `YYYY-MM-DD` |
| `status` | TEXT NOT NULL | `CHECK` in `Applied`, `Under Review`, `Interview`, `Offered`, `Rejected` |
| `job_url`, `notes` | TEXT NOT NULL DEFAULT `''` | |
| `created_at`, `updated_at` | TEXT NOT NULL | Default `CURRENT_TIMESTAMP` |

An index on `(user_id, status)` supports the per-user status queries.

### Demo accounts

Seeding (`sql/seed.php`) creates two accounts that share the password **`InternTrack#2026`**:

| Username | Display name | Applications |
| :--- | :--- | :--- |
| `danyal` | Danyal Aqeel | 6 (the Assignment 1 sample records) |
| `ayesha` | Ayesha Tariq | 2 distinct records (used to test cross-user isolation) |

```bash
php sql/seed.php            # seed only if the users table is empty
php sql/seed.php --reset    # wipe users and applications, then re-seed
```

Seeding runs inside one `BEGIN IMMEDIATE` transaction, so two simultaneous first requests cannot seed twice. `sql/seed.php` refuses to run over HTTP (returns 403).

---

## 4. JSON API Reference

All responses are JSON. State-changing requests must send the CSRF token in the `X-CSRF-Token` header.

### `api/auth.php`

| Method | Action | Purpose | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `?action=me` (default) | Current session state and a CSRF token | 200 | 400 unknown action |
| `POST` | `login` | Sign in with username or email + password | 200 | 400, 401, 403 (CSRF) |
| `POST` | `register` | Create a student account and sign in | 201 | 400, 403 (CSRF), 409 (duplicate), 422 |
| `POST` | `demo` | Sign in as `danyal` or `ayesha` only | 200 | 403, 404 |
| `POST` | `logout` | Clear the session and rotate the token | 200 | 403 (CSRF) |

For `POST`, the action is sent in the JSON body (`{"action": "login", ...}`).

### `api/applications.php` (authentication required)

| Method | Purpose | Success | Errors |
| :--- | :--- | :--- | :--- |
| `GET` | List the user's applications plus stats. Query: `q` (company/position search, max 100 chars), `status` (`All` or one status), `sort` (`newest`, `oldest`, `company_asc`, `id_asc`) | 200 | 400, 401 |
| `POST` | Create an application | 201 | 401, 403 (CSRF), 422 |
| `PUT` | Replace all fields of an application (`id` via `?id=` or JSON body) | 200 | 400, 401, 403, 404, 422 |
| `PATCH` | Update only the fields sent (used for inline status changes) | 200 | 400, 401, 403, 404, 422 |
| `DELETE` | Delete an application | 200 | 400, 401, 403, 404 |

Dashboard `stats` always cover all of the user's records and are never affected by search or filter.

### Status codes used

| Code | Meaning in this app |
| :--- | :--- |
| 200 | Request succeeded |
| 201 | Application or account created |
| 400 | Malformed request, bad `id`, bad filter/sort, missing credentials |
| 401 | Not signed in, or invalid credentials |
| 403 | Missing/invalid CSRF token, forbidden demo account, or the record belongs to another user |
| 404 | Application not found |
| 405 | HTTP method not allowed |
| 409 | Username or email already registered |
| 422 | Validation failed (field-level `errors` returned) |

---

## 5. Security and Protections

- **Prepared statements** for every query, with `PDO::ATTR_EMULATE_PREPARES => false`. The `ORDER BY` clause comes from a strict allow-list, never from user input, and `LIKE` wildcards in searches are escaped.
- **Passwords** stored with `password_hash()` and checked with `password_verify()`; hashes are re-hashed when `password_needs_rehash()` says so. A dummy hash is computed for unknown usernames to reduce timing differences.
- **Sessions:** `session_regenerate_id(true)` on login, demo login and logout; cookies are `HttpOnly` and `SameSite=Lax`.
- **CSRF:** state-changing requests need the `X-CSRF-Token` header, verified with `hash_equals`. The token is rotated on login and logout.
- **Server-side validation** of all application and registration input (422 with per-field messages).
- **Ownership checks:** every record read, update and delete is scoped to the session user. Other users' records return `403`; missing records return `404`.
- **Output encoding:** `htmlspecialchars` through the `e()` helper for dynamic values in `report.php` and `index.php`.
- **Content Security Policy:** `index.php` sends a per-request nonce (`script-src 'self' 'nonce-…'`); `report.php` sends a restrictive CSP of its own (`default-src 'none'`).
- **Path protection:** `router.php` blocks traversal, dotfiles and the `src/`, `sql/`, `storage/`, `tests/` and `docs/` directories when running under `php -S`; `storage/.htaccess` does the same for Apache.
- **Generic errors:** exceptions are logged server-side; clients only see generic messages.
- **`localStorage` boundary:** only the non-sensitive UI preferences `{theme, sort}` are stored in the browser. Credentials, tokens and application data are never stored there.

---

## 6. Local Setup and Run Steps

**Requirements:** PHP 8.5 with `pdo_sqlite` and `mbstring`. No Composer or npm packages.

```bash
cd assignment-2
php sql/seed.php                              # optional: the database also auto-creates on first request
php -S 127.0.0.1:8080 -t . router.php
```

Open <http://127.0.0.1:8080/> and sign in with `danyal` or `ayesha` (password `InternTrack#2026`), use the demo buttons, or register a new account.

To start over with fresh sample data: `php sql/seed.php --reset`.

**Optional environment variables**

| Variable | Purpose | Default |
| :--- | :--- | :--- |
| `INTERNTRACK_DB_PATH` | Location of the SQLite file | `storage/interntrack.sqlite` |
| `INTERNTRACK_SESSION_PATH` | Custom directory for session files | PHP's default `session.save_path` |
| `PORT` | Port used by the Docker `CMD` | `8080` |

---

## 7. Deployment on Render

Assignment 2 is deployed as a **Render Free Web Service** built from the [`Dockerfile`](Dockerfile).

| Render setting | Value |
| :--- | :--- |
| Service type | Web Service |
| Language | Docker |
| Root Directory | `assignment-2` |
| Instance Type | Free |

The container runs `php -S 0.0.0.0:${PORT:-8080} -t /app /app/router.php`, so `router.php` applies the path protections described in [§5](#5-security-and-protections).

**Database on Render Free**

- No persistent disk is attached on Render's free tier, so the SQLite file `/app/storage/interntrack.sqlite` lives on the container's own filesystem.
- On every cold start, restart or redeploy the database is recreated automatically and the demo accounts (`danyal`, `ayesha`) and their sample applications are seeded again (see [§3](#3-database-schema-and-seeding)). Any data added while the container was running is not kept across those events.
- For this reason `INTERNTRACK_DB_PATH` is **left unset** on Render Free.
- `INTERNTRACK_DB_PATH` and `INTERNTRACK_SESSION_PATH` remain supported (see [§6](#6-local-setup-and-run-steps)) for deployments that have a persistent volume mounted, for example `INTERNTRACK_DB_PATH=/data/interntrack.sqlite` and `INTERNTRACK_SESSION_PATH=/data/sessions` with a volume at `/data`.

**Keeping the service awake**

Render's free tier spins a service down after about 15 minutes of inactivity, which delays the next request. To avoid that delay during evaluation, an **UptimeRobot** monitor sends an HTTP request to `https://interntrack-a2.onrender.com/` every **5 minutes**.

Live URL: [https://interntrack-a2.onrender.com](https://interntrack-a2.onrender.com)

---

## 8. Automated and Browser Verification

**Automated tests**

```bash
cd assignment-2
php tests/run_tests.php
```

Result on PHP 8.5.13: **245 / 245 passing.** The suite covers invalid and missing input, CSRF enforcement, login and registration, search/filter/sort, create/update/delete, cross-user `403` ownership isolation, `404` for invalid IDs, and XSS output escaping.

**Browser verification:** the running application was checked in Chromium at **320 px, 375 px, 768 px, 1024 px and 1440 px**. Other browsers were not tested.

---

## 9. Screenshots

Stored in [`docs/screenshots/`](docs/screenshots/).

| View | File | Description |
| :--- | :--- | :--- |
| Sign-in screen | [`auth-login.png`](docs/screenshots/auth-login.png) | Login/registration and demo account entry |
| Desktop 1440 px, light | [`desktop-1440-light.png`](docs/screenshots/desktop-1440-light.png) | Dashboard and applications list, light theme |
| Desktop 1440 px, dark | [`desktop-1440-dark.png`](docs/screenshots/desktop-1440-dark.png) | Same view, dark theme |
| Tablet 768 px | [`tablet-768.png`](docs/screenshots/tablet-768.png) | Tablet layout |
| Mobile 375 px | [`mobile-375.png`](docs/screenshots/mobile-375.png) | Mobile layout |
| Add dialog | [`dialog-add.png`](docs/screenshots/dialog-add.png) | Add application dialog |
| Printable report | [`report-view.png`](docs/screenshots/report-view.png) | Output of `report.php` |

---

## 10. AI Assistance Disclosure

Generative AI assistance was used in a supportive capacity, in line with course guidelines:

- **Architectural review:** discussing the structure of the PHP/SQLite/Fetch design, API shape, and security measures (ownership checks, CSRF, validation).
- **CSS troubleshooting:** help diagnosing responsive layout and theming issues.
- **Code and test drafting:** drafts of parts of the PHP code and the automated test suite, which were then reviewed, run and corrected.

All AI-produced output was read, tested and verified by the author before inclusion (automated tests plus manual checks in Chromium).

**Student declaration:** the author (DANYAL AQEEL) understands the architecture, security measures and code in this repository, and is prepared to explain, defend and modify any part of it.

---

## 11. References and Attributions

- Requirements: *CS 344 Web Engineering — Assignments 1–3, Fall 2026*, idea #11.
- Built with PHP 8.5 and its bundled PDO SQLite driver. No third-party PHP packages, JavaScript libraries or CSS frameworks are used.
- Company names in the sample data are illustrative only; no affiliation or real application data is implied.
