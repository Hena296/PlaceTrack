import mongoose from 'mongoose';
const resumeSchema = new mongoose.Schema({
  originalName: String, storedName: String, mimeType: String, size: Number,
  uploadedAt: { type: Date, default: Date.now }, extractedText: { type: String, default: '' }
}, { _id: false });
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true }, email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false }, role: { type: String, enum: ['student', 'recruiter', 'officer'], required: true },
  phone: { type: String, default: '' }, department: { type: String, default: '' }, graduationYear: { type: Number }, cgpa: { type: Number, min: 0, max: 10 },
  skills: [{ type: String, trim: true }], summary: { type: String, default: '' }, education: { type: String, default: '' }, specialization: { type: String, default: '' }, experience: { type: String, default: '' }, achievements: { type: String, default: '' }, certifications: { type: String, default: '' }, codingProfiles: { type: String, default: '' }, linkedin: { type: String, default: '' }, github: { type: String, default: '' }, portfolio: { type: String, default: '' },
  company: { type: String, default: '' }, designation: { type: String, default: '' }, companyWebsite: { type: String, default: '' }, bio: { type: String, default: '' }, resume: { type: resumeSchema, default: null }
}, { timestamps: true });
userSchema.index({ role: 1, department: 1, graduationYear: 1, cgpa: 1 });
userSchema.index({ skills: 1 });
export default mongoose.model('User', userSchema);
