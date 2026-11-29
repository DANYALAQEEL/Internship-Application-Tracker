<?php
declare(strict_types=1);

/**
 * Database seeding for InternTrack.
 *
 * - Library use:  require_once 'sql/seed.php'; seedDatabase($pdo [, true]);
 * - CLI use:      php sql/seed.php            (seed only if the users table is empty)
 *                 php sql/seed.php --reset    (wipe users + applications, then re-seed)
 *
 * The file refuses to run when requested directly over HTTP.
 */

const DEMO_PASSWORD = 'InternTrack#2026';

/**
 * Seeds two demo accounts and their sample applications.
 *
 * Idempotent: without $forceReset nothing happens when users already exist.
 * Everything runs inside one IMMEDIATE transaction, so concurrent first
 * requests cannot seed twice.
 */
function seedDatabase(PDO $pdo, bool $forceReset = false): void
{
    $pdo->exec('BEGIN IMMEDIATE');

    try {
        $existing = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();

        if ($existing > 0 && !$forceReset) {
            $pdo->exec('ROLLBACK');
            return;
        }

        if ($forceReset) {
            // ON DELETE CASCADE removes the applications; reset the id counters too.
            $pdo->exec('DELETE FROM applications');
            $pdo->exec('DELETE FROM users');
            $pdo->exec("DELETE FROM sqlite_sequence WHERE name IN ('users', 'applications')");
        }

        $insertUser = $pdo->prepare(
            'INSERT INTO users (username, display_name, email, password_hash, role)
             VALUES (?, ?, ?, ?, ?)'
        );
        $insertApp = $pdo->prepare(
            'INSERT INTO applications
                (user_id, company, position, location, application_date, status, job_url, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );

        foreach (getSeedData() as $account) {
            $insertUser->execute([
                $account['username'],
                $account['displayName'],
                $account['email'],
                password_hash(DEMO_PASSWORD, PASSWORD_DEFAULT),
                'student',
            ]);
            $userId = (int) $pdo->lastInsertId();

            foreach ($account['applications'] as $app) {
                $insertApp->execute([
                    $userId,
                    $app['company'],
                    $app['position'],
                    $app['location'],
                    $app['applicationDate'],
                    $app['status'],
                    $app['jobUrl'],
                    $app['notes'],
                ]);
            }
        }

        $pdo->exec('COMMIT');
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->exec('ROLLBACK');
        }
        throw $e;
    }
}

/**
 * @return list<array{username:string,displayName:string,email:string,applications:list<array<string,string>>}>
 */
function getSeedData(): array
{
    return [
        [
            'username'    => 'danyal',
            'displayName' => 'Danyal Aqeel',
            'email'       => 'danyal@seecs.edu.pk',
            // Exactly the six Assignment 1 records (ids 1-6 on a fresh database).
            'applications' => [
                [
                    'company'         => 'Systems Limited',
                    'position'        => 'Software Engineering Intern',
                    'location'        => 'Islamabad (Hybrid)',
                    'applicationDate' => '2026-11-01',
                    'status'          => 'Interview',
                    'jobUrl'          => 'https://systemsltd.com/careers',
                    'notes'           => 'First round technical interview scheduled for Tuesday at 11:00 AM.',
                ],
                [
                    'company'         => 'Techlogix',
                    'position'        => 'Full Stack Intern',
                    'location'        => 'Lahore (Onsite)',
                    'applicationDate' => '2026-11-03',
                    'status'          => 'Applied',
                    'jobUrl'          => 'https://techlogix.com/careers',
                    'notes'           => 'Applied through university career fair portal. Awaiting response.',
                ],
                [
                    'company'         => 'Arbisoft',
                    'position'        => 'Python / Web Intern',
                    'location'        => 'Lahore (Remote)',
                    'applicationDate' => '2026-10-28',
                    'status'          => 'Under Review',
                    'jobUrl'          => 'https://arbisoft.com/careers',
                    'notes'           => 'Completed online algorithmic screening test (passed 4/4 test cases).',
                ],
                [
                    'company'         => 'Contour Software',
                    'position'        => 'QA Automation Intern',
                    'location'        => 'Karachi (Hybrid)',
                    'applicationDate' => '2026-10-25',
                    'status'          => 'Offered',
                    'jobUrl'          => 'https://contour-software.com/careers',
                    'notes'           => 'Offer letter received via email. 8-week duration, stipend PKRs confirmed.',
                ],
                [
                    'company'         => 'NetSol Technologies',
                    'position'        => 'Frontend Intern',
                    'location'        => 'Lahore (Onsite)',
                    'applicationDate' => '2026-10-20',
                    'status'          => 'Rejected',
                    'jobUrl'          => 'https://netsoltech.com/careers',
                    'notes'           => 'Position filled internally by co-op returnee.',
                ],
                [
                    'company'         => 'Afiniti',
                    'position'        => 'Data Science / ML Intern',
                    'location'        => 'Islamabad (Remote)',
                    'applicationDate' => '2026-11-08',
                    'status'          => 'Applied',
                    'jobUrl'          => 'https://afiniti.com/careers',
                    'notes'           => 'Submitted CV and portfolio link via employee referral.',
                ],
            ],
        ],
        [
            'username'    => 'ayesha',
            'displayName' => 'Ayesha Tariq',
            'email'       => 'ayesha@seecs.edu.pk',
            // Distinct records so tests can prove cross-user isolation.
            'applications' => [
                [
                    'company'         => 'Jazz',
                    'position'        => 'Digital Product Intern',
                    'location'        => 'Islamabad (Onsite)',
                    'applicationDate' => '2026-11-05',
                    'status'          => 'Under Review',
                    'jobUrl'          => 'https://jazz.com.pk/careers',
                    'notes'           => 'Completed the online aptitude assessment. Waiting for HR call.',
                ],
                [
                    'company'         => 'Careem',
                    'position'        => 'Backend Engineering Intern',
                    'location'        => 'Karachi (Remote)',
                    'applicationDate' => '2026-11-10',
                    'status'          => 'Applied',
                    'jobUrl'          => 'https://careem.com/careers',
                    'notes'           => 'Applied via referral from a senior. Follow up next week.',
                ],
            ],
        ],
    ];
}

// ---------------------------------------------------------------------------
// Entry-point guards (only relevant when this file is the requested script)
// ---------------------------------------------------------------------------
$seedScript    = realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? ''));
$runAsMainFile = $seedScript !== false && $seedScript === __FILE__;

if ($runAsMainFile && PHP_SAPI !== 'cli') {
    http_response_code(403);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Forbidden');
}

if ($runAsMainFile && PHP_SAPI === 'cli') {
    require_once __DIR__ . '/../src/db.php';

    $reset = in_array('--reset', $argv ?? [], true);

    try {
        $pdo = getPdo();
        seedDatabase($pdo, $reset);
        $users = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $apps  = (int) $pdo->query('SELECT COUNT(*) FROM applications')->fetchColumn();
        fwrite(STDOUT, sprintf(
            "Database ready at %s (%d users, %d applications)%s\n",
            getDbPath(),
            $users,
            $apps,
            $reset ? ' [reset]' : ''
        ));
        exit(0);
    } catch (Throwable $e) {
        fwrite(STDERR, 'Seeding failed: ' . $e->getMessage() . "\n");
        exit(1);
    }
}
