# Smith · Ruang kerja AI
Kandidat baru untuk Smith-APRLawyers: satu percakapan untuk instruksi, pencarian bukti, kronologi, dan draf. Ini bukan pengganti produksi atau migrasi data.

## Coba di Mac atau Linux
1. Pasang Node.js 22+ dan [Ollama](https://ollama.com/download), dengan CLI tersedia di PATH.
2. Pertama kali: jalankan `./start.sh --install-model` dari Terminal untuk mengunduh model lokal Qwen 2.5 3B. Belum ada data perkara saat unduh model. Setelah model tersedia: `./start.sh` (tanpa akses internet untuk fitur chat).
3. Buka **http://127.0.0.1:4175/**. Pilih **Susun kronologi**, **Setujui paket**, lalu **Kirim**. Coba **Hentikan** saat generasi berjalan; `Enter` mengirim, `Shift+Enter` membuat baris baru.

## Batas kandidat
- Ollama khusus Smith berjalan di loopback dengan cloud dimatikan. Tidak ada fallback, permintaan web, alat shell, integrasi akun, API berbayar, atau perubahan produksi.
- Mendukung UTF-8 TXT/MD/CSV/JSON, maksimal 12 berkas, 60.000 karakter per berkas. Bukan OCR dan belum membaca PDF atau Word. Kronologi bawaan mengambil tanggal ISO YYYY-MM-DD; kutipan merujuk ke baris sumber. Tanda kutip menunjukkan isi dokumen, bukan validasi fakta.
- Paket harus disetujui ulang setelah diubah. Pesan, berkas, dan hasil tidak disimpan oleh aplikasi; menutup atau memuat ulang tab menghapus sesi. Ekspor Word dan PDF (pilih Simpan sebagai PDF dari dialog cetak) tetap berada pada perangkat. Periksa hasil sebelum dipakai atau dibagikan. Gunakan data fiktif sampai penerapan aman dan pengujian akses selesai.
- Kecepatan bergantung pada perangkat, model, dan ukuran konteks; pemuatan pertama mungkin lebih lambat. Belum ada login/staging, sinkronisasi, pembacaan bukti Word/PDF, atau Hermes sebagai lingkungan eksekusi.
- Referensi integrasi: [Ollama Chat API](https://docs.ollama.com/api/chat), [Ollama Tool Calling](https://docs.ollama.com/capabilities/tool-calling).

## Uji
`node --test test/core.test.mjs`. `test/synthetic-provider.mjs` adalah pengganti Ollama untuk tes alur, bukan AI atau runtime pengguna.
