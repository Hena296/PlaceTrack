import { Router } from 'express';
import { protect, allowRoles } from '../middleware/auth.js';
import { runAgent } from '../services/aiAgent.js';
const router = Router();
const recentRequests = new Map();
router.post('/chat', protect, allowRoles('student', 'recruiter', 'officer'), async (req, res, next) => {
  try {
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ message: 'Enter a message to continue.' });
    if (message.length > 5000) return res.status(400).json({ message: 'Message is too long (maximum 5,000 characters).' });
    const now = Date.now();
    const previous = recentRequests.get(String(req.user._id)) || 0;
    if (now - previous < 1200) return res.status(429).json({ message: 'Please wait a moment before sending another message.' });
    recentRequests.set(String(req.user._id), now);
    const history = Array.isArray(req.body.history) ? req.body.history.filter(m => ['user', 'assistant'].includes(m?.role) && typeof m?.content === 'string').slice(-10) : [];
    const result = await runAgent({ user: req.user, message, history, jobId: req.body.jobId || null });
    res.json(result);
  } catch (error) {
    const status = error.status || (error.message?.includes('not configured') ? 503 : 502);
    res.status(status).json({ message: error.message || 'AI service is temporarily unavailable.' });
  }
});
export default router;
