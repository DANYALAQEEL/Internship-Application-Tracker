import { Router } from 'express';
import {
  Application,
  buildDefaultChecklist,
} from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';
import { findStrictlyOwnedApplication } from './applications.js';

const router = Router();
router.use(requireAuth);

/**
 * GET /api/checklists/analytics/resumes
 * Compares callback/interview conversion by resumeVersion and document readiness %.
 */
router.get('/analytics/resumes', async (req, res, next) => {
  try {
    const apps = await Application.find({ userId: req.user._id }).select(
      'status resumeVersion checklist stageHistory interviews'
    );

    const versionMap = new Map();
    let highReadinessTotal = 0;
    let highReadinessCallbacks = 0;
    let lowReadinessTotal = 0;
    let lowReadinessCallbacks = 0;

    for (const app of apps) {
      const ver = (app.resumeVersion || 'Default_Resume_v1.pdf').trim();
      if (!versionMap.has(ver)) {
        versionMap.set(ver, { resumeVersion: ver, total: 0, interviews: 0, offers: 0 });
      }
      const entry = versionMap.get(ver);
      entry.total += 1;
      const historyStages = (app.stageHistory || []).map((h) => h.toStage);
      const reachedCallback =
        app.status === 'Interview' ||
        app.status === 'Offered' ||
        historyStages.includes('Interview') ||
        historyStages.includes('Offered') ||
        (app.interviews || []).length > 0;
      const reachedOffer =
        app.status === 'Offered' || historyStages.includes('Offered');
      if (reachedCallback) entry.interviews += 1;
      if (reachedOffer) entry.offers += 1;

      const list = app.checklist || [];
      const pct = list.length
        ? Math.round((list.filter((i) => i.completed).length / list.length) * 100)
        : 0;

      if (pct >= 80) {
        highReadinessTotal += 1;
        if (reachedCallback) highReadinessCallbacks += 1;
      } else {
        lowReadinessTotal += 1;
        if (reachedCallback) lowReadinessCallbacks += 1;
      }
    }

    const versions = Array.from(versionMap.values())
      .map((v) => ({
        ...v,
        callbackRate: v.total ? Math.round((v.interviews / v.total) * 100) : 0,
      }))
      .sort((a, b) => b.callbackRate - a.callbackRate || b.total - a.total);

    return res.json({
      versions,
      readinessImpact: {
        highReadinessRate: highReadinessTotal
          ? Math.round((highReadinessCallbacks / highReadinessTotal) * 100)
          : 0,
        lowReadinessRate: lowReadinessTotal
          ? Math.round((lowReadinessCallbacks / lowReadinessTotal) * 100)
          : 0,
        highReadinessTotal,
        lowReadinessTotal,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/checklists/:id/items
 * Add a document/readiness checklist item to an owned application.
 */
router.post('/:id/items', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const { label, category = 'Other', completed = false, documentUrl = '' } = req.body || {};
    if (typeof completed !== 'boolean') {
      return res.status(422).json({
        error: 'Validation failed.',
        errors: { completed: 'completed must be a boolean value.' },
      });
    }
    app.checklist.push({
      label,
      category,
      completed,
      documentUrl,
    });

    await app.save();
    return res.status(201).json({
      message: 'Checklist item added.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/checklists/:id/template
 * Populate standard 5-item readiness template if checklist is empty.
 */
router.post('/:id/template', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    if (app.checklist.length === 0) {
      app.checklist.push(...buildDefaultChecklist().map((i) => ({ ...i, completed: false })));
      await app.save();
    }
    return res.json({
      message: 'Standard document checklist loaded.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/checklists/:id/items/:itemId
 */
router.patch('/:id/items/:itemId', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const item = app.checklist.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ error: 'Checklist item not found.' });
    }

    const fields = ['label', 'category', 'completed', 'documentUrl'];
    for (const f of fields) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, f)) {
        item[f] = req.body[f];
      }
    }

    await app.save();
    return res.json({
      message: 'Checklist item updated.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/checklists/:id/items/:itemId
 */
router.delete('/:id/items/:itemId', async (req, res, next) => {
  try {
    const app = await findStrictlyOwnedApplication(req, res);
    if (!app) return;

    const item = app.checklist.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({ error: 'Checklist item not found.' });
    }

    item.deleteOne();
    await app.save();
    return res.json({
      message: 'Checklist item removed.',
      application: app.toSafeJSON(req.user._id),
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
