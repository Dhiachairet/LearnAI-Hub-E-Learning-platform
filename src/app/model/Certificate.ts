import { randomUUID } from 'crypto';
import mongoose from 'mongoose';

const CertificateSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Course',
    required: true
  },
  // One certificate per enrollment (createCertificate relies on this).
  enrollmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Enrollment',
    required: true,
    unique: true
  },
  certificateId: {
    type: String,
    required: true,
    unique: true
  },
  studentName: {
    type: String,
    required: true
  },
  courseName: {
    type: String,
    required: true
  },
  instructorName: {
    type: String,
    required: true
  },
  issueDate: {
    type: Date,
    default: Date.now
  },
  completionDate: {
    type: Date,
    required: true
  },
  certificateUrl: {
    type: String
  },
  verified: {
    type: Boolean,
    default: true
  },
  metadata: {
    type: Object,
    default: {}
  }
});

CertificateSchema.pre('validate', function (next) {
  if (!this.certificateId) {
    this.certificateId = `CERT-${new Date().getFullYear()}-${randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  }
  next();
});

export default mongoose.models.Certificate || mongoose.model('Certificate', CertificateSchema);
