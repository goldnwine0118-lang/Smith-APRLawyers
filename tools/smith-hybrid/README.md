# Smith Hybrid AI Engine — pilot lokal (Rp0)

Pilot terisolasi; tidak mengubah Netlify, Vercel, Midtrans, Supabase atau aplikasi produksi. Jalankan dari checkout yang bersih dan terpisah. Node.js 22+ dan curl diperlukan. Tidak perlu sudo.

```bash
tools/smith-hybrid/setup.sh
tools/smith-hybrid/setup.sh --model
tools/smith-hybrid/start.sh
tools/smith-hybrid/benchmark.sh
tools/smith-hybrid/healthcheck.sh
tools/smith-hybrid/stop.sh
```

`resume.sh --model` mengulang pemeriksaan dan melanjutkan langkah yang belum siap. `update.sh` hanya menguji dependency terkunci, tidak menarik branch atau mempromosikan deployment. `backup.sh` mengekspor snapshot commit terlacak (bukan konfigurasi privat atau perubahan belum di-commit). Path runtime dan model berada di luar checkout secara default, dan download diverifikasi melalui SHA-256 terkunci. Jangan simpan state runtime di dalam repo.

Pada Mac, lakukan discovery aktual sebelum instalasi. Apple Silicon dapat menguji Metal melalui `SMITH_GPU_LAYERS` setelah cakupan RAM/kompatibilitas dipastikan; default CPU (0). Intel Mac: pasang runtime llama.cpp resmi yang sesuai dan tetapkan `SMITH_LLAMA_BIN` bila perlu. Jangan mengubah profil Hermes atau OpenCode global tanpa backup lokal privat. Contoh OpenCode V1/V2 terpisah; tidak otomatis ditulis ke profil pengguna. Classai hanya sebagai snippet tidak aktif dan kunci via environment. Verifikasi model sungguhan dari katalog resmi sebelum aktivasi. Rp0 berarti tidak ada inferensi cloud sampai harga dan persetujuan diverifikasi.

`router.mjs` adalah adapter Node lokal untuk chat sintetis, bukan pengganti server produksi. Contoh:
```javascript
import { createLocalRouter } from './tools/smith-hybrid/router.mjs';
const r = createLocalRouter();
console.log(await r.chat({messages:[{role:'user',content:'6 + 7 = berapa?'}]}));
```

Dokumentasi: [llama.cpp](https://github.com/ggml-org/llama.cpp), [model/metadata](https://huggingface.co/ggml-org/Qwen3-1.7B-GGUF), [OpenCode V1/V2](https://opencode.ai/docs/migrate-v1/), [Hermes](https://hermes-agent.nousresearch.com/).

Untuk pekerjaan rahasia, gunakan `SMITH_LOCAL_API_KEY` yang independen dan disediakan secara aman melalui environment; jangan gunakan kunci Classai sebagai token lokal. Runtime membatasi CORS ke origin localhost dan tidak memperbolehkan credentials lintas origin. Konfigurasi klien lokal harus membawa bearer lokal yang sama.

Untuk pilot OpenCode V1 terisolasi gunakan context 4096 pada llama-server; contoh konfigurasi berisi `permission: deny`, model lokal saja, dan tidak mengaktifkan tool calling. Tes CLI menghasilkan jawaban sintetis; V2 belum dijalankan.

Hermes upstream resmi berhasil memasang dependency terkunci di Linux, tetapi gateway IPC ditolak oleh lingkungan pilot; jangan mengubah kontrol keamanan untuk memaksa. Contoh `hermes.local.example.yaml` hanya untuk profil baru uji sintetis, tidak otomatis diaktifkan; konfigurasi local-only penuh dan delegasi belum terbukti.
