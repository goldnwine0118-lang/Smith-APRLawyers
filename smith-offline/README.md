# Smith Offline — pratinjau bangun ulang

Ruang kerja perkara mandiri untuk **data sintetis**. Tidak terhubung ke alamat login, project Supabase, akun, API AI, atau penyimpanan Smith produksi. Tidak memerlukan instalasi maupun akun.

1. Buka `dist/Smith-Offline.html` di Chrome/Chromium langsung dari komputer. Untuk ZIP demo, ekstrak lalu buka `Smith-Offline.html`. Jangan buka di pratinjau lampiran ChatGPT.
2. Buat perkara uji. Tambahkan tanggal, kategori (fakta/keterangan/dugaan), sumber, dan catatan kronologi.
3. Pilih `Bukti-Contoh.txt` atau teks sintetis lain. Aplikasi membaca TXT, MD, CSV, JSON UTF-8 (maksimum 1 MiB per berkas, 20 berkas). Berkas rusak, kosong, terlalu besar, atau tidak didukung tidak dihitung tuntas.
4. Tinjau berkas asli lalu centang item. Pratinjau di aplikasi hanya 2.000 karakter; label menyatakan jika dipotong. Setelah semua kriteria terpenuhi, pilih **Setujui paket saat ini**.
5. Unduh ringkasan Word (.docx) atau JSON, atau pilih **Cetak / Simpan PDF**. Ringkasan manual menyertakan kronologi, daftar berkas dan sidik SHA-256, bukan isi mentah bukti. Perubahan pada paket membatalkan persetujuannya.

**Penting:** Sesi hanya berada di memori tab. Menutup atau memuat ulang halaman menghapus sesi; berkas ekspor adalah laporan, bukan cadangan yang bisa diimpor. Ekspor tidak terenkripsi dan bisa memuat judul, nama berkas, serta kronologi yang Anda ketik. Jangan masukkan data klien pada versi uji. Ini bukan penyimpanan perkara multi-pengguna, autentikasi, verifikasi keaslian bukti, tanda tangan digital, atau layanan AI.

## Build dan tes
- Node.js 22+: `node build.mjs`, lalu `node --test tests/core.test.mjs`.
- Tes browser memakai Playwright dan Chromium yang tersedia di mesin pengujian. Jalankan `node tests/browser.mjs`; jika instalasi Playwright/Chromium terpisah, set `PLAYWRIGHT_MODULE` dan `CHROMIUM_PATH`. Jalankan dari direktori ini.
- HTML final mandiri: tidak memuat pustaka/font jarak jauh. Kebijakan CSP menolak koneksi jaringan dan hanya mengizinkan script/style yang dibundel dan cocok dengan hash.

## Pintu rilis sebelum akun dan data sungguhan
1. Sediakan lingkungan Supabase staging **baru dan terisolasi** dengan data sintetis saja. Jangan mengganti URL Smith produksi atau memigrasikan akun lama dari sumber yang belum dipastikan.
2. Verifikasi login, logout, kedaluwarsa sesi, reset akun uji dan halaman terlindungi. Uji RLS dengan dua peran dan dua perkara yang berbeda; buktikan baca/tulis lintas perkara ditolak.
3. Tambahkan parser PDF/DOCX dengan laporan cakupan per berkas. Tampilkan kegagalan, batas ekstraksi, dan sumber sebelum persetujuan; ubah versi bila paket berubah.
4. Jalankan AI hanya jika pemroses lokal tersedia. Jika tidak ada, berhenti dengan pesan jelas. Uji dengan transport tiruan yang menolak pengiriman payload perkara ke luar; biaya API berbayar tetap Rp0.
5. Jangan pindah produksi sebelum ekspor dan pemulihan cadangan, uji sesi, dan bukti isolasi disetujui.
