-- Smith 2.0: pengetatan keamanan percakapan dan indeks untuk Beranda/agenda.
-- Jalankan setelah 03-unduhan-pembayaran.sql. Aman dijalankan ulang.

-- Pesan: pengguna hanya boleh menulis pesan berperan 'user'. Jawaban Smith ('assistant')
-- hanya ditulis fungsi server (service role), sehingga tidak bisa dipalsukan dari browser.
drop policy if exists "pesan percakapan sendiri" on messages;
drop policy if exists "baca pesan sendiri" on messages;
drop policy if exists "tulis pesan sendiri" on messages;
drop policy if exists "hapus pesan sendiri" on messages;
create policy "baca pesan sendiri" on messages for select
  using (exists (select 1 from conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy "tulis pesan sendiri" on messages for insert
  with check (role = 'user' and exists (select 1 from conversations c where c.id = conversation_id and c.user_id = auth.uid()));
create policy "hapus pesan sendiri" on messages for delete
  using (exists (select 1 from conversations c where c.id = conversation_id and c.user_id = auth.uid()));

-- Percakapan: klien hanya boleh membuat percakapan mode klien tanpa tautan ke perkara.
drop policy if exists "percakapan sendiri" on conversations;
create policy "percakapan sendiri" on conversations for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (is_staff() or (audience = 'client' and matter_id is null)));

-- Beranda: agenda sidang dan progres terbaru
create index if not exists matters_next_event on matters(next_event_date);
create index if not exists matter_progress_recent on matter_progress(created_at desc);
create index if not exists payments_status on payments(status);
