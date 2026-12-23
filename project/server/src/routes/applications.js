import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Application,
  ALLOWED_STATUSES,
  ALLOWED_PRIORITIES,
  ALLOWED_WORK_MODES,
  buildDefaultChecklist,
} from '../models/Application.js';
import { Opportunity } from '../models/Opportunity.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const SORT_MAP = {
  newest: { applicationDate: -1, createdAt: -1 },
  oldest: { applicationDate: 1, createdAt: 1 },
  company_asc: { company: 1, applicationDate: -1 },
  priority_desc: { priority: 1, applicationDate: -1 },
};

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function computeStats(allApps) {
  const counts = {
    total: allApps.length,
    Wishlist: 0,
    Applied: 0,
    'Online Assessment': 0,
    'Under Review': 0,
    Interview: 0,
    Offered: 0,
    Rejected: 0,
  };
  const workModes = { Onsite: 0, Hybrid: 0, Remote: 0 };
  const monthlyMap = new Map();
  let upcomingInterviewsCount = 0;
  let readinessSum = 0;
  let readinessTracked = 0;
  let urgentRemindersCount = 0;
  const now = new Date();
  const soonCutoff = new Date(now.getTime() + 72 * 60 * 60 * 1000);

  for (const app of allApps) {
    if (app.status in counts) counts[app.status] += 1;
    if (app.workMode in workModes) workModes[app.workMode] += 1;

    const monthKey = (app.applicationDate || '').slice(0, 7);
    if (monthKey) {
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
    }

    if (Array.isArray(app.interviews)) {
      for (const iv of app.interviews) {
        if (iv.outcome === 'Scheduled' && new Date(iv.scheduledAt) >= now) {
          upcomingInterviewsCount += 1;
        }
      }
    }

    if (Array.isArray(app.checklist) && app.checklist.length > 0) {
      const done = app.checklist.filter((c) => c.completed).length;
      readinessSum += Math.round((done / app.checklist.length) * 100);
      readinessTracked += 1;
    }

    if (Array.isArray(app.reminders)) {
      for (const rem of app.reminders) {
        if (!rem.completed && new Date(rem.dueAt) <= soonCutoff) {
          urgentRemindersCount += 1;
        }
      }
    }
  }

  const timeline = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  const activeTotal = counts.total - counts.Wishlist;
  const denom = activeTotal > 0 ? activeTotal : counts.total;
  const responded =
    counts['Online Assessment'] +
    counts['Under Review'] +
    counts.Interview +
    counts.Offered +
    counts.Rejected;
  const responseRate = denom ? Math.min(100, Math.round((responded / denom) * 100)) : 0;
  const interviewRate = denom
    ? Math.min(100, Math.round(((counts.Interview + counts.Offered) / denom) * 100))
    : 0;
  const offerRate = denom ? Math.min(100, Math.round((counts.Offered / denom) * 100)) : 0;
  const avgReadiness = readinessTracked ? Math.round(readinessSum / readinessTracked) : 0;

  return {
    total: counts.total,
    wishlist: counts.Wishlist,
    applied: counts.Applied,
    onlineAssessment: counts['Online Assessment'],
    underReview: counts['Under Review'],
    interview: counts.Interview,
    offered: counts.Offered,
    rejected: counts.Rejected,
    stageCounts: counts,
    responseRate,
    interviewRate,
    offerRate,
    avgReadiness,
    urgentRemindersCount,
    upcomingInterviewsCount,
    workModes,
    timeline,
  };
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * Strict owner-scoped lookup: personal applications (and privateNotes/checklists/reminders)
 * belong exclusively to `app.userId === req.user._id`.
 */
export async function findStrictlyOwnedApplication(req, res) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(404).json({ error: 'Application not found.' });
    return null;
  }
  const app = await Application.findById(id);
  if (!app) {
    res.status(404).json({ error: 'Application not found.' });
    return null;
  }
  if (app.userId.toString() !== req.user._id.toString()) {
    res.status(403).json({ error: 'Forbidden. You do not own this application record.' });
    return null;
  }
  return app;
}

/**
 * GET /api/applications
 */
router.get('/', async (req, res, next) => {
  try {
    const { q = '', status = 'All', priority = 'All', sort = 'newest' } = req.query;

    if (status !== 'All' && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status filter.' });
    }
    if (priority !== 'All' && !ALLOWED_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Invalid priority filter.' });
    }
    if (!Object.prototype.hasOwnProperty.call(SORT_MAP, sort)) {
      return res.status(400).json({ error: 'Invalid sort option.' });
    }

    const ownerFilter = { userId: req.user._id };
    const queryFilter = { ...ownerFilter };

    if (status !== 'All') queryFilter.status = status;
    if (priority !== 'All') queryFilter.priority = priority;

    if (typeof q === 'string' && q.trim().length > 0) {
      const safe = escapeRegex(q.trim().slice(0, 100));
      const rx = new RegExp(safe, 'i');
      queryFilter.$or = [
        { company: rx },
        { position: rx },
        { location: rx },
        { resumeVersion: rx },
      ];
    }

    const [applications, allUserApps] = await Promise.all([
      Application.find(queryFilter).sort(SORT_MAP[sort]),
      Application.find(ownerFilter).select(
        'status workMode applicationDate interviews checklist reminders'
      ),
    ]);

    return res.json({
      applications: applications.map((a) => a.toSafeJSON(req.user._id)),
      totalMatched: applications.length,
      stats: computeStats(allUserApps),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * Synchronizes the auto-generated follow-up reminder when followUpDate is set, updated, or cleared.
 * Preserves all manually scheduled reminders untouched.
 */
function syncFollowUpReminder(app) {
  const existingIdx = (app.reminders || []).findIndex(
    (r) => r.source === 'followUp' && !r.completed
  );
  const dateStr = (app.followUpDate || '').trim();

  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const dueAt = new Date(`${dateStr}T09:00:00.000Z`);
    const title = `Follow up with ${String(app.company || 'recruiter').trim()}`;
    if (existingIdx >= 0) {
      app.reminders[existingIdx].dueAt = dueAt;
      app.reminders[existingIdx].title = title;
    } else {
      app.reminders.push({
        title,
        dueAt,
        category: 'Follow-up',
        completed: false,
        snoozedCount: 0,
        source: 'followUp',
      });
    }
  } else if (existingIdx >= 0) {
    app.reminders[existingIdx].deleteOne();
  }
}

/**
 * GET /api/applications/interviews
 * Full chronological interview list (past + upcoming) for the Interviews management page.
 */
router.get('/interviews', async (req, res, next) => {
  try {
    const apps = await Application.find({
      userId: req.user._id,
      'interviews.0': { $exists: true },
    }).select('company position status location interviews');

    const schedule = [];
    for (const app of apps) {
      for (const iv of app.interviews) {
        schedule.push({
          id: iv._id.toString(),
          applicationId: app._id.toString(),
          company: app.company,
          position: app.position,
          applicationStatus: app.status,
          round: iv.round,
          scheduledAt: iv.scheduledAt,
          mode: iv.mode,
          interviewer: iv.interviewer,
          outcome: iv.outcome,
          notes: iv.notes,
        });
      }
    }

    schedule.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    return res.json({ interviews: schedule });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/applications/interviews/upcoming
 * Strictly upcoming scheduled interview rounds (excludes past and completed rounds).
 */
router.get('/interviews/upcoming', async (req, res, next) => {
  try {
    const apps = await Application.find({
      userId: req.user._id,
      'interviews.0': { $exists: true },
    }).select('company position status location interviews');

    const now = new Date();
    const upcoming = [];
    for (const app of apps) {
      for (const iv of app.interviews) {
        if (iv.outcome === 'Scheduled' && new Date(iv.scheduledAt) >= now) {
          upcoming.push({
            id: iv._id.toString(),
            applicationId: app._id.toString(),
            company: app.company,
            position: app.position,
            applicationStatus: app.status,
            round: iv.round,
            scheduledAt: iv.scheduledAt,
            mode: iv.mode,
            interviewer: iv.interviewer,
            outcome: iv.outcome,
            notes: iv.notes,
          });
        }
      }
    }

    upcoming.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    return res.json({ interviews: upcoming });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/applications
 */
router.post('/', async (req, res, next) => {
  try {
    const {
      company,
      position,
      location,
      applicationDate,
      status = 'Applied',
      jobUrl = '',
      notes = '',
      privateNotes = '',
      resumeVersion = 'Default_Resume_v1.pdf',
      priority = 'Medium',
      workMode = 'Hybrid',
      stipend = '',
      followUpDate = '',
      checklist,
      reminders,
    } = req.body || {};

    const initialChecklist = Array.isArray(checklist)
      ? checklist
      : buildDefaultChecklist().map((item) => ({ ...item, completed: false }));
    const initialReminders = Array.isArray(reminders) ? [...reminders] : [];
    if (followUpDate && /^\d{4}-\d{2}-\d{2}$/.test(followUpDate)) {
      initialReminders.push({
        title: `Follow up with ${String(company || 'recruiter').trim()}`,
        dueAt: new Date(`${followUpDate}T09:00:00.000Z`),
        category: 'Follow-up',
        completed: false,
        snoozedCount: 0,
        source: 'followUp',
      });
    }

    const created = await Application.create({
      userId: req.user._id,
      company,
      position,
      location,
      applicationDate,
      status,
      jobUrl,
      notes,
      privateNotes,
      resumeVersion,
      priority,
      workMode,
      stipend,
      followUpDate,
      checklist: initialChecklist,
      reminders: initialReminders,
      stageHistory: [
        {
          fromStage: null,
          toStage: status,
          changedAt: new Date(),
          note: 'Initial stage recorded.',
        },
      ],
    });

    return res.status(201).json({
      message: 'Application added successfully.',
      application: created.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/applications/from-opportunity/:opportunityId
 */
router.post('/from-opportunity/:opportunityId', async (req, res, next) => {
  try {
    const { opportunityId } = req.params;
    if (!isValidObjectId(opportunityId)) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    const opp = await Opportunity.findById(opportunityId);
    if (!opp || !opp.isActive) {
      return res.status(404).json({ error: 'Opportunity not found or no longer active.' });
    }

    const existing = await Application.findOne({
      userId: req.user._id,
      sourceOpportunityId: opp._id,
    });
    if (existing) {
      return res.status(409).json({
        error: 'You are already tracking this internship opportunity.',
        application: existing.toSafeJSON(req.user._id),
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const created = await Application.create({
      userId: req.user._id,
      company: opp.company.slice(0, 50),
      position: opp.position.slice(0, 50),
      location: opp.location.slice(0, 50),
      applicationDate: today,
      status: 'Wishlist',
      jobUrl: opp.applyUrl || '',
      notes: `Tracked from curated board. Deadline: ${opp.deadline}.`,
      priority: opp.featured ? 'High' : 'Medium',
      workMode: ALLOWED_WORK_MODES.includes(opp.workMode) ? opp.workMode : 'Hybrid',
      stipend: (opp.stipend || '').slice(0, 40),
      followUpDate: opp.deadline,
      sourceOpportunityId: opp._id,
      checklist: buildDefaultChecklist().map((item) => ({ ...item, completed: false })),
      reminders: [
        {
          title: `Submit application before ${opp.company} deadline`,
          dueAt: new Date(`${opp.deadline}T18:00:00.000Z`),
          category: 'Deadline',
          completed: false,
          source: 'opportunity',
        },
      ],
      stageHistory: [
        {
          fromStage: null,
          toStage: 'Wishlist',
          changedAt: new Date(),
          note: 'Saved from Curated Public Board.',
        },
      ],
    });

    return res.status(201).json({
      message: `${opp.company} added to your internship tracker.`,
      application: created.toSafeJSON(req.user._id),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({
        error: 'You are already tracking this internship opportunity.',
      });
    }
    return next(err);
  }
});

/**
 * GET /api/applications/:id
 */
router.get('/:id', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;
    return res.json({ application: app.toSafeJSON(req.user._id) });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/applications/:id/history
 * Chronological stage transition audit trail with computed duration in each stage.
 */
router.get('/:id/history', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const raw = [...(app.stageHistory || [])].sort(
      (a, b) => new Date(a.changedAt) - new Date(b.changedAt)
    );
    const now = new Date();
    const history = raw.map((entry, idx) => {
      const start = new Date(entry.changedAt);
      const end = idx + 1 < raw.length ? new Date(raw[idx + 1].changedAt) : now;
      const hoursInStage = Math.max(0, Math.round(((end - start) / 36e5) * 10) / 10);
      const daysInStage = Math.round((hoursInStage / 24) * 10) / 10;
      return {
        id: entry._id.toString(),
        fromStage: entry.fromStage,
        toStage: entry.toStage,
        changedAt: entry.changedAt,
        note: entry.note,
        hoursInStage,
        daysInStage,
      };
    });

    return res.json({
      applicationId: app._id.toString(),
      currentStage: app.status,
      history,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/applications/:id/stage
 * Dedicated Kanban stage transition endpoint with audit logging.
 */
router.patch('/:id/stage', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const { toStage, note = '' } = req.body || {};
    if (!ALLOWED_STATUSES.includes(toStage)) {
      return res.status(422).json({
        error: 'Invalid target stage.',
        errors: { toStage: 'Please select a valid pipeline stage.' },
      });
    }

    const prevStage = app.status;
    if (prevStage === toStage) {
      return res.status(400).json({ error: `Application is already in ${toStage} stage.` });
    }

    app.status = toStage;
    app.stageHistory.push({
      fromStage: prevStage,
      toStage,
      changedAt: new Date(),
      note: String(note || '').trim().slice(0, 160),
    });

    await app.save();
    return res.json({
      message: `Moved ${app.company} from ${prevStage} to ${toStage}.`,
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/applications/:id
 */
router.put('/:id', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const prevStage = app.status;
    const {
      company,
      position,
      location,
      applicationDate,
      status,
      jobUrl = '',
      notes = '',
      privateNotes,
      resumeVersion,
      priority = 'Medium',
      workMode = 'Hybrid',
      stipend = '',
      followUpDate = '',
    } = req.body || {};

    app.company = company;
    app.position = position;
    app.location = location;
    app.applicationDate = applicationDate;
    app.status = status;
    app.jobUrl = jobUrl;
    app.notes = notes;
    if (privateNotes !== undefined) app.privateNotes = privateNotes;
    if (resumeVersion !== undefined) app.resumeVersion = resumeVersion;
    app.priority = priority;
    app.workMode = workMode;
    app.stipend = stipend;
    app.followUpDate = followUpDate;
    syncFollowUpReminder(app);

    if (status && status !== prevStage) {
      app.stageHistory.push({
        fromStage: prevStage,
        toStage: status,
        changedAt: new Date(),
        note: 'Updated via Edit dialog.',
      });
    }

    await app.save();
    return res.json({
      message: 'Application updated successfully.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/applications/:id
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const prevStage = app.status;
    const updatable = [
      'company',
      'position',
      'location',
      'applicationDate',
      'status',
      'jobUrl',
      'notes',
      'privateNotes',
      'resumeVersion',
      'priority',
      'workMode',
      'stipend',
      'followUpDate',
    ];
    for (const field of updatable) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
        app[field] = req.body[field];
      }
    }

    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'followUpDate')) {
      syncFollowUpReminder(app);
    }

    if (app.status !== prevStage) {
      app.stageHistory.push({
        fromStage: prevStage,
        toStage: app.status,
        changedAt: new Date(),
        note: String(req.body?.stageNote || 'Inline stage update.').slice(0, 160),
      });
    }

    await app.save();
    return res.json({
      message: 'Application updated.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/applications/:id
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    await app.deleteOne();
    return res.json({ message: 'Application deleted.', id: app._id.toString() });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/applications/:id/interviews
 */
router.post('/:id/interviews', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const { round, scheduledAt, mode = 'Video', interviewer = '', outcome = 'Scheduled', notes = '' } =
      req.body || {};

    app.interviews.push({
      round,
      scheduledAt,
      mode,
      interviewer,
      outcome,
      notes,
    });

    if (['Wishlist', 'Applied', 'Online Assessment', 'Under Review'].includes(app.status)) {
      const prevStage = app.status;
      app.status = 'Interview';
      app.stageHistory.push({
        fromStage: prevStage,
        toStage: 'Interview',
        changedAt: new Date(),
        note: `Auto-advanced when "${round}" was scheduled.`,
      });
    }

    await app.save();
    return res.status(201).json({
      message: 'Interview round scheduled.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/applications/:id/interviews/:interviewId
 */
router.patch('/:id/interviews/:interviewId', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const iv = app.interviews.id(req.params.interviewId);
    if (!iv) {
      return res.status(404).json({ error: 'Interview round not found.' });
    }

    const fields = ['round', 'scheduledAt', 'mode', 'interviewer', 'outcome', 'notes'];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, f)) {
        iv[f] = req.body[f];
      }
    }

    await app.save();
    return res.json({
      message: 'Interview round updated.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/applications/:id/interviews/:interviewId
 */
router.delete('/:id/interviews/:interviewId', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const iv = app.interviews.id(req.params.interviewId);
    if (!iv) {
      return res.status(404).json({ error: 'Interview round not found.' });
    }

    iv.deleteOne();
    await app.save();
    return res.json({
      message: 'Interview round removed.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
