import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './settings.controller.js';

const router = Router();

router.use(authenticate);
router.get('/', controller.detail);
router.put('/', authorize('admin'), ...controller.update);

export default router;
