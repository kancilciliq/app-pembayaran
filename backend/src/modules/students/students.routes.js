import express, { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './students.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', controller.list);
router.get('/classes', controller.classes);
router.get('/template', controller.template);
router.get('/export', controller.exportExcel);
router.post('/import', express.raw({ type: () => true, limit: '5mb' }), controller.importExcel);
router.post('/bulk', ...controller.bulk);
router.post('/promote', ...controller.promote);
router.get('/:id', controller.detail);
router.post('/', ...controller.create);
router.put('/:id', ...controller.update);
router.patch('/:id/reset-password', controller.resetPassword);
router.delete('/:id', controller.remove);

export default router;
