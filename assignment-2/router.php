<?php
declare(strict_types=1);

/**
 * Router for PHP's built-in web server (php -S), which ignores .htaccess.
 *
 *   Local:   php -S 127.0.0.1:8080 -t assignment-2 assignment-2/router.php
 *   Docker / Render: php -S 0.0.0.0:${PORT:-8080} -t /app /app/router.php
 *
 * Returning false tells the built-in server to serve/execute the requested file.
 */

function denyForbidden(): never
{
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    exit('403 Forbidden');
}

function denyNotFound(): never
{
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    exit('404 Not Found');
}

$rawPath = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$path    = rawurldecode($rawPath);

// Reject NUL bytes, backslashes and any ".." traversal segment.
if (str_contains($path, "\0") || str_contains($path, '\\') || str_contains($path, '..')) {
    denyForbidden();
}

// Normalise duplicate slashes so "//src/db.php" cannot dodge the checks below.
$path = '/' . ltrim((string) preg_replace('#/+#', '/', $path), '/');

// Block hidden dotfiles/directories at any depth (.htaccess, .env, .gitkeep, .git/...).
foreach (explode('/', $path) as $segment) {
    if ($segment !== '' && $segment[0] === '.') {
        denyForbidden();
    }
}

// Block protected directories (with or without a trailing slash).
foreach (['/src', '/sql', '/storage', '/tests', '/docs'] as $dir) {
    if ($path === $dir || str_starts_with($path, $dir . '/')) {
        denyForbidden();
    }
}

// Block meta/build files (case-insensitive).
if (in_array(strtolower($path), ['/dockerfile', '/router.php', '/readme.md'], true)) {
    denyForbidden();
}

// The front page.
if ($path === '/') {
    require __DIR__ . '/index.php';
    return true;
}

// Existing file inside this directory: let the built-in server handle it.
$base   = realpath(__DIR__);
$target = realpath(__DIR__ . $path);

if ($base !== false && $target !== false && is_file($target)
    && str_starts_with($target, $base . DIRECTORY_SEPARATOR)) {
    return false;
}

denyNotFound();
