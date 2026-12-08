export const NAMA_PERAN = {
  admin: 'Admin',
  guru: 'Guru',
  wali_kelas: 'Wali Kelas',
  student: 'Siswa / Orang Tua',
};

export function roleHome(role) {
  if (role === 'admin') return '/admin';
  if (role === 'wali_kelas') return '/presensi/scan';
  if (role === 'guru') return '/guru/mapel';
  return '/portal';
}
