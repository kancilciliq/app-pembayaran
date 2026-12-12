import express, { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './students.controller.js';

const router = Router();

// Dipakai juga oleh halaman rekap presensi guru/wali kelas.
router.get('/classes', authenticate, authorize('admin', 'guru', 'wali_kelas'), controller.classes);
// Wali kelas: daftar siswa kelasnya sendiri (tanpa kolom QR).
router.get('/my-class', authenticate, authorize('wali_kelas'), controller.myClass);

router.use(authenticate, authorize('admin'));

router.get('/', controller.list);
router.get('/template', controller.template);
router.get('/export', controller.exportExcel);
router.post('/import', express.raw({ type: () => true, limit: '20mb' }), controller.importExcel);
router.post('/bulk', ...controller.bulk);
router.post('/promote', ...controller.promote);
router.get('/:id', controller.detail);
router.post('/', ...controller.create);
router.put('/:id', ...controller.update);
router.patch('/:id/reset-password', controller.resetPassword);
router.delete('/:id', controller.remove);

export default router;
