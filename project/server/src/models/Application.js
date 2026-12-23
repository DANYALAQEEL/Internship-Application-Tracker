import mongoose from 'mongoose';

export const ALLOWED_STATUSES = [
  'Wishlist',
  'Applied',
  'Online Assessment',
  'Under Review',
  'Interview',
  'Offered',
  'Rejected',
];
export const ALLOWED_PRIORITIES = ['Low', 'Medium', 'High'];
export const ALLOWED_WORK_MODES = ['Onsite', 'Hybrid', 'Remote'];
export const ALLOWED_INTERVIEW_MODES = ['Video', 'Onsite', 'Phone', 'Take-Home'];
export const ALLOWED_INTERVIEW_OUTCOMES = ['Scheduled', 'Passed', 'Pending', 'Failed'];
export const ALLOWED_CHECKLIST_CATEGORIES = [
  'Resume',
  'Cover Letter',
  'Transcript',
  'Portfolio',
  'Referral',
  'Other',
];
export const ALLOWED_REMINDER_CATEGORIES = [
  'Deadline',
  'Assessment',
  'Follow-up',
  'Interview Prep',
  'Offer Decision',
];

export function buildDefaultChecklist() {
  return [
    { label: 'Tailored Resume PDF', category: 'Resume', completed: true, documentUrl: '' },
    { label: 'Role-Specific Cover Letter', category: 'Cover Letter', completed: false, documentUrl: '' },
    { label: 'Updated Academic Transcript', category: 'Transcript', completed: true, documentUrl: '' },
    { label: 'GitHub & Live Project Links Verified', category: 'Portfolio', completed: true, documentUrl: '' },
    { label: 'Alumni / Employee Referral Requested', category: 'Referral', completed: false, documentUrl: '' },
  ];
}

export function isValidIsoDate(val) {
  if (typeof val !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function isWithinFutureLimit(val, maxDaysAhead = 30) {
  if (!isValidIsoDate(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const inputUtc = Date.UTC(y, m - 1, d);
  const now = new Date();
  const limitUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + maxDaysAhead);
  return inputUtc <= limitUtc;
}

export function isValidHttpUrl(val) {
  if (!val) return true;
  if (typeof val !== 'string' || val.length > 2048) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const interviewSchema = new mongoose.Schema(
  {
    round: {
      type: String,
      required: [true, 'Interview round title is required.'],
      trim: true,
      minlength: [2, 'Round title must be between 2 and 60 characters.'],
      maxlength: [60, 'Round title must be between 2 and 60 characters.'],
    },
    scheduledAt: {
      type: Date,
      required: [true, 'Interview date and time are required.'],
    },
    mode: {
      type: String,
      enum: {
        values: ALLOWED_INTERVIEW_MODES,
        message: 'Mode must be Video, Onsite, Phone, or Take-Home.',
      },
      default: 'Video',
    },
    interviewer: {
      type: String,
      trim: true,
      maxlength: [60, 'Interviewer name cannot exceed 60 characters.'],
      default: '',
    },
    outcome: {
      type: String,
      enum: {
        values: ALLOWED_INTERVIEW_OUTCOMES,
        message: 'Outcome must be Scheduled, Passed, Pending, or Failed.',
      },
      default: 'Scheduled',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Interview notes cannot exceed 300 characters.'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const stageHistorySchema = new mongoose.Schema(
  {
    fromStage: {
      type: String,
      default: null,
    },
    toStage: {
      type: String,
      required: true,
      enum: ALLOWED_STATUSES,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [160, 'Stage transition note cannot exceed 160 characters.'],
      default: '',
    },
  },
  {
    _id: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const checklistItemSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Checklist item label is required.'],
      trim: true,
      minlength: [2, 'Checklist label must be between 2 and 80 characters.'],
      maxlength: [80, 'Checklist label must be between 2 and 80 characters.'],
    },
    category: {
      type: String,
      enum: {
        values: ALLOWED_CHECKLIST_CATEGORIES,
        message: 'Invalid checklist category.',
      },
      default: 'Other',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    documentUrl: {
      type: String,
      trim: true,
      maxlength: [2048, 'Document link cannot exceed 2048 characters.'],
      default: '',
      validate: {
        validator: isValidHttpUrl,
        message: 'Document link must start with http:// or https://.',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const reminderSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Reminder title is required.'],
      trim: true,
      minlength: [2, 'Reminder title must be between 2 and 100 characters.'],
      maxlength: [100, 'Reminder title must be between 2 and 100 characters.'],
    },
    dueAt: {
      type: Date,
      required: [true, 'Reminder due date is required.'],
    },
    category: {
      type: String,
      enum: {
        values: ALLOWED_REMINDER_CATEGORIES,
        message: 'Invalid reminder category.',
      },
      default: 'Follow-up',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    snoozedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    source: {
      type: String,
      enum: ['manual', 'followUp', 'opportunity'],
      default: 'manual',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

const applicationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required.'],
      trim: true,
      minlength: [2, 'Company name must be between 2 and 50 characters.'],
      maxlength: [50, 'Company name must be between 2 and 50 characters.'],
    },
    position: {
      type: String,
      required: [true, 'Job position is required.'],
      trim: true,
      minlength: [2, 'Job position must be between 2 and 50 characters.'],
      maxlength: [50, 'Job position must be between 2 and 50 characters.'],
    },
    location: {
      type: String,
      required: [true, 'Location is required.'],
      trim: true,
      minlength: [1, 'Location is required.'],
      maxlength: [50, 'Location cannot exceed 50 characters.'],
    },
    applicationDate: {
      type: String,
      required: [true, 'Application date is required.'],
      validate: [
        {
          validator: isValidIsoDate,
          message: 'Application date must be a valid YYYY-MM-DD calendar date.',
        },
        {
          validator: (v) => isWithinFutureLimit(v, 30),
          message: 'Application date cannot be more than 30 days in the future.',
        },
      ],
    },
    status: {
      type: String,
      required: [true, 'Status is required.'],
      enum: {
        values: ALLOWED_STATUSES,
        message:
          'Status must be Wishlist, Applied, Online Assessment, Under Review, Interview, Offered, or Rejected.',
      },
      default: 'Applied',
    },
    jobUrl: {
      type: String,
      trim: true,
      maxlength: [2048, 'Job URL cannot exceed 2048 characters.'],
      default: '',
      validate: {
        validator: isValidHttpUrl,
        message: 'Job URL must start with http:// or https://.',
      },
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters.'],
      default: '',
    },
    // Strict owner-only private vault (never exposed to admins or other users)
    privateNotes: {
      type: String,
      trim: true,
      maxlength: [1000, 'Private notes cannot exceed 1000 characters.'],
      default: '',
    },
    resumeVersion: {
      type: String,
      trim: true,
      maxlength: [60, 'Resume version tag cannot exceed 60 characters.'],
      default: 'Default_Resume_v1.pdf',
    },
    priority: {
      type: String,
      enum: {
        values: ALLOWED_PRIORITIES,
        message: 'Priority must be Low, Medium, or High.',
      },
      default: 'Medium',
    },
    workMode: {
      type: String,
      enum: {
        values: ALLOWED_WORK_MODES,
        message: 'Work mode must be Onsite, Hybrid, or Remote.',
      },
      default: 'Hybrid',
    },
    stipend: {
      type: String,
      trim: true,
      maxlength: [40, 'Stipend cannot exceed 40 characters.'],
      default: '',
    },
    followUpDate: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator: (v) => !v || isValidIsoDate(v),
        message: 'Follow-up date must be a valid YYYY-MM-DD calendar date.',
      },
    },
    sourceOpportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      default: null,
    },
    interviews: {
      type: [interviewSchema],
      default: [],
    },
    stageHistory: {
      type: [stageHistorySchema],
      default: [],
    },
    checklist: {
      type: [checklistItemSchema],
      default: [],
    },
    reminders: {
      type: [reminderSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.userId && typeof ret.userId === 'object' && ret.userId._id) {
          ret.owner = {
            id: ret.userId._id.toString(),
            username: ret.userId.username,
            displayName: ret.userId.displayName,
            email: ret.userId.email,
          };
          ret.userId = ret.userId._id.toString();
        } else if (ret.userId) {
          ret.userId = ret.userId.toString();
        }
        if (ret.sourceOpportunityId) {
          ret.sourceOpportunityId = ret.sourceOpportunityId.toString();
        }

        const list = Array.isArray(ret.checklist) ? ret.checklist : [];
        const completedCount = list.filter((item) => item.completed).length;
        ret.checklistSummary = {
          completed: completedCount,
          total: list.length,
          percent: list.length > 0 ? Math.round((completedCount / list.length) * 100) : 0,
        };

        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

/**
 * Enforces strict owner-only visibility for `privateNotes`.
 * Even admin users cannot read another user's `privateNotes`.
 */
applicationSchema.methods.toSafeJSON = function toSafeJSON(viewerUserId) {
  const json = this.toJSON();
  const isOwner = Boolean(viewerUserId) && String(json.userId) === String(viewerUserId);
  if (!isOwner) {
    delete json.privateNotes;
  }
  return json;
};

applicationSchema.index({ userId: 1, status: 1 });
applicationSchema.index({ userId: 1, applicationDate: -1 });
applicationSchema.index(
  { userId: 1, sourceOpportunityId: 1 },
  {
    unique: true,
    partialFilterExpression: { sourceOpportunityId: { $type: 'objectId' } },
  }
);

export const Application = mongoose.model('Application', applicationSchema);
