import mongoose from 'mongoose';
import { ALLOWED_WORK_MODES, isValidHttpUrl, isValidIsoDate } from './Application.js';

export const ALLOWED_CATEGORIES = [
  'Software Engineering',
  'AI & Data',
  'Frontend & UI',
  'DevOps & Cloud',
  'QA & Security',
];

const opportunitySchema = new mongoose.Schema(
  {
    company: {
      type: String,
      required: [true, 'Company name is required.'],
      trim: true,
      minlength: [2, 'Company name must be between 2 and 60 characters.'],
      maxlength: [60, 'Company name must be between 2 and 60 characters.'],
    },
    position: {
      type: String,
      required: [true, 'Position title is required.'],
      trim: true,
      minlength: [2, 'Position title must be between 2 and 80 characters.'],
      maxlength: [80, 'Position title must be between 2 and 80 characters.'],
    },
    location: {
      type: String,
      required: [true, 'Location is required.'],
      trim: true,
      minlength: [2, 'Location must be between 2 and 60 characters.'],
      maxlength: [60, 'Location must be between 2 and 60 characters.'],
    },
    workMode: {
      type: String,
      enum: {
        values: ALLOWED_WORK_MODES,
        message: 'Work mode must be Onsite, Hybrid, or Remote.',
      },
      default: 'Hybrid',
    },
    category: {
      type: String,
      enum: {
        values: ALLOWED_CATEGORIES,
        message: 'Invalid opportunity category.',
      },
      default: 'Software Engineering',
    },
    stipend: {
      type: String,
      trim: true,
      maxlength: [50, 'Stipend cannot exceed 50 characters.'],
      default: 'Competitive Stipend',
    },
    deadline: {
      type: String,
      required: [true, 'Application deadline is required.'],
      validate: {
        validator: isValidIsoDate,
        message: 'Deadline must be a valid YYYY-MM-DD date.',
      },
    },
    applyUrl: {
      type: String,
      trim: true,
      maxlength: [2048, 'Apply URL cannot exceed 2048 characters.'],
      default: '',
      validate: {
        validator: isValidHttpUrl,
        message: 'Apply URL must start with http:// or https://.',
      },
    },
    description: {
      type: String,
      required: [true, 'Description is required.'],
      trim: true,
      minlength: [10, 'Description must be between 10 and 500 characters.'],
      maxlength: [500, 'Description must be between 10 and 500 characters.'],
    },
    tags: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length <= 5,
        message: 'At most 5 tags are allowed.',
      },
    },
    featured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        if (ret.postedBy) ret.postedBy = ret.postedBy.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

opportunitySchema.index({ isActive: 1, featured: -1, deadline: 1 });

export const Opportunity = mongoose.model('Opportunity', opportunitySchema);
