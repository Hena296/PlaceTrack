import { Router } from 'express';
import Job from '../models/Job.js';
import Application from '../models/Application.js';
import { protect, allowRoles } from '../middleware/auth.js';
const router = Router();

router.get('/', protect, async (req, res, next) => {
  try {
    const filter = req.user.role === 'recruiter' ? { createdBy: req.user._id } : { active: true };
    const jobs = await Job.find(filter).populate('createdBy', 'name company').sort({ createdAt: -1 });
    if (req.user.role !== 'student') return res.json({ jobs });
    const applications = await Application.find({ student: req.user._id }).select('job');
    const applied = new Set(applications.map(a => String(a.job)));
    const eligibleJobs = jobs.map(job => {
      const data = job.toObject();
      const departmentOk = !job.eligibleDepartments.length || job.eligibleDepartments.includes(req.user.department);
      const cgpaOk = (req.user.cgpa ?? 0) >= job.minCgpa;
      const yearOk = !job.graduationYears.length || job.graduationYears.includes(req.user.graduationYear);
      return { ...data, eligible: departmentOk && cgpaOk && yearOk, alreadyApplied: applied.has(String(job._id)) };
    });
    res.json({ jobs: eligibleJobs });
  } catch (error) { next(error); }
});
router.post('/', protect, allowRoles('recruiter'), async (req, res, next) => {
  try {
    const { title, company, description, location, packageLpa, eligibleDepartments, minCgpa, graduationYears, skills, deadline } = req.body;
    if (!title || !company || !description) return res.status(400).json({ message: 'Title, company and description are required' });
    const job = await Job.create({
      title, company, description, location, packageLpa, eligibleDepartments: eligibleDepartments || [],
      minCgpa: minCgpa ?? 0, graduationYears: graduationYears || [], skills: skills || [], deadline,
      createdBy: req.user._id
    });
    res.status(201).json({ job });
  } catch (error) { next(error); }
});
router.patch('/:id', protect, allowRoles('recruiter', 'officer'), async (req, res, next) => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) return res.status(404).json({ message: 'Job not found' });
    if (req.user.role === 'recruiter' && String(job.createdBy) !== String(req.user._id))
      return res.status(403).json({ message: 'You can only update your own jobs' });
    const allowed = ['title', 'description', 'location', 'packageLpa', 'eligibleDepartments', 'minCgpa', 'graduationYears', 'skills', 'deadline', 'active'];
    allowed.forEach(key => { if (req.body[key] !== undefined) job[key] = req.body[key]; });
    await job.save();
    res.json({ job });
  } catch (error) { next(error); }
});
export default router;
