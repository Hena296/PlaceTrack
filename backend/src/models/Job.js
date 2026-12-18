import mongoose from 'mongoose';
const jobSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  company: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  location: { type: String, default: 'Not specified' },
  packageLpa: { type: Number, min: 0 },
  eligibleDepartments: [{ type: String }],
  minCgpa: { type: Number, min: 0, max: 10, default: 0 },
  graduationYears: [{ type: Number }],
  skills: [{ type: String }],
  deadline: { type: Date },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });
export default mongoose.model('Job', jobSchema);
