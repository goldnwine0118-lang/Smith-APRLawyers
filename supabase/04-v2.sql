-- Smith 2.0: pengetatan keamanan dan performa. Jalankan setelah 03-unduhan-pembayaran.sql.
-- Tidak menghapus apa pun (tanpa DROP) dan aman dijalankan ulang.

-- Pesan: pengguna hanya boleh menulis pesan berperan 'user'. Jawaban Smith ('assistant')
-- hanya ditulis fungsi server (service role), sehingga tidak bisa dipalsukan dari browser.
alter policy "pesan percakapan sendiri" on messages
  using (exists (select 1 from conversations c where c.id = conversation_id and c.user_id = (select auth.uid())))
  with check (role = 'user' and exists (select 1 from conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));

-- Percakapan: klien hanya boleh membuat percakapan mode klien tanpa tautan ke perkara.
alter policy "percakapan sendiri" on conversations
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and (is_staff() or (audience = 'client' and matter_id is null)));

alter policy "profil sendiri" on profiles using (id = (select auth.uid()) or is_staff());

-- Fungsi: search_path tetap (saran keamanan Supabase)
alter function immutable_join(text[]) set search_path = public;
alter function search_knowledge(text, int) set search_path = public;
alter function search_drafts(text, int) set search_path = public;
alter function is_staff() set search_path = public;
alter function is_owner() set search_path = public;
alter function handle_new_user() set search_path = public;

-- Fungsi SECURITY DEFINER tidak perlu bisa dipanggil tanpa login.
-- is_staff/is_owner tetap untuk 'authenticated' karena dipakai kebijakan RLS.
revoke execute on function handle_new_user() from public, anon, authenticated;
revoke execute on function is_staff() from public, anon;
revoke execute on function is_owner() from public, anon;
grant execute on function is_staff() to authenticated, service_role;
grant execute on function is_owner() to authenticated, service_role;

-- Indeks: foreign key, Beranda/agenda, daftar percakapan
create index if not exists conversations_user on conversations(user_id, updated_at desc);
create index if not exists conversations_matter on conversations(matter_id);
create index if not exists matter_files_m on matter_files(matter_id);
create index if not exists matter_outputs_m on matter_outputs(matter_id);
create index if not exists drafts_created_by on drafts(created_by);
create index if not exists matters_created_by on matters(created_by);
create index if not exists matters_next_event on matters(next_event_date);
create index if not exists matter_progress_recent on matter_progress(created_at desc);
create index if not exists payments_status on payments(status);
