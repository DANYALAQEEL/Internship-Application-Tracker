import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_secret_interntrack_a3_cs344_verification';
const TEST_DB_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/interntrack_proj_test_core';

import { connectDB, disconnectDB } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { seedDatabase, DEMO_PASSWORD } from '../src/seed/seed.js';

const app = createApp();

let danyalToken = '';
let ayeshaToken = '';
let adminToken = '';
let danyalFirstAppId = '';
let createdAppId = '';
let createdInterviewId = '';
let createdOppId = '';

before(async () => {
  await connectDB(TEST_DB_URI);
  await seedDatabase({ reset: true });
});

after(async () => {
  await disconnectDB();
});

describe('1. Health & Public Endpoints', () => {
  it('GET /api/health returns 200 ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('GET /api/public/overview returns anonymized metrics & featured opportunities', async () => {
    const res = await request(app).get('/api/public/overview');
    assert.equal(res.status, 200);
    assert.equal(res.body.metrics.totalStudents, 4);
    assert.equal(res.body.metrics.totalApplications, 12);
    assert.ok(res.body.featuredOpportunities.length >= 3);
  });

  it('GET /api/public/opportunities supports search and category filter', async () => {
    const res = await request(app).get('/api/public/opportunities?category=Frontend%20%26%20UI');
    assert.equal(res.status, 200);
    assert.ok(res.body.opportunities.length >= 1);
    assert.equal(res.body.opportunities[0].company, 'SadaPay');
  });

  it('GET /api/public/opportunities rejects invalid category with 400', async () => {
    const res = await request(app).get('/api/public/opportunities?category=InvalidCat');
    assert.equal(res.status, 400);
  });
});

describe('2. Authentication & Registration', () => {
  it('POST /api/auth/register rejects invalid payload with 422', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'x',
      displayName: 'A',
      email: 'not-an-email',
      password: '123',
    });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.username);
    assert.ok(res.body.errors.email);
    assert.ok(res.body.errors.password);
  });

  it('POST /api/auth/register rejects duplicate username with 409', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'danyal',
      displayName: 'Duplicate User',
      email: 'unique_new@seecs.edu.pk',
      password: 'Password#2026',
    });
    assert.equal(res.status, 409);
  });

  it('POST /api/auth/register creates a new student account (201) and forces student role', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'hamza_dev',
      displayName: 'Hamza Malik',
      email: 'hamza.malik@seecs.edu.pk',
      password: 'Password#2026',
      role: 'admin', // should be ignored by server
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.user.role, 'student');
    assert.ok(res.body.token);
  });

  it('POST /api/auth/login rejects wrong password with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      identifier: 'danyal',
      password: 'WrongPassword99',
    });
    assert.equal(res.status, 401);
  });

  it('POST /api/auth/login succeeds for danyal, ayesha, and admin', async () => {
    const r1 = await request(app).post('/api/auth/login').send({
      identifier: 'danyal',
      password: DEMO_PASSWORD,
    });
    assert.equal(r1.status, 200);
    danyalToken = r1.body.token;

    const r2 = await request(app).post('/api/auth/login').send({
      identifier: 'ayesha',
      password: DEMO_PASSWORD,
    });
    assert.equal(r2.status, 200);
    ayeshaToken = r2.body.token;

    const r3 = await request(app).post('/api/auth/login').send({
      identifier: 'admin',
      password: DEMO_PASSWORD,
    });
    assert.equal(r3.status, 200);
    assert.equal(r3.body.user.role, 'admin');
    adminToken = r3.body.token;
  });

  it('POST /api/auth/demo rejects non-allow-listed account with 403', async () => {
    const res = await request(app).post('/api/auth/demo').send({ account: 'hamza_dev' });
    assert.equal(res.status, 403);
  });

  it('GET /api/auth/me returns authenticated user when token is sent', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.authenticated, true);
    assert.equal(res.body.user.username, 'danyal');
  });
});

describe('3. Applications CRUD, Validation & Ownership Isolation', () => {
  it('GET /api/applications returns 401 when unauthenticated', async () => {
    const res = await request(app).get('/api/applications');
    assert.equal(res.status, 401);
  });

  it('GET /api/applications returns danyal records and unfiltered stats', async () => {
    const res = await request(app)
      .get('/api/applications?status=Interview')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.stats.total, 6);
    assert.equal(res.body.applications.length, 2);
    danyalFirstAppId = res.body.applications[0].id;
  });

  it('POST /api/applications rejects missing/invalid fields with 422', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        company: 'A',
        position: '',
        location: '',
        applicationDate: '2099-01-01',
        status: 'InvalidStatus',
        jobUrl: 'ftp://bad.example.com',
      });
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.company);
    assert.ok(res.body.errors.applicationDate);
    assert.ok(res.body.errors.jobUrl);
  });

  it('POST /api/applications creates a valid application (201)', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        company: 'Tkxel',
        position: 'MERN Stack Intern',
        location: 'Lahore (Hybrid)',
        applicationDate: '2026-12-10',
        status: 'Applied',
        jobUrl: 'https://tkxel.com/careers',
        notes: 'Submitted via portal.',
        priority: 'High',
        workMode: 'Hybrid',
      });
    assert.equal(res.status, 201);
    createdAppId = res.body.application.id;
    assert.equal(res.body.application.company, 'Tkxel');
  });

  it('PATCH /api/applications/:id updates status inline (200)', async () => {
    const res = await request(app)
      .patch(`/api/applications/${createdAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({ status: 'Under Review' });
    assert.equal(res.status, 200);
    assert.equal(res.body.application.status, 'Under Review');
  });

  it('Cross-user isolation: ayesha receives 403 on danyal application (GET/PATCH/DELETE)', async () => {
    const rGet = await request(app)
      .get(`/api/applications/${danyalFirstAppId}`)
      .set('Authorization', `Bearer ${ayeshaToken}`);
    assert.equal(rGet.status, 403);

    const rPatch = await request(app)
      .patch(`/api/applications/${danyalFirstAppId}`)
      .set('Authorization', `Bearer ${ayeshaToken}`)
      .send({ status: 'Rejected' });
    assert.equal(rPatch.status, 403);

    const rDel = await request(app)
      .delete(`/api/applications/${danyalFirstAppId}`)
      .set('Authorization', `Bearer ${ayeshaToken}`);
    assert.equal(rDel.status, 403);
  });

  it('Invalid application ID returns 404', async () => {
    const res = await request(app)
      .get('/api/applications/not-a-valid-id')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 404);
  });
});

describe('4. New Feature: Interview Rounds & Upcoming Schedule', () => {
  it('POST /api/applications/:id/interviews schedules a round and advances status to Interview', async () => {
    const res = await request(app)
      .post(`/api/applications/${createdAppId}/interviews`)
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        round: 'React Live Coding',
        scheduledAt: '2026-12-28T10:00:00Z',
        mode: 'Video',
        interviewer: 'Usman Tariq',
        outcome: 'Scheduled',
      });
    assert.equal(res.status, 201);
    assert.equal(res.body.application.status, 'Interview');
    assert.equal(res.body.application.interviews.length, 1);
    createdInterviewId = res.body.application.interviews[0].id;
  });

  it('GET /api/applications/interviews/upcoming lists scheduled rounds', async () => {
    const res = await request(app)
      .get('/api/applications/interviews/upcoming')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.body.interviews.some((iv) => iv.id === createdInterviewId));
  });

  it('DELETE /api/applications/:id/interviews/:interviewId removes the round', async () => {
    const res = await request(app)
      .delete(`/api/applications/${createdAppId}/interviews/${createdInterviewId}`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.application.interviews.length, 0);
  });

  it('DELETE /api/applications/:id deletes the test application', async () => {
    const res = await request(app)
      .delete(`/api/applications/${createdAppId}`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(res.status, 200);
  });
});

describe('5. Role-Aware Admin Portal & Public Opportunity Tracking', () => {
  it('Student receives 403 on /api/admin/overview and POST /api/admin/opportunities', async () => {
    const r1 = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(r1.status, 403);

    const r2 = await request(app)
      .post('/api/admin/opportunities')
      .set('Authorization', `Bearer ${danyalToken}`)
      .send({
        company: 'Unauthorized Co',
        position: 'Intern',
        location: 'Islamabad',
        deadline: '2027-02-01',
        description: 'Should be blocked for student accounts.',
      });
    assert.equal(r2.status, 403);
  });

  it('Admin receives 200 on /api/admin/overview', async () => {
    const res = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(res.status, 200);
    assert.ok(res.body.summary.totalUsers >= 3);
    assert.ok(res.body.opportunities.length >= 6);
  });

  it('Admin can publish a new public opportunity (201) and student can track it in 1 click (201 -> 409 dup)', async () => {
    const createRes = await request(app)
      .post('/api/admin/opportunities')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        company: 'Devsinc',
        position: 'Associate Software Intern',
        location: 'Lahore',
        workMode: 'Onsite',
        category: 'Software Engineering',
        stipend: 'PKR 70,000/mo',
        deadline: '2027-02-15',
        applyUrl: 'https://devsinc.com/careers',
        description: 'Summer full-stack internship focusing on React, Node.js, and cloud APIs.',
        tags: ['React', 'Node.js'],
        featured: true,
      });
    assert.equal(createRes.status, 201);
    createdOppId = createRes.body.opportunity.id;

    const track1 = await request(app)
      .post(`/api/applications/from-opportunity/${createdOppId}`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(track1.status, 201);
    assert.equal(track1.body.application.company, 'Devsinc');

    const trackDup = await request(app)
      .post(`/api/applications/from-opportunity/${createdOppId}`)
      .set('Authorization', `Bearer ${danyalToken}`);
    assert.equal(trackDup.status, 409);

    const delOpp = await request(app)
      .delete(`/api/admin/opportunities/${createdOppId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(delOpp.status, 200);
  });
});
