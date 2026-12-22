import mongoose from 'mongoose';

const QuizAttemptSchema = new mongoose.Schema({
  studentId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  courseId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Course', 
    required: true 
  },
  answers: [{
    questionIndex: { type: Number, required: true },
    // Index of the chosen option (0-based); -1 only for an unanswered question.
    selectedAnswer: { type: Number, required: true, min: -1 },
    isCorrect: { type: Boolean, required: true }
  }],
  score: { type: Number, required: true },
  totalQuestions: { type: Number, required: true },
  passed: { type: Boolean, required: true },
  completedAt: { type: Date, default: Date.now }
});

QuizAttemptSchema.index({ studentId: 1, courseId: 1, completedAt: -1 });

export default mongoose.models.QuizAttempt || mongoose.model('QuizAttempt', QuizAttemptSchema);
