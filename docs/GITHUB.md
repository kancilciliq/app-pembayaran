# Mendorong Proyek SIBAYAR ke GitHub

Panduan ini untuk proyek yang **belum pernah** diinisialisasi Git. Ikuti langkahnya berurutan di terminal (macOS/Linux) dari folder proyek:

```bash
cd /Users/user/develop/sibayar
```

## 0. Prasyarat

- Git terpasang: `git --version` (bila belum: `brew install git` atau unduh dari https://git-scm.com).
- Akun GitHub.
- CLI GitHub opsional (`gh`), atau gunakan website GitHub pada langkah 5.

Atur identitas sekali (bila belum pernah):

```bash
git config --global user.name "Nama Anda"
git config --global user.email "email@contoh.com"
```

## 1. Inisialisasi repository

```bash
cd /Users/user/develop/sibayar
git init
git branch -M main
```

Perintah kedua memastikan nama cabang utama adalah `main`.

## 2. Periksa file yang akan ikut terunggah

`.gitignore` sudah disediakan dan mengecualikan `node_modules/`, `dist/`, `.env`, file log, dan `.DS_Store`.

Pastikan **tidak ada** file rahasia yang ikut:

```bash
git status --short | head -50
git check-ignore -v backend/.env .env.docker.example
```

- `backend/.env` harus **ter-ignore** (berisi password database).
- `.env.docker.example` dan `backend/.env.example` boleh ikut (hanya contoh, tanpa rahasia).

Bila ada file lain yang tidak boleh terunggah, tambahkan ke `.gitignore`:

```bash
echo "nama-file" >> .gitignore
```

## 3. Simpan semua file (commit pertama)

```bash
git add .
git status          # pastikan tidak ada file .env / log / node_modules
git commit -m "Rilis awal SIBAYAR: tagihan, pembayaran, Excel, portal siswa"
```

## 4. Buat repository di GitHub

### Opsi A — dengan GitHub CLI (disarankan)

```bash
gh repo create sibayar --private --source=. --remote=origin --push
```

Ganti `--private` menjadi `--public` bila ingin terbuka. Selesai — langsung lompat ke langkah 7.

### Opsi B — lewat website

1. Buka https://github.com/new
2. **Repository name**: `sibayar`
3. Pilih **Private** atau **Public**.
4. **Jangan** centang README, .gitignore, atau license (sudah ada di lokal).
5. Klik **Create repository**.

Lalu sambungkan dari terminal:

```bash
git remote add origin https://github.com/NAMA-ANDA/sibayar.git
```

## 5. Unggah ke GitHub

```bash
git push -u origin main
```

Diminta login? Pilih metode:

- **HTTPS + Personal Access Token**: buka https://github.com/settings/tokens → *Generate new token (classic)* → centang `repo` → gunakan token sebagai password.
- **SSH**: `ssh-keygen -t ed25519 -C "email@contoh.com"`, tambahkan `~/.ssh/id_ed25519.pub` ke https://github.com/settings/keys, lalu pakai remote `git@github.com:NAMA-ANDA/sibayar.git`.

## 6. Verifikasi

```bash
git remote -v
git log --oneline -3
```

Buka repository di browser untuk memastikan file sudah tampil.

## 7. Alur update selanjutnya

Setiap kali ada perubahan kode:

```bash
cd /Users/user/develop/sibayar
git add -A
git commit -m "Ubah: tulis ringkasan perubahan"
git push
```

Bila bekerja bersama orang lain, tarik perubahan mereka dulu:

```bash
git pull
```

## Troubleshooting

| Masalah | Solusi |
|---|---|
| `Please tell me who you are` | Isi `git config --global user.name` dan `user.email`. |
| `remote already exists` | `git remote set-url origin https://github.com/NAMA-ANDA/sibayar.git`. |
| `repository not found` | URL remote salah, atau nama repository berbeda. |
| Ditanya password terus | Pakai Personal Access Token, bukan password akun. |
| File `.env` terlanjur terunggah | Ganti isi password di server **lalu** hapus dari riwayat: `git rm --cached backend/.env`, commit, dan pertimbangkan rotasi secret. |
| Salah terunggah, ingin ulang | `git reset --soft HEAD~1` (batal commit terakhir, file tetap ada). |
