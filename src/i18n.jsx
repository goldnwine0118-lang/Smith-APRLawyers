import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'

// Terjemahan ringan: teks sumber berbahasa Indonesia dipakai sebagai kunci, EN di bawah ini.
// Teks yang tidak ada di kamus tampil apa adanya (mis. isian pengguna dan data dari database).
const EN = {
  // navigasi & umum
  'Obrolan': 'Chat', 'Kasus': 'Cases', 'Draft': 'Drafts', 'Memori': 'Memory', 'Kantor': 'Office',
  'Keluar': 'Sign out', 'Memuat…': 'Loading…', 'Hapus': 'Delete', 'Simpan': 'Save', 'Batal': 'Cancel', 'Baru': 'New',
  'Tersimpan.': 'Saved.', 'Memproses…': 'Processing…',
  // login
  'Konfigurasi Supabase belum lengkap.': 'Supabase configuration is incomplete.',
  'Minta administrator mengatur kedua variabel ini lalu membangun ulang aplikasi.': 'Ask your administrator to set both variables below and rebuild the app.',
  'Asisten hukum digital APR Lawyers': 'APR Lawyers digital legal assistant', 'Nama lengkap': 'Full name', 'Email': 'Email',
  'Kata sandi': 'Password', 'Masuk': 'Sign in', 'Daftar': 'Sign up', 'Belum punya akun? Daftar': "Don't have an account? Sign up",
  'Sudah punya akun? Masuk': 'Already have an account? Sign in',
  'Pendaftaran berhasil. Bila diminta, periksa email untuk konfirmasi, lalu masuk.': 'Sign-up successful. If asked, check your email to confirm, then sign in.',
  'Foto: Republika': 'Photo: Republika', 'Foto: Tempo': 'Photo: Tempo', 'Dokumentasi': 'Documentation',
  // obrolan
  'Riwayat': 'History', 'Percakapan baru': 'New conversation', 'Asisten hukum digital · APR Lawyers': 'Digital legal assistant · APR Lawyers',
  'Tersedia sekarang': 'Available now', 'Anda': 'You', 'Tulis pesan…': 'Type a message…', 'Kirim': 'Send',
  'Perdata & PMH · Pidana & korupsi · Korporasi & kontrak · Kepailitan & PKPU · Mediasi': 'Civil & tort · Criminal & anti-corruption · Corporate & contracts · Bankruptcy & PKPU · Mediation',
  'Selamat pagi': 'Good morning', 'Selamat siang': 'Good afternoon', 'Selamat sore': 'Good afternoon', 'Selamat malam': 'Good evening',
  '{g}. Saya Smith, asisten hukum digital APR Lawyers. Silakan ceritakan persoalan Anda; saya catat kronologinya dan teruskan ke advokat kami.': '{g}. I am Smith, the digital legal assistant of APR Lawyers. Please tell me about your matter; I will note the chronology and pass it on to our lawyers.',
  '{g}, Pak. Smith di sini.': '{g}. Smith here.',
  'Berkas, perkara, dana, atau strategi, silakan langsung disampaikan. Saya dengarkan dulu, lalu saya kerjakan.': 'Files, cases, funds or strategy: go ahead. I will listen first, then get to work.',
  'Smith sedang mengerjakan…': 'Smith is working on it…', 'Mempelajari berkas kasus…': 'Studying the case files…',
  'Terjadi kendala: ': 'Something went wrong: ',
  'Maaf, saya belum berhasil menyusun jawaban. Coba kirim ulang pertanyaannya.': 'Sorry, I could not put together an answer. Please resend the question.',
  // perpustakaan
  'Perpustakaan draft': 'Draft library', 'Setiap draft yang diunggah dipelajari Smith untuk meniru gaya kantor. Draft buatan Smith otomatis ikut tersimpan.': 'Every uploaded draft is studied by Smith to match the firm’s style. Drafts written by Smith are saved automatically.',
  'Unggah draft': 'Upload draft', 'Cari judul atau jenis…': 'Search title or type…', 'buatan Smith': 'made by Smith', 'unggahan': 'uploaded',
  'Catatan gaya: ': 'Style notes: ', 'Catatan gaya sedang disusun Smith…': 'Smith is preparing the style notes…',
  'Hapus draft ini dari perpustakaan?': 'Delete this draft from the library?',
  'hanya .docx, .txt, .md. Untuk PDF, ekspor ke Word dulu.': 'only .docx, .txt, .md. For PDF, export to Word first.',
  'surat_penawaran': 'fee proposal letter', 'gugatan': 'lawsuit (gugatan)', 'jawaban': 'answer (jawaban)', 'replik': 'reply (replik)', 'duplik': 'rejoinder (duplik)',
  'kesimpulan': 'closing conclusions', 'pledoi': 'defense plea (pledoi)', 'perjanjian': 'agreement', 'perjanjian_perdamaian': 'settlement agreement',
  'somasi': 'demand letter (somasi)', 'skk': 'special power of attorney (SKK)', 'legal_opinion': 'legal opinion', 'lainnya': 'other',
  // memori
  'Memori Smith': 'Smith’s memory', 'Yang dipelajari Smith secara mandiri bertanda “belum terverifikasi” sampai Anda menyetujuinya. Sumber resmi diberi tanda khusus.': 'Anything Smith learns on its own is marked “unverified” until you approve it. Official sources are specially marked.',
  'Suruh Smith mempelajari topik…': 'Ask Smith to study a topic…', 'Pelajari': 'Study', 'Semua': 'All',
  'preferensi atasan': 'principal’s preferences', 'gaya tulisan': 'writing style', 'peraturan': 'regulations', 'yurisprudensi': 'case law',
  'doktrin': 'doctrine', 'strategi': 'strategy', 'praktik': 'practice', 'pembelajaran': 'learnings',
  '+ Tambah catatan': '+ Add note', 'Judul': 'Title', 'Isi': 'Content', 'Sumber (URL, opsional)': 'Source (URL, optional)',
  'sumber resmi': 'official source', 'terverifikasi': 'verified', 'belum terverifikasi': 'unverified',
  'Cabut verifikasi': 'Remove verification', 'Tandai terverifikasi': 'Mark as verified', 'Hapus butir memori ini?': 'Delete this memory item?',
  'Smith mulai belajar. Hasilnya muncul di log dalam beberapa menit.': 'Smith has started studying. Results will appear in the log in a few minutes.',
  'Log belajar mandiri': 'Self-study log', 'Belum ada. Pembelajaran harian berjalan otomatis setelah penjadwalan aktif.': 'Nothing yet. Daily learning runs automatically once scheduling is active.',
  // kantor
  'Nama': 'Name', 'Tagline': 'Tagline', 'Telepon (pisahkan dengan koma)': 'Phone (separate with commas)', 'Website': 'Website',
  'Rekening kantor (untuk surat penawaran)': 'Office bank account (for fee proposal letters)', 'Catatan kop surat': 'Letterhead notes',
  'Simpan profil': 'Save profile', 'Profil kantor tersimpan.': 'Office profile saved.', 'Advokat': 'Lawyers', 'nonaktif': 'inactive',
  'Aktif di kantor': 'Active at the firm', 'Ganti tanda tangan': 'Replace signature', 'Unggah tanda tangan': 'Upload signature',
  'Izinkan Smith memasang tanda tangan bila diminta per dokumen': 'Allow Smith to apply the signature when requested per document',
  'Tanda tangan tersimpan. Aktifkan izin pemakaian bila memang diperbolehkan.': 'Signature saved. Enable permission to use it only if allowed.',
  'Pengguna': 'Users', 'Pendaftar baru otomatis berstatus klien. Naikkan ke lawyer/staf bila itu tim Anda.': 'New sign-ups are clients by default. Promote to lawyer/staff if they are on your team.',
  'Sorotan media': 'Media highlights', 'Advokat APR Lawyers di ruang sidang': 'APR Lawyers counsel in the courtroom',
  'Mengajukan dokumen di ruang sidang': 'Submitting documents in the courtroom', 'Menghadiri persidangan': 'Attending a hearing',
  'Memberi keterangan kepada awak media': 'Speaking to the media', 'Keterangan pers seusai sidang': 'Press statement after the hearing',
  // kasus
  'Kasus baru': 'New case', 'Semua kasus': 'All cases', '← Semua kasus': '← All cases',
  'Tanya Smith di Obrolan, mis. “Bagaimana progres perkara X dan sisa dananya?”': 'Ask Smith in Chat, e.g. “What is the progress of case X and its remaining funds?”',
  'Belum ada kasus. Buat kasus, unggah berkasnya, lalu minta Smith mempelajarinya.': 'No cases yet. Create a case, upload its files, then ask Smith to study them.',
  'nilai ': 'value ', 'Saldo dana: ': 'Fund balance: ', ' · agenda ': ' · agenda ',
  'Ringkasan': 'Summary', 'Progres': 'Progress', 'Dana': 'Funds', 'Berkas': 'Files',
  'Nama perkara': 'Case name', 'Klien': 'Client', 'Pihak lawan': 'Opposing party', 'No. perkara': 'Case no.', 'Pengadilan / instansi': 'Court / agency',
  'Bidang': 'Practice area', 'Status': 'Status', 'Tahap saat ini': 'Current stage', 'mis. Pembuktian saksi': 'e.g. Witness evidence',
  'Goal perkara': 'Case goal', 'Apa yang ingin dicapai': 'What we want to achieve', 'Nilai perkara (Rp)': 'Case value (IDR)',
  'Nilai kemenangan / perolehan (Rp)': 'Amount won / recovered (IDR)', 'Agenda berikutnya': 'Next agenda', 'Keterangan agenda': 'Agenda note',
  'Hasil akhir': 'Final outcome', 'mis. Gugatan dikabulkan sebagian': 'e.g. Claim partially granted', 'Arahan untuk Smith': 'Instructions for Smith',
  'Litigasi perdata / PMH': 'Civil litigation / tort', 'Pidana': 'Criminal', 'Korupsi': 'Anti-corruption', 'Korporasi & kontrak': 'Corporate & contracts',
  'Kepailitan / PKPU': 'Bankruptcy / PKPU', 'Penagihan': 'Debt collection', 'Mediasi': 'Mediation', 'Lainnya': 'Other',
  'baru': 'new', 'berjalan': 'ongoing', 'menunggu putusan': 'awaiting ruling', 'upaya hukum': 'legal remedies', 'eksekusi': 'execution', 'selesai': 'closed',
  'Tanggal': 'Date', 'Tahap baru (opsional)': 'New stage (optional)', 'Peristiwa (mis. Sidang pembuktian)': 'Event (e.g. Evidence hearing)',
  'Catatan': 'Notes', 'Catat progres': 'Log progress', 'Hapus catatan ini?': 'Delete this entry?', 'Belum ada catatan progres.': 'No progress entries yet.',
  'Titipan klien': 'Client deposits', 'Terpakai': 'Spent', 'Saldo': 'Balance', 'Pemakaian: ': 'Spending: ', 'Jenis': 'Type', 'Pemakaian': 'Spending',
  'Titipan dari klien': 'Deposit from client', 'Jumlah (Rp)': 'Amount (IDR)', 'mis. 1.500.000 atau 1,5 juta': 'e.g. 1,500,000 or 1.5 million',
  'Kategori': 'Category', 'Tulis jenis belanja sendiri…': 'Enter your own expense type…', 'Jenis belanja': 'Expense type',
  'mis. sewa mobil, biaya foto udara': 'e.g. car rental, aerial photography fee', 'Keterangan (untuk apa)': 'Description (what for)',
  'Catat': 'Record', 'Hapus catatan dana ini?': 'Delete this fund entry?', 'Belum ada catatan dana.': 'No fund entries yet.', 'titipan klien': 'client deposit',
  'panjar perkara': 'case advance fee', 'materai': 'stamp duty', 'transportasi': 'transportation', 'akomodasi': 'accommodation', 'saksi/ahli': 'witness/expert',
  'legalisir': 'legalization', 'fotokopi/cetak': 'photocopy/printing', 'biaya operasional advokat': 'lawyer operational costs',
  'operasional tim pengamanan': 'security team operations', 'konsumsi tim': 'team meals', 'biaya mediasi pengadilan': 'court mediation fees',
  'biaya mediasi di luar pengadilan': 'out-of-court mediation fees', 'biaya pengiriman/kurir': 'shipping/courier fees',
  'biaya panggilan sidang/delegasi': 'hearing summons/delegation fees', 'biaya eksekusi': 'execution fees', 'biaya pendaftaran gugatan/laporan': 'lawsuit/report filing fees',
  'biaya penerjemah tersumpah': 'sworn translator fees', 'biaya notaris/PPAT': 'notary/PPAT fees', 'biaya survei/investigasi/penelusuran aset': 'survey/investigation/asset tracing fees',
  'biaya konsultan/ahli lain': 'other consultant/expert fees', 'pajak/PNBP': 'taxes/PNBP',
  'Gagal mengunggah ': 'Failed to upload ', 'Hapus berkas {n}?': 'Delete file {n}?', 'Belum ada berkas.': 'No files yet.',
  'Unggah berkas (PDF, Word, gambar, teks)': 'Upload files (PDF, Word, images, text)', 'Pelajari & analisis kasus': 'Study & analyze case',
  'Smith membaca semua berkas saat analisis. Hasilnya masuk ke obrolan dan tersimpan di bawah.': 'Smith reads all files during the analysis. Results go to chat and are saved below.',
  'Hasil kerja Smith': 'Smith’s work product', 'Belum ada hasil.': 'No results yet.',
  'Unggah berkas atau isi arahan terlebih dahulu.': 'Upload files or fill in instructions first.', 'Kasus: ': 'Case: ',
  'Nama perkara (mis. Gugatan PT X vs PT Y)': 'Case name (e.g. PT X v. PT Y lawsuit)', 'Nama klien': 'Client name',
  'Nilai perkara (Rp, opsional)': 'Case value (IDR, optional)', 'Goal perkara (opsional)': 'Case goal (optional)', 'Arahan awal untuk Smith (opsional)': 'Initial instructions for Smith (optional)',
  // laporan, persetujuan, pembayaran
  'Laporan pengeluaran': 'Expense report', 'Laporan progres & pembaruan': 'Progress & update report', 'Unduh PDF': 'Download PDF',
  'Menyiapkan…': 'Preparing…', 'Menunggu persetujuan': 'Awaiting approval', 'Minta izin unduh': 'Request download',
  'Disetujui. Berlaku sekali hingga {d}.': 'Approved. Valid for one download until {d}.', 'Permintaan sebelumnya ditolak.': 'Your previous request was rejected.',
  'Alasan / untuk siapa (opsional)': 'Reason / for whom (optional)', 'Sebagai owner Anda dapat langsung mengunduh; unduhan tetap tercatat.': 'As owner you can download directly; downloads are still logged.',
  'Permintaan Anda masih menunggu persetujuan.': 'Your request is still awaiting approval.',
  'Izin unduh belum disetujui, sudah dipakai, atau kedaluwarsa.': 'Download permission is not approved, already used, or expired.',
  'Laporan terunduh. Izin ini sudah terpakai; minta izin lagi untuk unduhan berikutnya.': 'Report downloaded. This permission has been used; request again for the next download.',
  'Persetujuan unduhan': 'Download approvals', 'Tidak ada permintaan yang menunggu.': 'No pending requests.', 'Setujui': 'Approve', 'Tolak': 'Reject',
  'Riwayat unduhan': 'Download history', 'disetujui': 'approved', 'ditolak': 'rejected', 'diunduh': 'downloaded',
  'Top-up dana (pembayaran online)': 'Fund top-up (online payment)', 'Muat ulang': 'Refresh',
  'Buat tautan pembayaran aman (Midtrans: transfer bank/VA, QRIS, e-wallet, kartu) lalu kirim ke klien. Dana tercatat otomatis sebagai titipan klien setelah pembayaran terverifikasi.': 'Create a secure payment link (Midtrans: bank transfer/VA, QRIS, e-wallets, cards) and send it to the client. Funds are recorded automatically as a client deposit once the payment is verified.',
  'Buat tagihan top-up': 'Create top-up invoice', 'Nama pembayar': 'Payer name', 'Email pembayar (opsional)': 'Payer email (optional)', 'Catatan (opsional)': 'Note (optional)',
  'Buat tautan pembayaran': 'Create payment link', 'Minimal Rp10.000.': 'Minimum Rp10,000.', 'Salin tautan': 'Copy link', 'Tersalin': 'Copied', 'Buka': 'Open',
  'Menunggu pembayaran': 'Awaiting payment', 'Lunas': 'Paid', 'Kedaluwarsa': 'Expired', 'Dibatalkan': 'Cancelled', 'Ditolak': 'Declined', 'Gagal': 'Failed',
  'Dikembalikan': 'Refunded', 'Dikembalikan sebagian': 'Partially refunded', 'Jumlah tidak cocok': 'Amount mismatch',
  'Dana dikembalikan ke pembayar; sesuaikan catatan dana secara manual.': 'Funds were refunded to the payer; adjust the fund entries manually.',
  'Terima kasih': 'Thank you', 'Pembayaran Anda sedang diverifikasi. Kantor kami akan mengonfirmasi setelah dana diterima.': 'Your payment is being verified. Our office will confirm once the funds are received.',
  // 2.0
  'Beranda': 'Home', 'Tanyakan sesuatu kepada Smith…': 'Ask Smith anything…', 'Kasus aktif': 'Active cases', 'Agenda 14 hari': 'Agenda, next 14 days',
  'Saldo dana seluruh perkara': 'Total fund balance', 'Tagihan menunggu': 'Pending invoices', 'Saldo minus': 'Negative balance',
  'Agenda sidang & kegiatan': 'Hearings & agenda', 'Belum ada agenda. Isi “Agenda berikutnya” di ringkasan kasus.': 'No agenda yet. Fill in “Next agenda” in the case summary.',
  'Progres terbaru': 'Latest progress', 'lewat {n} hari': '{n} days overdue', 'hari ini': 'today', 'besok': 'tomorrow', '{n} hari lagi': 'in {n} days',
  'Cari nama perkara, klien, atau nomor…': 'Search case name, client, or number…', 'Aktif': 'Active', 'Selesai': 'Closed', 'Tidak ada kasus yang cocok.': 'No matching cases.',
  'Salin': 'Copy', 'Lupa kata sandi?': 'Forgot password?', 'Kirim tautan reset': 'Send reset link',
  'Bila email terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Periksa kotak masuk Anda.': 'If the email is registered, a link to set a new password has been sent. Check your inbox.',
  'Kata sandi baru': 'New password', 'Kata sandi baru (min. 8 karakter)': 'New password (min. 8 characters)', 'Ulangi kata sandi baru': 'Repeat new password',
  'Simpan kata sandi': 'Save password', 'Kedua kata sandi tidak sama.': 'The two passwords do not match.',
  // status sistem
  'Status sistem': 'System status', '{n} perlu diatur': '{n} need setup', 'Semua layanan aktif': 'All services active', 'Belum aktif': 'Not active yet',
  'Kunci server Supabase': 'Supabase server key', 'Koneksi database server': 'Server database connection', 'Kunci Anthropic (otak Smith)': 'Anthropic key (Smith’s brain)',
  'Migrasi database 2.0': 'Database migration 2.0', 'Pembayaran Midtrans ({m})': 'Midtrans payments ({m})',
  'Isi SUPABASE_SERVICE_ROLE_KEY di Netlify (Supabase > Project Settings > API Keys > secret key). Tanpa ini Smith, laporan PDF, dan pembayaran tidak berjalan.': 'Set SUPABASE_SERVICE_ROLE_KEY in Netlify (Supabase > Project Settings > API Keys > secret key). Without it Smith, PDF reports and payments do not work.',
  'Kunci server Supabase ditolak. Periksa kembali nilai SUPABASE_SERVICE_ROLE_KEY di Netlify.': 'The Supabase server key was rejected. Check the SUPABASE_SERVICE_ROLE_KEY value in Netlify.',
  'Isi ANTHROPIC_API_KEY di Netlify (console.anthropic.com > API Keys). Tanpa ini Smith tidak bisa menjawab.': 'Set ANTHROPIC_API_KEY in Netlify (console.anthropic.com > API Keys). Without it Smith cannot answer.',
  'Jalankan supabase/03-unduhan-pembayaran.sql dan supabase/04-v2.sql di Supabase SQL Editor.': 'Run supabase/03-unduhan-pembayaran.sql and supabase/04-v2.sql in the Supabase SQL Editor.',
  'Opsional: isi MIDTRANS_SERVER_KEY dan MIDTRANS_IS_PRODUCTION di Netlify untuk mengaktifkan top-up online.': 'Optional: set MIDTRANS_SERVER_KEY and MIDTRANS_IS_PRODUCTION in Netlify to enable online top-ups.',
  'Setelah mengisi variabel di Netlify (Site configuration > Environment variables), jalankan ulang deploy agar perubahan aktif.': 'After setting the variables in Netlify (Site configuration > Environment variables), redeploy for the changes to take effect.',
  'Smith sedang tidak tersedia. Silakan hubungi kantor kami secara langsung.': 'Smith is currently unavailable. Please contact our office directly.',
  'Smith belum aktif karena konfigurasi server belum lengkap. Lihat Status sistem di Beranda atau Kantor.': 'Smith is not active yet because the server configuration is incomplete. See System status on Home or Office.',
  'Smith tidak merespons. Silakan kirim ulang pesan Anda.': 'Smith did not respond. Please resend your message.',
  'Usulan dari Smith (menunggu persetujuan)': 'Proposals from Smith (awaiting approval)',
  'Saldo baru berubah setelah usulan disetujui. Periksa jumlah dan keterangannya.': 'The balance only changes once a proposal is approved. Check the amount and description.',
  'Batas penggunaan harian tercapai. Silakan hubungi kantor kami secara langsung.': 'The daily usage limit has been reached. Please contact our office directly.',
  'Kunci AI (otak Smith) · OpenRouter': 'AI key (Smith’s brain) · OpenRouter',
  'Isi ANTHROPIC_API_KEY di Netlify (console.anthropic.com > API Keys), atau OPENROUTER_API_KEY sebagai alternatif. Tanpa ini Smith tidak bisa menjawab.': 'Set ANTHROPIC_API_KEY in Netlify (console.anthropic.com > API Keys), or OPENROUTER_API_KEY as an alternative. Without it Smith cannot answer.',
  'Kunci OpenRouter ditolak. Periksa nilai OPENROUTER_API_KEY di Netlify, lalu jalankan ulang deploy.': 'The OpenRouter key was rejected. Check the OPENROUTER_API_KEY value in Netlify, then redeploy.',
  'Kunci Anthropic ditolak (tidak valid atau sudah dicabut). Periksa nilai ANTHROPIC_API_KEY di Netlify, lalu jalankan ulang deploy.': 'The Anthropic key was rejected (invalid or revoked). Check the ANTHROPIC_API_KEY value in Netlify, then redeploy.',
}

let current = (() => { try { return localStorage.getItem('lang') === 'en' ? 'en' : 'id' } catch { return 'id' } })()
if (typeof document !== 'undefined') document.documentElement.lang = current
export const getLang = () => current

// tr('teks', { n: 'x' }) mengganti {n}. Tanpa terjemahan, teks sumber dipakai apa adanya.
export function tr(s, vars) {
  let out = current === 'en' ? (EN[s] ?? s) : s
  if (vars) for (const k in vars) out = out.split('{' + k + '}').join(vars[k])
  return out
}

const Ctx = createContext({ lang: 'id', setLang: () => {}, t: tr })
export const useLang = () => useContext(Ctx)

export function LangProvider({ children }) {
  const [lang, set] = useState(current)
  const setLang = useCallback((l) => {
    current = l === 'en' ? 'en' : 'id'
    document.documentElement.lang = current
    try { localStorage.setItem('lang', current) } catch {}
    set(current)
  }, [])
  const value = useMemo(() => ({ lang, setLang, t: tr }), [lang, setLang])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function LangSwitch({ className = '', full = false }) {
  const { lang, setLang } = useLang()
  return (
    <div className={'lang ' + className} role="group" aria-label="Language / Bahasa">
      <button className={lang === 'id' ? 'on' : ''} onClick={() => setLang('id')} aria-pressed={lang === 'id'}>{full ? 'Indonesia' : 'ID'}</button>
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>{full ? 'English' : 'EN'}</button>
    </div>
  )
}
