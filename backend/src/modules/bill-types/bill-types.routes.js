import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './bill-types.controller.js';

const router = Router();

router.use(authenticate);
router.get('/', controller.list);
router.post('/', authorize('admin'), ...controller.create);
router.put('/:id', authorize('admin'), ...controller.update);
router.delete('/:id', authorize('admin'), controller.remove);

export default router;
