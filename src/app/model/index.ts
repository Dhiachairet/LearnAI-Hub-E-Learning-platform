// Registers every Mongoose model in one place.
//
// Each serverless function on Vercel only loads the modules its own route
// imports. A route that calls `.populate('instructor')` without importing the
// User model then fails with "MissingSchemaError: Schema hasn't been
// registered for model User". lib/db.ts imports this file, so every route
// that connects to the database has all models registered.
import './User';
import './Course';
import './Enrollment';
import './QuizAttempt';
import './Certificate';
import './Chat';

export { default as User } from './User';
export { default as Course } from './Course';
export { default as Enrollment } from './Enrollment';
export { default as QuizAttempt } from './QuizAttempt';
export { default as Certificate } from './Certificate';
export { default as Chat } from './Chat';
