import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Application, buildDefaultChecklist } from '../models/Application.js';
import { Opportunity } from '../models/Opportunity.js';

export const DEMO_PASSWORD = 'InternTrack#2026';

function daysFromNow(offsetDays, hourUtc = 10) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d;
}

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Application.deleteMany({}),
      Opportunity.deleteMany({}),
      User.deleteMany({}),
    ]);
  }

  const existingUsers = await User.countDocuments();
  if (existingUsers > 0 && !reset) {
    return { seeded: false, reason: 'Database already populated.' };
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const [danyal, murshad, manahil, ayesha, admin] = await User.create([
    {
      username: 'danyal',
      displayName: 'Danyal Aqeel',
      email: 'danyal.aqeel@seecs.edu.pk',
      passwordHash,
      role: 'student',
      university: 'NUST SEECS',
      graduationYear: 2028,
    },
    {
      username: 'murshad',
      displayName: 'Murshad Aziz',
      email: 'murshad.aziz@seecs.edu.pk',
      passwordHash,
      role: 'student',
      university: 'NUST SEECS',
      graduationYear: 2028,
    },
    {
      username: 'manahil',
      displayName: 'Manahil Faran',
      email: 'manahil.faran@seecs.edu.pk',
      passwordHash,
      role: 'student',
      university: 'NUST SEECS',
      graduationYear: 2028,
    },
    {
      username: 'ayesha',
      displayName: 'Ayesha Tariq',
      email: 'ayesha.tariq@seecs.edu.pk',
      passwordHash,
      role: 'student',
      university: 'NUST SEECS',
      graduationYear: 2028,
    },
    {
      username: 'admin',
      displayName: 'Career Placement Office',
      email: 'placement.admin@seecs.edu.pk',
      passwordHash,
      role: 'admin',
      university: 'NUST SEECS',
      graduationYear: 2026,
    },
  ]);

  const fullReadyChecklist = buildDefaultChecklist().map((i) => ({ ...i, completed: true }));
  const partialChecklist = buildDefaultChecklist().map((i, idx) => ({
    ...i,
    completed: idx < 3,
  }));
  const draftChecklist = buildDefaultChecklist().map((i, idx) => ({
    ...i,
    completed: idx === 0,
  }));

  await Application.create([
    {
      userId: danyal._id,
      company: 'Systems Limited',
      position: 'Software Engineering Intern',
      location: 'Islamabad (Hybrid)',
      applicationDate: '2026-11-01',
      status: 'Interview',
      jobUrl: 'https://www.systemsltd.com/careers',
      notes: 'Completed initial DSA screening; technical panel scheduled with backend team.',
      privateNotes:
        'PRIVATE: Target minimum stipend PKR 70k/mo. Recruiter mentioned potential return offer for final year.',
      resumeVersion: 'SWE_Backend_v3.pdf',
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 65,000/mo',
      followUpDate: '2026-12-24',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-01T08:00:00Z'), note: 'Submitted online.' },
        { fromStage: 'Applied', toStage: 'Online Assessment', changedAt: new Date('2026-11-08T10:00:00Z'), note: 'HackerRank invite.' },
        { fromStage: 'Online Assessment', toStage: 'Interview', changedAt: new Date('2026-11-15T14:00:00Z'), note: 'Cleared OA (2/2).' },
      ],
      reminders: [
        {
          title: 'Revise MongoDB indexing & Node event-loop notes before panel',
          dueAt: daysFromNow(1, 9),
          category: 'Interview Prep',
          completed: false,
          snoozedCount: 0,
        },
        {
          title: 'Send portfolio architecture PDF to recruiter',
          dueAt: daysFromNow(-1, 12),
          category: 'Follow-up',
          completed: false,
          snoozedCount: 1,
        },
      ],
      interviews: [
        {
          round: 'Online Coding Assessment',
          scheduledAt: new Date('2026-11-12T10:00:00Z'),
          mode: 'Take-Home',
          interviewer: 'Engineering Talent Team',
          outcome: 'Passed',
          notes: 'Solved both graph and SQL optimization prompts in 52 minutes.',
        },
        {
          round: 'Technical Architecture Panel',
          scheduledAt: daysFromNow(3, 10),
          mode: 'Video',
          interviewer: 'Bilal Mansoor (Principal Engineer)',
          outcome: 'Scheduled',
          notes: 'Prepare MERN architecture walkthrough and MongoDB indexing trade-offs.',
        },
      ],
    },
    {
      userId: danyal._id,
      company: 'Techlogix',
      position: 'Full Stack Intern',
      location: 'Lahore (Onsite)',
      applicationDate: '2026-11-03',
      status: 'Online Assessment',
      jobUrl: 'https://www.techlogix.com/careers',
      notes: 'Applied through NUST SEECS career fair referral; received coding test link.',
      privateNotes: 'PRIVATE: Need to arrange Lahore hostel housing if onsite offer comes through.',
      resumeVersion: 'FullStack_MERN_v2.pdf',
      priority: 'High',
      workMode: 'Onsite',
      stipend: 'PKR 60,000/mo',
      followUpDate: '2026-12-25',
      checklist: partialChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-03T09:00:00Z'), note: 'Career fair drop.' },
        { fromStage: 'Applied', toStage: 'Online Assessment', changedAt: new Date('2026-12-18T11:00:00Z'), note: 'Received Codility link.' },
      ],
      reminders: [
        {
          title: 'Complete Techlogix 90-minute Codility OA',
          dueAt: daysFromNow(2, 16),
          category: 'Assessment',
          completed: false,
          snoozedCount: 0,
        },
      ],
      interviews: [],
    },
    {
      userId: danyal._id,
      company: 'Arbisoft',
      position: 'Python / Web Intern',
      location: 'Lahore (Remote)',
      applicationDate: '2026-10-28',
      status: 'Under Review',
      jobUrl: 'https://arbisoft.com/careers',
      notes: 'Submitted GitHub portfolio and live deployment link.',
      privateNotes: 'PRIVATE: Alumni mentor Hamza works on EdTech squad — ping him if no update by Friday.',
      resumeVersion: 'SWE_Backend_v3.pdf',
      priority: 'Medium',
      workMode: 'Remote',
      stipend: 'PKR 55,000/mo',
      followUpDate: '2026-12-26',
      checklist: partialChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-10-28T10:00:00Z'), note: 'Portal submission.' },
        { fromStage: 'Applied', toStage: 'Under Review', changedAt: new Date('2026-11-06T09:00:00Z'), note: 'Application screened.' },
      ],
      reminders: [
        {
          title: 'Follow up with Arbisoft campus recruitment desk',
          dueAt: daysFromNow(5, 11),
          category: 'Follow-up',
          completed: false,
          snoozedCount: 0,
        },
      ],
      interviews: [],
    },
    {
      userId: danyal._id,
      company: 'Contour Software',
      position: 'QA Automation Intern',
      location: 'Karachi (Hybrid)',
      applicationDate: '2026-10-25',
      status: 'Offered',
      jobUrl: 'https://contour-software.com/careers',
      notes: 'Received formal summer internship offer; evaluating timeline.',
      privateNotes: 'PRIVATE: Written offer PKR 70,000/mo + transport allowance. Decision deadline next week!',
      resumeVersion: 'SWE_Backend_v3.pdf',
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 70,000/mo',
      followUpDate: '2026-12-28',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-10-25T09:00:00Z'), note: 'Initial application.' },
        { fromStage: 'Applied', toStage: 'Interview', changedAt: new Date('2026-11-02T09:00:00Z'), note: 'Shortlisted.' },
        { fromStage: 'Interview', toStage: 'Offered', changedAt: new Date('2026-11-20T15:00:00Z'), note: 'Offer letter received.' },
      ],
      reminders: [
        {
          title: 'Sign or request extension on Contour Software offer letter',
          dueAt: daysFromNow(2, 14),
          category: 'Offer Decision',
          completed: false,
          snoozedCount: 0,
        },
      ],
      interviews: [
        {
          round: 'QA & Playwright Practical',
          scheduledAt: new Date('2026-11-04T11:00:00Z'),
          mode: 'Video',
          interviewer: 'Sana Farooq (QA Lead)',
          outcome: 'Passed',
          notes: 'Demonstrated API test coverage and CI regression setup.',
        },
        {
          round: 'HR Offer Alignment',
          scheduledAt: new Date('2026-11-18T08:30:00Z'),
          mode: 'Phone',
          interviewer: 'Hina Rashid',
          outcome: 'Passed',
          notes: 'Discussed hybrid schedule and mentorship track.',
        },
      ],
    },
    {
      userId: danyal._id,
      company: 'NetSol Technologies',
      position: 'Frontend Intern',
      location: 'Lahore (Onsite)',
      applicationDate: '2026-10-20',
      status: 'Rejected',
      jobUrl: 'https://netsoltech.com/careers',
      notes: 'Cohort filled early; recruiter encouraged re-applying for Spring.',
      privateNotes: 'PRIVATE: Used older generic resume v1 — low callback rate on that version.',
      resumeVersion: 'Default_Resume_v1.pdf',
      priority: 'Low',
      workMode: 'Onsite',
      stipend: 'PKR 50,000/mo',
      followUpDate: '',
      checklist: draftChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-10-20T09:00:00Z'), note: 'Applied.' },
        { fromStage: 'Applied', toStage: 'Rejected', changedAt: new Date('2026-11-05T09:00:00Z'), note: 'Quota filled.' },
      ],
      reminders: [],
      interviews: [],
    },
    {
      userId: danyal._id,
      company: 'Afiniti',
      position: 'Data Science / ML Intern',
      location: 'Islamabad (Remote)',
      applicationDate: '2026-11-08',
      status: 'Interview',
      jobUrl: 'https://www.afiniti.com/careers',
      notes: 'Shortlisted for probability and Python data pipelines round.',
      privateNotes: 'PRIVATE: Brush up on Bayes theorem puzzles and SQL window functions.',
      resumeVersion: 'ML_Data_v2.pdf',
      priority: 'High',
      workMode: 'Remote',
      stipend: 'PKR 80,000/mo',
      followUpDate: '2026-12-27',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Wishlist', changedAt: new Date('2026-11-05T09:00:00Z'), note: 'Bookmarked role.' },
        { fromStage: 'Wishlist', toStage: 'Applied', changedAt: new Date('2026-11-08T10:00:00Z'), note: 'Tailored ML resume.' },
        { fromStage: 'Applied', toStage: 'Interview', changedAt: new Date('2026-12-01T11:00:00Z'), note: 'Interview invite.' },
      ],
      reminders: [
        {
          title: 'Practice SQL window functions for Afiniti screen',
          dueAt: daysFromNow(4, 12),
          category: 'Interview Prep',
          completed: true,
          snoozedCount: 0,
        },
      ],
      interviews: [
        {
          round: 'Applied Statistics & Python Screen',
          scheduledAt: daysFromNow(5, 12),
          mode: 'Video',
          interviewer: 'Omar Qureshi (Senior Data Scientist)',
          outcome: 'Scheduled',
          notes: 'Review feature engineering and SQL window functions.',
        },
      ],
    },
    // Murshad's seeded records
    {
      userId: murshad._id,
      company: 'SadaPay',
      position: 'Backend Node.js Intern',
      location: 'Islamabad (Hybrid)',
      applicationDate: '2026-11-12',
      status: 'Interview',
      jobUrl: 'https://sadapay.pk/careers',
      notes: 'API design challenge submitted.',
      privateNotes: 'PRIVATE: Murshad confidential comp notes — asking PKR 85k.',
      resumeVersion: 'Murshad_Backend_v2.pdf',
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 85,000/mo',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-12T09:00:00Z'), note: 'Submitted.' },
        { fromStage: 'Applied', toStage: 'Interview', changedAt: new Date('2026-12-10T09:00:00Z'), note: 'Technical invite.' },
      ],
      reminders: [
        {
          title: 'Review microservices idempotency patterns',
          dueAt: daysFromNow(2, 10),
          category: 'Interview Prep',
          completed: false,
        },
      ],
      interviews: [],
    },
    {
      userId: murshad._id,
      company: '10Pearls',
      position: 'Cloud & DevOps Intern',
      location: 'Islamabad (Hybrid)',
      applicationDate: '2026-11-18',
      status: 'Applied',
      jobUrl: 'https://10pearls.com/careers',
      notes: 'Attached Docker & GitHub Actions project.',
      privateNotes: 'PRIVATE: Referred by senior DevOps engineer.',
      resumeVersion: 'Murshad_Cloud_v1.pdf',
      priority: 'Medium',
      workMode: 'Hybrid',
      stipend: 'PKR 65,000/mo',
      checklist: partialChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-18T09:00:00Z'), note: 'Applied via portal.' },
      ],
      reminders: [],
      interviews: [],
    },
    // Manahil's seeded records
    {
      userId: manahil._id,
      company: 'Educative',
      position: 'Frontend & Design Systems Intern',
      location: 'Lahore (Remote)',
      applicationDate: '2026-11-14',
      status: 'Offered',
      jobUrl: 'https://www.educative.io/careers',
      notes: 'Completed UI accessibility & React component round.',
      privateNotes: 'PRIVATE: Manahil private offer notes — remote equipment stipend included.',
      resumeVersion: 'Manahil_Frontend_v3.pdf',
      priority: 'High',
      workMode: 'Remote',
      stipend: 'PKR 95,000/mo',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-14T09:00:00Z'), note: 'Applied.' },
        { fromStage: 'Applied', toStage: 'Interview', changedAt: new Date('2026-11-25T09:00:00Z'), note: 'UI round.' },
        { fromStage: 'Interview', toStage: 'Offered', changedAt: new Date('2026-12-12T09:00:00Z'), note: 'Offer extended.' },
      ],
      reminders: [
        {
          title: 'Submit signed Educative internship agreement',
          dueAt: daysFromNow(1, 15),
          category: 'Offer Decision',
          completed: false,
        },
      ],
      interviews: [],
    },
    {
      userId: manahil._id,
      company: 'Motive',
      position: 'Product Engineering Intern',
      location: 'Islamabad (Remote)',
      applicationDate: '2026-11-20',
      status: 'Online Assessment',
      jobUrl: 'https://gomotive.com/careers',
      notes: ' HackerRank React + REST assessment pending.',
      privateNotes: 'PRIVATE: Complete OA on Saturday morning.',
      resumeVersion: 'Manahil_Frontend_v3.pdf',
      priority: 'High',
      workMode: 'Remote',
      stipend: 'PKR 110,000/mo',
      checklist: partialChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-20T09:00:00Z'), note: 'Applied.' },
        { fromStage: 'Applied', toStage: 'Online Assessment', changedAt: new Date('2026-12-15T09:00:00Z'), note: 'OA received.' },
      ],
      reminders: [],
      interviews: [],
    },
    // Ayesha's seeded records
    {
      userId: ayesha._id,
      company: 'Jazz Digital',
      position: 'Product Engineering Intern',
      location: 'Islamabad (Hybrid)',
      applicationDate: '2026-11-05',
      status: 'Interview',
      jobUrl: 'https://jobs.jazz.com.pk',
      notes: 'Product case study round scheduled.',
      privateNotes: 'PRIVATE: Ayesha private notes — must never be readable by Danyal or Admin.',
      resumeVersion: 'Ayesha_Product_v2.pdf',
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 60,000/mo',
      followUpDate: '2026-12-26',
      checklist: fullReadyChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-05T09:00:00Z'), note: 'Applied.' },
        { fromStage: 'Applied', toStage: 'Interview', changedAt: new Date('2026-12-01T09:00:00Z'), note: 'Case study invite.' },
      ],
      interviews: [
        {
          round: 'Frontend System Design',
          scheduledAt: daysFromNow(2, 10),
          mode: 'Video',
          interviewer: 'Zainab Ali',
          outcome: 'Scheduled',
          notes: 'Focus on accessibility and performance budgets.',
        },
      ],
    },
    {
      userId: ayesha._id,
      company: 'Careem',
      position: 'Backend Platform Intern',
      location: 'Karachi (Remote)',
      applicationDate: '2026-11-10',
      status: 'Under Review',
      jobUrl: 'https://www.careem.com/careers',
      notes: 'Referred by SEECS alumnus on Payments squad.',
      privateNotes: 'PRIVATE: Ayesha Careem referral contact details.',
      resumeVersion: 'Ayesha_Backend_v1.pdf',
      priority: 'Medium',
      workMode: 'Remote',
      stipend: 'PKR 85,000/mo',
      followUpDate: '2026-12-27',
      checklist: partialChecklist,
      stageHistory: [
        { fromStage: null, toStage: 'Applied', changedAt: new Date('2026-11-10T09:00:00Z'), note: 'Applied.' },
        { fromStage: 'Applied', toStage: 'Under Review', changedAt: new Date('2026-11-19T09:00:00Z'), note: 'In review.' },
      ],
      interviews: [],
    },
  ]);

  await Opportunity.create([
    {
      company: 'SadaPay',
      position: 'Frontend Engineering Intern (React & TypeScript)',
      location: 'Islamabad',
      workMode: 'Hybrid',
      category: 'Frontend & UI',
      stipend: 'PKR 90,000/mo',
      deadline: '2027-01-15',
      applyUrl: 'https://sadapay.pk/careers',
      description:
        'Work with the consumer banking design systems squad building accessible React interfaces and high-clarity financial dashboards.',
      tags: ['React', 'TypeScript', 'Design Systems'],
      featured: true,
      isActive: true,
      postedBy: admin._id,
    },
    {
      company: 'Motive',
      position: 'Software Engineering Intern — Fleet Platform',
      location: 'Islamabad / Lahore',
      workMode: 'Remote',
      category: 'Software Engineering',
      stipend: 'PKR 110,000/mo',
      deadline: '2027-01-20',
      applyUrl: 'https://gomotive.com/careers',
      description:
        'Join the real-time telemetry engineering team working on distributed Node.js services, REST APIs, and MongoDB analytics pipelines.',
      tags: ['Node.js', 'MongoDB', 'Microservices'],
      featured: true,
      isActive: true,
      postedBy: admin._id,
    },
    {
      company: 'Bazaar Technologies',
      position: 'Full-Stack Engineering Intern',
      location: 'Karachi',
      workMode: 'Hybrid',
      category: 'Software Engineering',
      stipend: 'PKR 80,000/mo',
      deadline: '2027-01-10',
      applyUrl: 'https://bazaartech.com/careers',
      description:
        'Build merchant inventory tools and order fulfillment workflows across React web apps and Express microservices.',
      tags: ['MERN', 'Express', 'PostgreSQL'],
      featured: true,
      isActive: true,
      postedBy: admin._id,
    },
    {
      company: 'Educative',
      position: 'AI & Developer Tools Intern',
      location: 'Lahore',
      workMode: 'Remote',
      category: 'AI & Data',
      stipend: 'PKR 95,000/mo',
      deadline: '2027-01-25',
      applyUrl: 'https://www.educative.io/careers',
      description:
        'Prototype interactive code playgrounds and evaluation harnesses for modern web engineering and machine learning courses.',
      tags: ['Python', 'LLMs', 'React'],
      featured: false,
      isActive: true,
      postedBy: admin._id,
    },
    {
      company: '10Pearls',
      position: 'Cloud & DevOps Engineering Intern',
      location: 'Islamabad',
      workMode: 'Hybrid',
      category: 'DevOps & Cloud',
      stipend: 'PKR 65,000/mo',
      deadline: '2027-01-18',
      applyUrl: 'https://10pearls.com/careers',
      description:
        'Automate container builds, CI/CD pipelines, and observability dashboards for enterprise cloud deployments.',
      tags: ['Docker', 'CI/CD', 'AWS'],
      featured: false,
      isActive: true,
      postedBy: admin._id,
    },
    {
      company: 'NayaPay',
      position: 'Application Security & QA Intern',
      location: 'Karachi',
      workMode: 'Onsite',
      category: 'QA & Security',
      stipend: 'PKR 75,000/mo',
      deadline: '2027-01-28',
      applyUrl: 'https://www.nayapay.com/careers',
      description:
        'Support automated API security testing, OWASP verification, and regression test suites for core fintech payment rails.',
      tags: ['Security', 'API Testing', 'OWASP'],
      featured: false,
      isActive: true,
      postedBy: admin._id,
    },
  ]);

  return { seeded: true, users: 5, applications: 12, opportunities: 6 };
}

export async function seedIfEmpty() {
  return seedDatabase({ reset: false });
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  const reset = process.argv.includes('--reset');
  connectDB()
    .then(() => seedDatabase({ reset }))
    .then((result) => {
      console.log('Seed result:', result);
      return disconnectDB();
    })
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
