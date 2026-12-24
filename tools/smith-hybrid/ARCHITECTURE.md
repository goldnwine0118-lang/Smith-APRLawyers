# Arsitektur dan gate

```text
OpenCode / Hermes (konfigurasi terisolasi, belum diuji di Mac)
  └─ llama.cpp (host 127.0.0.1:11436, alias smith-local)
     └─ GGUF Qwen3 1.7B Q4_K_M, checksum terkunci

Smith UI produksi → Netlify backend → konfigurasi terpasang saat ini (tidak diubah)
Adapter Node pilot → localhost saja; tidak terhubung ke produksi
Classai (persiapan konfigurasi) → dinonaktifkan selama Rp0 / saldo 0
```

Adapter membatasi panjang input/output, menolak model cloud, menolak redirect/endpoint bukan loopback, deduplikasi request identik sedang berjalan, retry terbatas untuk HTTP 429/503, tidak mengulang transport failure, tanpa cache persisten atau log isi pesan. Runtime membatasi origin CORS dan mendukung bearer lokal independen melalui environment; uji runtime membuktikan HTTP 401 tanpa bearer dan tidak memberi izin origin asing. Ini belum implementasi RAG atau pemampatan konteks produksi. Untuk dokumen rahasia, jangan memotong bukti diam-diam: pipeline RAG lokal harus memilih bagian sumber dan menjaga provenance, versi, serta nomor halaman. Tidak ada pengiriman dokumen perkara ke provider luar. Model tidak dianggap penasihat hukum mandiri.

Gate cloud: cek hak, katalog, kuota dan biaya persis; persetujuan owner terlebih dahulu; kebijakan data publik/non-rahasia; budget enforcement yang dapat diuji termasuk request duplikat, timeout, retry dan kuota. Fallback ke lokal adalah pilihan saat cloud tidak tersedia; pilot menolak cloud sejak awal, bukan tes fallback Classai aktual. Jangan infersikan dari tes mock.

Gate rilis: Node 22/24 CI, build, preview, auth Supabase staging, RBAC/RLS lintas akun dengan data sintetis, fungsi latar/health, dan pembayaran sandbox jika digunakan. Main tetap utuh; tidak ada deploy atau perubahan service. Endpoint lokal tidak dapat diakses Netlify dari Mac secara otomatis. Jangan membuka port publik untuk mengatasinya.
