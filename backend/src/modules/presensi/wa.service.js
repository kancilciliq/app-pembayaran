import { pool } from '../../config/db.js';

/* =====================================================================
   Antrean notifikasi WhatsApp untuk presensi.
   Diadaptasi dari app-presensi agar logika "siswa scan -> WA orang tua"
   tetap berjalan. Satu nomor pengirim (Fonnte) dipakai per kelas.
   ===================================================================== */

const FONNTE_URL = 'https://api.fonnte.com/send';
const ZONA_WAKTU = 'Asia/Jakarta';

const DELAY_MIN = Number(process.env.WA_DELAY_MIN_MS) || 25000;
const DELAY_MAX = Math.max(Number(process.env.WA_DELAY_MAX_MS) || 50000, DELAY_MIN);
const BATCH_MIN = Number(process.env.WA_BATCH_MIN) || 12;
const BATCH_MAX = Math.max(Number(process.env.WA_BATCH_MAX) || 20, BATCH_MIN);
const REST_MIN = Number(process.env.WA_REST_MIN_MS) || 3 * 60 * 1000;
const REST_MAX = Math.max(Number(process.env.WA_REST_MAX_MS) || 6 * 60 * 1000, REST_MIN);
const MAX_PER_HOUR = Number(process.env.WA_MAX_PER_HOUR) || 60;
const MAX_PER_DAY = Number(process.env.WA_MAX_PER_DAY) || 150;
const MAX_ATTEMPTS = Number(process.env.WA_MAX_ATTEMPTS) || 5;
const PAUSE_MS = Number(process.env.WA_PAUSE_MS) || 60 * 60 * 1000;
const PAUSE_MAX_MS = Number(process.env.WA_PAUSE_MAX_MS) || 8 * 60 * 60 * 1000;
const POLL_MS = 5000;
const POLA_PERANGKAT = /disconnect|not connect|device|token|expired|quota|insufficient|limit/i;

const pilih = (arr) => arr[Math.floor(Math.random() * arr.length)];
const acak = (min, max) => Math.floor(min + Math.random() * (max - min + 1));

const normKelas = (k) => String(k ?? '').trim().toUpperCase().replace(/\s+/g, '');
const bersihkanNomor = (noWa) => String(noWa ?? '').replace(/[\s-]/g, '');

let cachePengirim = new Map();
let cacheKelas = new Map();
let cacheAt = 0;
let jalan = false;
let pemindaiTimer = null;
let housekeepingTimer = null;
const state = new Map();

const getState = (kode) => {
  if (!state.has(kode)) {
    state.set(kode, {
      timer: null,
      pauseSampai: 0,
      pauseLevel: 0,
      terputus: false,
      sisaBatch: acak(BATCH_MIN, BATCH_MAX),
    });
  }
  return state.get(kode);
};

export async function muatPengirim(paksa = false) {
  if (!paksa && cachePengirim.size && Date.now() - cacheAt < 60000) return cachePengirim;
  let rows = [];
  try {
    [rows] = await pool.query('SELECT kode, nama, kelas, token FROM wa_pengirim WHERE aktif=1');
  } catch (err) {
    console.error('[WA] Gagal membaca tabel wa_pengirim:', err.message);
  }
  cachePengirim = new Map(rows.map((r) => [r.kode, r]));
  cacheKelas = new Map(rows.map((r) => [normKelas(r.kelas), r]));
  cacheAt = Date.now();
  return cachePengirim;
}

async function tentukanPengirim(kelas) {
  await muatPengirim();
  return cacheKelas.get(normKelas(kelas)) || null;
}

/* ------------------------------ Pesan ------------------------------ */

function formatJam(date) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
    .format(new Date(date))
    .replace(/\./g, ':');
}

function formatTanggal(date) {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: ZONA_WAKTU,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(date));
}

const buatPenutup = (namaPengirim) => pilih([
  `_Pesan ini dikirim otomatis oleh Sistem Presensi ADIMAS (${namaPengirim})._`,
  `_Notifikasi otomatis dari Sistem Presensi ADIMAS (${namaPengirim})._`,
  `_Terima kasih. Sistem Presensi ADIMAS._`,
]);

function buatPesan(nama, waktu, status, jenis, namaPengirim) {
  const isPulang = jenis === 'pulang';
  const aksi = isPulang
    ? 'telah dicatat *PULANG* dari sekolah pada'
    : 'telah dicatat *HADIR* pada';
  const pembuka = pilih([
    `Yth. Bapak/Ibu Orang Tua dari *${nama}*,`,
    `Kepada Yth. Bapak/Ibu Orang Tua/Wali dari *${nama}*,`,
    `Yth. Orang Tua/Wali dari *${nama}*,`,
  ]);

  let pesan = `*PRESENSI SEKOLAH*\n\n${pembuka}\n\n${pilih(['Putra/Putri Anda', 'Ananda'])} ${aksi}:\n📅 *Tanggal:* ${formatTanggal(waktu)}\n🕒 *Waktu:* ${formatJam(waktu)} WIB`;
  if (!isPulang) pesan += `\n📌 *Status:* ${status}`;
  pesan += `\n\n${buatPenutup(namaPengirim)}`;
  return pesan;
}

/* ------------------------- Masukkan ke antrean ------------------------- */

export async function kirimNotifikasiPresensi({ phone, nama, waktu, status, jenis, kelas }) {
  try {
    const target = bersihkanNomor(phone);
    if (!target) {
      console.warn(`[WA] Nomor WA orang tua ${nama} kosong, notifikasi dilewati`);
      return { queued: false, reason: 'nomor kosong' };
    }
    const pengirim = await tentukanPengirim(kelas);
    if (!pengirim) {
      console.error(`[WA ERROR] Kelas '${kelas}' (${nama}) belum punya nomor wali kelas aktif di wa_pengirim, notifikasi dilewati`);
      return { queued: false, reason: 'pengirim belum diatur' };
    }
    const pesan = buatPesan(nama, waktu, status, jenis, pengirim.nama);
    await pool.query(
      'INSERT INTO wa_queue (target, pesan, jenis, pengirim) VALUES (?, ?, ?, ?)',
      [target, pesan, jenis, pengirim.kode],
    );
    console.log(`[WA QUEUE] ${jenis} untuk ${nama} masuk antrean (${pengirim.kode})`);
    return { queued: true, pengirim: pengirim.kode };
  } catch (err) {
    console.error('[WA ERROR] Gagal memasukkan pesan ke antrean:', err.message);
    return { queued: false, reason: err.message };
  }
}

/* ------------------------------ Worker ------------------------------ */

async function kirimKeFonnte(item, token) {
  try {
    const res = await fetch(FONNTE_URL, {
      method: 'POST',
      headers: {
        Authorization: token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ target: item.target, message: item.pesan, typing: true }),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json().catch(() => ({}));
    if (data.status === true) return { ok: true };
    return { ok: false, reason: String(data.reason || data.detail || 'respons Fonnte tidak dikenali') };
  } catch (err) {
    return { ok: false, reason: String(err.message) };
  }
}

async function tanganiHasil(item, hasil, pengirim, st) {
  if (hasil.ok) {
    await pool.query(
      "UPDATE wa_queue SET status='sent', sent_at=NOW(), attempts=attempts+1, last_error=NULL WHERE id=?",
      [item.id],
    );
    st.pauseLevel = 0;
    if (st.terputus) {
      st.terputus = false;
      console.log(`[WA ${pengirim.kode}] Pengiriman pulih kembali`);
    }
    return;
  }

  const alasan = hasil.reason.slice(0, 250);
  if (POLA_PERANGKAT.test(hasil.reason)) {
    await pool.query("UPDATE wa_queue SET status='pending', last_error=? WHERE id=?", [alasan, item.id]);
    const jeda = Math.min(PAUSE_MS * 2 ** st.pauseLevel, PAUSE_MAX_MS);
    st.pauseLevel += 1;
    st.pauseSampai = Date.now() + jeda;
    if (!st.terputus) {
      st.terputus = true;
      console.error(`[WA ERROR ${pengirim.kode}] Perangkat bermasalah (${alasan}). Nomor ini dijeda ${Math.round(jeda / 60000)} menit.`);
    }
    return;
  }

  const percobaan = item.attempts + 1;
  if (percobaan >= MAX_ATTEMPTS) {
    await pool.query("UPDATE wa_queue SET status='failed', attempts=?, last_error=? WHERE id=?", [percobaan, alasan, item.id]);
    console.error(`[WA ERROR ${pengirim.kode}] Pesan #${item.id} gagal permanen: ${alasan}`);
  } else {
    const tunda = Math.min(60 * 2 ** percobaan, 1800);
    await pool.query(
      "UPDATE wa_queue SET status='pending', attempts=?, last_error=?, next_attempt_at = NOW() + INTERVAL ? SECOND WHERE id=?",
      [percobaan, alasan, tunda, item.id],
    );
  }
}

function jadwalkan(kode, ms) {
  if (jalan) getState(kode).timer = setTimeout(() => tick(kode), ms);
}

async function tick(kode) {
  const st = getState(kode);
  let berikutnya = POLL_MS;
  try {
    if (process.env.WA_PAUSED === 'true') { berikutnya = 30000; return; }
    if (Date.now() < st.pauseSampai) { berikutnya = Math.min(st.pauseSampai - Date.now(), 60000); return; }

    const pengirim = (await muatPengirim()).get(kode);
    if (!pengirim || !pengirim.token) { berikutnya = 60000; return; }

    const [[stat]] = await pool.query(
      "SELECT COUNT(*) AS hari, COALESCE(SUM(sent_at >= NOW() - INTERVAL 1 HOUR), 0) AS jam FROM wa_queue WHERE pengirim=? AND status='sent' AND sent_at >= NOW() - INTERVAL 1 DAY",
      [kode],
    );
    if (Number(stat.jam) >= MAX_PER_HOUR) { berikutnya = 60000; return; }
    if (Number(stat.hari) >= MAX_PER_DAY) { berikutnya = 5 * 60000; return; }

    const [rows] = await pool.query(
      "SELECT id, target, pesan, attempts FROM wa_queue WHERE pengirim=? AND status='pending' AND next_attempt_at <= NOW() ORDER BY id LIMIT 1",
      [kode],
    );
    if (rows.length === 0) return;

    const item = rows[0];
    const [klaim] = await pool.query(
      "UPDATE wa_queue SET status='sending', diklaim_at=NOW() WHERE id=? AND status='pending'",
      [item.id],
    );
    if (klaim.affectedRows === 0) return;

    const hasil = await kirimKeFonnte(item, pengirim.token);
    await tanganiHasil(item, hasil, pengirim, st);

    berikutnya = acak(DELAY_MIN, DELAY_MAX);
    st.sisaBatch -= 1;
    if (st.sisaBatch <= 0) {
      berikutnya = acak(REST_MIN, REST_MAX);
      st.sisaBatch = acak(BATCH_MIN, BATCH_MAX);
    }
  } catch (err) {
    console.error(`[WA WORKER ERROR ${kode}]`, err.message);
    berikutnya = 15000;
  } finally {
    jadwalkan(kode, berikutnya);
  }
}

async function housekeeping() {
  try {
    await pool.query("UPDATE wa_queue SET status='pending' WHERE status='sending' AND diklaim_at < NOW() - INTERVAL 5 MINUTE");
    await pool.query(
      "UPDATE wa_queue SET status='expired' WHERE status='pending' AND created_at <= NOW() - INTERVAL 12 HOUR",
    );
    await pool.query("DELETE FROM wa_queue WHERE status IN ('sent','failed','expired') AND created_at < NOW() - INTERVAL 30 DAY");
  } catch (err) {
    console.error('[WA HOUSEKEEPING ERROR]', err.message);
  }
}

async function sinkronPengirim() {
  if (!jalan) return;
  const daftar = await muatPengirim(true);
  for (const kode of daftar.keys()) {
    const st = getState(kode);
    if (!st.timer) {
      console.log(`[WA WORKER] Loop dimulai untuk nomor '${kode}'`);
      jadwalkan(kode, 1000);
    }
  }
}

export async function mulaiWorkerWA() {
  if (jalan) return;
  jalan = true;
  try {
    await pool.query("UPDATE wa_queue SET status='pending' WHERE status='sending'");
  } catch (err) {
    console.error('[WA WORKER] Gagal membaca tabel wa_queue. Jalankan npm run db:migrate.', err.message);
    jalan = false;
    return;
  }
  await sinkronPengirim();
  pemindaiTimer = setInterval(() => sinkronPengirim().catch(() => {}), 60000);
  housekeepingTimer = setInterval(housekeeping, 10 * 60 * 1000);
  console.log(`[WA WORKER] Aktif. ${cachePengirim.size} nomor pengirim.`);
}

export function hentikanWorkerWA() {
  jalan = false;
  clearInterval(pemindaiTimer);
  clearInterval(housekeepingTimer);
  for (const st of state.values()) {
    clearTimeout(st.timer);
    st.timer = null;
  }
}

export async function statusAntreanWA() {
  const [rows] = await pool.query(
    'SELECT pengirim, status, COUNT(*) AS jumlah FROM wa_queue WHERE created_at >= CURDATE() GROUP BY pengirim, status',
  );
  const total = {};
  const perPengirim = {};
  rows.forEach((r) => {
    const jml = Number(r.jumlah);
    total[r.status] = (total[r.status] || 0) + jml;
    perPengirim[r.pengirim] = perPengirim[r.pengirim] || {};
    perPengirim[r.pengirim][r.status] = jml;
  });
  return { hari_ini: total, per_pengirim: perPengirim, dijeda_manual: process.env.WA_PAUSED === 'true' };
}
