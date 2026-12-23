import { Router } from 'express';
import { Application } from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';
import { isValidObjectId } from './applications.js';

const router = Router();
router.use(requireAuth);

export function classifyUrgency(rem, now = new Date()) {
  if (rem.completed) return 'completed';
  const due = new Date(rem.dueAt);
  const diffMs = due.getTime() - now.getTime();
  if (diffMs < 0) return 'overdue';
  if (diffMs <= 24 * 60 * 60 * 1000) return 'due_today';
  if (diffMs <= 72 * 60 * 60 * 1000) return 'due_soon';
  return 'upcoming';
}

async function loadOwnedAppById(appId, userId, res) {
  if (!isValidObjectId(appId)) {
    res.status(404).json({ error: 'Application not found.' });
    return null;
  }
  const app = await Application.findById(appId);
  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return null;
  }
  if (app.userId.toString() !== userId.toString()) {
    res.status(403).json({ error: 'Forbidden. You do not own this application record.' });
    return null;
  }
  return app;
}

/**
 * GET /api/reminders?filter=all|urgent|overdue|pending|completed
 */
router.get('/', async (req, res, next) => {
  try {
    const { filter = 'all' } = req.query;
    const allowedFilters = ['all', 'urgent', 'overdue', 'pending', 'completed'];
    if (!allowedFilters.includes(filter)) {
      return res.status(400).json({ error: 'Invalid reminder filter.' });
    }

    const apps = await Application.find({
      userId: req.user._id,
      'reminders.0': { $exists: true },
    }).select('company position status reminders');

    const now = new Date();
    const allReminders = [];
    const summary = { total: 0, overdue: 0, dueToday: 0, dueSoon: 0, upcoming: 0, completed: 0 };

    for (const app of apps) {
      for (const rem of app.reminders) {
        const urgency = classifyUrgency(rem, now);
        summary.total += 1;
        if (urgency === 'overdue') summary.overdue += 1;
        else if (urgency === 'due_today') summary.dueToday += 1;
        else if (urgency === 'due_soon') summary.dueSoon += 1;
        else if (urgency === 'upcoming') summary.upcoming += 1;
        else if (urgency === 'completed') summary.completed += 1;

        allReminders.push({
          id: rem._id.toString(),
          applicationId: app._id.toString(),
          company: app.company,
          position: app.position,
          applicationStatus: app.status,
          title: rem.title,
          dueAt: rem.dueAt,
          category: rem.category,
          completed: rem.completed,
          snoozedCount: rem.snoozedCount,
          urgency,
        });
      }
    }

    allReminders.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return new Date(a.dueAt) - new Date(b.dueAt);
    });

    const filtered = allReminders.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'urgent') {
        return ['overdue', 'due_today', 'due_soon'].includes(item.urgency);
      }
      if (filter === 'overdue') return item.urgency === 'overdue';
      if (filter === 'pending') return !item.completed;
      if (filter === 'completed') return item.completed;
      return true;
    });

    return res.json({
      reminders: filtered,
      summary: {
        ...summary,
        urgentCount: summary.overdue + summary.dueToday + summary.dueSoon,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reminders/:applicationId
 */
router.post('/:applicationId', async (req, res, next) => {
  try {
    const app = await loadOwnedAppById(req.params.applicationId, req.user._id, res);
    if (!app) return;

    const { title, dueAt, category = 'Follow-up' } = req.body || {};
    const parsedDue = dueAt ? new Date(dueAt) : null;
    if (!parsedDue || Number.isNaN(parsedDue.getTime())) {
      return res.status(422).json({
        error: 'Please provide a valid reminder due date.',
        errors: { dueAt: 'Valid due date and time are required.' },
      });
    }

    app.reminders.push({
      title,
      dueAt: parsedDue,
      category,
      completed: false,
      snoozedCount: 0,
    });

    await app.save();
    return res.status(201).json({
      message: 'Reminder scheduled.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/reminders/:applicationId/:reminderId
 */
router.patch('/:applicationId/:reminderId', async (req, res, next) => {
  try {
    const app = await loadOwnedAppById(req.params.applicationId, req.user._id, res);
    if (!app) return;

    const rem = app.reminders.id(req.params.reminderId);
    if (!rem) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    const fields = ['title', 'dueAt', 'category', 'completed'];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, f)) {
        rem[f] = req.body[f];
      }
    }

    await app.save();
    return res.json({
      message: 'Reminder updated.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reminders/:applicationId/:reminderId/snooze
 */
router.post('/:applicationId/:reminderId/snooze', async (req, res, next) => {
  try {
    const app = await loadOwnedAppById(req.params.applicationId, req.user._id, res);
    if (!app) return;

    const rem = app.reminders.id(req.params.reminderId);
    if (!rem) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    const days = Number(req.body?.days ?? 2);
    if (!Number.isInteger(days) || days < 1 || days > 14) {
      return res.status(422).json({ error: 'Snooze days must be an integer between 1 and 14.' });
    }

    const base = Math.max(Date.now(), new Date(rem.dueAt).getTime());
    rem.dueAt = new Date(base + days * 24 * 60 * 60 * 1000);
    rem.snoozedCount = (rem.snoozedCount || 0) + 1;
    rem.completed = false;

    await app.save();
    return res.json({
      message: `Reminder snoozed by ${days} day(s).`,
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/reminders/:applicationId/:reminderId
 */
router.delete('/:applicationId/:reminderId', async (req, res, next) => {
  try {
    const app = await loadOwnedAppById(req.params.applicationId, req.user._id, res);
    if (!app) return;

    const rem = app.reminders.id(req.params.reminderId);
    if (!rem) {
      return res.status(404).json({ error: 'Reminder not found.' });
    }

    rem.deleteOne();
    await app.save();
    return res.json({
      message: 'Reminder deleted.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
