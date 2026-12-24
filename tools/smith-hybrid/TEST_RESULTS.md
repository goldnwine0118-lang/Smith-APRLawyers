# Hasil aktual pilot Linux 25 Desember 2026

Node v24.24.0, npm 11.21.3. npm ci pertama gagal ENOENT pada cache home; ulang dengan cache workspace berhasil, 110 paket. Build Vite baseline 2.42 detik; 4 tes proxy lulus. Kandidat 10/10 tes lulus dan build ulang sukses. Script shell lolos bash -n.

Model file 1.282.439.264 byte: SHA-256 benar menurut pointer upstream. llama.cpp build 13706 commit 830f776cd: SHA-256 arsip CPU juga benar. Context 2048, 4 thread CPU, 0 GPU layer. Prompt sintetis 2+3 benar secara aritmetika tetapi tidak mematuhi instruksi hanya angka: 37 prompt token, 25 output token, 1542 ms, 25.29 token/detik generation. Prompt lain 4+4 melalui adapter menghasilkan '8' (25 prompt, 2 completion). RSS proses ~2.12 GiB pada sampel. Tidak ada bukti akurasi legal.

Tidak ada panggilan Classai, kredensial, data klien, perubahan produksi atau validasi macOS. Hasil Linux tidak membuktikan performa iMac.

Resume --model berhasil dua kali berturut-turut; kedua kali tidak mengunduh ulang model dan runtime. Endpoint kedua kali sudah sehat. OpenCode 1.19.6 binary dijalankan dengan HOME terisolasi; tes inference OpenCode dicatat terpisah.
