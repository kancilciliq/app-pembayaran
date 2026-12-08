import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './wa.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/pengirim', controller.daftar);
router.post('/pengirim', controller.tambah);
router.put('/pengirim/:kode', controller.ubah);
router.delete('/pengirim/:kode', controller.hapus);
router.get('/status', controller.status);

export default router;
