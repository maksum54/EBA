-- EBA Finance — Update 014: kolom penyedia proyek (PT EBA / PT Ardana)
alter table proyek add column if not exists penyedia text not null default 'EBA'
  check (penyedia in ('EBA', 'ARDANA'));

-- Pindahkan penanda lama "ARDANA" di catatan ke kolom baru
update proyek set penyedia = 'ARDANA' where upper(coalesce(catatan, '')) like '%ARDANA%';

select penyedia, count(*) as jumlah from proyek group by penyedia;
