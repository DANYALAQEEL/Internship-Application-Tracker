import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Application } from '../models/Application.js';
import { Opportunity } from '../models/Opportunity.js';

export const DEMO_PASSWORD = 'InternTrack#2026';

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

  const [danyal, ayesha, admin] = await User.create([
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
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 65,000/mo',
      followUpDate: '2026-12-20',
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
          scheduledAt: new Date('2026-12-22T09:30:00Z'),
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
      status: 'Applied',
      jobUrl: 'https://www.techlogix.com/careers',
      notes: 'Applied through NUST SEECS career fair referral.',
      priority: 'High',
      workMode: 'Onsite',
      stipend: 'PKR 60,000/mo',
      followUpDate: '2026-12-19',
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
      notes: 'Submitted GitHub portfolio and Assignment 2 live link.',
      priority: 'Medium',
      workMode: 'Remote',
      stipend: 'PKR 55,000/mo',
      followUpDate: '2026-12-21',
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
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 70,000/mo',
      followUpDate: '2026-12-24',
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
      priority: 'Low',
      workMode: 'Onsite',
      stipend: 'PKR 50,000/mo',
      followUpDate: '',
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
      priority: 'High',
      workMode: 'Remote',
      stipend: 'PKR 80,000/mo',
      followUpDate: '2026-12-23',
      interviews: [
        {
          round: 'Applied Statistics & Python Screen',
          scheduledAt: new Date('2026-12-26T12:00:00Z'),
          mode: 'Video',
          interviewer: 'Omar Qureshi (Senior Data Scientist)',
          outcome: 'Scheduled',
          notes: 'Review feature engineering and SQL window functions.',
        },
      ],
    },
    {
      userId: ayesha._id,
      company: 'Jazz Digital',
      position: 'Product Engineering Intern',
      location: 'Islamabad (Hybrid)',
      applicationDate: '2026-11-05',
      status: 'Interview',
      jobUrl: 'https://jobs.jazz.com.pk',
      notes: 'Product case study round scheduled.',
      priority: 'High',
      workMode: 'Hybrid',
      stipend: 'PKR 60,000/mo',
      followUpDate: '2026-12-22',
      interviews: [
        {
          round: 'Frontend System Design',
          scheduledAt: new Date('2026-12-21T10:30:00Z'),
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
      priority: 'Medium',
      workMode: 'Remote',
      stipend: 'PKR 85,000/mo',
      followUpDate: '2026-12-27',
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

  return { seeded: true, users: 3, applications: 8, opportunities: 6 };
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
