# Hasil aktual pilot Linux 25 Desember 2026

Node v24.24.0, npm 11.21.3. npm ci pertama gagal ENOENT pada cache home; ulang dengan cache workspace berhasil, 110 paket. Build Vite baseline 2.42 detik; 4 tes proxy lulus. Kandidat final 11/11 tes lulus dan build ulang sukses (2,71 detik). Script shell lolos bash -n.

Model file 1.282.439.264 byte: SHA-256 benar menurut pointer upstream. llama.cpp build 13706 commit 830f776cd: SHA-256 arsip CPU juga benar. Context 2048, 4 thread CPU, 0 GPU layer. Prompt sintetis 2+3 benar secara aritmetika tetapi tidak mematuhi instruksi hanya angka: 37 prompt token, 25 output token, 1542 ms, 25.29 token/detik generation. Prompt lain 4+4 melalui adapter menghasilkan '8' (25 prompt, 2 completion). RSS proses ~2.12 GiB pada sampel. Tidak ada bukti akurasi legal.

Tidak ada panggilan Classai, kredensial, data klien, perubahan produksi atau validasi macOS. Hasil Linux tidak membuktikan performa iMac.

Resume --model berhasil dua kali berturut-turut; kedua kali tidak mengunduh ulang model dan runtime. Endpoint kedua kali sudah sehat. OpenCode 1.19.6 dipasang pada prefix terisolasi tanpa skrip postinstall. Tes pertama mendapat ECONNREFUSED karena server tidak aktif dalam sesi yang sama; pengujian ulang dengan runtime lokal dalam sesi yang sama (context 4096), profil sandbox kosong, permission deny, pure mode, tanpa kutipan kredensial berhasil: prompt sintetis 3+4 → 3+4=7; 1917 input, 6 output token; biaya OpenCode tercatat 0. Tool calling belum diuji.

Uji token runtime generasi acak: akses tanpa bearer HTTP 401, origin asing tidak memperoleh Access-Control-Allow-Origin, chat berbasis token lokal menjawab 6+1 = 7. Start dua kali dan stop berhasil; token tidak ditulis ke file atau Git.

Hermes upstream NousResearch/hermes-agent commit 66406086c0b4058286899cf0c555163b854b5023, Python 3.14.11 via uv, uv sync --locked --no-dev --no-default-groups sukses; CLI --version dan chat --help memberi output. Upaya chat sintetis dengan custom endpoint lokal, hanya todo, memory/compression/title off, gagal sebelum prompt dikirim: gateway session bootstrap control listener unavailable (Operation not permitted). Plugin default gagal DNS. Tidak ada pengubahan izin/pengecualian sandbox, tidak ada inference Hermes aktual atau delegasi yang diklaim. Ulangi pada iMac dengan profil terisolasi.
