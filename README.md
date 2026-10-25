# Smith · APR Lawyers

Web app asisten hukum (React + Netlify Functions + Supabase + Claude).

## 1. Supabase
1. Buat proyek di supabase.com.
2. SQL Editor: jalankan `supabase/schema.sql`, lalu `supabase/seed.sql`.
3. Storage: buat **tiga bucket privat**: `matter-files`, `signatures`, `outputs`. Lalu jalankan `supabase/storage.sql`.
4. Authentication: aktifkan Email. Daftar akun pertama di aplikasi: otomatis menjadi **owner**. (Setelah itu, matikan pendaftaran bebas atau naikkan peran pengguna lain dari menu Kantor.)
5. Catat Project URL, anon key, dan service_role key (Settings > API).

## 2. Netlify
1. Unggah folder ini ke GitHub, lalu "Import project" di Netlify (build `npm run build`, publish `dist`, sudah diatur di `netlify.toml`).
2. Environment variables (lihat `.env.example`): `ANTHROPIC_API_KEY`, `SMITH_MODEL` (opsional), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SMITH_INTERNAL_SECRET` (isi teks acak panjang).
3. Deploy ulang. Fungsi `learn-daily` otomatis berjalan tiap hari 05:00 WIB (Smith belajar mandiri).

## 3. Setelah jalan
- Menu **Kantor**: konfirmasi nomor telepon, status Hidayatullah, isi rekening kantor, unggah tanda tangan tiap advokat dan atur izin pemakaian.
- Menu **Draft**: unggah contoh draft (.docx) agar Smith mempelajari gaya kantor.
- Menu **Kasus**: buat kasus, unggah berkas, tekan "Pelajari & analisis".

## Catatan keamanan
- Semua dokumen keluar harus ditinjau dan ditandatangani advokat. Smith menandai rujukan hukum [TERVERIFIKASI] atau [PERLU DIVERIFIKASI].
- Jangan unggah NIK atau nomor rekening ke Memori. Bucket `signatures` hanya dibaca fungsi server.
- Kode diperiksa dengan esbuild dan diuji di browser dengan database tiruan; build penuh (`npm install`, `vite build`) dijalankan di Netlify.
