-- Ganti nama asisten: Smith -> Max. Jalankan setelah 04-v2.sql (aman dijalankan ulang).
-- Hanya menyentuh catatan bawaan (seed) tentang karakter kerja asisten; memori lain tidak diubah.
update knowledge
   set content = replace(content, 'Smith', 'Max')
 where created_by = 'seed'
   and category = 'preferensi_atasan'
   and content like '%Smith%';

update firm_profile
   set persona = replace(persona, 'Smith', 'Max')
 where persona like '%Smith%';
