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
