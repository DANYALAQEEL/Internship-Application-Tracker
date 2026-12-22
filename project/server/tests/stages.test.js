import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_interntrack_stages_suite';
const TEST_DB_URI = 'mongodb://127.0.0.1:27017/interntrack_proj_test_stages';

import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed/seed.js';

const app = createApp();
let danyalToken = '';
let murshadToken = '';
let appId = '';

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
});

after(async () => {
  await disconnectDB();
});

describe('Module 1 (Danyal): Kanban Stage Pipeline & Stage Transition Audit Trail', () => {
  it('POST /api/applications initializes stageHistory with Wishlist stage', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        company: 'CureMD',
        position: 'Software Engineering Intern',
        location: 'Lahore (Hybrid)',
        applicationDate: '2026-12-15',
        status: 'Wishlist',
        priority: 'High',
      });
    assert.equal(res.status, 201);
    appId = res.body.application.id;
    assert.equal(res.body.application.status, 'Wishlist');
    assert.equal(res.body.application.stageHistory.length, 1);
    assert.equal(res.body.application.stageHistory[0].toStage, 'Wishlist');
  });

  it('PATCH /api/applications/:id/stage transitions Wishlist -> Applied -> Online Assessment', async () => {
    const s1 = await request(app)
      .patch(`/api/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ toStage: 'Applied', note: 'Submitted tailored resume.' });
    assert.equal(s1.status, 200);
    assert.equal(s1.body.application.status, 'Applied');

    const s2 = await request(app)
      .patch(`/api/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ toStage: 'Online Assessment', note: 'Received HackerRank challenge.' });
    assert.equal(s2.status, 200);
    assert.equal(s2.body.application.status, 'Online Assessment');
    assert.equal(s2.body.application.stageHistory.length, 3);
  });

  it('PATCH /api/applications/:id/stage rejects duplicate/no-op stage with 400 and invalid stage with 422', async () => {
    const dup = await request(app)
      .patch(`/api/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ toStage: 'Online Assessment' });
    assert.equal(dup.status, 400);

    const invalid = await request(app)
      .patch(`/api/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ toStage: 'NonExistentStage' });
    assert.equal(invalid.status, 422);
  });

  it('GET /api/applications/:id/history returns chronological audit log with duration metrics', async () => {
    const res = await request(app)
      .get(`/api/applications/${appId}/history`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.currentStage, 'Online Assessment');
    assert.equal(res.body.history.length, 3);
    assert.equal(typeof res.body.history[0].hoursInStage, 'number');
  });

  it('Non-owner (murshad) receives 403 on PATCH /stage and GET /history', async () => {
    const r1 = await request(app)
      .patch(`/api/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${murshadToken}`)
      .send({ toStage: 'Rejected' });
    assert.equal(r1.status, 403);

    const r2 = await request(app)
      .get(`/api/applications/${appId}/history`)
      .set('Authorization', `Bearer ${murshadToken}`);
    assert.equal(r2.status, 403);
  });
});
