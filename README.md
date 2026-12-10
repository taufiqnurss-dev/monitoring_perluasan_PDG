# Monitoring Perluasan PB PD ULP Pandeglang

Halaman input data (seperti spreadsheet) dan dashboard pemantauan permohonan pasang baru.
Halaman di-host di **GitHub Pages**, data disimpan di **Google Sheet**, foto lokasi di **Google Drive**.

```
GitHub Pages (index.html)  ──►  Google Apps Script (Web app)  ──►  Google Sheet "Data" + folder Drive "Foto Lokasi Pasang Baru"
```

## 1. Siapkan Google Sheet + Apps Script (sekali saja, ±5 menit)

1. Buka https://sheets.new → beri nama, misalnya **Pemantauan Pasang Baru**.
2. Menu **Extensions → Apps Script**. Hapus isi `Code.gs`, tempel isi file [`apps-script/Code.gs`](apps-script/Code.gs), lalu simpan.
3. Pilih fungsi **`setup`** di toolbar → **Run** → izinkan akses (Review permissions → pilih akun → Advanced → Go to … → Allow).
   Sheet **Data** akan terbentuk berisi 4 baris awal, dan folder Drive **Foto Lokasi Pasang Baru** dibuat.
4. Kode akses dibuat otomatis oleh `setup()`. Lihat atau ganti di **Project Settings** (ikon roda gigi) → **Script Properties** → `TOKEN`.
   Kode ini yang dibagikan ke petugas untuk login di halaman.
5. **Deploy → New deployment** → ikon roda gigi → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, salin **Web app URL** (berakhiran `/exec`).

> Setiap kali `Code.gs` diubah, lakukan **Deploy → Manage deployments → Edit → Version: New version → Deploy** agar URL yang sama memakai kode terbaru.

## 2. Isi URL di `config.js`

```js
window.API_URL = 'https://script.google.com/macros/s/XXXXXXXX/exec';
```

## 3. Aktifkan GitHub Pages

Repo → **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main** / **(root)** → Save.
Setelah ±1 menit halaman tersedia di `https://<username>.github.io/<nama-repo>/`.

- `…/#input` — tab Input Data
- `…/#dashboard` — tab Dashboard

## Keamanan & privasi

- Halaman GitHub Pages bisa dibuka siapa saja yang tahu link-nya, tetapi **data hanya tampil setelah memasukkan kode akses** (`TOKEN`). Data pelanggan tidak disimpan di repo GitHub.
- Ganti kode akses kapan saja di Script Properties; semua orang perlu login ulang dengan kode baru.
- Foto di Drive diset "siapa pun yang memiliki link dapat melihat" agar bisa tampil di dashboard. Link foto hanya muncul setelah login.
- Untuk repo **private**, GitHub Pages membutuhkan akun GitHub berbayar; repo public aman karena repo tidak berisi data.

## Kolom

Kolom asli: No., No Agenda, No Register, Tgl Mohon, ID Pel, Nama, Upi Entri, Petugas Catat, Tarif Lama, Daya Lama, Tarif, Daya, Jenis Transaksi, Tgl Bayar, Durasi Hari Kerja, Durasi Hari Kalender, Kriteria TMP, Status Permohonan.

Kolom tambahan: **Titik Koordinat**, **Progres** (0 Belum mulai · 20 Survey lokasi · 30 WO pelaksana belum terbit · 40 WO pelaksana terbit & persiapan material · 60 Pemasangan jaringan · 80 Pemasangan APP/kWh · 100 Nyala/selesai), **Foto Lokasi**, **Reksis** (Rekomendasi Sistem, file PDF maks 15 MB; disimpan di folder Drive yang sama).

Data juga bisa diedit langsung di Google Sheet; halaman memuat ulang otomatis setiap 60 detik.
