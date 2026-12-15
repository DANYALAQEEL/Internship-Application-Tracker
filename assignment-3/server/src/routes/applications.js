import { Router } from 'express';
import mongoose from 'mongoose';
import {
  Application,
  ALLOWED_STATUSES,
  ALLOWED_PRIORITIES,
  ALLOWED_WORK_MODES,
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
    Applied: 0,
    'Under Review': 0,
    Interview: 0,
    Offered: 0,
    Rejected: 0,
  };
  const workModes = { Onsite: 0, Hybrid: 0, Remote: 0 };
  const monthlyMap = new Map();
  let upcomingInterviewsCount = 0;
  const now = new Date();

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
  }

  const timeline = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, count]) => ({ month, count }));

  const responded = counts['Under Review'] + counts.Interview + counts.Offered + counts.Rejected;
  const responseRate = counts.total ? Math.round((responded / counts.total) * 100) : 0;
  const interviewRate = counts.total
    ? Math.round(((counts.Interview + counts.Offered) / counts.total) * 100)
    : 0;
  const offerRate = counts.total ? Math.round((counts.Offered / counts.total) * 100) : 0;

  return {
    total: counts.total,
    applied: counts.Applied,
    underReview: counts['Under Review'],
    interview: counts.Interview,
    offered: counts.Offered,
    rejected: counts.Rejected,
    responseRate,
    interviewRate,
    offerRate,
    upcomingInterviewsCount,
    workModes,
    timeline,
  };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

/**
 * GET /api/applications
 * List signed-in user's applications with search, status/priority filter, sort, and unfiltered stats.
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
      queryFilter.$or = [{ company: rx }, { position: rx }, { location: rx }];
    }

    const [applications, allUserApps] = await Promise.all([
      Application.find(queryFilter).sort(SORT_MAP[sort]),
      Application.find(ownerFilter).select('status workMode applicationDate interviews'),
    ]);

    return res.json({
      applications,
      totalMatched: applications.length,
      stats: computeStats(allUserApps),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/applications/interviews/upcoming
 * Dedicated timeline feed of all interview rounds across the signed-in student's applications.
 */
router.get('/interviews/upcoming', async (req, res, next) => {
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
      priority = 'Medium',
      workMode = 'Hybrid',
      stipend = '',
      followUpDate = '',
    } = req.body || {};

    const created = await Application.create({
      userId: req.user._id,
      company,
      position,
      location,
      applicationDate,
      status,
      jobUrl,
      notes,
      priority,
      workMode,
      stipend,
      followUpDate,
    });

    return res.status(201).json({
      message: 'Application added successfully.',
      application: created.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/applications/from-opportunity/:opportunityId
 * One-click "Track This Internship" from the Public Opportunities Board.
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
        application: existing.toJSON(),
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const created = await Application.create({
      userId: req.user._id,
      company: opp.company.slice(0, 50),
      position: opp.position.slice(0, 50),
      location: opp.location.slice(0, 50),
      applicationDate: today,
      status: 'Applied',
      jobUrl: opp.applyUrl || '',
      notes: `Tracked from curated board. Deadline: ${opp.deadline}.`,
      priority: opp.featured ? 'High' : 'Medium',
      workMode: ALLOWED_WORK_MODES.includes(opp.workMode) ? opp.workMode : 'Hybrid',
      stipend: (opp.stipend || '').slice(0, 40),
      followUpDate: opp.deadline,
      sourceOpportunityId: opp._id,
    });

    return res.status(201).json({
      message: `${opp.company} added to your internship tracker.`,
      application: created.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

async function findOwnedApplication(req, res) {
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
  const isOwner = app.userId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) {
    res.status(403).json({ error: 'Forbidden. You do not own this application record.' });
    return null;
  }
  return app;
}

/**
 * GET /api/applications/:id
 */
router.get('/:id', async (req, res, next) => {
  try {
    const app = await findOwnedApplication(req, res);
    if (!app) return;
    return res.json({ application: app.toJSON() });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/applications/:id
 * Full update of an application record.
 */
router.put('/:id', async (req, res, next) => {
  try {
    const app = await findOwnedApplication(req, res);
    if (!app) return;

    const {
      company,
      position,
      location,
      applicationDate,
      status,
      jobUrl = '',
      notes = '',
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
    app.priority = priority;
    app.workMode = workMode;
    app.stipend = stipend;
    app.followUpDate = followUpDate;

    await app.save();
    return res.json({
      message: 'Application updated successfully.',
      application: app.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/applications/:id
 * Partial update (used for inline status dropdown or quick priority/follow-up edits).
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const app = await findOwnedApplication(req, res);
    if (!app) return;

    const updatable = [
      'company',
      'position',
      'location',
      'applicationDate',
      'status',
      'jobUrl',
      'notes',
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

    await app.save();
    return res.json({
      message: 'Application updated.',
      application: app.toJSON(),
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
    const app = await findOwnedApplication(req, res);
    if (!app) return;

    await app.deleteOne();
    return res.json({ message: 'Application deleted.', id: app._id.toString() });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/applications/:id/interviews
 * Add an interview round subdocument (New Feature beyond Assignment 2).
 */
router.post('/:id/interviews', async (req, res, next) => {
  try {
    const app = await findOwnedApplication(req, res);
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

    if (app.status === 'Applied' || app.status === 'Under Review') {
      app.status = 'Interview';
    }

    await app.save();
    return res.status(201).json({
      message: 'Interview round scheduled.',
      application: app.toJSON(),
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
    const app = await findOwnedApplication(req, res);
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
      application: app.toJSON(),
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
    const app = await findOwnedApplication(req, res);
    if (!app) return;

    const iv = app.interviews.id(req.params.interviewId);
    if (!iv) {
      return res.status(404).json({ error: 'Interview round not found.' });
    }

    iv.deleteOne();
    await app.save();
    return res.json({
      message: 'Interview round removed.',
      application: app.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
