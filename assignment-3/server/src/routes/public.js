import { Router } from 'express';
import { Application } from '../models/Application.js';
import { Opportunity, ALLOWED_CATEGORIES } from '../models/Opportunity.js';
import { User } from '../models/User.js';

const router = Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/public/overview
 * Public anonymized cohort metrics + featured opportunities for the public landing page.
 */
router.get('/overview', async (_req, res, next) => {
  try {
    const [totalStudents, totalApplications, statusAgg, activeOpportunities, featuredOpportunities] =
      await Promise.all([
        User.countDocuments({ role: 'student' }),
        Application.countDocuments(),
        Application.aggregate([
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Opportunity.countDocuments({ isActive: true }),
        Opportunity.find({ isActive: true })
          .sort({ featured: -1, deadline: 1 })
          .limit(6),
      ]);

    const statusCounts = {
      Applied: 0,
      'Under Review': 0,
      Interview: 0,
      Offered: 0,
      Rejected: 0,
    };
    for (const row of statusAgg) {
      if (row._id in statusCounts) statusCounts[row._id] = row.count;
    }

    const interviewRate = totalApplications
      ? Math.round(((statusCounts.Interview + statusCounts.Offered) / totalApplications) * 100)
      : 0;
    const offerRate = totalApplications
      ? Math.round((statusCounts.Offered / totalApplications) * 100)
      : 0;

    return res.json({
      metrics: {
        totalStudents,
        totalApplications,
        activeOpportunities,
        interviewRate,
        offerRate,
        statusCounts,
      },
      categories: ALLOWED_CATEGORIES,
      featuredOpportunities,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/public/opportunities
 * Searchable, filterable public internship board.
 */
router.get('/opportunities', async (req, res, next) => {
  try {
    const { q = '', category = 'All', workMode = 'All' } = req.query;
    const filter = { isActive: true };

    if (typeof category === 'string' && category !== 'All') {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: 'Invalid category filter.' });
      }
      filter.category = category;
    }

    if (typeof workMode === 'string' && workMode !== 'All') {
      if (!['Onsite', 'Hybrid', 'Remote'].includes(workMode)) {
        return res.status(400).json({ error: 'Invalid work mode filter.' });
      }
      filter.workMode = workMode;
    }

    if (typeof q === 'string' && q.trim().length > 0) {
      const safe = escapeRegex(q.trim().slice(0, 100));
      const rx = new RegExp(safe, 'i');
      filter.$or = [{ company: rx }, { position: rx }, { location: rx }, { tags: rx }];
    }

    const opportunities = await Opportunity.find(filter).sort({ featured: -1, deadline: 1 });
    return res.json({
      opportunities,
      total: opportunities.length,
      categories: ALLOWED_CATEGORIES,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
