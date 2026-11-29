/**
 * ==============================================================================
 * INTERNTRACK - ASSIGNMENT 2 (PHASE 2)
 * Asynchronous frontend for the PHP/SQLite API (vanilla ES6+, no libraries)
 * ==============================================================================
 * - fetch() + async/await, credentials: 'same-origin', CSRF header on writes
 * - Debounced server-side search + status filter + sort (stale responses ignored)
 * - Loading / success / empty / error UI states, 401 -> auth view
 * - Inline PATCH status updates, PUT edit dialog, DELETE confirmation dialog
 * - Client validation (native constraints + custom rules) AND server 422 mapping
 * - Only { theme, sort } are stored in localStorage (never credentials, tokens
 *   or application records). All user data is rendered with textContent.
 * ==============================================================================
 */

'use strict';

/* ------------------------------------------------------------------------------
 * 1. CONSTANTS & STATE
 * ------------------------------------------------------------------------------ */
const API_AUTH = 'api/auth.php';
const API_APPS = 'api/applications.php';
const PREFS_KEY = 'interntrack_prefs';
const VALID_STATUSES = ['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'];
const VALID_SORTS = ['newest', 'oldest', 'company_asc', 'id_asc'];
const SEARCH_DEBOUNCE_MS = 250;
const BANNER_MS = 4000;

const $ = (id) => document.getElementById(id);

const state = {
  csrfToken: '',
  user: null,
  applications: [],
  totalCount: 0,
  search: '',
  status: 'All',
  sort: 'newest',
  requestSeq: 0,
  abortController: null,
  deleteTarget: null,
  isSaving: false,
  isDeleting: false
};

let feedbackTimeoutId = null;
let searchDebounceId = null;

/* ------------------------------------------------------------------------------
 * 2. PREFERENCES (localStorage: theme + sort ONLY)
 * ------------------------------------------------------------------------------ */
function readPrefs() {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    return {};
  }
}

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function savePrefs() {
  try {
    window.localStorage.setItem(
      PREFS_KEY,
      JSON.stringify({ theme: currentTheme(), sort: state.sort })
    );
  } catch (err) {
    /* storage blocked: preferences simply last for this page view */
  }
}

function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);

  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    const isDark = next === 'dark';
    const label = isDark ? 'Light mode' : 'Dark mode';
    btn.setAttribute('aria-pressed', String(isDark));
    btn.setAttribute('aria-label', 'Switch to ' + label.toLowerCase());
    btn.setAttribute('title', 'Switch to ' + label.toLowerCase());
    const icon = btn.querySelector('.theme-icon');
    const text = btn.querySelector('.theme-label');
    if (icon) icon.textContent = isDark ? '\u2600' : '\u263E';
    if (text) text.textContent = label;
  });
}

function toggleTheme() {
  applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
  savePrefs();
}

/* ------------------------------------------------------------------------------
 * 3. SMALL HELPERS
 * ------------------------------------------------------------------------------ */
function getStatusBadgeClass(status) {
  switch (status) {
    case 'Applied': return 'status-applied';
    case 'Under Review': return 'status-review';
    case 'Interview': return 'status-interview';
    case 'Offered': return 'status-offered';
    case 'Rejected': return 'status-rejected';
    default: return 'status-applied';
  }
}

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const parts = dateString.split('-');
  if (parts.length === 3) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (monthIndex >= 0 && monthIndex < 12 && !isNaN(day)) {
      return months[monthIndex] + ' ' + day + ', ' + parts[0];
    }
  }
  return dateString;
}

function isValidUrl(urlString) {
  if (!urlString || urlString.trim() === '') return true;
  try {
    const parsed = new URL(urlString.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (err) {
    return false;
  }
}

function validateApplicationDate(dateString) {
  if (!dateString) return { isValid: false, error: 'Application date is required.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return { isValid: false, error: 'Date must be formatted as YYYY-MM-DD.' };
  }
  const parts = dateString.split('-');
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const parsed = new Date(year, month, day);
  if (parsed.getFullYear() !== year || parsed.getMonth() !== month || parsed.getDate() !== day) {
    return { isValid: false, error: 'Please enter a valid calendar date.' };
  }
  const now = new Date();
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30, 23, 59, 59, 999);
  if (parsed > maxDate) {
    return { isValid: false, error: 'Application date cannot be more than 30 days in the future.' };
  }
  return { isValid: true, error: '' };
}

function initialsFor(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = Array.from(parts[0])[0] || '';
  const last = parts.length > 1 ? Array.from(parts[parts.length - 1])[0] || '' : '';
  return (first + last).toUpperCase();
}

/** Swaps a button's label for a busy label (and back), disabling it meanwhile. */
function setButtonBusy(button, busy, busyLabel) {
  if (!button) return;
  const target = button.querySelector('.btn-label') || button;
  if (busy) {
    if (button.dataset.idleLabel === undefined) button.dataset.idleLabel = target.textContent;
    target.textContent = busyLabel;
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
  } else {
    if (button.dataset.idleLabel !== undefined) {
      target.textContent = button.dataset.idleLabel;
      delete button.dataset.idleLabel;
    }
    button.disabled = false;
    button.removeAttribute('aria-busy');
  }
}

function showAlert(elementId, message) {
  const el = $(elementId);
  if (!el) return;
  el.textContent = message;
  el.hidden = !message;
}

function showFeedbackBanner(message, type) {
  const banner = $('feedback-banner');
  if (!banner) return;
  if (feedbackTimeoutId) clearTimeout(feedbackTimeoutId);
  banner.textContent = message;
  banner.className = 'feedback-banner feedback-' + (type || 'success');
  banner.hidden = false;
  feedbackTimeoutId = setTimeout(() => {
    banner.hidden = true;
    banner.textContent = '';
  }, BANNER_MS);
}

function describeFailure(res, fallback) {
  if (res && res.data) {
    if (res.data.errors && typeof res.data.errors === 'object') {
      const first = Object.values(res.data.errors)[0];
      if (first) return String(first);
    }
    if (res.data.error) return String(res.data.error);
  }
  return fallback;
}

const NETWORK_MESSAGE = "We couldn't reach the server. Check your connection and try again.";

/* ------------------------------------------------------------------------------
 * 4. API LAYER (fetch + CSRF)
 * ------------------------------------------------------------------------------ */
function setCsrfToken(token) {
  if (typeof token !== 'string' || token === '') return;
  state.csrfToken = token;
  const meta = document.querySelector('meta[name="csrf-token"]');
  if (meta) meta.setAttribute('content', token);
}

async function refreshCsrfToken() {
  try {
    const response = await fetch(API_AUTH, {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { Accept: 'application/json' }
    });
    const data = await response.json();
    if (data && typeof data.csrfToken === 'string') setCsrfToken(data.csrfToken);
    return data;
  } catch (err) {
    return null;
  }
}

/**
 * Performs one API call.
 * Resolves { ok, status, data } for ANY HTTP status; throws only for network
 * failures (err.isNetwork = true) and aborted requests (err.name = 'AbortError').
 * A 403 caused by a stale CSRF token is retried once after refreshing the token.
 */
async function apiRequest(url, options, alreadyRetried) {
  const opts = options || {};
  const method = opts.method || 'GET';
  const headers = { Accept: 'application/json' };

  if (method !== 'GET') headers['X-CSRF-Token'] = state.csrfToken;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
      signal: opts.signal,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    });
  } catch (err) {
    if (err && err.name === 'AbortError') throw err;
    const networkError = new Error('network');
    networkError.isNetwork = true;
    throw networkError;
  }

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (data && typeof data.csrfToken === 'string') setCsrfToken(data.csrfToken);

  if (
    response.status === 403 &&
    method !== 'GET' &&
    !alreadyRetried &&
    data && typeof data.error === 'string' && /csrf/i.test(data.error)
  ) {
    await refreshCsrfToken();
    return apiRequest(url, opts, true);
  }

  return { ok: response.ok, status: response.status, data: data || {} };
}

/* ------------------------------------------------------------------------------
 * 5. VIEW SWITCHING (AUTH <-> WORKSPACE)
 * ------------------------------------------------------------------------------ */
function renderUserFooter(user) {
  const name = user ? user.displayName : '';
  const handle = user ? '@' + user.username : '';
  $('user-avatar').textContent = initialsFor(name);
  $('user-display-name').textContent = name;
  $('user-username').textContent = handle;
}

function resetWorkspaceState() {
  if (state.abortController) state.abortController.abort();
  state.requestSeq += 1;
  state.user = null;
  state.applications = [];
  state.totalCount = 0;
  state.search = '';
  state.status = 'All';
  state.deleteTarget = null;
  if (searchDebounceId) clearTimeout(searchDebounceId);

  $('search-input').value = '';
  $('status-filter').value = 'All';
  $('applications-tbody').replaceChildren();
  updateDashboardStats(null);
  $('feedback-banner').hidden = true;

  ['application-dialog', 'delete-dialog'].forEach((id) => {
    const dialog = $(id);
    if (dialog && dialog.open) dialog.close();
  });
}

function setAuthNotice(message, type) {
  const box = $('auth-notice');
  if (!message) {
    box.hidden = true;
    box.textContent = '';
    return;
  }
  box.textContent = message;
  box.className = 'auth-notice notice-' + (type || 'info');
  box.hidden = false;
}

function showAuthView(notice, noticeType) {
  $('app-layout').hidden = true;
  $('auth-view').hidden = false;
  setAuthNotice(notice || '', noticeType);
  resetAuthForms();
  setActiveTab('login', false);
}

function showWorkspace(user) {
  state.user = user;
  renderUserFooter(user);
  $('auth-view').hidden = true;
  $('app-layout').hidden = false;
  setAuthNotice('', '');
}

async function handleSessionExpired() {
  resetWorkspaceState();
  await refreshCsrfToken();
  showAuthView('Session expired \u2014 please sign in again.', 'warning');
}

/* ------------------------------------------------------------------------------
 * 6. AUTH FORMS (tabs, sign in, register, demo, logout)
 * ------------------------------------------------------------------------------ */
const AUTH_FIELD_IDS = {
  username: 'reg-username',
  displayName: 'reg-display-name',
  email: 'reg-email',
  password: 'reg-password'
};

function setActiveTab(name, moveFocus) {
  document.querySelectorAll('.auth-tab').forEach((tab) => {
    const active = tab.dataset.tab === name;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && moveFocus) tab.focus();
  });
  $('panel-login').hidden = name !== 'login';
  $('panel-register').hidden = name !== 'register';
}

function clearAuthErrors() {
  ['login-error', 'register-error'].forEach((id) => showAlert(id, ''));
  document.querySelectorAll('#auth-view .form-error').forEach((span) => { span.textContent = ''; });
  document.querySelectorAll('#auth-view .form-control').forEach((field) => {
    field.removeAttribute('aria-invalid');
  });
}

function resetAuthForms() {
  $('login-form').reset();
  $('register-form').reset();
  clearAuthErrors();
}

function setAuthFieldError(inputId, message) {
  const input = $(inputId);
  const span = $(inputId + '-error');
  if (span) span.textContent = message;
  if (input) {
    if (message) {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', inputId + '-error');
    } else {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    }
  }
}

function onAuthenticated(user, welcome) {
  resetAuthForms();
  state.search = '';
  state.status = 'All';
  $('search-input').value = '';
  $('status-filter').value = 'All';
  showWorkspace(user);
  if (welcome) showFeedbackBanner(welcome, 'success');
  loadApplications();
}

async function handleLogin(event) {
  event.preventDefault();
  clearAuthErrors();

  const identifier = $('login-identifier').value.trim();
  const password = $('login-password').value;
  let valid = true;

  if (!identifier) {
    setAuthFieldError('login-identifier', 'Enter your username or email.');
    valid = false;
  }
  if (!password) {
    setAuthFieldError('login-password', 'Enter your password.');
    valid = false;
  }
  if (!valid) {
    (identifier ? $('login-password') : $('login-identifier')).focus();
    return;
  }

  const btn = $('login-submit');
  setButtonBusy(btn, true, 'Signing in...');
  try {
    const res = await apiRequest(API_AUTH, {
      method: 'POST',
      body: { action: 'login', identifier, password }
    });
    if (res.ok && res.data.authenticated && res.data.user) {
      onAuthenticated(res.data.user, 'Welcome back, ' + res.data.user.displayName + '.');
    } else {
      showAlert('login-error', describeFailure(res, 'Sign in failed. Please try again.'));
    }
  } catch (err) {
    showAlert('login-error', err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong. Please try again.');
  } finally {
    setButtonBusy(btn, false);
  }
}

function validateRegistration(values) {
  const errors = {};
  if (!/^[A-Za-z0-9_]{3,30}$/.test(values.username)) {
    errors.username = 'Username must be 3\u201330 characters: letters, numbers or underscores.';
  }
  const nameLength = Array.from(values.displayName).length;
  if (nameLength < 2 || nameLength > 60) {
    errors.displayName = 'Display name must be between 2 and 60 characters.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = 'Please enter a valid email address.';
  }
  const byteLength = new TextEncoder().encode(values.password).length;
  if (values.password.length < 8 || byteLength > 72) {
    errors.password = 'Password must be 8\u201372 characters long.';
  }
  return errors;
}

async function handleRegister(event) {
  event.preventDefault();
  clearAuthErrors();

  const values = {
    username: $('reg-username').value.trim(),
    displayName: $('reg-display-name').value.trim(),
    email: $('reg-email').value.trim(),
    password: $('reg-password').value
  };

  const clientErrors = validateRegistration(values);
  if (Object.keys(clientErrors).length > 0) {
    showRegistrationErrors(clientErrors);
    return;
  }

  const btn = $('register-submit');
  setButtonBusy(btn, true, 'Creating account...');
  try {
    const res = await apiRequest(API_AUTH, {
      method: 'POST',
      body: Object.assign({ action: 'register' }, values)
    });
    if (res.ok && res.data.authenticated && res.data.user) {
      onAuthenticated(res.data.user, 'Account created. Welcome, ' + res.data.user.displayName + '!');
    } else if ((res.status === 422 || res.status === 409) && res.data.errors) {
      showRegistrationErrors(res.data.errors);
    } else {
      showAlert('register-error', describeFailure(res, 'Could not create your account.'));
    }
  } catch (err) {
    showAlert('register-error', err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong. Please try again.');
  } finally {
    setButtonBusy(btn, false);
  }
}

/** Maps { username, displayName, email, password } errors onto their inline spans. */
function showRegistrationErrors(errors) {
  let firstField = null;
  Object.keys(AUTH_FIELD_IDS).forEach((key) => {
    if (errors[key]) {
      setAuthFieldError(AUTH_FIELD_IDS[key], String(errors[key]));
      if (!firstField) firstField = $(AUTH_FIELD_IDS[key]);
    }
  });
  if (firstField) {
    firstField.focus();
  } else {
    showAlert('register-error', 'Please check the form and try again.');
  }
}

async function handleDemoLogin(button) {
  const username = button.dataset.demoUser;
  const allDemoButtons = document.querySelectorAll('.demo-btn');
  clearAuthErrors();

  allDemoButtons.forEach((b) => { if (b !== button) b.disabled = true; });
  setButtonBusy(button, true, 'Signing in...');
  try {
    const res = await apiRequest(API_AUTH, {
      method: 'POST',
      body: { action: 'demo', username }
    });
    if (res.ok && res.data.authenticated && res.data.user) {
      onAuthenticated(res.data.user, 'Signed in as ' + res.data.user.displayName + ' (demo).');
    } else {
      setAuthNotice(describeFailure(res, 'Demo sign in failed.'), 'warning');
    }
  } catch (err) {
    setAuthNotice(err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong. Please try again.', 'warning');
  } finally {
    setButtonBusy(button, false);
    allDemoButtons.forEach((b) => { b.disabled = false; });
  }
}

async function handleLogout() {
  const btn = $('logout-btn');
  setButtonBusy(btn, true, 'Signing out...');
  try {
    const res = await apiRequest(API_AUTH, { method: 'POST', body: { action: 'logout' } });
    if (res.ok) {
      resetWorkspaceState();
      showAuthView('You have been signed out.', 'success');
    } else {
      showFeedbackBanner(describeFailure(res, 'Could not sign out. Please try again.'), 'danger');
    }
  } catch (err) {
    showFeedbackBanner(err.isNetwork ? NETWORK_MESSAGE : 'Could not sign out.', 'danger');
  } finally {
    setButtonBusy(btn, false);
  }
}

/* ------------------------------------------------------------------------------
 * 7. DASHBOARD STATS
 * ------------------------------------------------------------------------------ */
function updateDashboardStats(stats) {
  const s = stats || { total: 0, underReview: 0, interview: 0, offered: 0, rejected: 0 };
  $('stat-total').textContent = String(s.total);
  $('stat-review').textContent = String(s.underReview);
  $('stat-interview').textContent = String(s.interview);
  $('stat-offer').textContent = String(s.offered);
  $('stat-rejected').textContent = String(s.rejected);
}

/* ------------------------------------------------------------------------------
 * 8. LIST VIEW STATES (loading / error / table / empty)
 * ------------------------------------------------------------------------------ */
function setListView(mode, errorMessage) {
  $('loading-state').hidden = mode !== 'loading';
  $('error-state').hidden = mode !== 'error';
  $('table-container').hidden = mode !== 'table';
  $('empty-state').hidden = mode !== 'empty';
  $('applications').setAttribute('aria-busy', String(mode === 'loading'));

  if (mode === 'error') {
    $('error-state-text').textContent = errorMessage || "We couldn't load your applications.";
  }
}

function filtersAreActive() {
  return state.search.trim() !== '' || state.status !== 'All';
}

function renderCount() {
  const el = $('result-count');
  if (state.totalCount === 0) {
    el.textContent = '';
    return;
  }
  el.textContent = filtersAreActive()
    ? 'Showing ' + state.applications.length + ' of ' + state.totalCount
    : state.totalCount + (state.totalCount === 1 ? ' application' : ' applications');
}

function createStatusSelect(app) {
  const select = document.createElement('select');
  select.className = 'status-select ' + getStatusBadgeClass(app.status);
  select.setAttribute('aria-label', 'Status for ' + app.company);
  select.dataset.id = String(app.id);

  VALID_STATUSES.forEach((status) => {
    const option = document.createElement('option');
    option.value = status;
    option.textContent = status;
    select.appendChild(option);
  });
  select.value = app.status;
  return select;
}

function createApplicationRow(app) {
  const tr = document.createElement('tr');
  tr.setAttribute('data-id', String(app.id));

  // Company
  const tdCompany = document.createElement('td');
  tdCompany.setAttribute('data-label', 'Company');
  const companyCell = document.createElement('div');
  companyCell.className = 'company-cell';
  const avatar = document.createElement('span');
  avatar.className = 'company-avatar';
  avatar.setAttribute('aria-hidden', 'true');
  avatar.textContent = app.company && app.company.trim() ? Array.from(app.company.trim())[0].toUpperCase() : '?';
  const nameSpan = document.createElement('span');
  nameSpan.className = 'company-name';
  nameSpan.textContent = app.company || 'Unknown Company';
  companyCell.appendChild(avatar);
  companyCell.appendChild(nameSpan);
  tdCompany.appendChild(companyCell);
  tr.appendChild(tdCompany);

  // Position
  const tdPosition = document.createElement('td');
  tdPosition.setAttribute('data-label', 'Job Position');
  tdPosition.textContent = app.position || 'N/A';
  tr.appendChild(tdPosition);

  // Location
  const tdLocation = document.createElement('td');
  tdLocation.setAttribute('data-label', 'Location');
  tdLocation.textContent = app.location || 'Not specified';
  tr.appendChild(tdLocation);

  // Date
  const tdDate = document.createElement('td');
  tdDate.setAttribute('data-label', 'Applied Date');
  const timeElem = document.createElement('time');
  timeElem.setAttribute('datetime', app.applicationDate || '');
  timeElem.textContent = formatDate(app.applicationDate);
  tdDate.appendChild(timeElem);
  tr.appendChild(tdDate);

  // Status (inline PATCH select)
  const tdStatus = document.createElement('td');
  tdStatus.setAttribute('data-label', 'Status');
  tdStatus.appendChild(createStatusSelect(app));
  tr.appendChild(tdStatus);

  // Actions
  const tdActions = document.createElement('td');
  tdActions.setAttribute('data-label', 'Actions');
  const group = document.createElement('div');
  group.className = 'action-buttons';

  const editBtn = document.createElement('button');
  editBtn.type = 'button';
  editBtn.className = 'btn-action btn-edit';
  editBtn.setAttribute('data-id', String(app.id));
  editBtn.setAttribute('aria-label', 'Edit application for ' + app.company);
  editBtn.title = 'Edit Application';
  editBtn.textContent = 'Edit';

  const deleteBtn = document.createElement('button');
  deleteBtn.type = 'button';
  deleteBtn.className = 'btn-action btn-delete';
  deleteBtn.setAttribute('data-id', String(app.id));
  deleteBtn.setAttribute('aria-label', 'Delete application for ' + app.company);
  deleteBtn.title = 'Delete Application';
  deleteBtn.textContent = 'Delete';

  group.appendChild(editBtn);
  group.appendChild(deleteBtn);
  tdActions.appendChild(group);
  tr.appendChild(tdActions);

  return tr;
}

function renderApplications() {
  const tbody = $('applications-tbody');
  tbody.replaceChildren();
  renderCount();

  if (state.applications.length === 0) {
    const titleEl = $('empty-state-title');
    const textEl = $('empty-state-text');
    const resetBtn = $('reset-filters-btn');

    if (state.totalCount === 0) {
      titleEl.textContent = 'No applications yet';
      textEl.textContent = "You haven't added any internship applications yet. Click '+ Add Application' above to record your first one.";
      resetBtn.hidden = true;
    } else {
      titleEl.textContent = 'No applications found';
      textEl.textContent = 'No internship records match your current filter or search criteria.';
      resetBtn.hidden = false;
    }
    setListView('empty');
    return;
  }

  const fragment = document.createDocumentFragment();
  state.applications.forEach((app) => fragment.appendChild(createApplicationRow(app)));
  tbody.appendChild(fragment);
  setListView('table');
}

/* ------------------------------------------------------------------------------
 * 9. LOADING APPLICATIONS (debounced search / filter / sort, stale-safe)
 * ------------------------------------------------------------------------------ */
async function loadApplications() {
  state.requestSeq += 1;
  const seq = state.requestSeq;

  if (state.abortController) state.abortController.abort();
  const controller = new AbortController();
  state.abortController = controller;

  setListView('loading');

  const params = new URLSearchParams({
    q: state.search.trim(),
    status: state.status,
    sort: state.sort
  });

  try {
    const res = await apiRequest(API_APPS + '?' + params.toString(), { signal: controller.signal });
    if (seq !== state.requestSeq) return; // a newer request superseded this one

    if (res.status === 401) {
      await handleSessionExpired();
      return;
    }
    if (!res.ok || !Array.isArray(res.data.applications)) {
      const message = res.status >= 500
        ? 'The server ran into a problem loading your applications.'
        : describeFailure(res, "We couldn't load your applications.");
      setListView('error', message);
      return;
    }

    state.applications = res.data.applications;
    state.totalCount = Number(res.data.totalCount) || 0;
    updateDashboardStats(res.data.stats);
    renderApplications();
  } catch (err) {
    if (err && err.name === 'AbortError') return;
    if (seq !== state.requestSeq) return;
    setListView('error', err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong while loading.');
  }
}

function scheduleSearch() {
  if (searchDebounceId) clearTimeout(searchDebounceId);
  searchDebounceId = setTimeout(() => {
    state.search = $('search-input').value;
    loadApplications();
  }, SEARCH_DEBOUNCE_MS);
}

/* ------------------------------------------------------------------------------
 * 10. INLINE STATUS UPDATE (PATCH)
 * ------------------------------------------------------------------------------ */
async function handleInlineStatusChange(select) {
  const id = Number(select.dataset.id);
  const app = state.applications.find((a) => a.id === id);
  if (!app) return;

  const previous = app.status;
  const next = select.value;
  if (next === previous) return;

  select.disabled = true;
  select.setAttribute('aria-busy', 'true');

  try {
    const res = await apiRequest(API_APPS + '?id=' + encodeURIComponent(String(id)), {
      method: 'PATCH',
      body: { status: next }
    });

    if (res.status === 401) {
      await handleSessionExpired();
      return;
    }

    if (res.ok && res.data.application) {
      Object.assign(app, res.data.application);
      select.className = 'status-select ' + getStatusBadgeClass(app.status);
      select.value = app.status;
      updateDashboardStats(res.data.stats);
      showFeedbackBanner('Status for "' + app.company + '" changed to ' + app.status + '.', 'success');

      // A row that no longer matches the active status filter should leave the list.
      if (state.status !== 'All' && app.status !== state.status) loadApplications();
    } else {
      select.value = previous;
      showFeedbackBanner(describeFailure(res, 'Could not update the status.'), 'danger');
    }
  } catch (err) {
    select.value = previous;
    showFeedbackBanner(err.isNetwork ? NETWORK_MESSAGE : 'Could not update the status.', 'danger');
  } finally {
    select.disabled = false;
    select.removeAttribute('aria-busy');
  }
}

/* ------------------------------------------------------------------------------
 * 11. APPLICATION FORM VALIDATION (client side)
 * ------------------------------------------------------------------------------ */
const FIELD_ERROR_IDS = {
  'app-company': 'company-error',
  'app-position': 'position-error',
  'app-location': 'location-error',
  'app-date': 'date-error',
  'app-status': 'status-error',
  'app-url': 'url-error',
  'app-notes': 'notes-error'
};

// API field name -> form control id (also the order used to focus the first error)
const SERVER_FIELD_TO_INPUT = {
  company: 'app-company',
  position: 'app-position',
  location: 'app-location',
  applicationDate: 'app-date',
  status: 'app-status',
  jobUrl: 'app-url',
  notes: 'app-notes'
};

function getValidatedFields() {
  return Object.keys(FIELD_ERROR_IDS).map((id) => $(id)).filter(Boolean);
}

function setFieldError(field, message) {
  const errorEl = $(FIELD_ERROR_IDS[field.id]);
  if (errorEl) errorEl.textContent = message;
  if (message) {
    field.setAttribute('aria-invalid', 'true');
    if (errorEl) field.setAttribute('aria-describedby', errorEl.id);
  } else {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}

function clearAllErrors() {
  document.querySelectorAll('#application-form .form-error').forEach((span) => { span.textContent = ''; });
  getValidatedFields().forEach((field) => {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  });
  showAlert('dialog-error', '');
}

function getNativeErrorMessage(field) {
  const v = field.validity;
  switch (field.id) {
    case 'app-company':
      return v.valueMissing ? 'Company name is required.' : 'Company name must be between 2 and 50 characters.';
    case 'app-position':
      return v.valueMissing ? 'Job position is required.' : 'Job position must be between 2 and 50 characters.';
    case 'app-location':
      return v.valueMissing ? 'Location is required.' : 'Location cannot exceed 50 characters.';
    case 'app-date':
      if (v.badInput) return 'Please enter a valid calendar date.';
      if (v.valueMissing) return 'Application date is required.';
      if (v.rangeOverflow) return 'Application date cannot be more than 30 days in the future.';
      return 'Please enter a valid calendar date.';
    case 'app-status':
      return 'Please select a valid status option.';
    case 'app-url':
      return 'Please enter a valid website URL (e.g. https://example.com).';
    case 'app-notes':
      return 'Notes cannot exceed 300 characters.';
    default:
      return field.validationMessage || 'Please correct this field.';
  }
}

function getCustomErrorMessage(field) {
  const value = field.value.trim();
  switch (field.id) {
    case 'app-company':
      if (!value) return 'Company name is required.';
      return value.length < 2 || value.length > 50 ? 'Company name must be between 2 and 50 characters.' : '';
    case 'app-position':
      if (!value) return 'Job position is required.';
      return value.length < 2 || value.length > 50 ? 'Job position must be between 2 and 50 characters.' : '';
    case 'app-location':
      if (!value) return 'Location is required.';
      return value.length > 50 ? 'Location cannot exceed 50 characters.' : '';
    case 'app-date':
      return validateApplicationDate(value).error;
    case 'app-status':
      return VALID_STATUSES.includes(value) ? '' : 'Please select a valid status option.';
    case 'app-url':
      return value && !isValidUrl(value) ? 'Please enter a valid website URL (e.g. https://example.com).' : '';
    case 'app-notes':
      return value.length > 300 ? 'Notes cannot exceed 300 characters.' : '';
    default:
      return '';
  }
}

/** Native constraints first, then custom rules (registered via setCustomValidity). */
function validateField(field) {
  field.setCustomValidity('');
  if (!field.validity.valid) return getNativeErrorMessage(field);
  const custom = getCustomErrorMessage(field);
  if (custom) field.setCustomValidity(custom);
  return custom;
}

function handleFieldInvalid(event) {
  const field = event.target;
  if (!(field instanceof HTMLElement) || !FIELD_ERROR_IDS[field.id]) return;

  event.preventDefault();
  const message = field.validity.customError ? field.validationMessage : getNativeErrorMessage(field);
  setFieldError(field, message);

  const form = field.form;
  if (form) {
    const firstInvalid = Array.from(form.elements).find((el) => el.willValidate && !el.validity.valid);
    if (firstInvalid === field) field.focus();
  }
}

function handleFieldEdit(event) {
  const field = event.target;
  if (!(field instanceof HTMLElement) || !FIELD_ERROR_IDS[field.id]) return;
  const message = validateField(field);
  const errorEl = $(FIELD_ERROR_IDS[field.id]);
  if (errorEl && errorEl.textContent) setFieldError(field, message);
}

function prepareFormForValidation() {
  clearAllErrors();
  getValidatedFields().forEach((field) => validateField(field));
}

/** Safety net on submit; returns the trimmed payload when everything is valid. */
function validateApplicationForm() {
  clearAllErrors();
  let firstInvalid = null;

  getValidatedFields().forEach((field) => {
    const message = validateField(field);
    if (message) {
      setFieldError(field, message);
      if (!firstInvalid) firstInvalid = field;
    }
  });

  if (firstInvalid) {
    firstInvalid.focus();
    return { isValid: false, data: null };
  }

  return {
    isValid: true,
    data: {
      company: $('app-company').value.trim(),
      position: $('app-position').value.trim(),
      location: $('app-location').value.trim(),
      applicationDate: $('app-date').value.trim(),
      status: $('app-status').value.trim(),
      jobUrl: $('app-url').value.trim(),
      notes: $('app-notes').value.trim()
    }
  };
}

/** Displays API 422 errors under their fields and focuses the first one. */
function showServerFieldErrors(errors) {
  let firstField = null;
  const handled = new Set();

  Object.keys(SERVER_FIELD_TO_INPUT).forEach((key) => {
    if (!errors[key]) return;
    const field = $(SERVER_FIELD_TO_INPUT[key]);
    if (!field) return;
    setFieldError(field, String(errors[key]));
    handled.add(key);
    if (!firstField) firstField = field;
  });

  const unmapped = Object.keys(errors).filter((key) => !handled.has(key));
  if (unmapped.length > 0) showAlert('dialog-error', String(errors[unmapped[0]]));
  if (firstField) firstField.focus();
}

/* ------------------------------------------------------------------------------
 * 12. ADD / EDIT DIALOG
 * ------------------------------------------------------------------------------ */
function setSavingState(saving) {
  state.isSaving = saving;
  setButtonBusy($('save-app-btn'), saving, 'Saving...');
  $('cancel-dialog-btn').disabled = saving;
  $('close-dialog-btn').disabled = saving;
}

function resetDialogMode() {
  $('dialog-title').textContent = 'New Application';
  $('save-app-btn').textContent = 'Save Application';
  $('app-id').value = '';
  $('application-form').reset();
  getValidatedFields().forEach((field) => field.setCustomValidity(''));

  const charCount = $('notes-char-count');
  charCount.textContent = 'Max 300 characters';
  charCount.classList.remove('is-over');
  clearAllErrors();

  state.isSaving = false;
  $('save-app-btn').disabled = false;
  $('save-app-btn').removeAttribute('aria-busy');
  delete $('save-app-btn').dataset.idleLabel;
  $('cancel-dialog-btn').disabled = false;
  $('close-dialog-btn').disabled = false;
}

function openApplicationDialog(mode, appId) {
  const dialog = $('application-dialog');
  resetDialogMode();

  if (mode === 'edit') {
    const target = state.applications.find((a) => a.id === Number(appId));
    if (!target) return;

    $('dialog-title').textContent = 'Edit Application';
    $('save-app-btn').textContent = 'Save Changes';
    $('app-id').value = String(target.id);
    $('app-company').value = target.company || '';
    $('app-position').value = target.position || '';
    $('app-location').value = target.location || '';
    $('app-date').value = target.applicationDate || '';
    $('app-status').value = target.status || '';
    $('app-url').value = target.jobUrl || '';
    $('app-notes').value = target.notes || '';
    $('notes-char-count').textContent = (target.notes || '').length + ' / 300 characters';
  }

  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');

  setTimeout(() => $('app-company').focus(), 50);
}

function closeApplicationDialog() {
  const dialog = $('application-dialog');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
  resetDialogMode();
}

async function handleFormSubmit(event) {
  event.preventDefault();
  if (state.isSaving) return;

  const validation = validateApplicationForm();
  if (!validation.isValid) return;

  const idValue = $('app-id').value;
  const existingId = idValue ? Number(idValue) : null;

  setSavingState(true);
  try {
    const url = existingId
      ? API_APPS + '?id=' + encodeURIComponent(String(existingId))
      : API_APPS;
    const res = await apiRequest(url, {
      method: existingId ? 'PUT' : 'POST',
      body: validation.data
    });

    if (res.status === 401) {
      await handleSessionExpired();
      return;
    }

    if (res.ok && res.data.application) {
      const company = res.data.application.company;
      updateDashboardStats(res.data.stats);
      closeApplicationDialog();
      showFeedbackBanner(
        existingId
          ? 'Application for "' + company + '" updated successfully.'
          : 'New application for "' + company + '" added successfully.',
        'success'
      );
      loadApplications();
    } else if (res.status === 422 && res.data.errors) {
      showServerFieldErrors(res.data.errors);
    } else if (res.status === 404 && existingId) {
      closeApplicationDialog();
      showFeedbackBanner('That application no longer exists.', 'danger');
      loadApplications();
    } else {
      showAlert('dialog-error', describeFailure(res, 'Could not save the application. Please try again.'));
    }
  } catch (err) {
    showAlert('dialog-error', err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong. Please try again.');
  } finally {
    // The dialog may already have been reset/closed; only touch it if still saving.
    if (state.isSaving) setSavingState(false);
  }
}

/* ------------------------------------------------------------------------------
 * 13. DELETE CONFIRMATION DIALOG
 * ------------------------------------------------------------------------------ */
function openDeleteDialog(appId) {
  const app = state.applications.find((a) => a.id === Number(appId));
  if (!app) return;

  state.deleteTarget = app;
  $('delete-company').textContent = app.company;
  $('delete-position').textContent = app.position;
  showAlert('delete-error', '');

  const dialog = $('delete-dialog');
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', '');
  $('delete-cancel-btn').focus();
}

function closeDeleteDialog() {
  const dialog = $('delete-dialog');
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
  state.deleteTarget = null;
}

function setDeletingState(deleting) {
  state.isDeleting = deleting;
  setButtonBusy($('delete-confirm-btn'), deleting, 'Deleting...');
  $('delete-cancel-btn').disabled = deleting;
}

async function handleConfirmDelete() {
  const target = state.deleteTarget;
  if (!target || state.isDeleting) return;

  setDeletingState(true);
  try {
    const res = await apiRequest(API_APPS + '?id=' + encodeURIComponent(String(target.id)), {
      method: 'DELETE'
    });

    if (res.status === 401) {
      setDeletingState(false);
      await handleSessionExpired();
      return;
    }

    if (res.ok) {
      updateDashboardStats(res.data.stats);
      closeDeleteDialog();
      showFeedbackBanner('Application for "' + target.company + '" was deleted.', 'danger');
      loadApplications();
    } else if (res.status === 404) {
      closeDeleteDialog();
      showFeedbackBanner('That application was already removed.', 'danger');
      loadApplications();
    } else {
      showAlert('delete-error', describeFailure(res, 'Could not delete the application. Please try again.'));
    }
  } catch (err) {
    showAlert('delete-error', err.isNetwork ? NETWORK_MESSAGE : 'Something went wrong. Please try again.');
  } finally {
    setDeletingState(false);
  }
}

/* ------------------------------------------------------------------------------
 * 14. EVENT BINDINGS & INIT
 * ------------------------------------------------------------------------------ */
function setApplicationDateBoundary() {
  const now = new Date();
  const maxDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 30);
  const y = maxDate.getFullYear();
  const m = String(maxDate.getMonth() + 1).padStart(2, '0');
  const d = String(maxDate.getDate()).padStart(2, '0');
  $('app-date').max = y + '-' + m + '-' + d;
}

function setupAuthListeners() {
  document.querySelectorAll('.auth-tab').forEach((tab) => {
    tab.addEventListener('click', () => setActiveTab(tab.dataset.tab, false));
    tab.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveTab(tab.dataset.tab === 'login' ? 'register' : 'login', true);
      }
    });
  });

  $('login-form').addEventListener('submit', handleLogin);
  $('register-form').addEventListener('submit', handleRegister);

  document.querySelectorAll('.demo-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleDemoLogin(btn));
  });

  $('logout-btn').addEventListener('click', handleLogout);
}

function setupWorkspaceListeners() {
  $('open-modal-btn').addEventListener('click', () => openApplicationDialog('add'));
  $('close-dialog-btn').addEventListener('click', closeApplicationDialog);
  $('cancel-dialog-btn').addEventListener('click', closeApplicationDialog);

  const appDialog = $('application-dialog');
  appDialog.addEventListener('cancel', (event) => {
    if (state.isSaving) event.preventDefault(); // block ESC while a save is in flight
  });
  appDialog.addEventListener('close', resetDialogMode);

  const form = $('application-form');
  form.addEventListener('submit', handleFormSubmit);
  form.addEventListener('invalid', handleFieldInvalid, true);
  getValidatedFields().forEach((field) => {
    field.addEventListener('input', handleFieldEdit);
    field.addEventListener('change', handleFieldEdit);
  });
  $('save-app-btn').addEventListener('click', prepareFormForValidation);

  const notes = $('app-notes');
  notes.addEventListener('input', () => {
    const length = notes.value.length;
    const counter = $('notes-char-count');
    counter.textContent = length + ' / 300 characters';
    counter.classList.toggle('is-over', length > 300);
  });

  // Delete dialog
  const deleteDialog = $('delete-dialog');
  deleteDialog.addEventListener('cancel', (event) => {
    if (state.isDeleting) event.preventDefault();
  });
  deleteDialog.addEventListener('close', () => { state.deleteTarget = null; });
  $('delete-cancel-btn').addEventListener('click', closeDeleteDialog);
  $('delete-confirm-btn').addEventListener('click', handleConfirmDelete);

  // Table delegation: Edit / Delete clicks and inline status changes
  const tbody = $('applications-tbody');
  tbody.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    const editBtn = target.closest('.btn-edit');
    if (editBtn) {
      openApplicationDialog('edit', editBtn.getAttribute('data-id'));
      return;
    }
    const deleteBtn = target.closest('.btn-delete');
    if (deleteBtn) openDeleteDialog(deleteBtn.getAttribute('data-id'));
  });
  tbody.addEventListener('change', (event) => {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.classList.contains('status-select')) {
      handleInlineStatusChange(target);
    }
  });

  // Search / filter / sort / refresh / retry / clear
  $('search-input').addEventListener('input', scheduleSearch);

  $('status-filter').addEventListener('change', (event) => {
    state.status = event.target.value;
    loadApplications();
  });

  $('sort-select').addEventListener('change', (event) => {
    state.sort = VALID_SORTS.includes(event.target.value) ? event.target.value : 'newest';
    savePrefs();
    loadApplications();
  });

  $('refresh-btn').addEventListener('click', loadApplications);
  $('retry-btn').addEventListener('click', loadApplications);

  $('reset-filters-btn').addEventListener('click', () => {
    state.search = '';
    state.status = 'All';
    $('search-input').value = '';
    $('status-filter').value = 'All';
    loadApplications();
  });

  // Sidebar active link state
  const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');
  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      if (link.getAttribute('target') === '_blank') return; // report opens in a new tab
      navLinks.forEach((l) => {
        l.classList.remove('active');
        l.removeAttribute('aria-current');
      });
      link.classList.add('active');
      link.setAttribute('aria-current', 'page');
    });
  });
}

function readInitialState() {
  try {
    const node = $('initial-state');
    return node ? JSON.parse(node.textContent) : { authenticated: false, user: null };
  } catch (err) {
    return { authenticated: false, user: null };
  }
}

function initApp() {
  // Theme (the inline head script already applied it; sync the toggle buttons)
  applyTheme(currentTheme());
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', toggleTheme);
  });

  // Saved sort preference
  const prefs = readPrefs();
  if (VALID_SORTS.includes(prefs.sort)) state.sort = prefs.sort;
  $('sort-select').value = state.sort;

  // CSRF token from the server-rendered meta tag
  const meta = document.querySelector('meta[name="csrf-token"]');
  state.csrfToken = meta ? meta.getAttribute('content') || '' : '';

  setApplicationDateBoundary();
  setupAuthListeners();
  setupWorkspaceListeners();

  const initial = readInitialState();
  if (initial.authenticated && initial.user) {
    state.user = initial.user;
    renderUserFooter(initial.user);
    loadApplications();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
