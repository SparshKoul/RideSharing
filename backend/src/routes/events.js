/**
 * Live updates over Server-Sent Events. The JWT comes in the query string because
 * EventSource cannot send an Authorization header.
 */

import { Router } from 'express';
import { verifyToken } from '../utils/jwt.js';
import { register } from '../services/events.js';

const router = Router();

router.get('/', (req, res) => {
  let user;
  try {
    user = verifyToken(String(req.query.token || ''));
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
  if (!user?.id) return res.status(401).json({ error: 'Invalid token' });

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 5000\n\n');
  register(res, { id: user.id, role: user.role });
});

export default router;
