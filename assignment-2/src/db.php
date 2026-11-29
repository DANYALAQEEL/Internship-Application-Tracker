<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';
require_once dirname(__DIR__) . '/sql/seed.php';

/**
 * Location of the SQLite file.
 * INTERNTRACK_DB_PATH wins (tests, persistent volume mount); otherwise storage/interntrack.sqlite.
 */
function getDbPath(): string
{
    $fromEnv = getenv('INTERNTRACK_DB_PATH');
    if (is_string($fromEnv) && $fromEnv !== '') {
        return $fromEnv;
    }
    return dirname(__DIR__) . '/storage/interntrack.sqlite';
}

/**
 * Opens the database, creating the schema and sample data on first use.
 *
 * Any failure is logged server-side and re-thrown as a generic exception
 * so filesystem paths and SQL details never reach HTTP clients.
 *
 * @throws RuntimeException
 */
function getPdo(?string $dbPath = null): PDO
{
    $path = $dbPath ?? getDbPath();

    try {
        $directory = dirname($path);
        if ($path !== ':memory:' && !is_dir($directory)) {
            if (!@mkdir($directory, 0775, true) && !is_dir($directory)) {
                throw new RuntimeException('Cannot create database directory.');
            }
        }

        $pdo = new PDO('sqlite:' . $path, null, null, [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);

        $pdo->exec('PRAGMA busy_timeout = 5000;');
        $pdo->exec('PRAGMA foreign_keys = ON;');

        initializeDatabase($pdo);

        return $pdo;
    } catch (Throwable $e) {
        error_log('[InternTrack] Database error: ' . $e->getMessage());
        throw new RuntimeException('Database is unavailable.');
    }
}

/** Creates the schema when missing and seeds a brand-new database. */
function initializeDatabase(PDO $pdo): void
{
    $tableExists = static function () use ($pdo): bool {
        return (bool) $pdo->query(
            "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'users'"
        )->fetchColumn();
    };

    if ($tableExists()) {
        return;
    }

    $schemaFile = dirname(__DIR__) . '/sql/schema.sql';
    $schema = file_get_contents($schemaFile);
    if ($schema === false) {
        throw new RuntimeException('Schema file is missing.');
    }

    $pdo->exec($schema);
    $pdo->exec('PRAGMA foreign_keys = ON;');

    // seedDatabase() re-checks the user count inside an IMMEDIATE transaction,
    // so two simultaneous first requests cannot both seed.
    seedDatabase($pdo);
}

// ---------------------------------------------------------------------------
// User lookup + session-based authentication helpers
// ---------------------------------------------------------------------------

/** @return array<string,mixed>|null */
function fetchUserById(PDO $pdo, int $id): ?array
{
    $stmt = $pdo->prepare(
        'SELECT id, username, display_name, email, role, created_at FROM users WHERE id = ?'
    );
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    return $row === false ? null : $row;
}

/** Shapes a user row for JSON output (never includes the password hash). */
function formatUserForApi(array $row): array
{
    return [
        'id'          => (int) $row['id'],
        'username'    => (string) $row['username'],
        'displayName' => (string) $row['display_name'],
        'email'       => (string) $row['email'],
        'role'        => (string) $row['role'],
    ];
}

/** Returns the logged-in user's row, or null (and clears stale session ids). */
function getAuthenticatedUser(PDO $pdo): ?array
{
    startSecureSession();

    $userId = $_SESSION['user_id'] ?? null;
    if (!is_int($userId) || $userId < 1) {
        return null;
    }

    $user = fetchUserById($pdo, $userId);
    if ($user === null) {
        unset($_SESSION['user_id']);
    }
    return $user;
}

/** Like getAuthenticatedUser() but ends the request with 401 JSON when logged out. */
function requireAuthenticatedUser(PDO $pdo): array
{
    $user = getAuthenticatedUser($pdo);
    if ($user === null) {
        jsonResponse(['error' => 'Authentication required.'], 401);
    }
    return $user;
}
