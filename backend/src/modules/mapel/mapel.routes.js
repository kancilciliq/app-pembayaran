import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './mapel.controller.js';

const router = Router();

// Dipakai juga oleh halaman rekap mapel guru/wali kelas.
router.get('/aktif', authenticate, authorize('admin', 'guru', 'wali_kelas'), controller.daftarAktif);

// Guru (dan wali kelas yang diberi penugasan): input presensi H/I/S/A.
router.get('/saya', authenticate, authorize('guru', 'wali_kelas'), controller.saya);
router.get('/sesi/:id', authenticate, authorize('guru', 'wali_kelas'), controller.sesi);
router.post('/sesi/:id', authenticate, authorize('guru', 'wali_kelas'), controller.simpanSesi);

router.use(authenticate, authorize('admin'));

// Tugas mengajar (penugasan guru - mapel - kelas)
router.get('/penugasan', controller.daftarPenugasan);
router.post('/penugasan', controller.tambahPenugasan);
router.delete('/penugasan/:id', controller.hapusPenugasan);

router.get('/', controller.daftar);
router.post('/', controller.tambah);
router.put('/:id', controller.ubah);
router.delete('/:id', controller.hapus);

export default router;
