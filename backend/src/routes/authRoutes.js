import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { body, validationResult } from 'express-validator';
import User from '../models/User.js';
import { createToken, publicUser } from '../utils/token.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.post('/register', [
  body('name').trim().notEmpty(), body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }), body('role').isIn(['student', 'recruiter', 'officer'])
], async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ message: errors.array()[0].msg });
    const { name, email, password, role, department, graduationYear, cgpa, company } = req.body;
    if (role === 'officer' && process.env.ALLOW_OFFICER_REGISTRATION !== 'true')
      return res.status(403).json({ message: 'Officer registration is disabled' });
    if (role === 'recruiter' && !company?.trim())
      return res.status(400).json({ message: 'Company is required for recruiter accounts' });
    if (await User.findOne({ email })) return res.status(409).json({ message: 'Email is already registered' });
    const hashed = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashed, role, department, graduationYear, cgpa, company });
    res.status(201).json({ token: createToken(user), user: publicUser(user) });
  } catch (error) { next(error); }
});
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').toLowerCase().trim();
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(req.body.password || '', user.password)))
      return res.status(401).json({ message: 'Invalid email or password' });
    res.json({ token: createToken(user), user: publicUser(user) });
  } catch (error) { next(error); }
});
router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));
export default router;
