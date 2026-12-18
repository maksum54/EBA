import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { semua, urutBB } from '../lib/semua'
import { rp, tgl, today } from '../lib/format'
import { cetak } from '../lib/cetak'
import Kop from '../components/Kop'

// Laporan Tutup Tahun: ringkasan satu tahun per PT, piutang, proyek terbesar, posisi kas.
type P = { id: number; kode_eba: string | null; nama: string; nilai_kontrak: number; status: string; tgl_mulai: string | null; tgl_selesai: string | null; penyedia?: string | null; sumber_dana?: string | null; catatan: string | null }
type Tm = { proyek_id: number; nilai_dpp: number; nilai_bersih: number; status: string; tgl_terima: string | null }
type BB = { proyek_id: number | null; tanggal: string; akun_kode: string; tipe: string; debit: number; kredit: number }
type PT = 'EBA' | 'ARDANA'

const ptOf = (p: P): PT => (p.penyedia ? p.penyedia === 'ARDANA' : (p.catatan || '').toUpperCase().includes('ARDANA')) ? 'ARDANA' : 'EBA'
const NAMA_PT: Record<PT, string> = { EBA: 'PT EBA', ARDANA: 'PT Ardana' }

export default function TutupTahun() {
  const thIni = Number(today().slice(0, 4))
  const [th, setTh] = useState(thIni)
  const [d, setD] = useState<{ p: P[]; tm: Tm[]; bb: BB[] } | null>(null)

  useEffect(() => {
    setD(null)
    const akhir = `${th}-12-31`
    Promise.all([
      supabase.from('proyek').select('*'),
      semua(() => supabase.from('termin').select('proyek_id,nilai_dpp,nilai_bersih,status,tgl_terima').order('id')),
      semua(() => urutBB(supabase.from('v_buku_besar').select('proyek_id,tanggal,akun_kode,tipe,debit,kredit').lte('tanggal', akhir))),
    ]).then(([a, b, c]) => setD({ p: (a.data as P[]) || [], tm: (b.data as Tm[]) || [], bb: (c.data as BB[]) || [] }))
  }, [th])

  if (!d) return <div className="card text-sm text-gray-500">Memuat laporan {th}…</div>

  const awal = `${th}-01-01`, akhir = `${th}-12-31`
  // Proyek tahun ini = proyek berjalan/selesai yang dimulai tahun ini atau yang punya penerimaan tahun ini
  const terimaTh = d.tm.filter((t) => t.status === 'diterima' && (t.tgl_terima || '') >= awal && (t.tgl_terima || '') <= akhir)
  const proyek = d.p.filter((p) => ['berjalan', 'selesai'].includes(p.status) &&
    (((p.tgl_mulai || '').slice(0, 4) === String(th)) || terimaTh.some((t) => t.proyek_id === p.id) || (!p.tgl_mulai && th === thIni)))
  const baris = proyek.map((p) => {
    const tm = d.tm.filter((t) => t.proyek_id === p.id && t.status === 'diterima')
    const dpp = Math.round(Number(p.nilai_kontrak) / 1.11)
    const dppTerima = tm.reduce((s, t) => s + Number(t.nilai_dpp), 0)
    const masuk = tm.reduce((s, t) => s + Number(t.nilai_bersih), 0)
    const sisa = Math.max(0, dpp - Math.round(dppTerima))
    const acuan = p.tgl_selesai || p.tgl_mulai
    const umur = acuan ? Math.max(0, Math.floor((new Date(today()).getTime() - new Date(acuan).getTime()) / 864e5)) : 0
    return { ...p, pt: ptOf(p), kontrak: Number(p.nilai_kontrak), dpp, masuk, sisa, umur, dana: p.sumber_dana || 'RM' }
  })
  const ptMap = new Map(d.p.map((p) => [p.id, ptOf(p)]))
  const bbTh = d.bb.filter((r) => r.tanggal >= awal)
  const lr = (k: PT | '') => {
    const r = bbTh.filter((x) => ((x.proyek_id && ptMap.get(x.proyek_id)) || '') === k)
    const pd = r.filter((x) => x.tipe === 'pendapatan').reduce((s, x) => s + Number(x.kredit) - Number(x.debit), 0)
    const bb = r.filter((x) => x.tipe === 'beban').reduce((s, x) => s + Number(x.debit) - Number(x.kredit), 0)
    return { pd, bb, laba: pd - bb }
  }
  const ringkas = (['EBA', 'ARDANA'] as PT[]).map((k) => {
    const x = baris.filter((b) => b.pt === k)
    return { k, n: x.length, lunas: x.filter((b) => b.sisa === 0).length, kontrak: x.reduce((s, b) => s + b.kontrak, 0),
      dpp: x.reduce((s, b) => s + b.dpp, 0), masuk: x.reduce((s, b) => s + b.masuk, 0), sisa: x.reduce((s, b) => s + b.sisa, 0), ...lr(k) }
  })
  const kantor = lr('')
  const tot = (f: keyof (typeof ringkas)[number]) => ringkas.reduce((s, x) => s + Number(x[f]), 0)
  const piutang = baris.filter((b) => b.sisa > 0).sort((a, b) => b.umur - a.umur)
  const terbesar = [...baris].sort((a, b) => b.kontrak - a.kontrak).slice(0, 5)
  const saldo = (f: (r: BB) => boolean, kredit = false) => d.bb.filter(f).reduce((s, r) => s + (kredit ? Number(r.kredit) - Number(r.debit) : Number(r.debit) - Number(r.kredit)), 0)
  const kas = saldo((r) => r.akun_kode === '1100')
  const dki = saldo((r) => r.akun_kode === '1110')
  const utang = saldo((r) => r.tipe === 'kewajiban', true)
  const labaBersih = tot('laba') + kantor.laba

  const th_ = 'th whitespace-nowrap', num = 'td whitespace-nowrap text-right tabular-nums'
  const Judul = ({ c }: { c: string }) => <h2 className="mb-2 mt-1 text-base font-bold">{c}</h2>

  return (
    <div className="cetak-rapat space-y-4">
      <Kop judul={`Laporan Tutup Tahun ${th}`} sub={`PT EBA Karya Mandiri & PT Ardana · per ${tgl(th === thIni ? today() : akhir)}`} />
      <div className="no-print flex flex-wrap items-center gap-2">
        <h1 className="mr-auto text-xl font-bold">Laporan Tutup Tahun</h1>
        <select className="input w-auto" value={th} onChange={(e) => setTh(Number(e.target.value))}>
          {[thIni, thIni - 1, thIni - 2].map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <button className="btn-primary" onClick={() => cetak(`Laporan Tutup Tahun ${th}`)}><Printer className="h-4 w-4" /> Cetak / PDF</button>
      </div>

      {/* Ringkasan utama */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[['Pendapatan (DPP)', tot('pd')], ['Laba bersih', labaBersih], ['Piutang belum dibayar', tot('sisa')], ['Saldo Mandiri (sistem)', kas]].map(([l, v]) => (
          <div key={l as string} className="card py-3"><div className="text-xs text-gray-500">{l}</div><div className="text-lg font-bold tabular-nums">{rp(v as number)}</div></div>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <Judul c="1. Ringkasan per PT" />
        <table className="min-w-full text-sm">
          <thead><tr className="bg-gray-50 dark:bg-gray-800/50">
            <th className={th_}></th><th className={`${th_} text-right`}>PT EBA</th><th className={`${th_} text-right`}>PT Ardana</th><th className={`${th_} text-right`}>Total</th>
          </tr></thead>
          <tbody>
            {([
              ['Jumlah proyek', 'n', false], ['Sudah lunas', 'lunas', false], ['Nilai kontrak (incl. PPN)', 'kontrak', true], ['Pendapatan DPP (kontrak)', 'dpp', true],
              ['Uang sudah masuk', 'masuk', true], ['Sisa piutang (DPP)', 'sisa', true],
            ] as [string, keyof (typeof ringkas)[number], boolean][]).map(([l, f, uang]) => (
              <tr key={l}><td className="td">{l}</td>
                {ringkas.map((x) => <td key={x.k} className={num}>{uang ? rp(Number(x[f])) : String(x[f])}</td>)}
                <td className={`${num} font-semibold`}>{uang ? rp(tot(f)) : tot(f)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <Judul c={`2. Laba Rugi ${th} (dari jurnal)`} />
        <table className="min-w-full text-sm">
          <thead><tr className="bg-gray-50 dark:bg-gray-800/50">
            <th className={th_}></th><th className={`${th_} text-right`}>Pendapatan</th><th className={`${th_} text-right`}>Beban</th><th className={`${th_} text-right`}>Laba / Rugi</th><th className={`${th_} text-right`}>Margin</th>
          </tr></thead>
          <tbody>
            {[...ringkas.map((x) => ({ l: NAMA_PT[x.k], ...x })), { l: 'Kantor / non-proyek', ...kantor }].map((x) => (
              <tr key={x.l}><td className="td font-medium">{x.l}</td><td className={num}>{rp(x.pd)}</td><td className={num}>{rp(x.bb)}</td>
                <td className={`${num} font-semibold ${x.laba < 0 ? 'text-eba-600' : ''}`}>{rp(x.laba)}</td><td className={num}>{x.pd ? Math.round((x.laba / x.pd) * 100) + '%' : '–'}</td></tr>
            ))}
            <tr className="border-t-2 border-gray-300 font-bold"><td className="td">Laba bersih</td><td className={num}>{rp(tot('pd') + kantor.pd)}</td>
              <td className={num}>{rp(tot('bb') + kantor.bb)}</td><td className={num}>{rp(labaBersih)}</td><td className="td" /></tr>
          </tbody>
        </table>
      </div>

      <div className="card overflow-x-auto">
        <Judul c={`3. Piutang belum dibayar (${piutang.length})`} />
        {piutang.length === 0 ? <p className="text-sm text-gray-500">Semua tagihan sudah dibayar.</p> : (
          <table className="min-w-full text-sm">
            <thead><tr className="bg-gray-50 dark:bg-gray-800/50"><th className={th_}>Proyek</th><th className={th_}>PT</th><th className={th_}>Dana</th><th className={`${th_} text-right`}>Umur</th><th className={`${th_} text-right`}>Sisa (DPP)</th></tr></thead>
            <tbody>
              {piutang.map((x) => (
                <tr key={x.id}><td className="td"><Link to={`/proyek/${x.id}`} className="font-medium text-eba-600 hover:underline">{x.kode_eba}</Link> <span className="text-gray-500">· {x.nama}</span></td>
                  <td className="td whitespace-nowrap">{NAMA_PT[x.pt]}</td><td className="td">{x.dana}</td>
                  <td className={num}>{x.umur} hari</td><td className={`${num} font-semibold`}>{rp(x.sisa)}</td></tr>
              ))}
              <tr className="border-t-2 border-gray-300 font-bold"><td className="td" colSpan={4}>Total · RM {rp(piutang.filter((x) => x.dana === 'RM').reduce((s, x) => s + x.sisa, 0))} · BLU {rp(piutang.filter((x) => x.dana === 'BLU').reduce((s, x) => s + x.sisa, 0))}</td>
                <td className={num}>{rp(tot('sisa'))}</td></tr>
            </tbody>
          </table>
        )}
      </div>

      <div className="card overflow-x-auto">
        <Judul c="4. Lima proyek terbesar" />
        <table className="min-w-full text-sm"><tbody>
          {terbesar.map((x, i) => (
            <tr key={x.id}><td className="td w-6">{i + 1}.</td><td className="td"><span className="font-medium">{x.kode_eba}</span> <span className="text-gray-500">· {x.nama}</span></td>
              <td className="td whitespace-nowrap">{NAMA_PT[x.pt]}</td><td className={`${num} font-semibold`}>{rp(x.kontrak)}</td></tr>
          ))}
        </tbody></table>
      </div>

      <div className="card">
        <Judul c="5. Posisi kas & kewajiban" />
        <table className="min-w-full text-sm"><tbody>
          <tr><td className="td">Saldo Bank Mandiri (sistem) per {tgl(th === thIni ? today() : akhir)}</td><td className={`${num} font-semibold`}>{rp(kas)}</td></tr>
          <tr><td className="td">Saldo Bank DKI (Ardana) per {tgl(th === thIni ? today() : akhir)}</td><td className={`${num} font-semibold`}>{rp(dki)}</td></tr>
          <tr><td className="td">Total kewajiban (utang supplier dll.)</td><td className={num}>{rp(utang)}</td></tr>
        </tbody></table>
        <p className="mt-2 text-xs text-gray-500">Saldo bank dari sistem perlu dicocokkan dengan rekening koran per 31 Desember {th}.</p>
      </div>
    </div>
  )
}
