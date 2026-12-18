-- EBA Finance — Update 015: termin proyek PT Ardana masuk ke Bank DKI (akun 1110), bukan Bank Mandiri
insert into akun (kode, nama, tipe) values ('1110', 'Bank DKI (Ardana)', 'aset')
  on conflict (kode) do update set nama = excluded.nama;

create or replace function jurnal_termin() returns trigger language plpgsql as $$
declare bank text;
begin
  if tg_op = 'DELETE' then perform hapus_jurnal('termin', old.id); return old; end if;
  select case when p.penyedia = 'ARDANA' then '1110' else '1100' end into bank from proyek p where p.id = new.proyek_id;
  if new.status = 'diterima' then
    perform tulis_jurnal('termin', new.id, coalesce(new.tgl_terima, current_date),
      'Penerimaan '||new.nama, new.proyek_id, jsonb_build_array(
        jsonb_build_object('akun', coalesce(bank, '1100'), 'd', new.nilai_dpp - new.pph),
        jsonb_build_object('akun','5900','d',new.pph),
        jsonb_build_object('akun','4100','k',new.nilai_dpp)));
  else
    perform hapus_jurnal('termin', new.id);
  end if;
  return new;
end $$;

-- Tulis ulang jurnal termin lama milik proyek Ardana (supaya pindah ke Bank DKI)
update termin set status = status where proyek_id in (select id from proyek where penyedia = 'ARDANA');

-- Cek saldo kedua bank
select a.kode, a.nama, sum(b.debit - b.kredit) as saldo
from jurnal_baris b join akun a on a.kode = b.akun_kode
where a.kode in ('1100', '1110') group by a.kode, a.nama order by a.kode;
