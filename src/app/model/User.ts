import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

/** Stored as the password of accounts created through Google sign-in. */
export const GOOGLE_PASSWORD_SENTINEL = 'google-oauth';

export const EDUCATION_LEVELS = ['high-school', 'undergraduate', 'postgraduate', 'self-learner'] as const;
export const EXPERTISE_AREAS = ['development', 'data-science', 'design', 'marketing', 'business', 'other'] as const;

const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$/;

const userSchema = new mongoose.Schema({
  // New and updated emails are stored lowercase; older documents may still
  // be mixed-case, so look users up with findUserByEmail().
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  name: { type: String, required: true },
  image: { type: String },
  password: { type: String },
  role: {
    type: String,
    enum: ['student', 'instructor', 'admin', ''],
    default: ''
  },
  chatSessions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Chat' }],
  educationLevel: { type: String },
  expertiseArea: { type: [String], default: [] },
  enrolledCourses: [{
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' },
    enrolledAt: { type: Date, default: Date.now }
  }]
}, {
  timestamps: true
});

// Hash plain-text passwords on save. Already-hashed values and the Google
// sentinel are stored as-is.
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  if (BCRYPT_HASH.test(this.password) || this.password === GOOGLE_PASSWORD_SENTINEL) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = async function (candidatePassword: unknown) {
  if (typeof candidatePassword !== 'string' || !candidatePassword) return false;
  if (!this.password || this.password === GOOGLE_PASSWORD_SENTINEL) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.models.User || mongoose.model('User', userSchema);
export default User;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed, lowercased email, or null when the value isn't a plausible email string. */
export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return null;
  return email;
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Finds a user by a trimmed, lowercased email, matching older mixed-case
 * records too. The value is regex-escaped, so any string is safe to pass.
 */
export async function findUserByEmail(email: string) {
  const exact = await User.findOne({ email });
  if (exact) return exact;
  return User.findOne({ email: new RegExp(`^${escapeRegExp(email)}$`, 'i') });
}

/** True for accounts that can only sign in with Google. */
export function isGoogleOnlyAccount(user: { password?: string | null }) {
  return !user.password || user.password === GOOGLE_PASSWORD_SENTINEL;
}
