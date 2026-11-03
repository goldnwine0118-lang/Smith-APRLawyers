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
create or replace function handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.email),
          case when (select count(*) from profiles) = 0 then 'owner' else 'client' end);
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create or replace function is_staff() returns boolean language sql stable security definer as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('owner','lawyer','staff'))
$$;
create or replace function is_owner() returns boolean language sql stable security definer as $$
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
