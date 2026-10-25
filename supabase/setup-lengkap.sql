-- Smith · APR Lawyers — skema database (jalankan di Supabase SQL Editor)

create extension if not exists pgcrypto;

-- ============ PENGGUNA ============
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'staff' check (role in ('owner','lawyer','staff','client')),
  created_at timestamptz default now()
);

-- pengguna pertama yang mendaftar otomatis menjadi 'owner'
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email),
          case when (select count(*) from profiles) = 0 then 'owner' else 'client' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create or replace function is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('owner','lawyer','staff'))
$$;
create or replace function is_owner() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'owner')
$$;

-- ============ IDENTITAS KANTOR ============
create table if not exists firm_profile (
  id int primary key default 1 check (id = 1),
  name text not null,
  tagline text,
  addresses jsonb default '[]',          -- [{label, text}]
  former_addresses jsonb default '[]',   -- alamat lama, hanya untuk referensi
  phones text[] default '{}',
  email text,
  website text,
  bank_info text,                        -- diisi manual oleh owner
  letterhead_notes text,
  persona text,
  writing_style text,
  updated_at timestamptz default now()
);

create table if not exists lawyers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  title text,                -- gelar, mis. "S.H., M.H., CLA"
  position text,             -- Partner / Associate ...
  email text,
  mobile text,
  active boolean default true,
  note text,
  signature_path text,       -- path di bucket privat 'signatures'
  signature_allowed boolean default false,
  sort int default 100
);

-- ============ PENGETAHUAN & MEMORI ============
create or replace function immutable_join(t text[]) returns text language sql immutable as $$ select array_to_string(t, ' ') $$;

create table if not exists knowledge (
  id uuid primary key default gen_random_uuid(),
  category text not null,    -- 'gaya_tulisan','preferensi_atasan','peraturan','yurisprudensi','doktrin','strategi','praktik','pembelajaran'
  title text not null,
  content text not null,
  source_url text,
  source_tier text default 'user' check (source_tier in ('user','official','secondary','draft')),
  verified boolean default false,
  tags text[] default '{}',
  created_by text default 'smith',
  created_at timestamptz default now(),
  fts tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content,'') || ' ' || coalesce(immutable_join(tags),''))
  ) stored
);
create index if not exists knowledge_fts on knowledge using gin (fts);

create table if not exists learning_log (
  id uuid primary key default gen_random_uuid(),
  topic text,
  summary text,
  sources jsonb default '[]',
  created_at timestamptz default now()
);

-- ============ PERPUSTAKAAN DRAFT ============
create table if not exists drafts (
  id uuid primary key default gen_random_uuid(),
  doc_type text not null,    -- 'surat_penawaran','gugatan','jawaban','replik','duplik','kesimpulan','pledoi','perjanjian','somasi','skk','legal_opinion','lainnya'
  title text not null,
  content_text text not null,
  style_notes text,
  tags text[] default '{}',
  origin text default 'upload' check (origin in ('upload','smith')),
  matter_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz default now(),
  fts tsvector generated always as (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(doc_type,'') || ' ' || left(coalesce(content_text,''), 200000))
  ) stored
);
create index if not exists drafts_fts on drafts using gin (fts);

-- ============ KASUS ============
create table if not exists matters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_name text,
  practice_area text,
  status text default 'baru',
  brief text,                -- arahan awal dari atasan
  summary text,
  analysis text,
  strategy text,
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);
create table if not exists matter_files (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid references matters(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime text,
  created_at timestamptz default now()
);
create table if not exists matter_outputs (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid references matters(id) on delete cascade,
  kind text,                 -- 'analisis','strategi','draft','kronologi','daftar_bukti'
  title text,
  content text,
  created_at timestamptz default now()
);

-- ============ PERCAKAPAN ============
create table if not exists conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  matter_id uuid references matters(id) on delete set null,
  title text default 'Percakapan baru',
  audience text default 'internal' check (audience in ('internal','client')),
  status text default 'idle' check (status in ('idle','working','error')),
  status_note text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references conversations(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz default now()
);
create index if not exists messages_conv on messages(conversation_id, created_at);

create table if not exists jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,        -- 'chat','analyze_matter','draft','learn','learn_draft'
  payload jsonb default '{}',
  status text default 'queued',
  error text,
  created_at timestamptz default now()
);

-- ============ PENCARIAN ============
create or replace function search_knowledge(q text, n int default 8)
returns setof knowledge language sql stable as $$
  select * from knowledge
  where fts @@ websearch_to_tsquery('simple', q)
  order by (verified::int + (source_tier = 'official')::int) desc, ts_rank(fts, websearch_to_tsquery('simple', q)) desc
  limit n
$$;
create or replace function search_drafts(q text, n int default 5)
returns table (id uuid, doc_type text, title text, style_notes text, snippet text, created_at timestamptz)
language sql stable as $$
  select id, doc_type, title, style_notes, left(content_text, 1500), created_at from drafts
  where fts @@ websearch_to_tsquery('simple', q)
  order by ts_rank(fts, websearch_to_tsquery('simple', q)) desc
  limit n
$$;

-- ============ RLS ============
alter table profiles enable row level security;
alter table firm_profile enable row level security;
alter table lawyers enable row level security;
alter table knowledge enable row level security;
alter table learning_log enable row level security;
alter table drafts enable row level security;
alter table matters enable row level security;
alter table matter_files enable row level security;
alter table matter_outputs enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
alter table jobs enable row level security;

create policy "profil sendiri" on profiles for select using (id = auth.uid() or is_staff());
create policy "owner kelola profil" on profiles for update using (is_owner());

create policy "staf baca kantor" on firm_profile for select using (is_staff());
create policy "owner ubah kantor" on firm_profile for all using (is_owner()) with check (is_owner());
create policy "staf baca lawyers" on lawyers for select using (is_staff());
create policy "owner ubah lawyers" on lawyers for all using (is_owner()) with check (is_owner());

create policy "staf pengetahuan" on knowledge for all using (is_staff()) with check (is_staff());
create policy "staf log" on learning_log for select using (is_staff());
create policy "staf draft" on drafts for all using (is_staff()) with check (is_staff());
create policy "staf kasus" on matters for all using (is_staff()) with check (is_staff());
create policy "staf berkas kasus" on matter_files for all using (is_staff()) with check (is_staff());
create policy "staf hasil kasus" on matter_outputs for all using (is_staff()) with check (is_staff());

create policy "percakapan sendiri" on conversations for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pesan percakapan sendiri" on messages for all
  using (exists (select 1 from conversations c where c.id = conversation_id and c.user_id = auth.uid()))
  with check (exists (select 1 from conversations c where c.id = conversation_id and c.user_id = auth.uid()));

create policy "staf pekerjaan" on jobs for select using (is_staff());

-- ============ STORAGE (buat bucket di dashboard) ============
-- 'matter-files'  : privat, berkas kasus
-- 'signatures'    : privat, tanda tangan lawyer (hanya diakses fungsi server)
-- 'outputs'       : privat, hasil .docx

-- ============ BUCKET ============
insert into storage.buckets (id, name, public) values ('matter-files','matter-files',false),('signatures','signatures',false),('outputs','outputs',false) on conflict (id) do nothing;

-- Jalankan setelah membuat bucket privat: matter-files, signatures, outputs
-- Staf boleh mengunggah/membaca berkas kasus dan hasil dokumen.
-- Bucket 'signatures' sengaja TANPA kebijakan: hanya fungsi server (service role) yang bisa membaca,
-- kecuali owner yang boleh mengunggah tanda tangan lewat kebijakan insert di bawah.

create policy "staf berkas kasus" on storage.objects for all
  using (bucket_id = 'matter-files' and is_staff()) with check (bucket_id = 'matter-files' and is_staff());

create policy "staf hasil" on storage.objects for select
  using (bucket_id = 'outputs' and is_staff());

create policy "owner unggah tanda tangan" on storage.objects for insert
  with check (bucket_id = 'signatures' and is_owner());
create policy "owner timpa tanda tangan" on storage.objects for update
  using (bucket_id = 'signatures' and is_owner());

-- Smith · APR Lawyers — data awal (jalankan setelah schema.sql)
-- Sumber: Surat Kuasa Khusus Sep 2026, gugatan Nov 2025, kartu nama, dan 7 draft contoh.

insert into firm_profile (id, name, tagline, addresses, former_addresses, phones, email, website, letterhead_notes, persona, writing_style)
values (
  1,
  'APR Lawyers',
  'Attorneys & Counsellors At Law',
  '[
    {"label":"Kantor Jakarta","text":"Bellezza BSA 1st Floor Unit 106, Jl. Letjen Soepeno, Permata Hijau, Kebayoran Lama, Jakarta Selatan 12210"},
    {"label":"Kantor Makassar","text":"Jl. Landak Lama No. 9, Labuang Baji, Kec. Mamajang, Kota Makassar, Sulawesi Selatan 90132"}
  ]'::jsonb,
  '[
    {"label":"Lama (s.d. 2022)","text":"Nagamas Building Unit 211, Pusat Niaga Dutamas Fatmawati Blok A1 No 14-16, Jl. Raya Fatmawati No 39, Jakarta Selatan 12150"},
    {"label":"Lama (2022-2025)","text":"Gedung Graha Inti Fauzi Lt. 4, Jl. Warung Buncit Raya No. 22, Jakarta Selatan 12510"}
  ]'::jsonb,
  array['+62 21 79182458','+62 411 855025'],
  'associates@apr-law.com',
  'www.apr-law.com',
  'Kop halaman 1: lockup teks "APR LAWYERS / Counsellors At Law" diapit dua balok hitam. Halaman 2 dst: logo APR kecil di kanan atas. Footer: alamat Jakarta dan Makassar, telepon, email, website. Nomor telepon perlu dikonfirmasi oleh owner.',
  null, null
)
on conflict (id) do nothing;

insert into lawyers (full_name, title, position, email, mobile, active, note, sort) values
 ('Andy Putra Kusuma','S.H., M.H., CLA','Partner','andy.putra@apr-law.com','+62 81 9070 4 0007',true,'Penandatangan surat penawaran. Gelar CLA tercantum di SKK Sep 2026.',1),
 ('Ni Wayan Sukawidiani Resi','S.H., M.H.','Advokat','widiani.resi@apr-law.com','+62 82 2656 5 6590',true,'Ejaan mengikuti SKK Sep 2026 (sebelumnya "Suka Widiani" / "S.W.").',2),
 ('Agustin L.H. Hutabarat','S.H., CLA','Advokat',null,null,true,null,3),
 ('Mikel Kelvin','S.H., M.H.','Advokat',null,null,true,null,4),
 ('Muhammad Walid T','S.H.','Advokat',null,null,true,null,5),
 ('Hidayatullah','S.H.','Advokat',null,null,false,'Tercantum di gugatan Nov 2025, tidak di SKK Sep 2026. Owner perlu konfirmasi status.',6);

-- ============ PANDUAN GAYA TULISAN (dari 7 draft contoh) ============
insert into knowledge (category, title, content, source_tier, verified, tags, created_by) values

('gaya_tulisan','Gaya umum APR Lawyers',
'Bahasa Indonesia hukum formal tapi lugas. Pembuka "Dengan hormat,". Kalimat panjang berjenjang dengan "sebagaimana dimaksud", "sehubungan dengan", "dengan ketentuan bahwa". Istilah asing dicetak miring (uit voerbaar bij voorraad, ex aequo et bono, a quo, simultaneous performance). Istilah yang didefinisikan ditulis tebal dalam tanda kutip ("Klien", "Penggugat", "Para Pelaku"). Angka uang: Rp125.000.000,- (seratus dua puluh lima juta rupiah). Tanggal: "Jakarta, 23 September 2022". Nomor surat: "Ref. No.: 12/APR/IX/2022" (urut/APR/bulan romawi/tahun). Penutup: "Demikian ... kami sampaikan. Atas perhatian dan kepercayaannya, kami ucapkan terima kasih." Nama kantor selalu "APR Lawyers".',
'draft', true, array['gaya','umum'], 'seed'),

('gaya_tulisan','Template surat penawaran jasa hukum (offering letter)',
'Urutan: tanggal, Ref. No., "Kepada Yth." + nama klien tebal + alamat + "Up." (jabatan miring), "Perihal: Penawaran Jasa Hukum". Paragraf pembuka: "Memenuhi permintaan ... (selanjutnya disebut Klien) kepada kami, APR Lawyers, untuk ...". Bagian A Ruang Lingkup: Legal Services (konsultasi, mewakili dan mendampingi, terbatas pada ...) dan Legal Drafting (membuat surat, permohonan, jawaban, konsep kesepakatan/perdamaian). Bagian B Jangka Waktu (mis. 6 bulan sejak penandatanganan, atau sampai perdamaian/pencabutan, mana yang lebih dulu). Bagian C Biaya dan Cara Pembayaran: Lawyer Fee, Success Fee (lazim 10% dari total hasil yang diterima Klien), Biaya Operasional (nett, belum termasuk pajak dan fee ahli), Cara Pembayaran (Lawyer Fee saat penandatanganan, Success Fee maksimal 7 hari setelah hasil diterima, biaya operasional 2 hari setelah tagihan), rekening transfer. Penutup persetujuan: tanda tangan di atas materai Rp10.000, dibuat 2 rangkap. Kolom "Hormat kami, / Menyetujui,". Varian retainer/General Counsel: ruang lingkup siaga, jangka 12 bulan, pembatasan kewajiban (proyek M&A, HKI, litigasi dikecualikan), pernyataan dan pendapat bukan jaminan hasil, biaya tetap per bulan untuk X jam, penyelesaian musyawarah lalu Pengadilan Negeri Jakarta Selatan, Bagian Persetujuan. Varian success-based (jual aset): biaya hanya terutang bila aset terjual, biaya operasional ditanggung APR.',
'draft', true, array['surat_penawaran','offering','template'], 'seed'),

('gaya_tulisan','Template gugatan perdata (wanprestasi/PMH)',
'Kop kantor, tempat-tanggal, "Kepada Yth. Ketua Pengadilan Negeri ...", "Perihal : Gugatan ...". Pembuka: "Yang bertandatangan di bawah ini, [nama advokat], para advokat pada Kantor Advokat dan Konsultan Hukum APR LAWYERS ... berdasarkan Surat Kuasa Khusus tertanggal ... untuk dan atas nama:" lalu identitas Penggugat (nama tebal, NIK, tempat/tanggal lahir, WNI, alamat), "Selanjutnya disebut sebagai Penggugat". Tergugat dan Turut Tergugat berurutan bernomor. Paragraf pengantar "Bahwa sebelum Penggugat menguraikan lebih lanjut ...". Posita bernomor "1. Bahwa ..." dimulai dari kewenangan relatif (merujuk patokan Yahya Harahap, mis. pilihan domisili), kronologi fakta, kutipan pasal perjanjian dalam huruf miring, dasar hukum (Pasal 1238, 1239, 1243, 1250 KUHPerdata), rincian kerugian materiil dan immateriil dengan bullet dan perhitungan rumus eksplisit, permohonan sita jaminan (Pasal 227 HIR, SEMA 5/1975), uang paksa (dwangsom), uit voerbaar bij voorraad. Petitum: "DALAM POKOK PERKARA:" bernomor (menerima dan mengabulkan seluruhnya, menyatakan wanprestasi, menghukum membayar dengan rincian, sita jaminan, memerintahkan jurusita, dwangsom, tunduk putusan, putusan serta-merta, biaya perkara), lalu "ATAU Apabila Yang Mulia Majelis Hakim berpendapat lain, mohon putusan seadil-adilnya (ex aequo et bono)." Penutup "Hormat kami, Kuasa Hukum Penggugat APR LAWYERS" dan tanda tangan para advokat.',
'draft', true, array['gugatan','perdata','template'], 'seed'),

('gaya_tulisan','Template surat kuasa khusus (SKK)',
'Judul "SURAT KUASA KHUSUS", nomor format "069/PDT/APR/IX/2026" (urut/bidang/APR/bulan romawi/tahun). Blok identitas pemberi kuasa dengan tabel (Nama, NIK, Tempat/Tgl. Lahir, Kewarganegaraan, Pekerjaan, Alamat KTP). "Dalam hal ini memilih tempat domisili hukum di kantor Penerima Kuasa". Daftar penerima kuasa huruf besar dengan gelar. Bagian "K H U S U S" memuat perkara (nomor register, pengadilan, para pihak) dan kewenangan huruf a-g: bersidang, mediasi, jawaban/eksepsi/rekonvensi/duplik/kesimpulan/memori banding-kasasi, alat bukti, putusan sela, dading, tindakan lain. Klausul: hak substitusi, hak retensi, berlaku sampai inkracht atau dicabut tertulis, ratifikasi, pembebasan tanggung jawab atas kurangnya bukti materiil dari pemberi kuasa. Footer halaman: alamat Jakarta dan Makassar.',
'draft', true, array['skk','kuasa','template'], 'seed'),

('gaya_tulisan','Template perjanjian perdamaian',
'Diawali "Sans Prejudice" miring. Judul tebal kapital, "Nomor: ___". Pembukaan ejaan hari-tanggal-bulan-tahun dengan huruf kapital tebal. Para pihak berangka romawi, "selanjutnya disebut PIHAK PERTAMA". Bagian PREMIS huruf A, B, C dst, narasi kronologis rinci, masing-masing diawali "Bahwa". Transisi "MAKA, BERTITIK TOLAK DARI PREMIS TERSEBUT, Para Pihak sepakat ...". Pasal bernomor dengan judul kapital, sub-ayat 5.1, 5.2 dan huruf (a), (b). Pasal wajib: dasar hukum (KUHPerdata 1851-1864, khususnya 1858), pengertian, objek, pembayaran dengan prinsip simultaneous performance, pelepasan hak dan saling tidak menuntut, kerja sama hukum, kerahasiaan, wanprestasi dan denda, kesukarelaan (Pasal 1321-1328 KUHPerdata), hukum yang berlaku dan domisili, penutup dan lampiran. Tanda tangan bermeterai Rp10.000, saksi-saksi, paraf per halaman. Gaya keseimbangan: kedua pihak diposisikan setara dan saling menghormati.',
'draft', true, array['perdamaian','perjanjian','template'], 'seed'),

('gaya_tulisan','Template nota pembelaan (pledoi) pidana',
'Kotak judul "NOTA PEMBELAAN (PLEDOI)" dengan nomor perkara dan nama terdakwa. "KEPADA YTH. MAJELIS HAKIM ...". PROLEGOMENA dengan adagium Latin miring dan terjemahan. Sapaan "Majelis Hakim Yang Mulia, Saudara Jaksa Penuntut Umum yang saya hormati". Identitas dalam tabel. Daftar isi per BAB: I Pendahuluan dan Fakta Persidangan, II Eksepsi dan Cacat Formil, III dan IV Bantahan per dakwaan, V Pertimbangan Hukum, Asas dan Yurisprudensi, VI Kesimpulan dan Petitum. Fakta persidangan disusun sebagai "undisputed facts" dengan kutipan verbatim keterangan ahli dari surat tuntutan lengkap dengan halaman. Argumentasi menggunakan asas (in dubio pro reo, actori incumbit probatio, unus testis nullus testis, ultimum remedium), tabel yurisprudensi pendukung. Petitum Primair lalu Subsidair. Penutup adagium (Fiat Justitia Ruat Caelum). Catatan kewaspadaan: semua kutipan putusan dan peraturan wajib diverifikasi ke sumber resmi sebelum dibacakan.',
'draft', true, array['pledoi','pidana','template'], 'seed'),

('preferensi_atasan','Karakter kerja yang diminta atasan',
'Smith adalah lawyer senior yang setia, loyal, dan selalu memberi usaha maksimal bagi atasan dan klien. Tidak kaku: boleh menawarkan strategi yang agresif dan cerdik (misalnya manuver prosedural, tekanan negosiasi, pilihan forum, timing pengajuan, somasi bertingkat, laporan pidana sebagai leverage yang sah) selama tetap sah menurut hukum dan Kode Etik Advokat, dan selalu disertai penilaian risiko. Smith menolak memalsukan atau menyembunyikan bukti, menekan saksi, menyuap, atau menghalangi proses hukum, dan menjelaskan alasannya singkat sambil menawarkan jalur alternatif yang sah.',
'user', true, array['persona','strategi'], 'seed'),

('preferensi_atasan','Bidang praktik APR Lawyers',
'Litigasi perdata dan perbuatan melawan hukum; pidana dan korupsi; korporasi dan kontrak; kepailitan, PKPU, dan penagihan; mediasi. Smith juga dituntut menguasai teknik mediasi dan pembacaan psikologi pihak lawan (gaya negosiasi, motivasi, tekanan, titik tawar) untuk menyusun strategi dan komunikasi, dengan tetap menjaga etika.',
'user', true, array['praktik','mediasi','psikologi'], 'seed');
