<?php
declare(strict_types=1);

require_once __DIR__ . '/bootstrap.php';

/** Returns the session's CSRF token, creating one on first use. */
function getCsrfToken(): string
{
    startSecureSession();

    $token = $_SESSION['csrf_token'] ?? null;
    if (!is_string($token) || $token === '') {
        return rotateCsrfToken();
    }
    return $token;
}

/** Replaces the CSRF token (call on login, registration and logout). */
function rotateCsrfToken(): string
{
    startSecureSession();

    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf_token'];
}

/** Constant-time comparison of a submitted token against the session token. */
function verifyCsrfToken(?string $token): bool
{
    $expected = $_SESSION['csrf_token'] ?? null;

    if (!is_string($expected) || $expected === '' || !is_string($token) || $token === '') {
        return false;
    }
    return hash_equals($expected, $token);
}

/** Ends the request with 403 unless a valid CSRF token accompanies it. */
function requireCsrf(): void
{
    startSecureSession();

    $submitted = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? ($_POST['_csrf'] ?? null);

    if (!is_string($submitted) || !verifyCsrfToken($submitted)) {
        jsonResponse(['error' => 'Invalid or missing CSRF token.'], 403);
    }
}
