import mongoose from 'mongoose';
const applicationSchema = new mongoose.Schema({
  job: { type: mongoose.Schema.Types.ObjectId, ref: 'Job', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['APPLIED', 'SHORTLISTED', 'REJECTED', 'SELECTED'], default: 'APPLIED' },
  note: { type: String, default: '' },
  resumeSnapshot: { originalName: String, storedName: String, mimeType: String, uploadedAt: Date },
  aiScore: { type: Number, min: 0, max: 100 }, aiRecommendation: { type: String, enum: ['STRONG_MATCH', 'REVIEW', 'LOW_MATCH'] }, aiReasons: [String], aiScreenedAt: Date,
  statusUpdatedAt: Date
}, { timestamps: true });
applicationSchema.index({ job: 1, student: 1 }, { unique: true });
applicationSchema.index({ job: 1, status: 1, createdAt: -1 });
applicationSchema.index({ job: 1, aiScore: -1 });
export default mongoose.model('Application', applicationSchema);
