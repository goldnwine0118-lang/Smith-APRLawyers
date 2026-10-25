-- Tambahan: progres perkara, dana operasional, nilai perkara (sudah diterapkan di proyek smith-apr-lawyers)
alter table matters
  add column if not exists case_number text,
  add column if not exists court text,
  add column if not exists opposing_party text,
  add column if not exists stage text,
  add column if not exists goal text,
  add column if not exists case_value numeric(18,2),
  add column if not exists win_value numeric(18,2),
  add column if not exists outcome text,
  add column if not exists next_event_date date,
  add column if not exists next_event_note text;

create table if not exists matter_progress (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references matters(id) on delete cascade,
  event_date date not null default current_date,
  stage text, title text not null, note text, created_by text,
  created_at timestamptz default now()
);
create index if not exists matter_progress_m on matter_progress(matter_id, event_date desc);

create table if not exists matter_funds (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references matters(id) on delete cascade,
  entry_type text not null check (entry_type in ('titipan','pemakaian')),
  entry_date date not null default current_date,
  amount numeric(18,2) not null check (amount > 0),
  category text, description text, created_by text,
  created_at timestamptz default now()
);
create index if not exists matter_funds_m on matter_funds(matter_id, entry_date desc);

alter table matter_progress enable row level security;
alter table matter_funds enable row level security;
create policy "staf progres" on matter_progress for all using (is_staff()) with check (is_staff());
create policy "staf dana" on matter_funds for all using (is_staff()) with check (is_staff());
