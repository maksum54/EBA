import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { semua } from '../lib/semua'
import { rp, today } from '../lib/format'
import { useT } from '../lib/i18n'

type P = { id: number; kode_eba: string | null; nama: string; nilai_kontrak: number; tgl_mulai: string | null; tgl_selesai: string | null; sumber_dana?: string | null; penyedia?: string | null; catatan: string | null }
type Tm = { proyek_id: number; nilai_dpp: number; status: string }
type Item = P & { sisa: number; umur: number; dana: string }

// Umur piutang: proyek yang belum lunas, dikelompokkan menurut lama belum dibayar
// (dihitung dari tanggal selesai/BAST, kalau kosong dari tanggal mulai).
const KEL = [
  { k: '0-30', min: 0, max: 30, warna: 'bg-emerald-500' },
  { k: '31-60', min: 31, max: 60, warna: 'bg-yellow-500' },
  { k: '61-90', min: 61, max: 90, warna: 'bg-orange-500' },
  { k: '>90', min: 91, max: Infinity, warna: 'bg-red-600' },
]

export default function UmurPiutang() {
  const { lang } = useT()
  const id = lang === 'id'
  const [data, setData] = useState<Item[] | null>(null)
  const [dana, setDana] = useState<'' | 'RM' | 'BLU'>('')

  useEffect(() => {
    Promise.all([
      supabase.from('proyek').select('*').in('status', ['berjalan', 'selesai']),
      semua(() => supabase.from('termin').select('proyek_id,nilai_dpp,status').order('id')),
    ]).then(([a, b]) => {
      const tm = (b.data as Tm[]) || []
      const now = new Date(today()).getTime()
      const hasil = ((a.data as P[]) || []).map((p) => {
        const dpp = tm.filter((t) => t.proyek_id === p.id && t.status === 'diterima').reduce((s, t) => s + Number(t.nilai_dpp), 0)
        const sisa = Math.max(0, Math.round(Number(p.nilai_kontrak) / 1.11) - Math.round(dpp))
        const acuan = p.tgl_selesai || p.tgl_mulai
        const umur = acuan ? Math.max(0, Math.floor((now - new Date(acuan).getTime()) / 864e5)) : 0
        return { ...p, sisa, umur, dana: p.sumber_dana || 'RM' }
      }).filter((x) => x.sisa > 0).sort((x, y) => y.umur - x.umur)
      setData(hasil)
    })
  }, [])

  if (!data) return null
  const tampil = data.filter((x) => !dana || x.dana === dana)
  const total = tampil.reduce((s, x) => s + x.sisa, 0)
  const tombol = (on: boolean) => `rounded-full border px-3 py-0.5 text-xs ${on ? 'border-eba-600 bg-eba-600 text-white' : 'border-gray-300 text-gray-600 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800'}`

  return (
    <div className="card no-print">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="mr-auto font-semibold">⏳ {id ? 'Umur Piutang' : 'Receivables Aging'} <span className="text-sm font-normal text-gray-500">· {rp(total)}</span></div>
        {(['', 'RM', 'BLU'] as const).map((k) => (
          <button key={k} className={tombol(dana === k)} onClick={() => setDana(k)}>
            {k || (id ? 'Semua' : 'All')} <span className="opacity-70">{k ? data.filter((x) => x.dana === k).length : data.length}</span>
          </button>
        ))}
      </div>
      {tampil.length === 0 ? <p className="text-sm text-gray-500">{id ? 'Tidak ada piutang. 🎉' : 'No receivables. 🎉'}</p> : <>
        <div className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {KEL.map((g) => {
            const it = tampil.filter((x) => x.umur >= g.min && x.umur <= g.max)
            const v = it.reduce((s, x) => s + x.sisa, 0)
            return (
              <div key={g.k} className="rounded-lg border border-gray-200 p-2 dark:border-gray-700">
                <div className="flex items-center gap-1.5 text-xs text-gray-500"><span className={`h-2 w-2 rounded-full ${g.warna}`} />{g.k} {id ? 'hari' : 'days'} · {it.length}</div>
                <div className="font-semibold tabular-nums">{rp(v)}</div>
                <div className="mt-1 h-1.5 rounded bg-gray-100 dark:bg-gray-800"><div className={`h-1.5 rounded ${g.warna}`} style={{ width: `${total ? (v / total) * 100 : 0}%` }} /></div>
              </div>
            )
          })}
        </div>
        <div className="divide-y divide-gray-100 text-sm dark:divide-gray-800">
          {tampil.map((x) => (
            <div key={x.id} className="flex items-center gap-2 py-1.5">
              <span className={`h-2 w-2 shrink-0 rounded-full ${KEL.find((g) => x.umur >= g.min && x.umur <= g.max)!.warna}`} />
              <Link to={`/proyek/${x.id}`} className="shrink-0 font-medium text-eba-600 hover:underline">{x.kode_eba || '#' + x.id}</Link>
              <span className={`shrink-0 rounded px-1.5 text-[10px] font-semibold ${x.dana === 'BLU' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'}`}>{x.dana}</span>
              {(x.penyedia === 'ARDANA' || (x.catatan || '').toUpperCase().includes('ARDANA')) && <span className="shrink-0 rounded bg-gray-100 px-1.5 text-[10px] text-gray-600 dark:bg-gray-800 dark:text-gray-400">ARDANA</span>}
              <span className="min-w-0 flex-1 truncate text-gray-500">{x.nama}</span>
              <span className="shrink-0 text-xs text-gray-500">{x.umur} {id ? 'hari' : 'd'}</span>
              <span className="w-28 shrink-0 text-right font-semibold tabular-nums">{rp(x.sisa)}</span>
            </div>
          ))}
        </div>
      </>}
    </div>
  )
}
