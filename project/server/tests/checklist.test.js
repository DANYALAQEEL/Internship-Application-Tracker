import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_interntrack_checklist_suite';
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/interntrack_proj_test_checklist';

import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed/seed.js';

const app = createApp();
let murshadToken = '';
let danyalToken = '';
let targetAppId = '';
let addedItemId = '';

before(async () => {
  await connectDB(TEST_DB_URI);
  await seedDatabase({ reset: true });

  const r1 = await request(app).post('/api/auth/login').send({
    identifier: 'murshad',
    password: DEMO_PASSWORD,
  });
  murshadToken = r1.body.token;

  const r2 = await request(app).post('/api/auth/login').send({
    identifier: 'danyal',
    password: DEMO_PASSWORD,
  });
  danyalToken = r2.body.token;
});

after(async () => {
  await disconnectDB();
});

describe('Module 2 (Murshad): Document Readiness Checklist & Resume Version Analytics', () => {
  it('POST /api/applications auto-populates 5-item default checklist and computes checklistSummary', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({
        company: 'VentureDive',
        position: 'Node.js Backend Intern',
        location: 'Karachi (Hybrid)',
        applicationDate: '2026-12-12',
        status: 'Applied',
        resumeVersion: 'Murshad_Backend_v2.pdf',
      });
    assert.equal(res.status, 201);
    targetAppId = res.body.application.id;
    assert.equal(res.body.application.checklist.length, 5);
    assert.equal(res.body.application.checklistSummary.total, 5);
  });

  it('POST /api/checklists/:id/items adds custom document item and validates URL scheme', async () => {
    const badUrl = await request(app)
      .post(`/api/checklists/${targetAppId}/items`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({
        label: 'System Design Portfolio',
        category: 'Portfolio',
        documentUrl: 'ftp://invalid.link',
      });
    assert.equal(badUrl.status, 422);

    const good = await request(app)
      .post(`/api/checklists/${targetAppId}/items`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({
        label: 'System Design Architecture Doc',
        category: 'Portfolio',
        completed: true,
        documentUrl: 'https://github.com/DANYALAQEEL',
      });
    assert.equal(good.status, 201);
    assert.equal(good.body.application.checklist.length, 6);
    addedItemId = good.body.application.checklist[5].id;
  });

  it('PATCH & DELETE /api/checklists/:id/items/:itemId toggles completion and removes item', async () => {
    const patchRes = await request(app)
      .patch(`/api/checklists/${targetAppId}/items/${addedItemId}`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({ completed: false });
    assert.equal(patchRes.status, 200);

    const delRes = await request(app)
      .delete(`/api/checklists/${targetAppId}/items/${addedItemId}`)
      .set('Authorization', `Bearer ${murshadToken}`);
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.application.checklist.length, 5);
  });

  it('Cross-user isolation: danyal receives 403 when modifying murshad checklist', async () => {
    const res = await request(app)
      .post(`/api/checklists/${targetAppId}/items`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ label: 'Intruder Item' });
    assert.equal(res.status, 403);
  });

  it('GET /api/checklists/analytics/resumes aggregates callback conversion by resumeVersion', async () => {
    const res = await request(app)
      .get('/api/checklists/analytics/resumes')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.versions));
    assert.ok(res.body.versions.some((v) => v.resumeVersion === 'SWE_Backend_v3.pdf'));
    assert.equal(typeof res.body.readinessImpact.highReadinessRate, 'number');
  });
});
