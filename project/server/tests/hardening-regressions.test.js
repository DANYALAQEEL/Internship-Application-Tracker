import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_interntrack_hardening_regressions_v4';
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/interntrack_proj_test_regressions';

import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed/seed.js';

const app = createApp();
let danyalToken = '';
let murshadToken = '';
let adminToken = '';
let manualAppId = '';
let manualRemId = '';

before(async () => {
  await connectDB(TEST_DB_URI);
  await seedDatabase({ reset: true });

  const r1 = await request(app).post('/api/auth/login').send({
    identifier: 'danyal',
    password: DEMO_PASSWORD,
  });
  danyalToken = r1.body.token;

  const r2 = await request(app).post('/api/auth/login').send({
    identifier: 'murshad',
    password: DEMO_PASSWORD,
  });
  murshadToken = r2.body.token;

  const r3 = await request(app).post('/api/auth/login').send({
    identifier: 'admin',
    password: DEMO_PASSWORD,
  });
  adminToken = r3.body.token;
});

after(async () => {
  await disconnectDB();
});

describe('Hardening & Audit Regressions (T40-T50)', () => {
  it('T40: New manual application initializes checklist at 0/5 (0% readiness)', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        company: 'Folio3',
        position: 'MERN Engineering Intern',
        location: 'Karachi (Remote)',
        applicationDate: '2026-12-20',
        status: 'Applied',
        followUpDate: '2026-12-26',
        privateNotes: 'CONFIDENTIAL_REGRESSION_NOTE_ONLY_FOR_OWNER',
      });
    assert.equal(res.status, 201);
    manualAppId = res.body.application.id;
    assert.equal(res.body.application.checklistSummary.completed, 0);
    assert.equal(res.body.application.checklistSummary.total, 5);
    assert.equal(res.body.application.checklistSummary.percent, 0);
    assert.equal(res.body.application.reminders.length, 1);
    assert.equal(res.body.application.reminders[0].source, 'followUp');
  });

  it('T41: Editing followUpDate synchronizes auto-generated reminder while preserving manual reminders', async () => {
    // Add an independent manual reminder first
    const addManual = await request(app)
      .post(`/api/reminders/${manualAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        title: 'Prepare portfolio demo video',
        dueAt: '2027-01-05T10:00:00.000Z',
        category: 'Interview Prep',
      });
    assert.equal(addManual.status, 201);
    manualRemId = addManual.body.application.reminders.find((r) => r.source === 'manual').id;

    // Update followUpDate via PATCH
    const patchRes = await request(app)
      .patch(`/api/applications/${manualAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ followUpDate: '2026-12-30' });
    assert.equal(patchRes.status, 200);
    const followUpRem = patchRes.body.application.reminders.find((r) => r.source === 'followUp');
    assert.ok(followUpRem);
    assert.ok(String(followUpRem.dueAt).startsWith('2026-12-30'));
    assert.equal(patchRes.body.application.reminders.length, 2);
  });

  it('T42: Clearing followUpDate removes auto-generated followUp reminder but keeps manual reminder', async () => {
    const clearRes = await request(app)
      .patch(`/api/applications/${manualAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ followUpDate: '' });
    assert.equal(clearRes.status, 200);
    assert.equal(
      clearRes.body.application.reminders.some((r) => r.source === 'followUp'),
      false
    );
    assert.equal(clearRes.body.application.reminders.length, 1);
    assert.equal(clearRes.body.application.reminders[0].id, manualRemId);
  });

  it('T43: Non-owner receives 403 when mutating or snoozing another user reminder', async () => {
    const r1 = await request(app)
      .patch(`/api/reminders/${manualAppId}/${manualRemId}`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({ completed: true });
    assert.equal(r1.status, 403);

    const r2 = await request(app)
      .post(`/api/reminders/${manualAppId}/${manualRemId}/snooze`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({ days: 2 });
    assert.equal(r2.status, 403);
  });

  it('T44: Out-of-range snooze days (0 or 30) returns 422', async () => {
    const rLow = await request(app)
      .post(`/api/reminders/${manualAppId}/${manualRemId}/snooze`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ days: 0 });
    assert.equal(rLow.status, 422);

    const rHigh = await request(app)
      .post(`/api/reminders/${manualAppId}/${manualRemId}/snooze`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ days: 30 });
    assert.equal(rHigh.status, 422);
  });

  it('T45: Default JSON export omits privateNotes on EVERY exported application', async () => {
    const res = await request(app)
      .get('/api/exports/applications.json')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.body.applications.length >= 6);
    for (const rec of res.body.applications) {
      assert.equal(rec.privateNotes, undefined);
    }
  });

  it('T46: Opt-in JSON export (?includePrivate=true) includes owner privateNotes', async () => {
    const res = await request(app)
      .get('/api/exports/applications.json?includePrivate=true')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.ok(
      res.body.applications.some(
        (r) => r.privateNotes === 'CONFIDENTIAL_REGRESSION_NOTE_ONLY_FOR_OWNER'
      )
    );
  });

  it('T47: HttpOnly cookie auth lifecycle (login -> /me -> logout -> unauthenticated)', async () => {
    const agent = request.agent(app);
    const loginRes = await agent.post('/api/auth/login').send({
      identifier: 'danyal',
      password: DEMO_PASSWORD,
    });
    assert.equal(loginRes.status, 200);
    const cookies = loginRes.headers['set-cookie'] || [];
    assert.ok(cookies.some((c) => c.includes('interntrack_token=') && c.includes('HttpOnly')));

    const me1 = await agent.get('/api/auth/me');
    assert.equal(me1.status, 200);
    assert.equal(me1.body.authenticated, true);
    assert.equal(me1.body.user.username, 'danyal');

    const logoutRes = await agent.post('/api/auth/logout');
    assert.equal(logoutRes.status, 200);

    const me2 = await agent.get('/api/auth/me');
    assert.equal(me2.status, 200);
    assert.equal(me2.body.authenticated, false);
  });

  it('T48: Admin cohort overview minimizes fields (no privateNotes, notes, checklist, or reminders)', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.body.recentApplications.length >= 1);
    for (const rec of res.body.recentApplications) {
      assert.equal(rec.privateNotes, undefined);
      assert.equal(rec.notes, undefined);
      assert.equal(rec.checklist, undefined);
      assert.equal(rec.reminders, undefined);
    }
  });

  it('T49: /interviews/upcoming excludes past/completed rounds while /interviews includes history', async () => {
    const allRes = await request(app)
      .get('/api/applications/interviews')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(allRes.status, 200);
    assert.ok(allRes.body.interviews.some((iv) => iv.outcome === 'Passed'));

    const upRes = await request(app)
      .get('/api/applications/interviews/upcoming')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(upRes.status, 200);
    const now = Date.now();
    for (const iv of upRes.body.interviews) {
      assert.equal(iv.outcome, 'Scheduled');
      assert.ok(new Date(iv.scheduledAt).getTime() >= now - 5000);
    }
  });

  it('T50: Checklist item creation rejects non-boolean string completed="false" with 422', async () => {
    const res = await request(app)
      .post(`/api/checklists/${manualAppId}/items`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        label: 'Strict Boolean Check',
        category: 'Other',
        completed: 'false',
      });
    assert.equal(res.status, 422);
  });
});
