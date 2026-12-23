import { Router } from 'express';
import { Application, ALLOWED_STATUSES } from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

/**
 * Prevents spreadsheet formula injection (=, +, -, @, tab, CR) and quotes CSV values cleanly.
 */
export function escapeCsvCell(raw) {
  let str = raw === null || raw === undefined ? '' : String(raw);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * GET /api/exports/applications.csv?status=All&includePrivate=false
 */
router.get('/applications.csv', async (req, res, next) => {
  try {
    const { status = 'All', includePrivate = 'false' } = req.query;
    if (status !== 'All' && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status filter for CSV export.' });
    }

    const withPrivate = includePrivate === 'true';
    const filter = { userId: req.user._id };
    if (status !== 'All') filter.status = status;

    const apps = await Application.find(filter).sort({ applicationDate: -1 });

    const headers = [
      'Company',
      'Position',
      'Location',
      'Work Mode',
      'Applied Date',
      'Stage',
      'Priority',
      'Stipend',
      'Resume Version',
      'Readiness %',
      'Interviews Count',
      'Pending Reminders',
      'Notes',
    ];
    if (withPrivate) headers.push('Private Notes (Owner Only)');

    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const app of apps) {
      const json = app.toSafeJSON(req.user._id);
      const pendingRem = (json.reminders || []).filter((r) => !r.completed).length;
      const row = [
        json.company,
        json.position,
        json.location,
        json.workMode,
        json.applicationDate,
        json.status,
        json.priority,
        json.stipend,
        json.resumeVersion,
        `${json.checklistSummary?.percent ?? 0}%`,
        (json.interviews || []).length,
        pendingRem,
        json.notes,
      ];
      if (withPrivate) row.push(json.privateNotes || '');
      lines.push(row.map(escapeCsvCell).join(','));
    }

    const csvBody = `${lines.join('\r\n')}\r\n`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="interntrack-${req.user.username}-export.csv"`
    );
    return res.status(200).send(csvBody);
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/exports/applications.json?includePrivate=false
 */
router.get('/applications.json', async (req, res, next) => {
  try {
    const withPrivate = req.query.includePrivate === 'true';
    const apps = await Application.find({ userId: req.user._id }).sort({ applicationDate: -1 });

    const records = apps.map((app) => {
      const safe = app.toSafeJSON(req.user._id);
      if (!withPrivate) {
        delete safe.privateNotes;
      }
      return safe;
    });

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="interntrack-${req.user.username}-export.json"`
    );
    return res.json({
      exportedAt: new Date().toISOString(),
      owner: {
        username: req.user.username,
        displayName: req.user.displayName,
      },
      includePrivateNotes: withPrivate,
      totalRecords: records.length,
      applications: records,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
