import { Router } from 'express';
import User from '../models/User.js';
import Job from '../models/Job.js';
import Application from '../models/Application.js';
import { protect, allowRoles } from '../middleware/auth.js';
const router = Router();
router.get('/overview', protect, allowRoles('officer'), async (req, res, next) => {
  try {
    const [students, recruiters, jobs, applications, selected] = await Promise.all([
      User.countDocuments({ role: 'student' }), User.countDocuments({ role: 'recruiter' }),
      Job.countDocuments(), Application.countDocuments(), Application.countDocuments({ status: 'SELECTED' })
    ]);
    res.json({ overview: { students, recruiters, jobs, applications, selected } });
  } catch (error) { next(error); }
});
router.get('/users', protect, allowRoles('officer'), async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json({ users });
  } catch (error) { next(error); }
});
export default router;
