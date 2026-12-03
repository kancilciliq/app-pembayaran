import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './payments.controller.js';

const router = Router();

router.use(authenticate);
router.get('/', authorize('admin'), controller.list);
router.get('/summary', authorize('admin'), controller.summary);
router.post('/', authorize('admin'), ...controller.create);
router.patch('/:id', authorize('admin'), ...controller.update);
router.post('/:id/void', authorize('admin'), ...controller.voidPayment);
router.get('/:id', controller.detail);

export default router;
