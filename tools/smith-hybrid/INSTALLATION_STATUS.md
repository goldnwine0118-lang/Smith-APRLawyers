# Status instalasi — 25 Desember 2026

- Riwayat Codex Cloud sebelumnya berhasil menyiapkan 20 checkout; install Smith dan 4 proxy test, browser setup screen, Ruang Hukum 19 tes, awesome-claude-code 112 tes, Free Short Video Studio 243 tes, Termiux/tmux, plugin retrieval 13 tes, serta Qwen3 melalui Ollama dan Qwen2.5 (hasil dilaporkan oleh sesi sebelumnya, bukan rerun pada mesin ini).
- Codex sebelumnya berhenti karena usage limit. Hermes Docker dihentikan saat ruang tersisa sekitar 9 GB; home-kit kehilangan modul; GaiConsole gagal checksum. Jangan menonaktifkan pemeriksaan checksum.
- Mesin pilot terpisah Linux x86_64, 9 CPU logis, RAM total 9,7 GiB, disk kosong sekitar 18 GB saat awal. iMac offline; kondisi Mac aktual tidak diketahui.
- Smith: clone main 36cf8bc6f5d41fa9e115969764df39d61caf3eb0. Perbaikan cache npm di direktori state; dependency terpasang, build lulus, 11 tes lulus (4 baseline + 7 adapter lokal).
- Runtime llama.cpp b13706 dan GGUF Qwen3 1.7B lulus checksum upstream; server CPU lokal sehat dan inference diuji.
- Classai saldo 0, tanpa paket aktif menurut dashboard terakhir 24 Des; secret tidak tersedia pada pilot. Tidak ada inference API berbayar. Hermes belum dipasang pada pilot; OpenCode 1.19.6 telah diinstal secara terisolasi, versi dan inferensi sintetis lokal terverifikasi (permission deny). Tool calling belum diuji. Profil Mac belum diperiksa. Contoh konfigurasi dipisahkan dan tidak diaktifkan.
- Repo lama berisi beberapa alat yang tidak diperlukan untuk pengembangan Smith; jangan mengaktifkan komponen yang tidak terverifikasi atau melonggarkan proteksi keamanan.
- Auth Supabase aktual, isolasi RBAC/RLS staging, pembayaran, deployment, integrasi Hermes/OpenCode pada Mac, dan RAG produksi belum terverifikasi.
