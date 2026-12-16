# Smith 2.0 · APR Lawyers

Web app asisten hukum (React + Netlify Functions + Supabase + Claude).

## Uji lokal

Gunakan Node.js 22 atau 24. Jalankan `npm ci`, `npm test`, lalu `npm run build`.
Tes proxy memakai respons tiruan dan tidak memerlukan akun atau kunci API.
Untuk membuka halaman masuk dengan `npm run preview`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env.local` sebelum build. Tanpa keduanya, Smith menampilkan petunjuk konfigurasi. Preview Vite hanya menyajikan frontend.

## 1. Supabase
1. Buat proyek di supabase.com.
2. SQL Editor: jalankan `supabase/schema.sql`, lalu `supabase/seed.sql`, `supabase/02-progres-dana.sql`, `supabase/03-unduhan-pembayaran.sql`, `supabase/04-v2.sql`, dan `supabase/05-buku-dana.sql`.
   > `supabase/setup-lengkap.sql` hanya gabungan `schema.sql` + `storage.sql` + `seed.sql`. **Tidak** memuat `02`–`05`; jalankan ketiganya setelahnya (cek lewat Kantor > Status sistem).
3. Storage: buat **tiga bucket privat**: `matter-files`, `signatures`, `outputs`. Lalu jalankan `supabase/storage.sql`.
4. Authentication: aktifkan Email. Di *URL Configuration*, isi **Site URL** dengan alamat situs Netlify Anda (dibutuhkan untuk tautan lupa kata sandi).
   Daftar akun pertama di aplikasi: otomatis menjadi **owner**. (Setelah itu, matikan pendaftaran bebas atau naikkan peran pengguna lain dari menu Kantor.)
5. Catat Project URL, anon key, dan service_role key (Settings > API).

## 2. Netlify
1. Unggah folder ini ke GitHub, lalu "Import project" di Netlify (build `npm run build`, publish `dist`, sudah diatur di `netlify.toml`).
2. Environment variables (lihat `.env.example`). **Wajib**: `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret key Supabase), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Sebagai ganti `ANTHROPIC_API_KEY` boleh memakai `OPENROUTER_API_KEY` (opsional `OPENROUTER_MODEL`, default `~anthropic/claude-sonnet-latest`; pencarian web di mode ini mati kecuali `OPENROUTER_WEB_SEARCH=true`). Opsional: `SMITH_MODEL`, `SMITH_CLIENT_DAILY_LIMIT` (batas jawaban Smith per klien per 24 jam, default 20), `SMITH_INTERNAL_SECRET` (bila kosong diturunkan otomatis dari kunci server). Setelah mengubah variabel, jalankan ulang deploy.
   Owner bisa memeriksa kelengkapan konfigurasi di menu **Kantor > Status sistem** (juga muncul di Beranda bila ada yang belum diatur).
3. Pembayaran top-up (Midtrans): isi `MIDTRANS_SERVER_KEY` (dari dashboard Midtrans > Settings > Access Keys) dan `MIDTRANS_IS_PRODUCTION` (`false` untuk uji coba sandbox, `true` untuk transaksi sungguhan). Di dashboard Midtrans > Settings > Payment > Notification URL, isi `https://<situs-anda>/.netlify/functions/payment-notify`.
4. Deploy ulang. Fungsi `learn-daily` otomatis berjalan tiap hari 05:00 WIB (Smith belajar mandiri).

## 2a. Frontend Vercel + backend Netlify
Repository ini memakai Netlify Functions, termasuk pemrosesan Smith di latar belakang dan jadwal `learn-daily`. Untuk memakai domain frontend Vercel tanpa memigrasikan backend:
1. Deploy repository ini ke Netlify sesuai langkah di atas; Netlify tetap menjadi pemilik fungsi dan jadwal.
2. Deploy repository yang sama ke Vercel dengan build `npm run build` dan output `dist`.
3. Di Vercel, atur `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` seperti di Netlify, lalu tambahkan `SMITH_NETLIFY_SITE_URL` dengan origin situs Netlify saja (contoh `https://nama-situs.netlify.app`, tanpa path). `vercel.json` meneruskan endpoint fungsi yang dipakai aplikasi ke backend Netlify.
4. Atur Supabase Authentication > URL Configuration agar Site URL memakai domain frontend Vercel. Jika memakai Midtrans, Notification URL dapat memakai `https://<domain-vercel>/.netlify/functions/payment-notify`.
Deploy Netlify lebih dulu dan pastikan endpoint `/.netlify/functions/health` merespons, lalu deploy Vercel. Jangan menaruh kunci server (Anthropic/OpenRouter, Supabase service role, Midtrans) di Vercel; semuanya tetap hanya di Netlify.

## 3. Setelah jalan
- Menu **Kantor**: konfirmasi nomor telepon, status Hidayatullah, isi rekening kantor, unggah tanda tangan tiap advokat dan atur izin pemakaian.
- Menu **Draft**: unggah contoh draft (.docx) agar Smith mempelajari gaya kantor.
- Menu **Kasus**: buat kasus, unggah berkas, tekan "Pelajari & analisis".

## Yang baru di 2.0
- **Beranda**: agenda sidang (terlambat, hari ini, mendatang), saldo dana seluruh perkara, tagihan menunggu, peringatan saldo minus, progres terbaru, dan persetujuan unduhan untuk owner.
- **Kasus**: pencarian (nama, klien, nomor, pihak lawan) dan filter Aktif/Selesai/Semua; bisa dibuka langsung dari Beranda.
- **Lupa kata sandi** di halaman login.
- **Tampilan desktop** dengan menu samping; **bisa dipasang di HP** (Tambahkan ke Layar Utama).
- Tombol **Salin** di setiap jawaban Smith.
- **Keamanan**: pesan berperan Smith hanya bisa ditulis server; klien tidak bisa menautkan percakapan ke perkara (`04-v2.sql`).

## Laporan PDF & pembayaran
- Tab **Dana** dan **Progres** di setiap kasus punya tombol unduh laporan PDF. Owner dapat langsung mengunduh; lawyer/staf harus **minta izin**, owner menyetujui di halaman **Kasus** (kotak *Persetujuan unduhan*). Izin berlaku **sekali** dan **24 jam**, diperiksa di server. Setiap PDF mencantumkan pengunduh, penyetuju, waktu, dan nomor referensi; riwayatnya tersimpan di tabel `download_requests`.
- Tab **Dana** > *Top-up dana*: staf membuat tautan pembayaran Midtrans dan mengirimkannya ke klien. Dana masuk otomatis ke buku dana sebagai *titipan klien* hanya setelah notifikasi Midtrans lolos verifikasi tanda tangan, status dicek ulang langsung ke Midtrans, dan jumlahnya cocok. Satu pembayaran hanya tercatat sekali. Pengembalian dana (refund) ditandai, tetapi catatan dananya disesuaikan manual.

## Buku dana
- Smith **tidak menulis langsung** ke buku dana. Permintaan mencatat dana hanya menjadi *usulan*; staf menyetujui atau menolaknya di tab **Dana** (kotak *Usulan dari Smith*), dan saldo baru berubah setelah disetujui. Persetujuan berjalan atomik di database (`decide_fund_proposal`), jadi satu usulan tidak bisa disetujui dua kali.
- Staf dapat membaca dan menambah catatan dana; **hanya owner** yang dapat mengubah atau menghapusnya (`05-buku-dana.sql`). Kolom `payment_order_id` hanya diisi server dari notifikasi Midtrans.

## Catatan keamanan
- **Pendaftaran terbuka** membuat siapa pun bisa punya akun berperan `client` dan memakai Smith (model + pencarian web) dengan biaya Anda. Setelah akun owner dibuat, matikan pendaftaran di Supabase (Authentication > Sign In / Providers > *Allow new users to sign up*) kecuali memang ingin menerima klien baru. Batas harian klien (`SMITH_CLIENT_DAILY_LIMIT`) hanya meredam, bukan pengganti.
- Situs mengirim header keamanan (CSP, anti-iframe, HSTS) dan cache aset dari `netlify.toml`.
- Deploy dari GitHub: paket Netlify gratis hanya membangun commit dari anggota akun Netlify, jadi gabungkan PR dengan **squash merge** dari akun GitHub Anda.
- `MIDTRANS_SERVER_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` hanya disimpan di Netlify, jangan pernah diberi awalan `VITE_`.
- Semua dokumen keluar harus ditinjau dan ditandatangani advokat. Smith menandai rujukan hukum [TERVERIFIKASI] atau [PERLU DIVERIFIKASI].
- Jangan unggah NIK atau nomor rekening ke Memori. Bucket `signatures` hanya dibaca fungsi server.
