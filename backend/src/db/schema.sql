-- ADIMAS - skema database MySQL 8+
-- Jalankan lewat: npm run db:migrate

CREATE TABLE IF NOT EXISTS school_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY DEFAULT 1,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(30) NOT NULL DEFAULT '',
  treasurer_name VARCHAR(120) NOT NULL DEFAULT '',
  headmaster_name VARCHAR(120) NOT NULL DEFAULT '',
  academic_year VARCHAR(9) NOT NULL DEFAULT '2026/2027',
  semester ENUM('Ganjil', 'Genap') NOT NULL DEFAULT 'Ganjil',
  receipt_prefix VARCHAR(10) NOT NULL DEFAULT 'SB',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_school_single_row CHECK (id = 1)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS students (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nisn CHAR(10) NOT NULL,
  name VARCHAR(120) NOT NULL,
  class_name VARCHAR(20) NOT NULL,
  phone VARCHAR(25) NOT NULL DEFAULT '',
  status ENUM('reguler', 'beasiswa') NOT NULL DEFAULT 'reguler',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_students_nisn (nisn),
  KEY idx_students_class (class_name),
  KEY idx_students_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  username VARCHAR(30) NOT NULL,
  email VARCHAR(190) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'student', 'guru', 'wali_kelas') NOT NULL,
  kelas VARCHAR(20) NULL,
  student_id BIGINT UNSIGNED NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email),
  UNIQUE KEY uq_users_student (student_id),
  KEY idx_users_role (role),
  CONSTRAINT fk_users_student FOREIGN KEY (student_id) REFERENCES students (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bill_types (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bill_types_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bills (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  student_id BIGINT UNSIGNED NOT NULL,
  bill_type_id BIGINT UNSIGNED NOT NULL,
  academic_year VARCHAR(9) NOT NULL,
  semester ENUM('Ganjil', 'Genap') NOT NULL,
  amount DECIMAL(14, 2) NOT NULL,
  discount DECIMAL(14, 2) NOT NULL DEFAULT 0,
  due_date DATE NULL,
  notes VARCHAR(255) NOT NULL DEFAULT '',
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_bills_student_type_period
    (student_id, bill_type_id, academic_year, semester),
  KEY idx_bills_period (academic_year, semester),
  KEY idx_bills_type (bill_type_id),
  CONSTRAINT fk_bills_student FOREIGN KEY (student_id) REFERENCES students (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_bills_type FOREIGN KEY (bill_type_id) REFERENCES bill_types (id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_bills_creator FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_bills_amount CHECK (amount > 0),
  CONSTRAINT chk_bills_discount CHECK (discount >= 0 AND discount <= amount)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  bill_id BIGINT UNSIGNED NOT NULL,
  receipt_number VARCHAR(30) NOT NULL,
  amount DECIMAL(14, 2) NOT NULL,
  paid_at DATE NOT NULL,
  method ENUM('cash') NOT NULL DEFAULT 'cash',
  note VARCHAR(255) NOT NULL DEFAULT '',
  created_by BIGINT UNSIGNED NULL,
  voided_at DATETIME NULL,
  voided_by BIGINT UNSIGNED NULL,
  void_reason VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_payments_receipt (receipt_number),
  KEY idx_payments_paid_at (paid_at),
  KEY idx_payments_bill (bill_id),
  KEY idx_payments_voided (voided_at),
  CONSTRAINT fk_payments_bill FOREIGN KEY (bill_id) REFERENCES bills (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_payments_creator FOREIGN KEY (created_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT fk_payments_voider FOREIGN KEY (voided_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT chk_payments_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS receipt_counters (
  year SMALLINT UNSIGNED NOT NULL PRIMARY KEY,
  last_number INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

/* =====================================================================
   ADIMAS - modul presensi (dari app-presensi)
   Skema sengaja dibuat serupa app-presensi agar mudah dimigrasi:
   app-presensi siswa.nis            -> students.nisn
   app-presensi presensi.nis         -> presensi.nisn
   app-presensi presensi_mapel.nis   -> presensi_mapel.nisn
   app-presensi siswa.nama           -> students.name
   app-presensi siswa.kelas          -> students.class_name
   app-presensi siswa.no_wa_ortu     -> students.phone
   app-presensi pengaturan(kunci,nilai) -> pengaturan(kunci,nilai)
   ===================================================================== */

CREATE TABLE IF NOT EXISTS presensi (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nisn CHAR(10) NOT NULL,
  waktu_masuk DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  waktu_pulang DATETIME NULL DEFAULT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'Tepat Waktu',   -- 'Tepat Waktu' | 'Terlambat'
  status_wa ENUM('Pending', 'Terkirim', 'Gagal') NOT NULL DEFAULT 'Pending', -- kompatibilitas app-presensi
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_presensi_nisn (nisn),
  KEY idx_presensi_waktu_masuk (waktu_masuk),
  KEY idx_presensi_tanggal (nisn, waktu_masuk),
  CONSTRAINT fk_presensi_student FOREIGN KEY (nisn) REFERENCES students (nisn)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS pengaturan (
  kunci VARCHAR(50) NOT NULL PRIMARY KEY,
  nilai VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wa_pengirim (
  kode VARCHAR(30) NOT NULL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  kelas VARCHAR(20) NOT NULL,
  token VARCHAR(100) NOT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_wa_pengirim_kelas (kelas)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS wa_queue (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  target VARCHAR(30) NOT NULL,
  pesan TEXT NOT NULL,
  jenis VARCHAR(20) NOT NULL DEFAULT 'masuk',
  pengirim VARCHAR(30) NOT NULL DEFAULT '',
  status ENUM('pending','sending','sent','failed','expired') NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0,
  last_error VARCHAR(255) NULL,
  next_attempt_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  diklaim_at DATETIME NULL,
  sent_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_wa_queue_status (status, next_attempt_at),
  KEY idx_wa_queue_pengirim (pengirim, status, next_attempt_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mapel (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  nama VARCHAR(100) NOT NULL,
  aktif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mapel_nama (nama)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mengajar (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  guru_id BIGINT UNSIGNED NOT NULL,
  mapel_id BIGINT UNSIGNED NOT NULL,
  kelas VARCHAR(20) NOT NULL,
  UNIQUE KEY uq_mengajar (guru_id, mapel_id, kelas),
  KEY idx_mengajar_guru (guru_id),
  KEY idx_mengajar_mapel (mapel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS presensi_mapel (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  tanggal DATE NOT NULL,
  jam TINYINT NOT NULL,
  kelas VARCHAR(20) NOT NULL,
  mapel_id BIGINT UNSIGNED NOT NULL,
  guru_id BIGINT UNSIGNED NOT NULL,
  nisn CHAR(10) NOT NULL,
  status ENUM('H', 'I', 'S', 'A') NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_presensi_mapel (tanggal, jam, nisn),
  KEY idx_pm_kelas (kelas, tanggal),
  KEY idx_pm_nisn (nisn, tanggal),
  KEY idx_pm_mapel (mapel_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
