import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './users.controller.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/', controller.daftar);
router.get('/kelas', controller.kelas);
router.get('/siswa-tanpa-akun', controller.siswaTanpaAkun);
router.post('/', controller.tambah);
router.put('/:id', controller.ubah);
router.put('/:id/password', controller.resetPassword);
router.delete('/:id', controller.hapus);

export default router;
