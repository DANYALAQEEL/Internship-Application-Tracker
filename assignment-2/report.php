<?php
declare(strict_types=1);

/**
 * Printable application report for the logged-in student.
 * Server-rendered HTML: every dynamic value goes through e().
 */

require_once __DIR__ . '/src/bootstrap.php';
require_once __DIR__ . '/src/db.php';

const REPORT_STATUS_ORDER = ['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'];

function sendHtmlHeaders(int $status): void
{
    http_response_code($status);
    header('Content-Type: text/html; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; "
        . "base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
}

function renderPageStart(string $title): void
{
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
        '<title>', e($title), '</title>',
        '<style>
          body{font-family:system-ui,Arial,sans-serif;margin:0;padding:2rem;color:#1e293b;background:#f8fafc}
          main{max-width:60rem;margin:0 auto}
          h1{margin:0 0 .25rem} .muted{color:#64748b;margin:0 0 1.5rem}
          .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.75rem;margin-bottom:1.5rem}
          .card{background:#fff;border:1px solid #e2e8f0;border-radius:.5rem;padding:.75rem 1rem}
          .card b{display:block;font-size:1.6rem} .card span{color:#64748b;font-size:.85rem}
          table{width:100%;border-collapse:collapse;background:#fff;margin-bottom:1.5rem}
          th,td{border:1px solid #e2e8f0;padding:.5rem .6rem;text-align:left;vertical-align:top;font-size:.9rem}
          th{background:#f1f5f9} caption{text-align:left;font-weight:600;padding:.5rem 0}
          .notes{max-width:22rem;overflow-wrap:anywhere}
          @media print{body{background:#fff;padding:0}}
        </style></head><body><main>';
}

function renderPageEnd(): void
{
    echo '</main></body></html>';
}

try {
    startSecureSession();

    if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'GET') {
        header('Allow: GET');
        sendHtmlHeaders(405);
        renderPageStart('Method not allowed');
        echo '<h1>Method not allowed</h1>';
        renderPageEnd();
        exit;
    }

    $pdo  = getPdo();
    $user = getAuthenticatedUser($pdo);

    if ($user === null) {
        sendHtmlHeaders(401);
        renderPageStart('Sign in required');
        echo '<h1>Sign in required</h1><p>Please sign in to view your application report.</p>';
        renderPageEnd();
        exit;
    }

    $userId = (int) $user['id'];

    // Per-status counts (only the user id is bound; no other input).
    $stmt = $pdo->prepare('SELECT status, COUNT(*) AS n FROM applications WHERE user_id = ? GROUP BY status');
    $stmt->execute([$userId]);
    $counts = array_fill_keys(REPORT_STATUS_ORDER, 0);
    foreach ($stmt->fetchAll() as $row) {
        $counts[(string) $row['status']] = (int) $row['n'];
    }
    $total = array_sum($counts);

    $percent = static fn(int $part): string =>
        $total === 0 ? '0%' : number_format($part / $total * 100, 1) . '%';

    $stmt = $pdo->prepare(
        'SELECT company, position, location, application_date, status, job_url, notes
           FROM applications WHERE user_id = ?
          ORDER BY application_date DESC, id DESC'
    );
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    $beyondApplied = $total - $counts['Applied'];
    $generated = (new DateTimeImmutable('now', new DateTimeZone('Asia/Karachi')))->format('Y-m-d H:i');

    sendHtmlHeaders(200);
    renderPageStart('Application Report — ' . $user['display_name']);

    echo '<h1>Application Report</h1>';
    echo '<p class="muted">Prepared for ', e($user['display_name']),
        ' (@', e($user['username']), ') &middot; generated ', e($generated), ' PKT</p>';

    echo '<div class="cards">',
        '<div class="card"><b>', e($total), '</b><span>Total applications</span></div>',
        '<div class="card"><b>', e($counts['Interview'] + $counts['Offered']), '</b><span>Reached interview or offer</span></div>',
        '<div class="card"><b>', e($percent($counts['Interview'] + $counts['Offered'])), '</b><span>Interview rate</span></div>',
        '<div class="card"><b>', e($percent($beyondApplied)), '</b><span>Response rate</span></div>',
        '</div>';

    echo '<table><caption>Applications by status</caption>',
        '<thead><tr><th scope="col">Status</th><th scope="col">Count</th><th scope="col">Share</th></tr></thead><tbody>';
    foreach (REPORT_STATUS_ORDER as $status) {
        echo '<tr><td>', e($status), '</td><td>', e($counts[$status]), '</td><td>',
            e($percent($counts[$status])), '</td></tr>';
    }
    echo '</tbody></table>';

    echo '<table><caption>All applications</caption><thead><tr>',
        '<th scope="col">Company</th><th scope="col">Position</th><th scope="col">Location</th>',
        '<th scope="col">Applied</th><th scope="col">Status</th><th scope="col">Notes</th>',
        '</tr></thead><tbody>';

    if ($rows === []) {
        echo '<tr><td colspan="6">No applications recorded yet.</td></tr>';
    }
    foreach ($rows as $row) {
        echo '<tr><td>', e($row['company']), '</td><td>', e($row['position']), '</td><td>',
            e($row['location']), '</td><td>', e($row['application_date']), '</td><td>',
            e($row['status']), '</td><td class="notes">', e($row['notes']), '</td></tr>';
    }
    echo '</tbody></table>';

    renderPageEnd();
} catch (Throwable $e) {
    error_log('[InternTrack] report.php: ' . $e->getMessage());
    if (!headers_sent()) {
        sendHtmlHeaders(500);
    }
    echo '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Error</title></head>',
        '<body><h1>Something went wrong</h1><p>The report could not be generated.</p></body></html>';
}
