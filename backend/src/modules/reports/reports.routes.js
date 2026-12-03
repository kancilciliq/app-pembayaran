import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './reports.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));
router.get('/payments', controller.payments);
router.get('/payments.xlsx', controller.paymentsExcel);

export default router;
