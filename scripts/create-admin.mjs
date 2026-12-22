#!/usr/bin/env node
// Creates a LearnAI Hub admin account, or promotes an existing user to admin.
//
// Run it locally against the database you want to change:
//
//   ADMIN_EMAIL=you@example.com ADMIN_PASSWORD='a long passphrase' \
//     node --env-file=.env.local scripts/create-admin.mjs
//
// Environment:
//   MONGODB_URI     connection string (e.g. from .env.local via --env-file)
//   ADMIN_EMAIL     the admin's email address
//   ADMIN_PASSWORD  at least 12 characters; it is stored as a bcrypt hash
//   ADMIN_NAME      optional display name for a new account (default "Platform Admin")
//
// If a user with ADMIN_EMAIL exists (case-insensitive), their role becomes
// "admin" and their password is set to ADMIN_PASSWORD. Otherwise a new admin
// is created. Users are never deleted. Tokens issued before the change keep
// their old role until they expire, so sign in again afterwards.

import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

function fail(message) {
  console.error(`create-admin: ${message}`);
  process.exit(1);
}

function passwordProblem(password, email) {
  if (password.length < 12) return 'ADMIN_PASSWORD must be at least 12 characters.';
  if (Buffer.byteLength(password, 'utf8') > 72) return 'ADMIN_PASSWORD must be at most 72 bytes (bcrypt limit).';
  const lower = password.toLowerCase();
  if (['password', 'admin', 'learnai', 'qwerty', '123456'].some((word) => lower.includes(word))) {
    return 'ADMIN_PASSWORD is too easy to guess (it contains a common word or sequence).';
  }
  if (new Set(password).size < 6) return 'ADMIN_PASSWORD needs more variety (at least 6 different characters).';
  const local = email.split('@')[0];
  if (local.length >= 4 && lower.includes(local)) return 'ADMIN_PASSWORD must not contain the email name.';
  return null;
}

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const uri = process.env.MONGODB_URI;
const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const name = (process.env.ADMIN_NAME ?? '').trim() || 'Platform Admin';

if (!uri) fail('MONGODB_URI is not set. Try: node --env-file=.env.local scripts/create-admin.mjs');
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('ADMIN_EMAIL must be a valid email address.');
const problem = passwordProblem(password, email);
if (problem) fail(problem);

try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
} catch (error) {
  fail(`could not connect to MongoDB (${error instanceof Error ? error.message : error}).`);
}

try {
  const users = mongoose.connection.collection('users');
  const hash = await bcrypt.hash(password, 10);
  const now = new Date();

  const matches = await users
    .find({ email: new RegExp(`^${escapeRegExp(email)}$`, 'i') })
    .project({ _id: 1, email: 1, role: 1 })
    .toArray();
  const target = matches.find((user) => user.email === email) ?? (matches.length === 1 ? matches[0] : null);

  if (!target && matches.length > 1) {
    fail(
      `${matches.length} accounts match ${email} with different letter case (${matches
        .map((user) => user.email)
        .join(', ')}). Resolve the duplicates first.`,
    );
  }

  if (target) {
    await users.updateOne({ _id: target._id }, { $set: { role: 'admin', password: hash, updatedAt: now } });
    const previous = target.role ? `was "${target.role}"` : 'had no role';
    console.log(`Updated ${target.email}: role is now admin (${previous}) and the password was replaced.`);
  } else {
    await users.insertOne({
      email,
      name,
      password: hash,
      role: 'admin',
      educationLevel: '',
      expertiseArea: [],
      chatSessions: [],
      enrolledCourses: [],
      createdAt: now,
      updatedAt: now,
      __v: 0,
    });
    console.log(`Created admin account ${email}.`);
  }

  // Lets the owner spot admin accounts they don't recognise.
  const admins = await users.find({ role: 'admin' }).project({ email: 1 }).toArray();
  console.log(`Admin accounts now: ${admins.map((user) => user.email).join(', ')}`);
} catch (error) {
  console.error('create-admin: failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
