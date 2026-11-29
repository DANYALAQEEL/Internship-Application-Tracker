-- ============================================================================
-- InternTrack — Assignment 2 schema (SQLite via PDO)
-- Safe to execute repeatedly: every statement is IF NOT EXISTS.
-- ============================================================================
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT    NOT NULL UNIQUE
                  CHECK (length(username) BETWEEN 3 AND 30
                         AND username NOT GLOB '*[^a-z0-9_]*'),
    display_name  TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL DEFAULT 'student',
    created_at    TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS applications (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company          TEXT    NOT NULL,
    position         TEXT    NOT NULL,
    location         TEXT    NOT NULL,
    application_date TEXT    NOT NULL,            -- ISO YYYY-MM-DD
    status           TEXT    NOT NULL
                     CHECK (status IN ('Applied', 'Under Review', 'Interview', 'Offered', 'Rejected')),
    job_url          TEXT    NOT NULL DEFAULT '',
    notes            TEXT    NOT NULL DEFAULT '',
    created_at       TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       TEXT    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_applications_user_status
    ON applications (user_id, status);
