import { Router } from 'express';
import Application from '../models/Application.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { sendStatusEmail } from '../services/notifications.js';
import { scoreCandidate } from '../services/screening.js';
const router = Router();
router.get('/mine', protect, allowRoles('student'), async (req, res, next) => {
  try { const applications = await Application.find({ student: req.user._id }).populate('job', 'title company location').sort({ createdAt: -1 }); res.json({ applications }); }
  catch (error) { next(error); }
});
router.post('/:jobId', protect, allowRoles('student'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId);
    if (!job || !job.active) return res.status(404).json({ message: 'Active job not found' });
    if (job.deadline && new Date(job.deadline) < new Date()) return res.status(400).json({ message: 'Application deadline has passed' });
    const departmentOk = !job.eligibleDepartments.length || job.eligibleDepartments.includes(req.user.department);
    const cgpaOk = (req.user.cgpa ?? 0) >= job.minCgpa;
    const yearOk = !job.graduationYears.length || job.graduationYears.includes(req.user.graduationYear);
    if (!departmentOk || !cgpaOk || !yearOk) return res.status(403).json({ message: 'You do not meet this job’s eligibility criteria' });
    if (!req.user.resume?.storedName) return res.status(400).json({ message: 'Upload a resume in your student profile before applying' });
    const application = await Application.create({ job: job._id, student: req.user._id, resumeSnapshot: { originalName: req.user.resume.originalName, storedName: req.user.resume.storedName, mimeType: req.user.resume.mimeType, uploadedAt: req.user.resume.uploadedAt } });
    res.status(201).json({ application, message: 'Application submitted using your profile resume.' });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'You have already applied' }); next(error); }
});
router.get('/job/:jobId', protect, allowRoles('recruiter', 'officer'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId); if (!job) return res.status(404).json({ message: 'Job not found' });
    if (req.user.role === 'recruiter' && String(job.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'You can only view applicants for your own jobs' });
    const page = Math.max(1, Number(req.query.page) || 1), limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const match = { job: job._id };
    if (['APPLIED','SHORTLISTED','REJECTED','SELECTED'].includes(req.query.status)) match.status = req.query.status;
    const safeRegex = value => new RegExp(String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const studentMatch = { 'student.role': 'student' };
    if (req.query.department) studentMatch['student.department'] = safeRegex(req.query.department);
    if (req.query.minCgpa) studentMatch['student.cgpa'] = { $gte: Number(req.query.minCgpa) };
    if (req.query.search) studentMatch.$or = ['name','email','department'].map(k => ({ [`student.${k}`]: safeRegex(req.query.search) })).concat([{ 'student.skills': safeRegex(req.query.search) }]);
    const pipeline = [
      { $match: match },
      { $lookup: { from: 'users', localField: 'student', foreignField: '_id', as: 'student' } },
      { $unwind: '$student' },
      { $match: studentMatch },
      { $sort: { createdAt: -1 } },
      { $facet: {
        metadata: [{ $count: 'total' }],
        applications: [{ $skip: (page - 1) * limit }, { $limit: limit }, { $project: { job: 1, status: 1, note: 1, resumeSnapshot: 1, aiScore: 1, aiRecommendation: 1, aiReasons: 1, aiScreenedAt: 1, createdAt: 1, student: { _id: '$student._id', name: '$student.name', email: '$student.email', department: '$student.department', graduationYear: '$student.graduationYear', cgpa: '$student.cgpa', skills: '$student.skills', education: '$student.education', experience: '$student.experience', linkedin: '$student.linkedin', github: '$student.github', portfolio: '$student.portfolio' } } }] 
      } }
    ];
    const [result] = await Application.aggregate(pipeline);
    const total = result?.metadata?.[0]?.total || 0;
    res.json({ applications: result?.applications || [], pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});
router.post('/job/:jobId/ai-screen', protect, allowRoles('recruiter','officer'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.jobId); if (!job) return res.status(404).json({ message: 'Job not found' });
    if (req.user.role === 'recruiter' && String(job.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'You can only screen applicants for your own jobs' });
    const batchSize = 100;
    const filter = { job: job._id };
    if (req.body.cursor) filter._id = { $gt: req.body.cursor };
    const apps = await Application.find(filter).sort({ _id: 1 }).limit(batchSize).populate('student', 'name email department graduationYear cgpa skills resume');
    const ops = apps.filter(a => a.student).map(app => { const result = scoreCandidate(app.student, job); return { updateOne: { filter: { _id: app._id }, update: { $set: { aiScore: result.score, aiRecommendation: result.recommendation, aiReasons: result.reasons, aiScreenedAt: new Date() } } } }; });
    if (ops.length) await Application.bulkWrite(ops, { ordered: false });
    const nextCursor = apps.length ? String(apps[apps.length - 1]._id) : null;
    const hasMore = apps.length === batchSize;
    res.json({ screened: ops.length, nextCursor, done: !hasMore, message: 'AI-assisted matching batch complete. Recommendations do not change application statuses; recruiter review is required.' });
  } catch (error) { next(error); }
});
router.patch('/:id/status', protect, allowRoles('recruiter', 'officer'), async (req, res, next) => {
  try {
    const { status, note = '' } = req.body;
    if (!['SHORTLISTED', 'REJECTED', 'SELECTED', 'APPLIED'].includes(status)) return res.status(400).json({ message: 'Invalid application status' });
    const application = await Application.findById(req.params.id).populate('job').populate('student', 'name email');
    if (!application) return res.status(404).json({ message: 'Application not found' });
    if (req.user.role === 'recruiter' && String(application.job.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'You cannot update this application' });
    application.status = status; application.note = String(note).slice(0, 1500); application.statusUpdatedAt = new Date(); await application.save();
    let notification = { sent: false, reason: 'No notification attempted' };
    if (status !== 'APPLIED') { try { notification = await sendStatusEmail({ student: application.student, job: application.job, status, note: application.note }); } catch (e) { notification = { sent: false, reason: `Email failed: ${e.message}` }; } }
    res.json({ application, notification });
  } catch (error) { next(error); }
});
export default router;
