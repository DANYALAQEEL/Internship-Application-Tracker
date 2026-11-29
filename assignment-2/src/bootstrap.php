<?php
declare(strict_types=1);

/**
 * Shared helpers: output encoding, session hardening, JSON I/O.
 */

/** HTML-encode any value for safe output inside HTML text or attributes. */
function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** True when the request arrived over HTTPS (directly or via a TLS-terminating proxy). */
function isHttpsRequest(): bool
{
    $https = strtolower((string) ($_SERVER['HTTPS'] ?? ''));
    if ($https !== '' && $https !== 'off') {
        return true;
    }
    if ((int) ($_SERVER['SERVER_PORT'] ?? 0) === 443) {
        return true;
    }
    $forwarded = strtolower(trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''))[0]));
    return $forwarded === 'https';
}

/**
 * Starts the session with hardened cookie settings. Safe to call repeatedly.
 *
 * @param string|null $customSavePath Optional session directory (tests, persistent volumes).
 *                                    Falls back to the INTERNTRACK_SESSION_PATH env var.
 */
function startSecureSession(?string $customSavePath = null): void
{
    if (session_status() !== PHP_SESSION_NONE) {
        return;
    }

    $savePath = $customSavePath ?? (getenv('INTERNTRACK_SESSION_PATH') ?: null);
    if ($savePath !== null && $savePath !== '') {
        if (!is_dir($savePath)) {
            @mkdir($savePath, 0700, true);
        }
        session_save_path($savePath);
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');

    session_name('INTERNTRACKSESSID');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'secure'   => isHttpsRequest(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);

    session_start();
}

/** Sends a JSON response and terminates the script. */
function jsonResponse(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');

    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
    exit;
}

/**
 * Reads and decodes the JSON request body. Returns [] for an empty body.
 * Malformed JSON, or JSON that is not an object/array, ends the request with 400.
 */
function readJsonBody(): array
{
    $maxBytes = 1024 * 1024;
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);

    if ($raw === false) {
        jsonResponse(['error' => 'Unable to read request body.'], 400);
    }
    if (strlen($raw) > $maxBytes) {
        jsonResponse(['error' => 'Request body is too large.'], 413);
    }
    if (trim($raw) === '') {
        return [];
    }

    try {
        $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        jsonResponse(['error' => 'Malformed JSON request body.'], 400);
    }

    if (!is_array($decoded)) {
        jsonResponse(['error' => 'JSON request body must be an object.'], 400);
    }

    return $decoded;
}
