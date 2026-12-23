import { Router } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Application } from '../models/Application.js';
import { Opportunity } from '../models/Opportunity.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

/**
 * GET /api/admin/overview
 * Cohort-wide placement analytics for Career Advisors / Admins.
 * Enforces data minimization via explicit field allow-list (.select('userId company position status applicationDate workMode priority interviews._id')).
 */
router.get('/overview', async (_req, res, next) => {
  try {
    const [users, applications, opportunities] = await Promise.all([
      User.find().sort({ createdAt: -1 }),
      // Data minimization: select only non-sensitive cohort fields (never privateNotes, notes, checklists, or reminders)
      Application.find()
        .select('userId company position status applicationDate workMode priority interviews._id')
        .populate('userId', 'username displayName')
        .sort({ applicationDate: -1 }),
      Opportunity.find().sort({ featured: -1, deadline: 1 }),
    ]);

    const statusCounts = {
      Wishlist: 0,
      Applied: 0,
      'Online Assessment': 0,
      'Under Review': 0,
      Interview: 0,
      Offered: 0,
      Rejected: 0,
    };
    const companyCounts = new Map();
    let totalInterviews = 0;

    for (const app of applications) {
      if (app.status in statusCounts) statusCounts[app.status] += 1;
      companyCounts.set(app.company, (companyCounts.get(app.company) || 0) + 1);
      totalInterviews += (app.interviews || []).length;
    }

    const topCompanies = Array.from(companyCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([company, count]) => ({ company, count }));

    const studentCount = users.filter((u) => u.role === 'student').length;
    const adminCount = users.filter((u) => u.role === 'admin').length;
    const totalApps = applications.length;
    const activeTotal = totalApps - statusCounts.Wishlist;
    const denom = activeTotal > 0 ? activeTotal : totalApps;
    const placementRate = denom ? Math.round((statusCounts.Offered / denom) * 100) : 0;
    const interviewConversion = denom
      ? Math.round(((statusCounts.Interview + statusCounts.Offered) / denom) * 100)
      : 0;

    return res.json({
      summary: {
        totalUsers: users.length,
        studentCount,
        adminCount,
        totalApplications: totalApps,
        totalInterviews,
        activeOpportunities: opportunities.filter((o) => o.isActive).length,
        placementRate,
        interviewConversion,
        statusCounts,
        topCompanies,
      },
      users: users.map((u) => u.toJSON()),
      recentApplications: applications.slice(0, 20).map((a) => a.toSafeJSON(null)),
      opportunities: opportunities.map((o) => o.toJSON()),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/users/:id/role
 */
router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (!['student', 'admin'].includes(role)) {
      return res.status(422).json({ error: 'Role must be student or admin.' });
    }
    if (id === req.user._id.toString() && role !== 'admin') {
      return res.status(400).json({ error: 'You cannot demote your own admin account.' });
    }

    const user = await User.findByIdAndUpdate(id, { role }, { new: true, runValidators: true });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ message: `Updated ${user.username} role to ${role}.`, user: user.toJSON() });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/admin/opportunities
 */
router.post('/opportunities', async (req, res, next) => {
  try {
    const payload = {
      company: req.body?.company,
      position: req.body?.position,
      location: req.body?.location,
      workMode: req.body?.workMode || 'Hybrid',
      category: req.body?.category || 'Software Engineering',
      stipend: req.body?.stipend || 'Competitive Stipend',
      deadline: req.body?.deadline,
      applyUrl: req.body?.applyUrl || '',
      description: req.body?.description,
      tags: Array.isArray(req.body?.tags) ? req.body.tags.slice(0, 5) : [],
      featured: Boolean(req.body?.featured),
      isActive: req.body?.isActive !== undefined ? Boolean(req.body.isActive) : true,
      postedBy: req.user._id,
    };

    const created = await Opportunity.create(payload);
    return res.status(201).json({
      message: 'Opportunity published to the public board.',
      opportunity: created.toJSON(),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/opportunities/:id
 */
router.patch('/opportunities/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    const opp = await Opportunity.findById(id);
    if (!opp) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }

    const fields = [
      'company',
      'position',
      'location',
      'workMode',
      'category',
      'stipend',
      'deadline',
      'applyUrl',
      'description',
      'tags',
      'featured',
      'isActive',
    ];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, f)) {
        opp[f] = req.body[f];
      }
    }

    await opp.save();
    return res.json({ message: 'Opportunity updated.', opportunity: opp.toJSON() });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/admin/opportunities/:id
 */
router.delete('/opportunities/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    const opp = await Opportunity.findByIdAndDelete(id);
    if (!opp) {
      return res.status(404).json({ error: 'Opportunity not found.' });
    }
    return res.json({ message: 'Opportunity removed.', id });
  } catch (err) {
    return next(err);
  }
});

export default router;
