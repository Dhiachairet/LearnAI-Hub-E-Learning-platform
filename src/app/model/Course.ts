import mongoose from 'mongoose';

const CourseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  instructor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: String, required: true },
  level: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'beginner' },
  status: { type: String, enum: ['draft', 'pending', 'approved', 'rejected', 'reported'], default: 'draft' },
  thumbnail: { type: String },
  materials: [{
    type: { type: String, enum: ['pdf', 'image', 'youtube'], required: true },
    url: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String }
  }],
  students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
 quizzes: [{
  question: { type: String, required: true },
  options: [{ type: String, required: true }],   // array of answers
  correctAnswer: { type: Number, required: true } // index of correct option
}],

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

export default mongoose.models.Course || mongoose.model('Course', CourseSchema);