import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import User from '../models/User.js';
import { protect, allowRoles } from '../middleware/auth.js';
import { publicUser } from '../utils/token.js';
import { extractResumeText } from '../services/resumeParser.js';
import { sendTestEmail } from '../services/notifications.js';
const router = Router();
// Anchor private storage to this backend, not process.cwd(). This prevents uploads
// disappearing when the server is started from a different terminal directory.
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const uploadDir = path.resolve(process.env.RESUME_STORAGE_DIR || path.join(backendDir, 'private_uploads'));
fs.mkdirSync(uploadDir, { recursive: true });
const legacyUploadDirs = [...new Set([path.resolve('private_uploads'), path.resolve(backendDir, '..', 'private_uploads')])];
async function resolveResumePath(storedName) {
  if (!storedName || path.basename(storedName) !== storedName) return null;
  for (const dir of [uploadDir, ...legacyUploadDirs]) {
    const candidate = path.join(dir, storedName);
    try { if ((await fs.promises.stat(candidate)).isFile()) return candidate; } catch {}
  }
  return null;
}
const storage = multer.diskStorage({ destination: uploadDir, filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`) });
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => {
  const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  cb(allowed.includes(file.mimetype) ? null : new Error('Upload a PDF or DOCX resume only'), allowed.includes(file.mimetype));
} });
router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));
router.get('/resume-text', protect, allowRoles('student'), (req, res) => {
  res.json({ text: req.user.resume?.extractedText || '', available: Boolean(req.user.resume?.extractedText) });
});
router.post('/email-test', protect, allowRoles('recruiter', 'officer'), async (req, res, next) => {
  try { const result = await sendTestEmail(req.user.email); res.status(result.sent ? 200 : 503).json(result); }
  catch (error) { next(error); }
});
router.patch('/me', protect, async (req, res, next) => {
  try {
    const studentFields = ['name','phone','department','graduationYear','cgpa','skills','summary','education','specialization','experience','achievements','certifications','codingProfiles','linkedin','github','portfolio','bio'];
    const recruiterFields = ['name','phone','company','designation','companyWebsite','bio'];
    const allowed = req.user.role === 'student' ? studentFields : req.user.role === 'recruiter' ? recruiterFields : ['name','phone','bio'];
    for (const key of allowed) if (req.body[key] !== undefined) req.user[key] = req.body[key];
    if (req.body.skills !== undefined && !Array.isArray(req.body.skills)) return res.status(400).json({ message: 'Skills must be an array' });
    await req.user.save(); res.json({ user: publicUser(req.user) });
  } catch (error) { next(error); }
});
router.post('/resume', protect, allowRoles('student'), upload.single('resume'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: 'Choose a PDF or DOCX resume (maximum 5 MB)' });
    // Keep prior resume files: existing applications may reference their immutable resume snapshot.
    const extractedText = await extractResumeText(req.file.path, req.file.mimetype);
    req.user.resume = { originalName: req.file.originalname, storedName: req.file.filename, mimeType: req.file.mimetype, size: req.file.size, uploadedAt: new Date(), extractedText };
    await req.user.save(); res.json({ user: publicUser(req.user), extractedTextAvailable: Boolean(extractedText) });
  } catch (error) { next(error); }
});
async function sendResume(res, resume) {
  if (!resume?.storedName) return res.status(404).json({ message: 'No resume is attached to this application' });
  const filePath = await resolveResumePath(resume.storedName);
  if (!filePath) return res.status(404).json({ message: 'Resume file is missing from server storage. Ask the student to upload it again.' });
  return res.download(filePath, path.basename(resume.originalName || 'resume'), error => {
    if (error && !res.headersSent) res.status(error.statusCode || 500).json({ message: 'Unable to download this resume' });
  });
}

// Preferred endpoint: application ID is the source of truth for the submitted resume snapshot.
router.get('/application/:applicationId/resume', protect, allowRoles('recruiter', 'officer'), async (req, res, next) => {
  try {
    const Application = (await import('../models/Application.js')).default;
    const application = await Application.findById(req.params.applicationId).populate('job', 'createdBy').populate('student', 'resume');
    if (!application) return res.status(404).json({ message: 'Application not found' });
    if (req.user.role === 'recruiter' && String(application.job?.createdBy) !== String(req.user._id))
      return res.status(403).json({ message: 'You can only access resumes submitted to your own jobs' });
    // Older applications created before resume snapshots were introduced may have no snapshot.
    // For those legacy records only, fall back to the student's currently stored resume.
    const submittedResume = application.resumeSnapshot?.storedName
      ? application.resumeSnapshot
      : application.student?.resume;
    return await sendResume(res, submittedResume);
  } catch (error) { next(error); }
});

// Backward-compatible endpoint for older frontend builds.
router.get('/resume/:userId', protect, async (req, res, next) => {
  try {
    const target = await User.findById(req.params.userId);
    if (!target) return res.status(404).json({ message: 'Candidate not found' });
    const Application = (await import('../models/Application.js')).default;
    if (req.query.applicationId) {
      const application = await Application.findById(req.query.applicationId).populate('job', 'createdBy');
      if (!application || String(application.student) !== String(target._id)) return res.status(404).json({ message: 'Application resume not found' });
      if (req.user.role === 'recruiter' && String(application.job?.createdBy) !== String(req.user._id)) return res.status(403).json({ message: 'Access denied' });
      if (req.user.role === 'student' && String(req.user._id) !== String(target._id)) return res.status(403).json({ message: 'Access denied' });
      if (!['recruiter', 'officer'].includes(req.user.role) && String(req.user._id) !== String(target._id)) return res.status(403).json({ message: 'Access denied' });
        // Older applications may not have a snapshot; use the candidate's current resume for this legacy endpoint.
      const submittedResume = application.resumeSnapshot?.storedName ? application.resumeSnapshot : target.resume;
      return await sendResume(res, submittedResume);
    }
    if (req.user.role === 'student' && String(req.user._id) !== String(target._id)) return res.status(403).json({ message: 'Access denied' });
    if (req.user.role === 'recruiter') {
      const Job = (await import('../models/Job.js')).default;
      const jobIds = await Job.find({ createdBy: req.user._id }).distinct('_id');
      const hasApplication = await Application.exists({ student: target._id, job: { $in: jobIds } });
      if (!hasApplication) return res.status(403).json({ message: 'You can only access resumes of applicants to your jobs' });
    }
    return await sendResume(res, target.resume);
  } catch (error) { next(error); }
});
export default router;
