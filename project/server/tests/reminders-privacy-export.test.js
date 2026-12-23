import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_interntrack_reminders_privacy_suite';
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/interntrack_proj_test_reminders';

import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed/seed.js';

const app = createApp();
let manahilToken = '';
let danyalToken = '';
let adminToken = '';
let manahilAppId = '';
let createdReminderId = '';

before(async () => {
  await connectDB(TEST_DB_URI);
  await seedDatabase({ reset: true });

  const r1 = await request(app).post('/api/auth/login').send({
    identifier: 'manahil',
    password: DEMO_PASSWORD,
  });
  manahilToken = r1.body.token;

  const r2 = await request(app).post('/api/auth/login').send({
    identifier: 'danyal',
    password: DEMO_PASSWORD,
  });
  danyalToken = r2.body.token;

  const r3 = await request(app).post('/api/auth/login').send({
    identifier: 'admin',
    password: DEMO_PASSWORD,
  });
  adminToken = r3.body.token;
});

after(async () => {
  await disconnectDB();
});

describe('Module 3 (Manahil): Deadlines/Reminders, Owner-Only Private Notes & Safe CSV/JSON Export', () => {
  it('Owner sees own privateNotes, while Admin and other students NEVER see privateNotes', async () => {
    const ownerRes = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${manahilToken}`)
      .send({
        company: '=ConfidentialCorp', // Also tests CSV formula-injection prefixing!
        position: 'Security Engineering Intern',
        location: 'Islamabad (Remote)',
        applicationDate: '2026-12-14',
        status: 'Interview',
        notes: 'Public summary note.',
        privateNotes: 'TOP_SECRET_SALARY_FLOOR_95K_ONLY_VISIBLE_TO_MANAHIL',
      });
    assert.equal(ownerRes.status, 201);
    manahilAppId = ownerRes.body.application.id;
    assert.equal(
      ownerRes.body.application.privateNotes,
      'TOP_SECRET_SALARY_FLOOR_95K_ONLY_VISIBLE_TO_MANAHIL'
    );

    // 1) Admin attempts direct GET /api/applications/:id -> blocked with 403
    const adminDirect = await request(app)
      .get(`/api/applications/${manahilAppId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminDirect.status, 403);

    // 2) Admin views cohort /api/admin/overview -> privateNotes stripped from every application
    const adminCohort = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminCohort.status, 200);
    const rawJson = JSON.stringify(adminCohort.body);
    assert.equal(rawJson.includes('TOP_SECRET_SALARY_FLOOR_95K_ONLY_VISIBLE_TO_MANAHIL'), false);
    for (const rec of adminCohort.body.recentApplications) {
      assert.equal(rec.privateNotes, undefined);
    }

    // 3) Another student (danyal) attempts GET /api/applications/:id -> 403
    const peerRes = await request(app)
      .get(`/api/applications/${manahilAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(peerRes.status, 403);
  });

  it('POST /api/reminders/:appId schedules reminder, snoozes (+3d), toggles complete, and lists urgency', async () => {
    const overdueDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const createRem = await request(app)
      .post(`/api/reminders/${manahilAppId}`)
      .set('Authorization', `Bearer ${manahilToken}`)
      .send({
        title: 'Upload signed NDA before interview',
        dueAt: overdueDate,
        category: 'Deadline',
      });
    assert.equal(createRem.status, 201);
    createdReminderId = createRem.body.application.reminders[0].id;

    // Check overdue urgency classification
    const listOverdue = await request(app)
      .get('/api/reminders?filter=overdue')
      .set('Authorization', `Bearer ${manahilToken}`);
    assert.equal(listOverdue.status, 200);
    assert.ok(listOverdue.body.reminders.some((r) => r.id === createdReminderId));

    // Snooze by 3 days
    const snoozeRes = await request(app)
      .post(`/api/reminders/${manahilAppId}/${createdReminderId}/snooze`)
      .set('Authorization', `Bearer ${manahilToken}`)
      .send({ days: 3 });
    assert.equal(snoozeRes.status, 200);
    assert.equal(snoozeRes.body.application.reminders[0].snoozedCount, 1);

    // Mark completed
    const completeRes = await request(app)
      .patch(`/api/reminders/${manahilAppId}/${createdReminderId}`)
      .set('Authorization', `Bearer ${manahilToken}`)
      .send({ completed: true });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.body.application.reminders[0].completed, true);
  });

  it('GET /api/exports/applications.csv omits privateNotes by default & neutralizes CSV formula injection', async () => {
    const safeCsv = await request(app)
      .get('/api/exports/applications.csv')
      .set('Authorization', `Bearer ${manahilToken}`);
    assert.equal(safeCsv.status, 200);
    assert.match(safeCsv.headers['content-type'], /text\/csv/);
    // Formula prefix '=ConfidentialCorp' must be escaped as "'=ConfidentialCorp"
    assert.ok(safeCsv.text.includes("'=ConfidentialCorp"));
    assert.equal(safeCsv.text.includes('TOP_SECRET_SALARY_FLOOR'), false);

    // When owner explicitly opts in (?includePrivate=true), owner's privateNotes are included
    const fullCsv = await request(app)
      .get('/api/exports/applications.csv?includePrivate=true')
      .set('Authorization', `Bearer ${manahilToken}`);
    assert.equal(fullCsv.status, 200);
    assert.ok(fullCsv.text.includes('TOP_SECRET_SALARY_FLOOR_95K_ONLY_VISIBLE_TO_MANAHIL'));
  });

  it('GET /api/exports/applications.json returns structured owner-scoped JSON export', async () => {
    const jsonExp = await request(app)
      .get('/api/exports/applications.json')
      .set('Authorization', `Bearer ${manahilToken}`);
    assert.equal(jsonExp.status, 200);
    assert.equal(jsonExp.body.owner.username, 'manahil');
    assert.equal(jsonExp.body.includePrivateNotes, false);
    assert.ok(jsonExp.body.totalRecords >= 3);
  });
});
