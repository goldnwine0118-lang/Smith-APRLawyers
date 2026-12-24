# Katalog model awal

- Dipilih: ggml-org/Qwen3-1.7B-GGUF Q4_K_M (1.282 GB, Apache-2.0), sumber upstream Qwen, model lock menyimpan revisi dan checksum. Pilot CPU-only memprioritaskan RAM dan kecepatan. Model 1.7B ini belum memadai untuk menjamin analisis hukum/coding kompleks.
- Qwen2.5 Coder 3B/7B: kandidat coding pada RAM lebih besar; lisensi dan checksum file spesifik harus dikonfirmasi saat dipilih.
- DeepSeek-R1 Distill Qwen 1.5B/7B: kandidat reasoning; periksa lisensi model turunan, panjang reasoning serta kualitas bahasa Indonesia.
- Gemma: kandidat model kompak; periksa lisensi model spesifik dan kompatibilitas GGUF.
- Llama: kandidat 1B/3B/8B; periksa perjanjian lisensi dan persyaratan distribusi spesifik.

Tidak mengunduh empat keluarga sekaligus. Benchmark yang sama pada perangkat aktual (latensi token pertama, waktu selesai, RAM, akurasi dan kepatuhan format) diperlukan sebelum perpindahan. Tidak ada klaim peringkat kualitas lintas keluarga tanpa tes.
