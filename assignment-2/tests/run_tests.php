<?php
declare(strict_types=1);

/**
 * InternTrack automated tests.   Usage:  php tests/run_tests.php
 *
 * 1. Unit tests   - validation rules, schema, seeding, CSRF helpers
 * 2. HTTP tests   - boots `php -S` against a throw-away SQLite file and drives
 *                   the real JSON endpoints (auth, CRUD, CSRF, ownership, XSS)
 *
 * Needs no external packages. Exit code: 0 = all passed, 1 = failures.
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Forbidden');
}

$root = dirname(__DIR__);
$tmpDir = sys_get_temp_dir() . '/interntrack_tests_' . bin2hex(random_bytes(4));
mkdir($tmpDir, 0700, true);

// Everything below uses a disposable database + session directory.
putenv('INTERNTRACK_DB_PATH=' . $tmpDir . '/unit.sqlite');
putenv('INTERNTRACK_SESSION_PATH=' . $tmpDir . '/sessions');
ini_set('error_log', $tmpDir . '/php-error.log');   // keep expected error_log() lines out of the console

require_once $root . '/src/bootstrap.php';
require_once $root . '/src/db.php';
require_once $root . '/src/csrf.php';
require_once $root . '/src/validation.php';

// ---------------------------------------------------------------------------
// Tiny test harness
// ---------------------------------------------------------------------------
$passed = 0;
$failed = 0;
$failures = [];

function out(string $text): void
{
    fwrite(STDOUT, $text);
}

function section(string $title): void
{
    out("\n== {$title}\n");
}

function check(string $name, bool $condition, string $detail = ''): void
{
    global $passed, $failed, $failures;
    if ($condition) {
        $passed++;
        out("  [PASS] {$name}\n");
    } else {
        $failed++;
        $failures[] = $name;
        out("  [FAIL] {$name}" . ($detail !== '' ? "  -> {$detail}" : '') . "\n");
    }
}

function same(string $name, mixed $actual, mixed $expected): void
{
    check(
        $name,
        $actual === $expected,
        'expected ' . json_encode($expected) . ', got ' . json_encode($actual)
    );
}

function rrmdir(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    foreach (scandir($dir) ?: [] as $item) {
        if ($item === '.' || $item === '..') {
            continue;
        }
        $path = $dir . '/' . $item;
        is_dir($path) && !is_link($path) ? rrmdir($path) : @unlink($path);
    }
    @rmdir($dir);
}

$karachi = new DateTimeZone('Asia/Karachi');
$today = new DateTimeImmutable('today', $karachi);
$fixedToday = new DateTimeImmutable('2026-11-29', $karachi);

/** A fully valid payload; individual tests override single keys. */
function validPayload(array $override = []): array
{
    return array_merge([
        'company'         => 'Systems Limited',
        'position'        => 'Software Engineering Intern',
        'location'        => 'Islamabad (Hybrid)',
        'applicationDate' => '2026-11-01',
        'status'          => 'Interview',
        'jobUrl'          => 'https://systemsltd.com/careers',
        'notes'           => 'First round on Tuesday.',
    ], $override);
}

function errorFor(array $override, string $field, ?DateTimeImmutable $today = null): ?string
{
    return validateApplicationInput(validPayload($override), $today)['errors'][$field] ?? null;
}

// ===========================================================================
// 1. VALIDATION UNIT TESTS
// ===========================================================================
section('Validation: application input');

$ok = validateApplicationInput(validPayload(), $fixedToday);
check('valid payload passes', $ok['isValid'] === true && $ok['errors'] === []);

$trimmed = validateApplicationInput(validPayload(['company' => "  Arbisoft \t "]), $fixedToday);
same('company is trimmed', $trimmed['data']['company'], 'Arbisoft');

same('company required', errorFor(['company' => ''], 'company'), 'Company name is required.');
same('company whitespace-only is empty', errorFor(['company' => "   "], 'company'), 'Company name is required.');
same('company 1 char too short', errorFor(['company' => 'A'], 'company'), 'Company name must be between 2 and 50 characters.');
same('company 2 chars ok', errorFor(['company' => 'AB'], 'company'), null);
same('company 50 chars ok', errorFor(['company' => str_repeat('a', 50)], 'company'), null);
same('company 51 chars rejected', errorFor(['company' => str_repeat('a', 51)], 'company'), 'Company name must be between 2 and 50 characters.');
same('company uses character count, not bytes', errorFor(['company' => str_repeat('é', 50)], 'company'), null);
same('company array rejected', errorFor(['company' => ['x']], 'company'), 'Invalid value.');

same('position required', errorFor(['position' => ''], 'position'), 'Job position is required.');
same('position too long', errorFor(['position' => str_repeat('p', 51)], 'position'), 'Job position must be between 2 and 50 characters.');

same('location required', errorFor(['location' => ''], 'location'), 'Location is required.');
same('location 51 chars rejected', errorFor(['location' => str_repeat('l', 51)], 'location'), 'Location cannot exceed 50 characters.');
same('location 1 char allowed', errorFor(['location' => 'X'], 'location'), null);

same('date required', errorFor(['applicationDate' => ''], 'applicationDate', $fixedToday), 'Application date is required.');
same('date wrong format', errorFor(['applicationDate' => '01/11/2026'], 'applicationDate', $fixedToday), 'Date must be formatted as YYYY-MM-DD.');
same('date with trailing text', errorFor(['applicationDate' => '2026-11-01x'], 'applicationDate', $fixedToday), 'Date must be formatted as YYYY-MM-DD.');
same('date Feb 30 rejected', errorFor(['applicationDate' => '2026-02-30'], 'applicationDate', $fixedToday), 'Please enter a valid calendar date.');
same('date month 13 rejected', errorFor(['applicationDate' => '2026-13-01'], 'applicationDate', $fixedToday), 'Please enter a valid calendar date.');
same('Feb 29 2028 (leap) accepted', errorFor(['applicationDate' => '2028-02-29'], 'applicationDate', new DateTimeImmutable('2028-03-01', $karachi)), null);
same('Feb 29 2027 (non-leap) rejected', errorFor(['applicationDate' => '2027-02-29'], 'applicationDate', $fixedToday), 'Please enter a valid calendar date.');
same('today + 30 days accepted', errorFor(['applicationDate' => '2026-12-29'], 'applicationDate', $fixedToday), null);
same('today + 31 days rejected', errorFor(['applicationDate' => '2026-12-30'], 'applicationDate', $fixedToday), 'Application date cannot be more than 30 days in the future.');
same('past date accepted', errorFor(['applicationDate' => '2020-01-01'], 'applicationDate', $fixedToday), null);

same('status required', errorFor(['status' => ''], 'status'), 'Please select a valid status option.');
same('status unknown rejected', errorFor(['status' => 'Hired'], 'status'), 'Please select a valid status option.');
same('status is case-sensitive', errorFor(['status' => 'applied'], 'status'), 'Please select a valid status option.');
foreach (['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'] as $s) {
    same("status '{$s}' accepted", errorFor(['status' => $s], 'status'), null);
}

$urlMessage = 'Please enter a valid website URL (e.g. https://example.com).';
same('url optional (empty)', errorFor(['jobUrl' => ''], 'jobUrl'), null);
same('url https accepted', errorFor(['jobUrl' => 'https://example.com/a?b=c'], 'jobUrl'), null);
same('url http accepted', errorFor(['jobUrl' => 'http://example.com'], 'jobUrl'), null);
same('url javascript: rejected', errorFor(['jobUrl' => 'javascript:alert(1)'], 'jobUrl'), $urlMessage);
same('url ftp rejected', errorFor(['jobUrl' => 'ftp://example.com/file'], 'jobUrl'), $urlMessage);
same('url data: rejected', errorFor(['jobUrl' => 'data:text/html,<script>1</script>'], 'jobUrl'), $urlMessage);
same('url without scheme rejected', errorFor(['jobUrl' => 'example.com'], 'jobUrl'), $urlMessage);
same('url with spaces rejected', errorFor(['jobUrl' => 'https://exa mple.com'], 'jobUrl'), $urlMessage);

same('notes optional', errorFor(['notes' => ''], 'notes'), null);
same('notes 300 chars accepted', errorFor(['notes' => str_repeat('n', 300)], 'notes'), null);
same('notes 301 chars rejected', errorFor(['notes' => str_repeat('n', 301)], 'notes'), 'Notes cannot exceed 300 characters.');

$empty = validateApplicationInput([], $fixedToday);
check('empty payload reports every required field', count($empty['errors']) === 5
    && isset($empty['errors']['company'], $empty['errors']['position'], $empty['errors']['location'],
        $empty['errors']['applicationDate'], $empty['errors']['status']));

section('Validation: registration input');

$reg = validateRegistrationInput([
    'username' => 'New_User9', 'displayName' => 'New User',
    'email' => 'New.User@Example.com', 'password' => 'longenough1',
]);
check('valid registration passes', $reg['isValid'] === true);
same('username normalised to lowercase', $reg['data']['username'], 'new_user9');
same('email normalised to lowercase', $reg['data']['email'], 'new.user@example.com');

$regBase = ['username' => 'abc', 'displayName' => 'Ab', 'email' => 'a@b.co', 'password' => '12345678'];
check('minimum-length values pass', validateRegistrationInput($regBase)['isValid'] === true);
check('username 2 chars rejected', isset(validateRegistrationInput(['username' => 'ab'] + $regBase)['errors']['username']));
check('username 31 chars rejected', isset(validateRegistrationInput(['username' => str_repeat('a', 31)] + $regBase)['errors']['username']));
check('username with hyphen rejected', isset(validateRegistrationInput(['username' => 'bad-name'] + $regBase)['errors']['username']));
check('username with space rejected', isset(validateRegistrationInput(['username' => 'bad name'] + $regBase)['errors']['username']));
check('displayName 1 char rejected', isset(validateRegistrationInput(['displayName' => 'A'] + $regBase)['errors']['displayName']));
check('displayName 61 chars rejected', isset(validateRegistrationInput(['displayName' => str_repeat('d', 61)] + $regBase)['errors']['displayName']));
check('invalid email rejected', isset(validateRegistrationInput(['email' => 'not-an-email'] + $regBase)['errors']['email']));
check('password 7 chars rejected', isset(validateRegistrationInput(['password' => '1234567'] + $regBase)['errors']['password']));
check('password 73 bytes rejected', isset(validateRegistrationInput(['password' => str_repeat('p', 73)] + $regBase)['errors']['password']));
check('empty registration reports 4 errors', count(validateRegistrationInput([])['errors']) === 4);

section('Output encoding helper');
same('e() escapes tags and quotes', e('<script>"x"&\'y\'</script>'), '&lt;script&gt;&quot;x&quot;&amp;&#039;y&#039;&lt;/script&gt;');
same('e() handles null', e(null), '');
same('e() survives invalid UTF-8', e("bad\xC3\x28"), "bad\u{FFFD}(");

// ===========================================================================
// 2. DATABASE / SEED UNIT TESTS
// ===========================================================================
section('Database: schema and seed');

$pdo = getPdo();
same('getDbPath honours INTERNTRACK_DB_PATH', getDbPath(), $tmpDir . '/unit.sqlite');
same('foreign_keys pragma is ON', (int) $pdo->query('PRAGMA foreign_keys')->fetchColumn(), 1);
same('two users seeded on first connect', (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(), 2);
same('eight applications seeded', (int) $pdo->query('SELECT COUNT(*) FROM applications')->fetchColumn(), 8);

$danyal = $pdo->query("SELECT * FROM users WHERE username = 'danyal'")->fetch();
$ayesha = $pdo->query("SELECT * FROM users WHERE username = 'ayesha'")->fetch();
same('danyal display name', $danyal['display_name'], 'Danyal Aqeel');
same('ayesha email', $ayesha['email'], 'ayesha@seecs.edu.pk');
check('demo password verifies', password_verify('InternTrack#2026', $danyal['password_hash']));
check('password is stored hashed', $danyal['password_hash'] !== 'InternTrack#2026');

$stmt = $pdo->prepare('SELECT * FROM applications WHERE user_id = ? ORDER BY id');
$stmt->execute([$danyal['id']]);
$danyalApps = $stmt->fetchAll();
same('danyal owns 6 applications', count($danyalApps), 6);
same('first record is Systems Limited', $danyalApps[0]['company'], 'Systems Limited');
same('Systems Limited status', $danyalApps[0]['status'], 'Interview');
same('Contour Software notes preserved', $danyalApps[3]['notes'], 'Offer letter received via email. 8-week duration, stipend PKRs confirmed.');
same('Afiniti date', $danyalApps[5]['application_date'], '2026-11-08');
same('danyal ids start at 1', (int) $danyalApps[0]['id'], 1);

$stmt->execute([$ayesha['id']]);
same('ayesha companies', array_column($stmt->fetchAll(), 'company'), ['Jazz', 'Careem']);

seedDatabase($pdo);
same('seedDatabase is idempotent', (int) $pdo->query('SELECT COUNT(*) FROM applications')->fetchColumn(), 8);

$pdo->prepare('INSERT INTO applications (user_id, company, position, location, application_date, status)
               VALUES (?, ?, ?, ?, ?, ?)')->execute([$danyal['id'], 'Temp', 'Temp', 'Temp', '2026-11-01', 'Applied']);
seedDatabase($pdo, true);
same('forceReset restores exactly 8 applications', (int) $pdo->query('SELECT COUNT(*) FROM applications')->fetchColumn(), 8);
same('forceReset restarts ids at 1', (int) $pdo->query("SELECT MIN(id) FROM applications")->fetchColumn(), 1);

$threw = false;
try {
    $pdo->prepare('INSERT INTO applications (user_id, company, position, location, application_date, status)
                   VALUES (1, ?, ?, ?, ?, ?)')->execute(['X', 'Y', 'Z', '2026-11-01', 'Hired']);
} catch (PDOException) {
    $threw = true;
}
check('status CHECK constraint rejects unknown status', $threw);

$threw = false;
try {
    $pdo->prepare('INSERT INTO applications (user_id, company, position, location, application_date, status)
                   VALUES (9999, ?, ?, ?, ?, ?)')->execute(['X', 'Y', 'Z', '2026-11-01', 'Applied']);
} catch (PDOException) {
    $threw = true;
}
check('foreign key rejects unknown user_id', $threw);

$threw = false;
try {
    $pdo->prepare('INSERT INTO users (username, display_name, email, password_hash) VALUES (?, ?, ?, ?)')
        ->execute(['Bad-Name', 'Bad', 'bad@example.com', 'x']);
} catch (PDOException) {
    $threw = true;
}
check('username CHECK rejects uppercase/hyphen', $threw);

$threw = false;
try {
    $pdo->prepare('INSERT INTO users (username, display_name, email, password_hash) VALUES (?, ?, ?, ?)')
        ->execute(['danyal', 'Dup', 'dup@example.com', 'x']);
} catch (PDOException) {
    $threw = true;
}
check('duplicate username rejected', $threw);

$pdo->exec("DELETE FROM users WHERE username = 'ayesha'");
same('deleting a user cascades to their applications', (int) $pdo->query('SELECT COUNT(*) FROM applications')->fetchColumn(), 6);
unset($pdo);

$threwGeneric = false;
$leaksPath = true;
$badPath = $tmpDir . '/missing-dir/nested';
file_put_contents($tmpDir . '/blocker', 'x');           // a file where a directory is needed
try {
    getPdo($tmpDir . '/blocker/db.sqlite');
} catch (RuntimeException $e) {
    $threwGeneric = true;
    $leaksPath = str_contains($e->getMessage(), $tmpDir);
}
check('unusable DB path raises a generic exception', $threwGeneric);
check('exception message does not leak filesystem paths', $threwGeneric && !$leaksPath);

// ===========================================================================
// 3. CSRF UNIT TESTS
// ===========================================================================
section('CSRF helpers');

startSecureSession($tmpDir . '/sessions');
check('session started', session_status() === PHP_SESSION_ACTIVE);
$t1 = getCsrfToken();
same('token is 64 hex chars', (bool) preg_match('/^[0-9a-f]{64}$/', $t1), true);
same('token is stable within a session', getCsrfToken(), $t1);
check('correct token verifies', verifyCsrfToken($t1));
check('wrong token fails', !verifyCsrfToken(str_repeat('0', 64)));
check('null token fails', !verifyCsrfToken(null));
check('empty token fails', !verifyCsrfToken(''));
$t2 = rotateCsrfToken();
check('rotation changes the token', $t2 !== $t1);
check('old token no longer verifies after rotation', !verifyCsrfToken($t1));
check('new token verifies', verifyCsrfToken($t2));
session_write_close();

// ===========================================================================
// 4. CLI SEED SCRIPT
// ===========================================================================
section('seed.php command line');

/**
 * Runs sql/seed.php in a child PHP process WITHOUT a shell, so it behaves the
 * same on Windows, Linux and macOS. The database path is passed through the
 * child's environment ($env of proc_open) instead of POSIX "VAR=value cmd".
 *
 * @param  list<string> $args extra CLI arguments, e.g. ['--reset']
 * @return array{0:int,1:string} [exit code, combined stdout+stderr]
 */
function runSeedCli(string $root, string $dbPath, array $args = []): array
{
    $command = array_merge([PHP_BINARY, $root . '/sql/seed.php'], $args);
    $env = array_merge(getenv(), ['INTERNTRACK_DB_PATH' => $dbPath]);

    $process = proc_open(
        $command,
        [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
        $pipes,
        $root,
        $env
    );
    if (!is_resource($process)) {
        return [-1, 'proc_open failed'];
    }

    fclose($pipes[0]);
    $stdout = (string) stream_get_contents($pipes[1]);
    $stderr = (string) stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);

    return [proc_close($process), $stdout . $stderr];
}

$cliDb = $tmpDir . '/cli.sqlite';

[$code, $output] = runSeedCli($root, $cliDb);
same('seed.php exits 0 from CLI', $code, 0);
check('seed.php reports 2 users and 8 applications', str_contains($output, '2 users, 8 applications'), $output);

[$code2, $output2] = runSeedCli($root, $cliDb, ['--reset']);
same('seed.php --reset exits 0', $code2, 0);
check('seed.php --reset mentions reset', str_contains($output2, '[reset]'), $output2);


// ===========================================================================
// 5. HTTP INTEGRATION TESTS (php -S)
// ===========================================================================
section('HTTP integration: starting built-in server');

$probe = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
$port = $probe !== false ? (int) parse_url('tcp://' . stream_socket_get_name($probe, false), PHP_URL_PORT) : 8765;
if ($probe !== false) {
    fclose($probe);
}

$httpDb = $tmpDir . '/http.sqlite';
$serverEnv = array_merge(getenv(), [
    'INTERNTRACK_DB_PATH'      => $httpDb,
    'INTERNTRACK_SESSION_PATH' => $tmpDir . '/http_sessions',
]);
$serverProc = proc_open(
    [PHP_BINARY, '-S', "127.0.0.1:{$port}", '-t', $root],
    [0 => ['pipe', 'r'], 1 => ['file', $tmpDir . '/server.log', 'a'], 2 => ['file', $tmpDir . '/server.err', 'a']],
    $pipes,
    $root,
    $serverEnv
);

$serverUp = false;
for ($i = 0; $i < 50 && is_resource($serverProc); $i++) {
    $sock = @fsockopen('127.0.0.1', $port, $e1, $e2, 0.2);
    if ($sock !== false) {
        fclose($sock);
        $serverUp = true;
        break;
    }
    usleep(100000);
}
check('built-in server started', $serverUp);

/** One simulated browser: keeps its own cookies and CSRF token. */
final class Client
{
    /** @var array<string,string> */
    public array $cookies = [];
    public string $csrf = '';
    /** @var list<string> */
    public array $lastHeaders = [];

    public function __construct(private int $port)
    {
    }

    /** @return array{0:int,1:mixed,2:string} [status, decoded JSON|null, raw body] */
    public function request(string $method, string $path, ?array $json = null, ?string $csrf = null, bool $sendCsrf = true): array
    {
        $headers = ['Accept: application/json'];
        if ($this->cookies !== []) {
            $pairs = [];
            foreach ($this->cookies as $k => $v) {
                $pairs[] = "{$k}={$v}";
            }
            $headers[] = 'Cookie: ' . implode('; ', $pairs);
        }
        $token = $csrf ?? $this->csrf;
        if ($sendCsrf && $token !== '') {
            $headers[] = 'X-CSRF-Token: ' . $token;
        }
        $content = '';
        if ($json !== null) {
            $content = json_encode($json, JSON_THROW_ON_ERROR);
            $headers[] = 'Content-Type: application/json';
        }

        $context = stream_context_create(['http' => [
            'method'        => $method,
            'header'        => implode("\r\n", $headers),
            'content'       => $content,
            'ignore_errors' => true,
            'timeout'       => 15,
        ]]);

        $raw = @file_get_contents("http://127.0.0.1:{$this->port}{$path}", false, $context);
        $raw = $raw === false ? '' : $raw;
        $responseHeaders = $http_response_header ?? [];
        $this->lastHeaders = $responseHeaders;

        $status = 0;
        if (isset($responseHeaders[0]) && preg_match('#HTTP/\S+\s+(\d{3})#', $responseHeaders[0], $m)) {
            $status = (int) $m[1];
        }
        foreach ($responseHeaders as $header) {
            if (stripos($header, 'Set-Cookie:') === 0) {
                $cookie = trim(substr($header, 11));
                [$pair] = explode(';', $cookie, 2);
                [$name, $value] = array_pad(explode('=', $pair, 2), 2, '');
                $this->cookies[$name] = $value;
            }
        }

        $decoded = json_decode($raw, true);
        if (is_array($decoded) && isset($decoded['csrfToken']) && is_string($decoded['csrfToken'])) {
            $this->csrf = $decoded['csrfToken'];
        }
        return [$status, $decoded, $raw];
    }

    public function header(string $name): ?string
    {
        foreach ($this->lastHeaders as $h) {
            if (stripos($h, $name . ':') === 0) {
                return trim(substr($h, strlen($name) + 1));
            }
        }
        return null;
    }

    public function setCookieHeader(): ?string
    {
        return $this->header('Set-Cookie');
    }
}

if ($serverUp) {
    $A = '/api/auth.php';
    $P = '/api/applications.php';

    // --------------------------------------------------------------- guests
    section('HTTP: unauthenticated access');
    $guest = new Client($port);

    [$st, $js] = $guest->request('GET', $A);
    same('GET auth.php as guest -> 200', $st, 200);
    same('guest is not authenticated', $js['authenticated'] ?? null, false);
    check('guest user is null', is_array($js) && array_key_exists('user', $js) && $js['user'] === null);
    check('guest receives a CSRF token', is_string($js['csrfToken'] ?? null) && strlen($js['csrfToken']) === 64);

    $cookieHeader = $guest->setCookieHeader() ?? '';
    check('session cookie is HttpOnly', stripos($cookieHeader, 'HttpOnly') !== false, $cookieHeader);
    check('session cookie is SameSite=Lax', stripos($cookieHeader, 'SameSite=Lax') !== false, $cookieHeader);
    same('auth.php sends nosniff', $guest->header('X-Content-Type-Options'), 'nosniff');
    same('auth.php sends no-store', $guest->header('Cache-Control'), 'no-store');

    [$st, $js] = $guest->request('GET', $P);
    same('GET applications as guest -> 401', $st, 401);
    same('401 error message', $js['error'] ?? null, 'Authentication required.');
    [$st] = $guest->request('POST', $P, validPayload());
    same('POST applications as guest -> 401', $st, 401);
    [$st] = $guest->request('DELETE', $P . '?id=1');
    same('DELETE applications as guest -> 401', $st, 401);

    [$st, , $raw] = $guest->request('GET', '/report.php');
    same('report.php as guest -> 401', $st, 401);
    check('guest report leaks no data', !str_contains($raw, 'Systems Limited'));

    [$st] = $guest->request('GET', '/sql/seed.php');
    same('seed.php over HTTP is forbidden', $st, 403);

    // ----------------------------------------------------------------- CSRF
    section('HTTP: CSRF protection');
    $c = new Client($port);
    $c->request('GET', $A);
    [$st, $js] = $c->request('POST', $A, ['action' => 'demo', 'username' => 'danyal'], null, false);
    same('login without CSRF header -> 403', $st, 403);
    same('CSRF error message', $js['error'] ?? null, 'Invalid or missing CSRF token.');
    [$st] = $c->request('POST', $A, ['action' => 'demo', 'username' => 'danyal'], str_repeat('a', 64));
    same('login with wrong CSRF token -> 403', $st, 403);

    // ---------------------------------------------------------------- login
    section('HTTP: login flows');
    $c = new Client($port);
    $c->request('GET', $A);
    $sidBefore = $c->cookies['INTERNTRACKSESSID'] ?? '';
    $csrfBefore = $c->csrf;

    [$st, $js] = $c->request('POST', $A, ['action' => 'login', 'identifier' => 'danyal', 'password' => 'wrong-password']);
    same('wrong password -> 401', $st, 401);
    [$st] = $c->request('POST', $A, ['action' => 'login', 'identifier' => 'nobody', 'password' => 'whatever123']);
    same('unknown user -> 401', $st, 401);
    [$st] = $c->request('POST', $A, ['action' => 'login', 'identifier' => '', 'password' => '']);
    same('empty credentials -> 400', $st, 400);
    [$st] = $c->request('POST', $A, ['action' => 'explode']);
    same('unknown action -> 400', $st, 400);
    [$st] = $c->request('GET', $A . '?action=nope');
    same('GET with unknown action -> 400', $st, 400);

    [$st, $js] = $c->request('POST', $A, ['action' => 'login', 'identifier' => 'DANYAL@seecs.edu.pk', 'password' => 'InternTrack#2026']);
    same('login by email (case-insensitive) -> 200', $st, 200);
    same('login authenticated flag', $js['authenticated'] ?? null, true);
    same('login returns username', $js['user']['username'] ?? null, 'danyal');
    same('login returns displayName', $js['user']['displayName'] ?? null, 'Danyal Aqeel');
    check('login response never contains the password hash', !str_contains(json_encode($js), 'password'));
    check('session id regenerated on login', ($c->cookies['INTERNTRACKSESSID'] ?? '') !== $sidBefore);
    check('CSRF token rotated on login', $c->csrf !== $csrfBefore && $c->csrf !== '');

    [$st, $js] = $c->request('GET', $A);
    same('GET me after login shows authenticated', $js['authenticated'] ?? null, true);

    [$st, $js] = $c->request('POST', $A, ['action' => 'demo', 'username' => 'mallory']);
    same('demo login for non-demo username -> 403', $st, 403);

    [$st] = $c->request('PUT', $A, ['action' => 'login']);
    same('PUT on auth.php -> 405', $st, 405);
    same('405 includes Allow header', $c->header('Allow'), 'GET, POST');

    // Malformed JSON
    $ctx = stream_context_create(['http' => [
        'method' => 'POST', 'ignore_errors' => true,
        'header' => "Content-Type: application/json\r\nX-CSRF-Token: {$c->csrf}\r\nCookie: INTERNTRACKSESSID=" . $c->cookies['INTERNTRACKSESSID'],
        'content' => '{not json',
    ]]);
    @file_get_contents("http://127.0.0.1:{$port}{$A}", false, $ctx);
    same('malformed JSON body -> 400', (int) substr($http_response_header[0] ?? 'HTTP/1.1 0', 9, 3), 400);

    // -------------------------------------------------------------- registry
    section('HTTP: registration');
    $r = new Client($port);
    $r->request('GET', $A);

    [$st, $js] = $r->request('POST', $A, ['action' => 'register', 'username' => 'A!', 'displayName' => '', 'email' => 'nope', 'password' => 'short']);
    same('invalid registration -> 422', $st, 422);
    check('422 lists field errors', isset($js['errors']['username'], $js['errors']['displayName'], $js['errors']['email'], $js['errors']['password']));

    [$st, $js] = $r->request('POST', $A, ['action' => 'register', 'username' => 'danyal', 'displayName' => 'Copycat', 'email' => 'copy@example.com', 'password' => 'password123']);
    same('duplicate username -> 409', $st, 409);
    [$st, $js] = $r->request('POST', $A, ['action' => 'register', 'username' => 'copycat', 'displayName' => 'Copycat', 'email' => 'Danyal@SEECS.edu.pk', 'password' => 'password123']);
    same('duplicate email (case-insensitive) -> 409', $st, 409);

    [$st, $js] = $r->request('POST', $A, ['action' => 'register', 'username' => 'newstudent', 'displayName' => 'New Student', 'email' => 'new@example.com', 'password' => 'password123']);
    same('valid registration -> 201', $st, 201);
    same('registered user is logged in', $js['authenticated'] ?? null, true);
    same('registered role is student', $js['user']['role'] ?? null, 'student');

    [$st, $js] = $r->request('GET', $P);
    same('new user can list applications -> 200', $st, 200);
    same('new user starts with an empty list', $js['applications'] ?? 'missing', []);
    same('new user stats are all zero', $js['stats'] ?? null, ['total' => 0, 'underReview' => 0, 'interview' => 0, 'offered' => 0, 'rejected' => 0]);

    [$st] = $r->request('POST', $A, ['action' => 'logout']);
    same('logout -> 200', $st, 200);
    [$st, $js] = $r->request('GET', $A);
    same('after logout the user is a guest', $js['authenticated'] ?? null, false);
    [$st] = $r->request('GET', $P);
    same('after logout applications -> 401', $st, 401);

    [$st, $js] = $r->request('POST', $A, ['action' => 'login', 'identifier' => 'newstudent', 'password' => 'password123']);
    same('newly registered user can log back in', $st, 200);

    // ---------------------------------------------------------- READ (danyal)
    section('HTTP: reading applications (danyal)');
    $d = new Client($port);
    $d->request('GET', $A);
    [$st, $js] = $d->request('POST', $A, ['action' => 'demo', 'username' => 'danyal']);
    same('demo login danyal -> 200', $st, 200);

    [$st, $js] = $d->request('GET', $P);
    same('GET list -> 200', $st, 200);
    same('danyal has 6 applications', count($js['applications'] ?? []), 6);
    same('totalCount is 6', $js['totalCount'] ?? null, 6);
    same('stats match Assignment 1', $js['stats'] ?? null, ['total' => 6, 'underReview' => 1, 'interview' => 1, 'offered' => 1, 'rejected' => 1]);
    same('default sort is newest first (Afiniti)', $js['applications'][0]['company'] ?? null, 'Afiniti');
    $first = $js['applications'][0] ?? [];
    check('camelCase keys present', isset($first['id'], $first['applicationDate'], $first['jobUrl'], $first['createdAt'], $first['updatedAt']));
    check('snake_case keys absent', !isset($first['application_date'], $first['user_id']));
    same('id is an integer', is_int($first['id'] ?? null), true);

    [, $js] = $d->request('GET', $P . '?sort=oldest');
    same('sort=oldest first is NetSol', $js['applications'][0]['company'] ?? null, 'NetSol Technologies');
    [, $js] = $d->request('GET', $P . '?sort=company_asc');
    same('sort=company_asc first is Afiniti', $js['applications'][0]['company'] ?? null, 'Afiniti');
    [, $js] = $d->request('GET', $P . '?sort=id_asc');
    same('sort=id_asc first is id 1', $js['applications'][0]['id'] ?? null, 1);
    [$st] = $d->request('GET', $P . '?sort=' . rawurlencode('id; DROP TABLE applications'));
    same('invalid sort -> 400', $st, 400);

    [, $js] = $d->request('GET', $P . '?q=' . rawurlencode('TECH'));
    same('search "TECH" is case-insensitive (Techlogix + NetSol Technologies)', count($js['applications'] ?? []), 2);
    same('stats ignore the search filter', $js['stats']['total'] ?? null, 6);
    [, $js] = $d->request('GET', $P . '?q=' . rawurlencode('QA Automation'));
    same('search matches position', $js['applications'][0]['company'] ?? null, 'Contour Software');
    [, $js] = $d->request('GET', $P . '?q=' . rawurlencode('%'));
    same('search "%" is escaped, not a wildcard', count($js['applications'] ?? ['x']), 0);
    [, $js] = $d->request('GET', $P . '?q=' . rawurlencode('_'));
    same('search "_" is escaped, not a wildcard', count($js['applications'] ?? ['x']), 0);
    [, $js] = $d->request('GET', $P . '?q=' . rawurlencode("' OR 1=1 --"));
    same('SQL injection in q returns nothing', count($js['applications'] ?? ['x']), 0);
    [$st] = $d->request('GET', $P . '?q[]=x');
    same('array q -> 400', $st, 400);

    [, $js] = $d->request('GET', $P . '?status=Applied');
    same('status=Applied returns 2', count($js['applications'] ?? []), 2);
    same('stats ignore the status filter', $js['stats']['total'] ?? null, 6);
    [, $js] = $d->request('GET', $P . '?status=All');
    same('status=All returns 6', count($js['applications'] ?? []), 6);
    [$st] = $d->request('GET', $P . '?status=Hired');
    same('invalid status -> 400', $st, 400);
    [, $js] = $d->request('GET', $P . '?status=Interview&q=Systems');
    same('status + search combine', count($js['applications'] ?? []), 1);
    [, $js] = $d->request('GET', $P . '?status=Rejected&q=Systems');
    same('combined filters can yield an empty list', count($js['applications'] ?? ['x']), 0);

    // ------------------------------------------------------------------ CREATE
    section('HTTP: creating applications');
    [$st, $js] = $d->request('POST', $P, validPayload(['company' => '', 'status' => 'Hired', 'jobUrl' => 'javascript:alert(1)']));
    same('invalid create -> 422', $st, 422);
    same('422 error summary', $js['error'] ?? null, 'Validation failed.');
    check('422 contains company/status/jobUrl errors', isset($js['errors']['company'], $js['errors']['status'], $js['errors']['jobUrl']));

    $future = $today->modify('+31 days')->format('Y-m-d');
    [$st, $js] = $d->request('POST', $P, validPayload(['applicationDate' => $future]));
    same('date 31 days ahead -> 422', $st, 422);
    same('date error message', $js['errors']['applicationDate'] ?? null, 'Application date cannot be more than 30 days in the future.');

    [$st, $js] = $d->request('POST', $P, validPayload(['notes' => str_repeat('n', 301)]));
    same('notes over 300 chars -> 422', $st, 422);

    $xss = '<script>alert("xss")</script>';
    [$st, $js] = $d->request('POST', $P, validPayload([
        'company' => $xss, 'position' => 'Security Intern', 'applicationDate' => $today->format('Y-m-d'),
        'status' => 'Applied', 'notes' => '<img src=x onerror=alert(1)>',
    ]));
    same('valid create -> 201', $st, 201);
    $newId = (int) ($js['application']['id'] ?? 0);
    check('create returns a new id', $newId > 8);
    same('create returns stats with total 7', $js['stats']['total'] ?? null, 7);
    same('XSS payload is stored verbatim (encoded on output, not on input)', $js['application']['company'] ?? null, $xss);

    [$st, $js] = $d->request('POST', $P, validPayload(['company' => "'; DROP TABLE applications; --", 'applicationDate' => $today->format('Y-m-d')]));
    same('SQL-looking company is stored as plain text', $st, 201);
    [, $list] = $d->request('GET', $P);
    same('table survived the injection attempt (8 rows)', count($list['applications'] ?? []), 8);

    [$st] = $d->request('POST', $P, validPayload(), null, false);
    same('create without CSRF -> 403', $st, 403);

    // ----------------------------------------------------------------- REPORT
    section('HTTP: HTML report output encoding');
    [$st, , $html] = $d->request('GET', '/report.php');
    same('report.php as danyal -> 200', $st, 200);
    check('report contains seeded data', str_contains($html, 'Systems Limited'));
    check('report escapes the script tag', str_contains($html, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'));
    check('report never emits the raw script tag', !str_contains($html, '<script>alert'));
    check('report never emits the raw img tag', !str_contains($html, '<img src=x'));
    check('report does not show another user\'s data', !str_contains($html, 'Jazz') && !str_contains($html, 'Careem'));
    check('report sends a CSP header', $d->header('Content-Security-Policy') !== null);

    // ------------------------------------------------------------------ UPDATE
    section('HTTP: updating applications');
    [$st, $js] = $d->request('PUT', $P . '?id=2', validPayload([
        'company' => 'Techlogix', 'position' => 'Full Stack Intern', 'location' => 'Lahore (Onsite)',
        'applicationDate' => '2026-11-03', 'status' => 'Interview', 'jobUrl' => '', 'notes' => 'Moved to interview.',
    ]));
    same('PUT own record -> 200', $st, 200);
    same('PUT status updated', $js['application']['status'] ?? null, 'Interview');
    // Systems Limited + the Techlogix edit + the earlier SQL-text create (default status Interview).
    same('PUT stats recalculated (3 interviews)', $js['stats']['interview'] ?? null, 3);
    same('PUT keeps the id', $js['application']['id'] ?? null, 2);

    [$st, $js] = $d->request('PUT', $P, validPayload([
        'id' => 2, 'company' => 'Techlogix', 'position' => 'Full Stack Intern',
        'location' => 'Lahore (Onsite)', 'applicationDate' => '2026-11-03', 'status' => 'Offered',
    ]));
    same('PUT with id in JSON body -> 200', $st, 200);
    same('body-id update applied', $js['application']['status'] ?? null, 'Offered');

    [$st, $js] = $d->request('PATCH', $P . '?id=2', ['status' => 'Rejected']);
    same('PATCH with a single field -> 200', $st, 200);
    same('PATCH changed the status', $js['application']['status'] ?? null, 'Rejected');
    same('PATCH preserved the company', $js['application']['company'] ?? null, 'Techlogix');

    [$st, $js] = $d->request('PUT', $P . '?id=2', validPayload(['position' => 'X']));
    same('PUT with invalid data -> 422', $st, 422);
    check('422 identifies the position field', isset($js['errors']['position']));
    [$st, $js] = $d->request('PATCH', $P . '?id=2', ['status' => 'Hired']);
    same('PATCH with invalid status -> 422', $st, 422);

    [$st] = $d->request('PUT', $P . '?id=abc', validPayload());
    same('PUT non-numeric id -> 400', $st, 400);
    [$st] = $d->request('PUT', $P . '?id=0', validPayload());
    same('PUT id=0 -> 400', $st, 400);
    [$st] = $d->request('PUT', $P . '?id=-5', validPayload());
    same('PUT negative id -> 400', $st, 400);
    [$st] = $d->request('PUT', $P, validPayload());
    same('PUT without any id -> 400', $st, 400);
    [$st, $js] = $d->request('PUT', $P . '?id=99999', validPayload());
    same('PUT unknown id -> 404', $st, 404);
    same('404 message', $js['error'] ?? null, 'Application not found.');
    [$st] = $d->request('PUT', $P . '?id=2', validPayload(), null, false);
    same('PUT without CSRF -> 403', $st, 403);

    // -------------------------------------------------- OWNERSHIP ISOLATION
    section('HTTP: cross-user ownership isolation (ayesha vs danyal)');
    $y = new Client($port);
    $y->request('GET', $A);
    [$st] = $y->request('POST', $A, ['action' => 'demo', 'username' => 'ayesha']);
    same('demo login ayesha -> 200', $st, 200);

    [, $js] = $y->request('GET', $P);
    same('ayesha sees only her 2 applications', count($js['applications'] ?? []), 2);
    $companies = array_column($js['applications'] ?? [], 'company');
    sort($companies);
    same('ayesha\'s companies are Careem and Jazz', $companies, ['Careem', 'Jazz']);
    same('ayesha stats count only her records', $js['stats']['total'] ?? null, 2);

    [, $js] = $y->request('GET', $P . '?q=Systems');
    same('ayesha cannot find danyal\'s company by searching', count($js['applications'] ?? ['x']), 0);

    [$st, $js] = $y->request('PUT', $P . '?id=1', validPayload(['company' => 'Hijacked Corp']));
    same('ayesha PUT on danyal\'s record -> 403', $st, 403);
    same('403 message', $js['error'] ?? null, 'You do not have permission to modify this application.');
    [$st] = $y->request('PATCH', $P . '?id=1', ['status' => 'Rejected']);
    same('ayesha PATCH on danyal\'s record -> 403', $st, 403);
    [$st] = $y->request('DELETE', $P . '?id=1');
    same('ayesha DELETE on danyal\'s record -> 403', $st, 403);
    [$st] = $y->request('DELETE', $P, ['id' => 1]);
    same('ayesha DELETE with body id -> 403', $st, 403);

    [, $js] = $d->request('GET', $P . '?sort=id_asc');
    same('danyal\'s record 1 is untouched', $js['applications'][0]['company'] ?? null, 'Systems Limited');
    same('danyal\'s record 1 status unchanged', $js['applications'][0]['status'] ?? null, 'Interview');
    same('danyal still has 8 records', $js['totalCount'] ?? null, 8);

    $ayeshaOwn = (int) (($y->request('GET', $P . '?sort=id_asc')[1]['applications'][0]['id']) ?? 0);
    [$st, $js] = $y->request('PUT', $P . '?id=' . $ayeshaOwn, validPayload(['company' => 'Jazz', 'status' => 'Interview']));
    same('ayesha can modify her own record', $st, 200);
    [, $js] = $d->request('GET', $P);
    same('danyal\'s total unaffected by ayesha\'s edit', $js['totalCount'] ?? null, 8);

    // ------------------------------------------------------------------ DELETE
    section('HTTP: deleting applications');
    [$st] = $d->request('DELETE', $P);
    same('DELETE without id -> 400', $st, 400);
    [$st] = $d->request('DELETE', $P . '?id=1.5');
    same('DELETE decimal id -> 400', $st, 400);
    [$st] = $d->request('DELETE', $P . '?id=99999');
    same('DELETE unknown id -> 404', $st, 404);
    [$st] = $d->request('DELETE', $P . '?id=5', null, null, false);
    same('DELETE without CSRF -> 403', $st, 403);

    [$st, $js] = $d->request('DELETE', $P . '?id=5');
    same('DELETE own record -> 200', $st, 200);
    same('DELETE returns deletedId', $js['deletedId'] ?? null, 5);
    same('DELETE returns updated stats (rejected 1 -> 1 after PATCH moved #2 there)', $js['stats']['rejected'] ?? null, 1);
    same('DELETE returns total 7', $js['stats']['total'] ?? null, 7);
    [$st] = $d->request('DELETE', $P . '?id=5');
    same('deleting twice -> 404', $st, 404);

    [$st, $js] = $d->request('DELETE', $P, ['id' => $newId]);
    same('DELETE with id in JSON body -> 200', $st, 200);

    [$st] = $d->request('OPTIONS', $P);
    same('unsupported method -> 405', $st, 405);

    // ---------------------------------------------------- SESSION ISOLATION
    section('HTTP: sessions');
    $stolen = new Client($port);
    $stolen->cookies['INTERNTRACKSESSID'] = 'forgedsessionidthatdoesnotexist1234';
    [$st] = $stolen->request('GET', $P);
    same('forged session id is not authenticated', $st, 401);
    check('strict mode: forged session id is not adopted', ($stolen->cookies['INTERNTRACKSESSID'] ?? '') !== 'forgedsessionidthatdoesnotexist1234');

    $d->request('POST', $A, ['action' => 'logout']);
    [$st] = $d->request('GET', $P);
    same('danyal logged out -> 401', $st, 401);
}

// ---------------------------------------------------------------------------
// Teardown + summary
// ---------------------------------------------------------------------------
if (isset($serverProc) && is_resource($serverProc)) {
    proc_terminate($serverProc);
    proc_close($serverProc);
}
if ($failed > 0 && is_file($tmpDir . '/server.err')) {
    $err = trim((string) file_get_contents($tmpDir . '/server.err'));
    if ($err !== '') {
        out("\n-- server error log (tail) --\n" . implode("\n", array_slice(explode("\n", $err), -15)) . "\n");
    }
}
rrmdir($tmpDir);

out("\n----------------------------------------\n");
out(sprintf("Passed: %d   Failed: %d   Total: %d\n", $passed, $failed, $passed + $failed));
if ($failed > 0) {
    out("Failed tests:\n");
    foreach ($failures as $f) {
        out("  - {$f}\n");
    }
    exit(1);
}
out("All tests passed.\n");
exit(0);
