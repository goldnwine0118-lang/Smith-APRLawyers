-- Tambahan: unduhan laporan dengan persetujuan owner, dan pembayaran top-up dana perkara (Midtrans)
-- Jalankan setelah 02-progres-dana.sql.

-- ============ PERMINTAAN UNDUHAN LAPORAN ============
create table if not exists download_requests (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references matters(id) on delete cascade,
  kind text not null check (kind in ('dana','progres')),
  requested_by uuid not null references auth.users(id),
  requester_name text,
  reason text,
  status text not null default 'menunggu' check (status in ('menunggu','disetujui','ditolak','terpakai')),
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  expires_at timestamptz,
  downloaded_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists download_requests_m on download_requests(matter_id, created_at desc);
-- satu permintaan menunggu per orang per jenis laporan per perkara
create unique index if not exists download_requests_pending on download_requests(matter_id, kind, requested_by) where status = 'menunggu';

-- Pemohon dan keputusan diisi database, bukan dari isian browser.
create or replace function download_requests_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if; -- fungsi server (service role)
  if tg_op = 'INSERT' then
    new.requested_by := auth.uid();
    new.status := 'menunggu';
    new.decided_by := null; new.decided_at := null; new.expires_at := null; new.downloaded_at := null;
    new.requester_name := (select full_name from profiles where id = auth.uid());
  elsif tg_op = 'UPDATE' then
    if new.matter_id <> old.matter_id or new.kind <> old.kind or new.requested_by <> old.requested_by then
      raise exception 'Permintaan tidak boleh diubah';
    end if;
    new.decided_by := auth.uid();
    new.decided_at := now();
    new.downloaded_at := null;
    new.expires_at := case when new.status = 'disetujui' then now() + interval '24 hours' else null end;
  end if;
  return new;
end $$;
create or replace trigger download_requests_guard before insert or update on download_requests
  for each row execute function download_requests_guard();
-- fungsi trigger tidak perlu dipanggil langsung lewat API
revoke execute on function download_requests_guard() from public, anon, authenticated;

alter table download_requests enable row level security;
create policy "lihat permintaan unduhan" on download_requests for select using (requested_by = auth.uid() or is_owner());
create policy "staf ajukan unduhan" on download_requests for insert with check (is_staff() and requested_by = auth.uid());
-- owner hanya memutus permintaan yang masih menunggu; status 'terpakai' hanya diisi fungsi server
create policy "owner putuskan unduhan" on download_requests for update
  using (is_owner() and status = 'menunggu') with check (is_owner() and status in ('disetujui','ditolak'));

-- ============ PEMBAYARAN TOP-UP (MIDTRANS) ============
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  matter_id uuid references matters(id) on delete set null,
  amount numeric(18,2) not null check (amount >= 10000),
  status text not null default 'pending',       -- transaction_status dari Midtrans
  payment_type text,
  payer_name text,
  payer_email text,
  note text,
  redirect_url text,
  created_by uuid references auth.users(id),
  paid_at timestamptz,
  raw jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists payments_m on payments(matter_id, created_at desc);

-- Hanya dibaca staf; pembuatan dan perubahan status hanya lewat fungsi server.
alter table payments enable row level security;
create policy "staf lihat pembayaran" on payments for select using (is_staff());

-- Satu pembayaran hanya bisa tercatat sekali di buku dana (mencegah notifikasi ganda).
alter table matter_funds add column if not exists payment_order_id text unique;
