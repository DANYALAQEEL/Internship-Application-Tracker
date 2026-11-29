<?php
declare(strict_types=1);

/** Allowed application statuses (same list as VALID_STATUSES in app.js). */
const APPLICATION_STATUSES = ['Applied', 'Under Review', 'Interview', 'Offered', 'Rejected'];

/** Timezone used to decide what "today" means for the future-date limit. */
const VALIDATION_TIMEZONE = 'Asia/Karachi';

/**
 * Reads one field as a trimmed string.
 * Missing/null becomes ''. Arrays/objects are reported as invalid via $typeOk.
 */
function readTrimmedField(array $input, string $key, bool &$typeOk): string
{
    $typeOk = true;
    $value = $input[$key] ?? '';

    if ($value === null) {
        return '';
    }
    if (is_array($value) || is_bool($value)) {
        $typeOk = false;
        return '';
    }

    $string = (string) $value;
    // Trim Unicode whitespace too (e.g. non-breaking space), not just ASCII.
    $trimmed = preg_replace('/^[\p{Z}\s]+|[\p{Z}\s]+$/u', '', $string);

    return is_string($trimmed) ? $trimmed : trim($string);
}

/**
 * Validates an application payload (camelCase keys, as sent by the browser).
 *
 * @param DateTimeImmutable|null $today Override for tests; defaults to today in Asia/Karachi.
 * @return array{isValid:bool, errors:array<string,string>, data:array<string,string>}
 */
function validateApplicationInput(array $input, ?DateTimeImmutable $today = null): array
{
    $errors = [];
    $data = [];

    $field = static function (string $key) use ($input, &$errors): string {
        $typeOk = true;
        $value = readTrimmedField($input, $key, $typeOk);
        if (!$typeOk) {
            $errors[$key] = 'Invalid value.';
        }
        return $value;
    };

    // --- company -----------------------------------------------------------
    $company = $field('company');
    if (!isset($errors['company'])) {
        if ($company === '') {
            $errors['company'] = 'Company name is required.';
        } elseif (mb_strlen($company) < 2 || mb_strlen($company) > 50) {
            $errors['company'] = 'Company name must be between 2 and 50 characters.';
        }
    }
    $data['company'] = $company;

    // --- position ----------------------------------------------------------
    $position = $field('position');
    if (!isset($errors['position'])) {
        if ($position === '') {
            $errors['position'] = 'Job position is required.';
        } elseif (mb_strlen($position) < 2 || mb_strlen($position) > 50) {
            $errors['position'] = 'Job position must be between 2 and 50 characters.';
        }
    }
    $data['position'] = $position;

    // --- location ----------------------------------------------------------
    $location = $field('location');
    if (!isset($errors['location'])) {
        if ($location === '') {
            $errors['location'] = 'Location is required.';
        } elseif (mb_strlen($location) > 50) {
            $errors['location'] = 'Location cannot exceed 50 characters.';
        }
    }
    $data['location'] = $location;

    // --- applicationDate ---------------------------------------------------
    $date = $field('applicationDate');
    if (!isset($errors['applicationDate'])) {
        $dateError = validateApplicationDate($date, $today);
        if ($dateError !== '') {
            $errors['applicationDate'] = $dateError;
        }
    }
    $data['applicationDate'] = $date;

    // --- status ------------------------------------------------------------
    $status = $field('status');
    if (!isset($errors['status']) && !in_array($status, APPLICATION_STATUSES, true)) {
        $errors['status'] = 'Please select a valid status option.';
    }
    $data['status'] = $status;

    // --- jobUrl (optional) -------------------------------------------------
    $jobUrl = $field('jobUrl');
    if (!isset($errors['jobUrl']) && $jobUrl !== '' && !isValidHttpUrl($jobUrl)) {
        $errors['jobUrl'] = 'Please enter a valid website URL (e.g. https://example.com).';
    }
    $data['jobUrl'] = $jobUrl;

    // --- notes (optional) --------------------------------------------------
    $notes = $field('notes');
    if (!isset($errors['notes']) && mb_strlen($notes) > 300) {
        $errors['notes'] = 'Notes cannot exceed 300 characters.';
    }
    $data['notes'] = $notes;

    return [
        'isValid' => $errors === [],
        'errors'  => $errors,
        'data'    => $data,
    ];
}

/** Returns '' when the date is acceptable, otherwise the error message. */
function validateApplicationDate(string $date, ?DateTimeImmutable $today = null): string
{
    if ($date === '') {
        return 'Application date is required.';
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/D', $date)) {
        return 'Date must be formatted as YYYY-MM-DD.';
    }

    [$year, $month, $day] = array_map('intval', explode('-', $date));
    if (!checkdate($month, $day, $year)) {
        return 'Please enter a valid calendar date.';
    }

    $base = $today ?? new DateTimeImmutable('today', new DateTimeZone(VALIDATION_TIMEZONE));
    $latestAllowed = $base->modify('+30 days')->format('Y-m-d');

    // ISO dates compare correctly as strings.
    if ($date > $latestAllowed) {
        return 'Application date cannot be more than 30 days in the future.';
    }
    return '';
}

/** Only absolute http/https URLs are accepted (blocks javascript:, data:, ftp:, ...). */
function isValidHttpUrl(string $url): bool
{
    if (mb_strlen($url) > 2048) {
        return false;
    }
    if (filter_var($url, FILTER_VALIDATE_URL) === false) {
        return false;
    }
    $scheme = parse_url($url, PHP_URL_SCHEME);

    return is_string($scheme) && in_array(strtolower($scheme), ['http', 'https'], true);
}

/**
 * Validates sign-up input: username, displayName, email, password.
 * The username and email are normalised to lowercase before checking.
 *
 * @return array{isValid:bool, errors:array<string,string>, data:array<string,string>}
 */
function validateRegistrationInput(array $input): array
{
    $errors = [];
    $data = [];

    $read = static function (string $key) use ($input, &$errors): string {
        $typeOk = true;
        $value = readTrimmedField($input, $key, $typeOk);
        if (!$typeOk) {
            $errors[$key] = 'Invalid value.';
        }
        return $value;
    };

    // --- username ----------------------------------------------------------
    $username = mb_strtolower($read('username'));
    if (!isset($errors['username'])) {
        if ($username === '') {
            $errors['username'] = 'Username is required.';
        } elseif (!preg_match('/^[a-z0-9_]{3,30}$/D', $username)) {
            $errors['username'] = 'Username must be 3-30 characters: lowercase letters, numbers, or underscores.';
        }
    }
    $data['username'] = $username;

    // --- displayName -------------------------------------------------------
    $displayName = $read('displayName');
    if (!isset($errors['displayName'])) {
        if ($displayName === '') {
            $errors['displayName'] = 'Display name is required.';
        } elseif (mb_strlen($displayName) < 2 || mb_strlen($displayName) > 60) {
            $errors['displayName'] = 'Display name must be between 2 and 60 characters.';
        }
    }
    $data['displayName'] = $displayName;

    // --- email -------------------------------------------------------------
    $email = mb_strtolower($read('email'));
    if (!isset($errors['email'])) {
        if ($email === '') {
            $errors['email'] = 'Email is required.';
        } elseif (mb_strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $errors['email'] = 'Please enter a valid email address.';
        }
    }
    $data['email'] = $email;

    // --- password (never trimmed) -----------------------------------------
    $rawPassword = $input['password'] ?? '';
    $password = is_string($rawPassword) ? $rawPassword : '';
    if (!is_string($rawPassword) && $rawPassword !== null) {
        $errors['password'] = 'Invalid value.';
    } elseif ($password === '') {
        $errors['password'] = 'Password is required.';
    } elseif (mb_strlen($password) < 8) {
        $errors['password'] = 'Password must be at least 8 characters.';
    } elseif (strlen($password) > 72) {
        // bcrypt silently ignores bytes beyond 72.
        $errors['password'] = 'Password cannot exceed 72 bytes.';
    }
    $data['password'] = $password;

    return [
        'isValid' => $errors === [],
        'errors'  => $errors,
        'data'    => $data,
    ];
}
