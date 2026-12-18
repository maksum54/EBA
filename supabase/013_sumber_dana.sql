-- EBA Finance — Update 013: sumber dana proyek (RM = bayar pasti, BLU = bayar lama)
alter table proyek add column if not exists sumber_dana text not null default 'RM'
  check (sumber_dana in ('RM', 'BLU'));

-- Semua proyek = RM, kecuali tagihan BLU yang belum dibayar
update proyek set sumber_dana = 'RM';
update proyek set sumber_dana = 'BLU'
  where kode_eba in ('EBA-2026-040', 'EBA-2026-041', 'EBA-2026-037', 'EBA-2026-013', 'EBA-2026-031');

select kode_eba, nama, sumber_dana from proyek where sumber_dana = 'BLU' order by kode_eba;
