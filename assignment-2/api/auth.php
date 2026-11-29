<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/src/bootstrap.php';
require_once dirname(__DIR__) . '/src/db.php';
require_once dirname(__DIR__) . '/src/csrf.php';
require_once dirname(__DIR__) . '/src/validation.php';

const DEMO_USERNAMES = ['danyal', 'ayesha'];

/** Logs a user in: new session id, session user, fresh CSRF token. */
function establishLogin(int $userId): string
{
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;
    return rotateCsrfToken();
}

/** Standard "logged in" payload. */
function authPayload(array $userRow, string $csrfToken): array
{
    return [
        'authenticated' => true,
        'user'          => formatUserForApi($userRow),
        'csrfToken'     => $csrfToken,
    ];
}

try {
    startSecureSession();

    $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

    // ----------------------------------------------------------------- GET
    if ($method === 'GET') {
        $action = $_GET['action'] ?? 'me';
        if ($action !== 'me') {
            jsonResponse(['error' => 'Unknown action.'], 400);
        }

        $pdo  = getPdo();
        $user = getAuthenticatedUser($pdo);

        jsonResponse([
            'authenticated' => $user !== null,
            'user'          => $user !== null ? formatUserForApi($user) : null,
            'csrfToken'     => getCsrfToken(),
        ]);
    }

    // ---------------------------------------------------------------- POST
    if ($method === 'POST') {
        $body   = readJsonBody();
        $action = $body['action'] ?? null;

        requireCsrf();

        if (!is_string($action)) {
            jsonResponse(['error' => 'Missing or invalid action.'], 400);
        }

        $pdo = getPdo();

        switch ($action) {
            // ------------------------------------------------------- login
            case 'login':
                $identifier = $body['identifier'] ?? '';
                $password   = $body['password'] ?? '';

                if (!is_string($identifier) || !is_string($password)
                    || trim($identifier) === '' || $password === '') {
                    jsonResponse(['error' => 'Username/email and password are required.'], 400);
                }

                $identifier = mb_strtolower(trim($identifier));
                $stmt = $pdo->prepare(
                    'SELECT id, username, display_name, email, role, password_hash
                       FROM users WHERE username = ? OR email = ? LIMIT 1'
                );
                $stmt->execute([$identifier, $identifier]);
                $row = $stmt->fetch();

                if ($row === false) {
                    // Spend comparable time so response timing doesn't reveal valid usernames.
                    password_hash($password, PASSWORD_DEFAULT);
                    jsonResponse(['error' => 'Invalid username/email or password.'], 401);
                }
                if (!password_verify($password, (string) $row['password_hash'])) {
                    jsonResponse(['error' => 'Invalid username/email or password.'], 401);
                }

                if (password_needs_rehash((string) $row['password_hash'], PASSWORD_DEFAULT)) {
                    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')
                        ->execute([password_hash($password, PASSWORD_DEFAULT), (int) $row['id']]);
                }

                $token = establishLogin((int) $row['id']);
                jsonResponse(authPayload($row, $token));

            // ---------------------------------------------------- register
            case 'register':
                $result = validateRegistrationInput($body);
                if (!$result['isValid']) {
                    jsonResponse(['error' => 'Validation failed.', 'errors' => $result['errors']], 422);
                }
                $data = $result['data'];

                $duplicates = [];
                $check = $pdo->prepare('SELECT 1 FROM users WHERE username = ?');
                $check->execute([$data['username']]);
                if ($check->fetchColumn()) {
                    $duplicates['username'] = 'That username is already taken.';
                }
                $check = $pdo->prepare('SELECT 1 FROM users WHERE email = ?');
                $check->execute([$data['email']]);
                if ($check->fetchColumn()) {
                    $duplicates['email'] = 'An account with that email already exists.';
                }
                if ($duplicates !== []) {
                    jsonResponse(['error' => 'Account already exists.', 'errors' => $duplicates], 409);
                }

                try {
                    $pdo->prepare(
                        'INSERT INTO users (username, display_name, email, password_hash, role)
                         VALUES (?, ?, ?, ?, ?)'
                    )->execute([
                        $data['username'],
                        $data['displayName'],
                        $data['email'],
                        password_hash($data['password'], PASSWORD_DEFAULT),
                        'student',
                    ]);
                } catch (PDOException $e) {
                    // Lost a race with a concurrent registration (UNIQUE constraint).
                    if (str_contains($e->getMessage(), 'UNIQUE')) {
                        jsonResponse(['error' => 'Account already exists.'], 409);
                    }
                    throw $e;
                }

                $userId = (int) $pdo->lastInsertId();
                $token  = establishLogin($userId);
                $user   = fetchUserById($pdo, $userId);

                jsonResponse(authPayload($user, $token), 201);

            // ------------------------------------------------------- demo
            case 'demo':
                $username = $body['username'] ?? '';
                if (!is_string($username) || !in_array($username, DEMO_USERNAMES, true)) {
                    jsonResponse(['error' => 'Only the demo accounts can be used here.'], 403);
                }

                $stmt = $pdo->prepare('SELECT id FROM users WHERE username = ?');
                $stmt->execute([$username]);
                $userId = $stmt->fetchColumn();
                if ($userId === false) {
                    jsonResponse(['error' => 'Demo account not found.'], 404);
                }

                $token = establishLogin((int) $userId);
                jsonResponse(authPayload(fetchUserById($pdo, (int) $userId), $token));

            // ----------------------------------------------------- logout
            case 'logout':
                $_SESSION = [];
                session_regenerate_id(true);
                $token = rotateCsrfToken();

                jsonResponse([
                    'authenticated' => false,
                    'user'          => null,
                    'csrfToken'     => $token,
                ]);

            default:
                jsonResponse(['error' => 'Unknown action.'], 400);
        }
    }

    // ------------------------------------------------------ anything else
    header('Allow: GET, POST');
    jsonResponse(['error' => 'Method not allowed.'], 405);
} catch (Throwable $e) {
    error_log('[InternTrack] auth.php: ' . $e->getMessage());
    jsonResponse(['error' => 'Internal server error.'], 500);
}
