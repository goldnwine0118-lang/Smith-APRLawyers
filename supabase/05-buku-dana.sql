-- Smith 2.0: buku dana lebih tertib. Jalankan setelah 04-v2.sql. Aman dijalankan ulang.
--  1) Hanya owner yang boleh mengubah/menghapus catatan dana; staf boleh membaca dan menambah.
--  2) Smith tidak lagi menulis langsung ke buku dana: ia hanya mengusulkan (fund_proposals),
--     staf menyetujui/menolak lewat tab Dana. Saldo baru berubah setelah disetujui.

-- ============ KEBIJAKAN BUKU DANA ============
drop policy if exists "staf dana" on matter_funds;
drop policy if exists "staf baca dana" on matter_funds;
drop policy if exists "staf tambah dana" on matter_funds;
drop policy if exists "owner ubah dana" on matter_funds;
drop policy if exists "owner hapus dana" on matter_funds;
create policy "staf baca dana" on matter_funds for select using (is_staff());
-- payment_order_id hanya diisi server (notifikasi Midtrans); staf tidak boleh memalsukannya
create policy "staf tambah dana" on matter_funds for insert with check (is_staff() and payment_order_id is null);
create policy "owner ubah dana" on matter_funds for update using (is_owner()) with check (is_owner());
create policy "owner hapus dana" on matter_funds for delete using (is_owner());

-- ============ USULAN CATATAN DANA DARI SMITH ============
create table if not exists fund_proposals (
  id uuid primary key default gen_random_uuid(),
  matter_id uuid not null references matters(id) on delete cascade,
  entry_type text not null check (entry_type in ('titipan','pemakaian')),
  entry_date date not null default current_date,
  amount numeric(18,2) not null check (amount > 0),
  category text,
  description text,
  status text not null default 'menunggu' check (status in ('menunggu','disetujui','ditolak')),
  proposed_by text default 'smith',
  decided_by uuid references auth.users(id),
  decided_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists fund_proposals_m on fund_proposals(matter_id, status, created_at desc);
create index if not exists fund_proposals_decided_by on fund_proposals(decided_by);

alter table fund_proposals enable row level security;
-- Staf hanya membaca. Pembuatan: fungsi server (service role). Keputusan: fungsi di bawah.
drop policy if exists "staf lihat usulan dana" on fund_proposals;
create policy "staf lihat usulan dana" on fund_proposals for select using (is_staff());

create or replace function decide_fund_proposal(p_id uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare p fund_proposals; who text;
begin
  if not is_staff() then raise exception 'Tidak berwenang'; end if;
  select * into p from fund_proposals where id = p_id and status = 'menunggu' for update;
  if not found then raise exception 'Usulan tidak ditemukan atau sudah diputuskan'; end if;
  select coalesce(full_name, 'staf') into who from profiles where id = auth.uid();
  if p_approve then
    insert into matter_funds (matter_id, entry_type, entry_date, amount, category, description, created_by)
    values (p.matter_id, p.entry_type, coalesce(p.entry_date, current_date), p.amount, p.category, p.description, 'smith · disetujui ' || who);
  end if;
  update fund_proposals set status = case when p_approve then 'disetujui' else 'ditolak' end,
    decided_by = auth.uid(), decided_at = now() where id = p.id;
end $$;
revoke execute on function decide_fund_proposal(uuid, boolean) from public, anon;
grant execute on function decide_fund_proposal(uuid, boolean) to authenticated, service_role;
