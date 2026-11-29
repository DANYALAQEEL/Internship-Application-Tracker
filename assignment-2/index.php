<?php
declare(strict_types=1);

require_once __DIR__ . '/src/bootstrap.php';
require_once __DIR__ . '/src/db.php';
require_once __DIR__ . '/src/csrf.php';

/** Two-letter initials for the sidebar avatar (multibyte safe). */
function userInitials(string $name): string
{
    $parts = preg_split('/\s+/u', trim($name), -1, PREG_SPLIT_NO_EMPTY) ?: [];
    if ($parts === []) {
        return '?';
    }
    $first = mb_substr($parts[0], 0, 1);
    $last  = count($parts) > 1 ? mb_substr($parts[count($parts) - 1], 0, 1) : '';
    return mb_strtoupper($first . $last);
}

try {
    startSecureSession();
    $pdo       = getPdo();
    $user      = getAuthenticatedUser($pdo);
    $csrfToken = getCsrfToken();
} catch (Throwable $e) {
    error_log('[InternTrack] index.php: ' . $e->getMessage());
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'InternTrack is temporarily unavailable. Please try again shortly.';
    exit;
}

$isAuthenticated = $user !== null;
$nonce           = bin2hex(random_bytes(16));

// The page embeds a CSRF token, so it must never be cached.
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header(
    "Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-{$nonce}'; "
    . "style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; "
    . "base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
);

// Non-sensitive bootstrap state only (no CSRF token, no password data).
$initialState = json_encode(
    [
        'authenticated' => $isAuthenticated,
        'user'          => $user !== null ? formatUserForApi($user) : null,
    ],
    JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR
);

$displayName = $user !== null ? (string) $user['display_name'] : '';
$username    = $user !== null ? (string) $user['username'] : '';
?>
<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="csrf-token" content="<?= e($csrfToken) ?>">
  <title>InternTrack &middot; Internship Application Tracker</title>

  <!-- Apply the saved theme before first paint (prevents a light flash in dark mode). -->
  <script nonce="<?= e($nonce) ?>">
    (function () {
      var theme = 'light';
      try {
        var prefs = JSON.parse(localStorage.getItem('interntrack_prefs') || '{}');
        if (prefs && (prefs.theme === 'light' || prefs.theme === 'dark')) {
          theme = prefs.theme;
        }
      } catch (err) { /* storage unavailable: keep light */ }
      document.documentElement.setAttribute('data-theme', theme);
    })();
  </script>

  <link rel="stylesheet" href="css/style.css">
  <script src="js/app.js" defer></script>
</head>
<body>

  <noscript>
    <p class="noscript-note">InternTrack needs JavaScript enabled to work.</p>
  </noscript>

  <!-- Bootstrap state read by js/app.js (JSON, never executed). -->
  <script id="initial-state" type="application/json"><?= $initialState ?></script>

  <!-- =====================================================================
       AUTH VIEW (signed-out)
       ===================================================================== -->
  <section id="auth-view" class="auth-view" aria-label="Sign in or create an account"<?= $isAuthenticated ? ' hidden' : '' ?>>
    <div class="auth-card">

      <div class="auth-header">
        <div class="sidebar-brand">
          <span class="brand-icon" aria-hidden="true">&#128188;</span>
          <h1 class="brand-title">InternTrack</h1>
        </div>
        <button type="button" class="btn-footer" data-theme-toggle aria-pressed="false">
          <span class="theme-icon" aria-hidden="true">&#9790;</span>
          <span class="footer-label theme-label">Dark mode</span>
        </button>
      </div>

      <p class="auth-lead">Track, organize, and monitor your internship applications.</p>

      <div id="auth-notice" class="auth-notice" role="status" aria-live="polite" hidden></div>

      <div class="auth-tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" id="tab-login" class="auth-tab" aria-selected="true" aria-controls="panel-login" data-tab="login">Sign In</button>
        <button type="button" role="tab" id="tab-register" class="auth-tab" aria-selected="false" aria-controls="panel-register" data-tab="register" tabindex="-1">Create Account</button>
      </div>

      <!-- Sign in -->
      <div id="panel-login" role="tabpanel" aria-labelledby="tab-login">
        <form id="login-form" class="auth-form" novalidate>
          <div id="login-error" class="form-alert" role="alert" hidden></div>

          <div class="form-group">
            <label for="login-identifier" class="form-label">Username or email</label>
            <input type="text" id="login-identifier" name="identifier" class="form-control" autocomplete="username" maxlength="254" autocapitalize="none" spellcheck="false">
            <span class="form-error" id="login-identifier-error" aria-live="polite"></span>
          </div>

          <div class="form-group">
            <label for="login-password" class="form-label">Password</label>
            <input type="password" id="login-password" name="password" class="form-control" autocomplete="current-password" maxlength="200">
            <span class="form-error" id="login-password-error" aria-live="polite"></span>
          </div>

          <button type="submit" id="login-submit" class="btn btn-primary btn-block">Sign In</button>
        </form>
      </div>

      <!-- Register -->
      <div id="panel-register" role="tabpanel" aria-labelledby="tab-register" hidden>
        <form id="register-form" class="auth-form" novalidate>
          <div id="register-error" class="form-alert" role="alert" hidden></div>

          <div class="form-group">
            <label for="reg-username" class="form-label">Username <span class="required" aria-hidden="true">*</span></label>
            <input type="text" id="reg-username" name="username" class="form-control" autocomplete="username" maxlength="30" autocapitalize="none" spellcheck="false" placeholder="letters, numbers, underscore">
            <span class="form-error" id="reg-username-error" aria-live="polite"></span>
          </div>

          <div class="form-group">
            <label for="reg-display-name" class="form-label">Display name <span class="required" aria-hidden="true">*</span></label>
            <input type="text" id="reg-display-name" name="displayName" class="form-control" autocomplete="name" maxlength="60" placeholder="e.g. Ayesha Tariq">
            <span class="form-error" id="reg-display-name-error" aria-live="polite"></span>
          </div>

          <div class="form-group">
            <label for="reg-email" class="form-label">Email <span class="required" aria-hidden="true">*</span></label>
            <input type="email" id="reg-email" name="email" class="form-control" autocomplete="email" maxlength="254" placeholder="you@university.edu.pk">
            <span class="form-error" id="reg-email-error" aria-live="polite"></span>
          </div>

          <div class="form-group">
            <label for="reg-password" class="form-label">Password <span class="required" aria-hidden="true">*</span></label>
            <input type="password" id="reg-password" name="password" class="form-control" autocomplete="new-password" maxlength="72" placeholder="At least 8 characters">
            <span class="form-error" id="reg-password-error" aria-live="polite"></span>
          </div>

          <button type="submit" id="register-submit" class="btn btn-primary btn-block">Create Account</button>
        </form>
      </div>

      <!-- Quick demo access -->
      <div class="demo-section">
        <h2 class="demo-title">Quick Demo Access</h2>
        <ul class="demo-list">
          <li class="demo-item">
            <button type="button" class="btn btn-secondary btn-block demo-btn" data-demo-user="danyal">Continue as Danyal Aqeel</button>
            <span class="demo-hint">6 sample applications</span>
          </li>
          <li class="demo-item">
            <button type="button" class="btn btn-secondary btn-block demo-btn" data-demo-user="ayesha">Continue as Ayesha Tariq</button>
            <span class="demo-hint">2 separate records (ownership testing)</span>
          </li>
        </ul>
        <p class="demo-note">Demo password for manual sign-in: <code>InternTrack#2026</code></p>
      </div>

    </div>
  </section>

  <!-- =====================================================================
       APP WORKSPACE (signed-in)
       ===================================================================== -->
  <div class="app-layout" id="app-layout"<?= $isAuthenticated ? '' : ' hidden' ?>>

    <aside class="app-sidebar" aria-label="Main Navigation">
      <div class="sidebar-brand">
        <span class="brand-icon" aria-hidden="true">&#128188;</span>
        <h2 class="brand-title">InternTrack</h2>
      </div>

      <nav class="sidebar-nav" aria-label="Sections">
        <ul class="nav-list">
          <li class="nav-item">
            <a href="#dashboard" class="nav-link active" aria-current="page">
              <span class="nav-icon" aria-hidden="true">&#128202;</span>
              <span class="nav-text">Dashboard</span>
            </a>
          </li>
          <li class="nav-item">
            <a href="#applications" class="nav-link">
              <span class="nav-icon" aria-hidden="true">&#128196;</span>
              <span class="nav-text">Applications</span>
            </a>
          </li>
          <li class="nav-item">
            <a href="report.php" class="nav-link" target="_blank" rel="noopener">
              <span class="nav-icon" aria-hidden="true">&#128424;</span>
              <span class="nav-text">Printable Report</span>
            </a>
          </li>
        </ul>
      </nav>

      <div class="sidebar-footer">
        <div class="user-card">
          <div class="user-avatar" id="user-avatar" aria-hidden="true"><?= e(userInitials($displayName)) ?></div>
          <div class="user-info">
            <p class="user-name" id="user-display-name"><?= e($displayName) ?></p>
            <span class="user-role" id="user-username"><?= $username !== '' ? '@' . e($username) : '' ?></span>
          </div>
        </div>
        <div class="footer-actions">
          <button type="button" class="btn-footer" data-theme-toggle aria-pressed="false">
            <span class="theme-icon" aria-hidden="true">&#9790;</span>
            <span class="footer-label theme-label">Dark mode</span>
          </button>
          <button type="button" id="logout-btn" class="btn-footer" aria-label="Sign out" title="Sign out">
            <span aria-hidden="true">&#8617;</span>
            <span class="footer-label btn-label">Sign Out</span>
          </button>
        </div>
      </div>
    </aside>

    <main class="main-content" id="main-content">

      <header class="content-header">
        <div class="header-titles">
          <h1 class="page-title">Internship Applications</h1>
          <p class="page-subtitle">Track, organize, and monitor your career opportunities</p>
        </div>
        <div class="header-actions">
          <button type="button" id="open-modal-btn" class="btn btn-primary" aria-haspopup="dialog">
            <span class="btn-icon" aria-hidden="true">+</span>
            <span>Add Application</span>
          </button>
        </div>
      </header>

      <div id="feedback-banner" class="feedback-banner" role="status" aria-live="polite" hidden></div>

      <section class="stats-section" id="dashboard" aria-label="Application Summary Statistics">
        <article class="stat-card" id="card-total">
          <div class="stat-content">
            <span class="stat-label">Total Applied</span>
            <strong class="stat-number" id="stat-total">0</strong>
          </div>
          <div class="stat-badge stat-badge-blue" aria-hidden="true">&#128188;</div>
        </article>
        <article class="stat-card" id="card-review">
          <div class="stat-content">
            <span class="stat-label">Under Review</span>
            <strong class="stat-number" id="stat-review">0</strong>
          </div>
          <div class="stat-badge stat-badge-amber" aria-hidden="true">&#9203;</div>
        </article>
        <article class="stat-card" id="card-interview">
          <div class="stat-content">
            <span class="stat-label">Interviewing</span>
            <strong class="stat-number" id="stat-interview">0</strong>
          </div>
          <div class="stat-badge stat-badge-purple" aria-hidden="true">&#128172;</div>
        </article>
        <article class="stat-card" id="card-offer">
          <div class="stat-content">
            <span class="stat-label">Offers Received</span>
            <strong class="stat-number" id="stat-offer">0</strong>
          </div>
          <div class="stat-badge stat-badge-green" aria-hidden="true">&#127881;</div>
        </article>
        <article class="stat-card" id="card-rejected">
          <div class="stat-content">
            <span class="stat-label">Rejected</span>
            <strong class="stat-number" id="stat-rejected">0</strong>
          </div>
          <div class="stat-badge stat-badge-rose" aria-hidden="true">&#10006;</div>
        </article>
      </section>

      <section class="directory-section" id="applications" aria-label="Internship Directory" aria-busy="false">

        <div class="controls-toolbar">
          <div class="search-group">
            <label for="search-input" class="search-label">
              <span class="search-icon" aria-hidden="true">&#128269;</span>
              <span class="visually-hidden">Search applications</span>
            </label>
            <input type="search" id="search-input" class="search-input" placeholder="Search by company or position..." autocomplete="off" maxlength="100">
          </div>

          <div class="toolbar-right">
            <div class="filter-group">
              <label for="status-filter" class="filter-label">Filter:</label>
              <select id="status-filter" class="filter-select">
                <option value="All">All Statuses</option>
                <option value="Applied">Applied</option>
                <option value="Under Review">Under Review</option>
                <option value="Interview">Interview</option>
                <option value="Offered">Offered</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div class="filter-group">
              <label for="sort-select" class="filter-label">Sort:</label>
              <select id="sort-select" class="filter-select">
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="company_asc">Company A&ndash;Z</option>
                <option value="id_asc">Order Added</option>
              </select>
            </div>

            <div class="toolbar-meta">
              <button type="button" id="refresh-btn" class="btn btn-secondary btn-compact">
                <span aria-hidden="true">&#8635;</span>
                <span class="btn-label">Refresh</span>
              </button>
              <span id="result-count" class="result-count" aria-live="polite"></span>
            </div>
          </div>
        </div>

        <!-- Loading -->
        <div id="loading-state" class="state-panel" role="status" aria-live="polite" aria-busy="true" hidden>
          <span class="spinner" aria-hidden="true"></span>
          <p class="state-text">Loading your applications&hellip;</p>
        </div>

        <!-- Error -->
        <div id="error-state" class="state-panel state-error" role="alert" hidden>
          <div class="empty-icon" aria-hidden="true">&#9888;</div>
          <h3 class="empty-title">Something went wrong</h3>
          <p class="empty-text" id="error-state-text">We couldn't load your applications.</p>
          <button type="button" id="retry-btn" class="btn btn-primary">Retry</button>
        </div>

        <!-- Table -->
        <div class="table-container" id="table-container" tabindex="0" role="region" aria-label="Applications table" hidden>
          <table class="applications-table" id="applications-table">
            <caption class="visually-hidden">List of tracked internship applications with details and action buttons</caption>
            <thead>
              <tr>
                <th scope="col">Company</th>
                <th scope="col">Job Position</th>
                <th scope="col">Location</th>
                <th scope="col">Applied Date</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody id="applications-tbody"></tbody>
          </table>
        </div>

        <!-- Empty -->
        <div id="empty-state" class="empty-state" hidden>
          <div class="empty-icon" aria-hidden="true">&#128193;</div>
          <h3 class="empty-title" id="empty-state-title">No applications found</h3>
          <p class="empty-text" id="empty-state-text">No internship records match your current filter or search criteria.</p>
          <button type="button" id="reset-filters-btn" class="btn btn-secondary">Clear Filters</button>
        </div>

      </section>
    </main>
  </div>

  <!-- =====================================================================
       ADD / EDIT DIALOG
       ===================================================================== -->
  <dialog id="application-dialog" class="application-dialog" aria-labelledby="dialog-title">
    <div class="dialog-wrapper">
      <div class="dialog-header">
        <h2 id="dialog-title" class="dialog-title">New Application</h2>
        <button type="button" id="close-dialog-btn" class="dialog-close-btn" aria-label="Close dialog">&times;</button>
      </div>

      <form id="application-form" class="application-form">
        <input type="hidden" id="app-id" name="id" value="">

        <div id="dialog-error" class="form-alert" role="alert" hidden></div>

        <div class="form-group">
          <label for="app-company" class="form-label">Company Name <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="app-company" name="company" class="form-control" placeholder="e.g. Systems Limited" required minlength="2" maxlength="50">
          <span class="form-error" id="company-error" aria-live="polite"></span>
        </div>

        <div class="form-group">
          <label for="app-position" class="form-label">Job Position <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="app-position" name="position" class="form-control" placeholder="e.g. Software Engineering Intern" required minlength="2" maxlength="50">
          <span class="form-error" id="position-error" aria-live="polite"></span>
        </div>

        <div class="form-group">
          <label for="app-location" class="form-label">Location <span class="required" aria-hidden="true">*</span></label>
          <input type="text" id="app-location" name="location" class="form-control" placeholder="e.g. Islamabad (Hybrid)" required maxlength="50">
          <span class="form-error" id="location-error" aria-live="polite"></span>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label for="app-date" class="form-label">Application Date <span class="required" aria-hidden="true">*</span></label>
            <input type="date" id="app-date" name="applicationDate" class="form-control" required>
            <span class="form-error" id="date-error" aria-live="polite"></span>
          </div>

          <div class="form-group">
            <label for="app-status" class="form-label">Status <span class="required" aria-hidden="true">*</span></label>
            <select id="app-status" name="status" class="form-control" required>
              <option value="" disabled selected>Select status</option>
              <option value="Applied">Applied</option>
              <option value="Under Review">Under Review</option>
              <option value="Interview">Interview</option>
              <option value="Offered">Offered</option>
              <option value="Rejected">Rejected</option>
            </select>
            <span class="form-error" id="status-error" aria-live="polite"></span>
          </div>
        </div>

        <div class="form-group">
          <label for="app-url" class="form-label">Job Posting URL</label>
          <input type="url" id="app-url" name="jobUrl" class="form-control" placeholder="https://company.com/careers/job">
          <span class="form-error" id="url-error" aria-live="polite"></span>
        </div>

        <div class="form-group">
          <label for="app-notes" class="form-label">Notes &amp; Follow-ups</label>
          <textarea id="app-notes" name="notes" class="form-control form-textarea" rows="3" maxlength="300" placeholder="e.g. Round 1 technical interview scheduled..."></textarea>
          <span class="form-error" id="notes-error" aria-live="polite"></span>
          <span class="char-count" id="notes-char-count">Max 300 characters</span>
        </div>

        <div class="dialog-actions">
          <button type="button" id="cancel-dialog-btn" class="btn btn-secondary">Cancel</button>
          <button type="submit" id="save-app-btn" class="btn btn-primary">Save Application</button>
        </div>
      </form>
    </div>
  </dialog>

  <!-- =====================================================================
       DELETE CONFIRMATION DIALOG
       ===================================================================== -->
  <dialog id="delete-dialog" class="application-dialog" aria-labelledby="delete-dialog-title" aria-describedby="delete-dialog-desc">
    <div class="dialog-wrapper">
      <div class="dialog-header">
        <h2 id="delete-dialog-title" class="dialog-title">Delete application?</h2>
      </div>
      <div class="dialog-body">
        <div id="delete-error" class="form-alert" role="alert" hidden></div>
        <p id="delete-dialog-desc" class="delete-text">
          This will permanently remove your application to
          <strong id="delete-company"></strong>
          for <strong id="delete-position"></strong>. This cannot be undone.
        </p>
        <div class="dialog-actions">
          <button type="button" id="delete-cancel-btn" class="btn btn-secondary" autofocus>Cancel</button>
          <button type="button" id="delete-confirm-btn" class="btn btn-danger">Delete Application</button>
        </div>
      </div>
    </div>
  </dialog>

</body>
</html>
