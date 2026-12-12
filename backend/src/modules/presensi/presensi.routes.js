import { Router } from 'express';
import { authenticate, authorize } from '../../middleware/auth.js';
import * as controller from './presensi.controller.js';

const router = Router();

router.use(authenticate);

// Scan QR presensi (kamera / pemindai) -> antrean WA orang tua
// Akun guru dan wali kelas boleh memindai; admin tidak.
router.post('/scan', authorize('guru', 'wali_kelas'), controller.scan);
router.get('/hari-ini', authorize('guru', 'wali_kelas'), controller.hariIni);

// Rekap scan & rekap mapel untuk admin dan wali kelas.
router.get('/rekap-scan', authorize('admin', 'wali_kelas'), controller.rekapScan);

router.get('/rekap-mapel', authorize('admin', 'wali_kelas'), controller.rekapMapel);
router.get('/rekap-mapel/sesi', authorize('admin', 'wali_kelas'), controller.rekapMapelSesi);
router.delete('/rekap-mapel/sesi', authorize('admin', 'wali_kelas'), controller.hapusRekapMapelSesi);

// Rekap bulanan (gabungan scan + presensi mapel, aturan app-presensi)
router.get('/rekap-bulanan', authorize('admin', 'wali_kelas'), controller.rekapBulanan);
router.get('/rekap-bulanan.xlsx', authorize('admin', 'wali_kelas'), controller.rekapBulananExcel);

// Pengaturan jam
router.get('/jam', authorize('admin'), controller.jam);
router.put('/jam', authorize('admin'), controller.simpanJam);

export default router;
