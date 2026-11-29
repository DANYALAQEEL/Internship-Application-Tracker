<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/db.php';
require_once dirname(__DIR__) . '/src/csrf.php';
require_once dirname(__DIR__) . '/src/validation.php';

/** Converts a DB row to the camelCase shape used by the Assignment 1 client. */
function normalizeApplication(array $row): array
{
    return [
        'id'              => (int) $row['id'],
        'company'         => (string) $row['company'],
        'position'        => (string) $row['position'],
        'location'        => (string) $row['location'],
        'applicationDate' => (string) $row['application_date'],
        'status'          => (string) $row['status'],
        'jobUrl'          => (string) $row['job_url'],
        'notes'           => (string) $row['notes'],
        'createdAt'       => (string) $row['created_at'],
        'updatedAt'       => (string) $row['updated_at'],
    ];
}

/** Dashboard counters across ALL of the user's records (never filtered). */
function computeStats(PDO $pdo, int $userId): array
{
    $stmt = $pdo->prepare(
        "SELECT COUNT(*)                                          AS total,
                COALESCE(SUM(status = 'Under Review'), 0)          AS under_review,
                COALESCE(SUM(status = 'Interview'), 0)             AS interview,
                COALESCE(SUM(status = 'Offered'), 0)               AS offered,
                COALESCE(SUM(status = 'Rejected'), 0)              AS rejected
           FROM applications WHERE user_id = ?"
    );
    $stmt->execute([$userId]);
    $row = $stmt->fetch();

    return [
        'total'       => (int) $row['total'],
        'underReview' => (int) $row['under_review'],
        'interview'   => (int) $row['interview'],
        'offered'     => (int) $row['offered'],
        'rejected'    => (int) $row['rejected'],
    ];
}

/** Reads and validates the target id from ?id= or the JSON body. Ends with 400 if bad. */
function resolveTargetId(array $body): int
{
    $raw = $_GET['id'] ?? ($body['id'] ?? null);

    if ($raw === null || is_array($raw) || is_bool($raw) || is_float($raw)) {
        jsonResponse(['error' => 'A valid positive integer id is required.'], 400);
    }

    $id = filter_var($raw, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        jsonResponse(['error' => 'A valid positive integer id is required.'], 400);
    }
    return $id;
}

/**
 * Loads the target row and enforces ownership: 404 if missing, 403 if someone else's.
 *
 * @return array<string,mixed>
 */
function loadOwnedApplication(PDO $pdo, int $id, int $userId, string $forbiddenMessage): array
{
    $stmt = $pdo->prepare('SELECT * FROM applications WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();

    if ($row === false) {
        jsonResponse(['error' => 'Application not found.'], 404);
    }
    if ((int) $row['user_id'] !== $userId) {
        jsonResponse(['error' => $forbiddenMessage], 403);
    }
    return $row;
}

function fetchApplicationById(PDO $pdo, int $id, int $userId): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM applications WHERE id = ? AND user_id = ?');
    $stmt->execute([$id, $userId]);
    $row = $stmt->fetch();

    return $row === false ? null : normalizeApplication($row);
}

try {
    startSecureSession();

    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

    if (!in_array($method, ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        header('Allow: GET, POST, PUT, PATCH, DELETE');
        jsonResponse(['error' => 'Method not allowed.'], 405);
    }

    $pdo    = getPdo();
    $user   = requireAuthenticatedUser($pdo);      // 401 when logged out
    $userId = (int) $user['id'];

    if ($method !== 'GET') {
        requireCsrf();                              // 403 on missing/invalid token
    }

    // ------------------------------------------------------------------ GET
    if ($method === 'GET') {
        $where  = ['user_id = ?'];
        $params = [$userId];

        // Search (company OR position), case-insensitive, wildcards escaped.
        $q = $_GET['q'] ?? '';
        if (!is_string($q)) {
            jsonResponse(['error' => 'Invalid search query.'], 400);
        }
        $q = mb_substr(trim($q), 0, 100);
        if ($q !== '') {
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
            $where[]  = "(company LIKE ? ESCAPE '\\' OR position LIKE ? ESCAPE '\\')";
            $params[] = $like;
            $params[] = $like;
        }

        // Status filter (allow-list).
        $status = $_GET['status'] ?? 'All';
        if (!is_string($status) || ($status !== 'All' && !in_array($status, APPLICATION_STATUSES, true))) {
            jsonResponse(['error' => 'Invalid status filter.'], 400);
        }
        if ($status !== 'All') {
            $where[]  = 'status = ?';
            $params[] = $status;
        }

        // Sort (strict allow-list; never interpolated from input).
        $sort = $_GET['sort'] ?? 'newest';
        if (!is_string($sort)) {
            jsonResponse(['error' => 'Invalid sort option.'], 400);
        }
        $orderBy = match ($sort) {
            'newest'      => 'application_date DESC, id DESC',
            'oldest'      => 'application_date ASC, id ASC',
            'company_asc' => 'company COLLATE NOCASE ASC, id ASC',
            'id_asc'      => 'id ASC',
            default       => null,
        };
        if ($orderBy === null) {
            jsonResponse(['error' => 'Invalid sort option.'], 400);
        }

        $stmt = $pdo->prepare(
            'SELECT * FROM applications WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $orderBy
        );
        $stmt->execute($params);
        $applications = array_map('normalizeApplication', $stmt->fetchAll());

        $stats = computeStats($pdo, $userId);

        jsonResponse([
            'applications' => $applications,
            'stats'        => $stats,
            'totalCount'   => $stats['total'],
        ]);
    }

    // ----------------------------------------------------------------- POST
    if ($method === 'POST') {
        $result = validateApplicationInput(readJsonBody());
        if (!$result['isValid']) {
            jsonResponse(['error' => 'Validation failed.', 'errors' => $result['errors']], 422);
        }
        $d = $result['data'];

        $pdo->prepare(
            'INSERT INTO applications
                (user_id, company, position, location, application_date, status, job_url, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )->execute([
            $userId, $d['company'], $d['position'], $d['location'],
            $d['applicationDate'], $d['status'], $d['jobUrl'], $d['notes'],
        ]);

        $newId = (int) $pdo->lastInsertId();

        jsonResponse([
            'message'     => 'Application added successfully.',
            'application' => fetchApplicationById($pdo, $newId, $userId),
            'stats'       => computeStats($pdo, $userId),
        ], 201);
    }

    // ------------------------------------------------------------ PUT/PATCH
    if ($method === 'PUT' || $method === 'PATCH') {
        $body = readJsonBody();
        $id   = resolveTargetId($body);

        $existing = loadOwnedApplication(
            $pdo, $id, $userId, 'You do not have permission to modify this application.'
        );

        $input = $body;
        if ($method === 'PATCH') {
            // PATCH may send only the changed fields; fill the rest from the stored row.
            $current = normalizeApplication($existing);
            foreach (['company', 'position', 'location', 'applicationDate', 'status', 'jobUrl', 'notes'] as $key) {
                if (!array_key_exists($key, $input)) {
                    $input[$key] = $current[$key];
                }
            }
        }

        $result = validateApplicationInput($input);
        if (!$result['isValid']) {
            jsonResponse(['error' => 'Validation failed.', 'errors' => $result['errors']], 422);
        }
        $d = $result['data'];

        $update = $pdo->prepare(
            'UPDATE applications
                SET company = ?, position = ?, location = ?, application_date = ?,
                    status = ?, job_url = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND user_id = ?'
        );
        $update->execute([
            $d['company'], $d['position'], $d['location'], $d['applicationDate'],
            $d['status'], $d['jobUrl'], $d['notes'], $id, $userId,
        ]);

        if ($update->rowCount() === 0) {
            jsonResponse(['error' => 'Application not found.'], 404);
        }

        jsonResponse([
            'message'     => 'Application updated successfully.',
            'application' => fetchApplicationById($pdo, $id, $userId),
            'stats'       => computeStats($pdo, $userId),
        ]);
    }

    // --------------------------------------------------------------- DELETE
    $body = readJsonBody();
    $id   = resolveTargetId($body);

    loadOwnedApplication(
        $pdo, $id, $userId, 'You do not have permission to delete this application.'
    );

    $delete = $pdo->prepare('DELETE FROM applications WHERE id = ? AND user_id = ?');
    $delete->execute([$id, $userId]);

    if ($delete->rowCount() === 0) {
        jsonResponse(['error' => 'Application not found.'], 404);
    }

    jsonResponse([
        'message'   => 'Application deleted successfully.',
        'deletedId' => $id,
        'stats'     => computeStats($pdo, $userId),
    ]);
} catch (Throwable $e) {
    error_log('[InternTrack] applications.php: ' . $e->getMessage());
    jsonResponse(['error' => 'Internal server error.'], 500);
}
