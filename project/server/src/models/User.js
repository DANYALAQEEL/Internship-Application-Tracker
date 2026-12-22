import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be between 3 and 30 characters.'],
      maxlength: [30, 'Username must be between 3 and 30 characters.'],
      match: [/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores.'],
    },
    displayName: {
      type: String,
      required: [true, 'Display name is required.'],
      trim: true,
      minlength: [2, 'Display name must be between 2 and 60 characters.'],
      maxlength: [60, 'Display name must be between 2 and 60 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: [120, 'Email address cannot exceed 120 characters.'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address.'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['student', 'admin'],
        message: 'Role must be either student or admin.',
      },
      default: 'student',
    },
    university: {
      type: String,
      trim: true,
      maxlength: [80, 'University name cannot exceed 80 characters.'],
      default: 'NUST SEECS',
    },
    graduationYear: {
      type: Number,
      min: [2024, 'Graduation year must be 2024 or later.'],
      max: [2035, 'Graduation year must be 2035 or earlier.'],
      default: 2028,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

export const User = mongoose.model('User', userSchema);
