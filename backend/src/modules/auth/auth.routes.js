import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/auth.js';
import * as controller from './auth.controller.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Terlalu banyak percobaan masuk. Coba lagi dalam 15 menit.',
  },
});

router.post('/login', loginLimiter, ...controller.login);
router.get('/me', authenticate, controller.me);
router.patch('/password', authenticate, ...controller.changePassword);

export default router;
