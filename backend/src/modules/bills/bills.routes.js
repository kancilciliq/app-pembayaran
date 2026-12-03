import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './bills.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', controller.list);
router.get('/summary', controller.summary);
router.get('/export', controller.exportExcel);
router.post('/generate', ...controller.generate);
router.get('/:id', controller.detail);
router.patch('/:id/discount', ...controller.updateDiscount);
router.delete('/:id', controller.remove);

export default router;
