// Pilihan dropdown status (nilai disimpan di DB, label ditampilkan).
export type Opt = { v: string; id: string; en: string }

export const STATUS_PROYEK: Opt[] = [
  { v: 'tender', id: 'Tender', en: 'Tender' },
  { v: 'berjalan', id: 'Berjalan', en: 'Running' },
  { v: 'selesai', id: 'Selesai', en: 'Completed' },
  { v: 'batal', id: 'Batal / Kalah', en: 'Cancelled / Lost' },
]
export const SUMBER_DANA: Opt[] = [
  { v: 'RM', id: 'RM (bayar pasti)', en: 'RM (sure payment)' },
  { v: 'BLU', id: 'BLU (bayar lama)', en: 'BLU (slow payment)' },
]
export const PENYEDIA: Opt[] = [
  { v: 'EBA', id: 'PT EBA', en: 'PT EBA' },
  { v: 'ARDANA', id: 'PT Ardana', en: 'PT Ardana' },
]
export const STATUS_TERMIN: Opt[] = [
  { v: 'rencana', id: 'Rencana', en: 'Planned' },
  { v: 'ditagih', id: 'Sudah Ditagih', en: 'Billed' },
  { v: 'diterima', id: 'Diterima', en: 'Received' },
]
export const STATUS_BAYAR: Opt[] = [
  { v: 'lunas', id: 'Lunas', en: 'Paid' },
  { v: 'utang', id: 'Utang', en: 'Payable' },
]
export const KATEGORI_BELI: Opt[] = [
  { v: 'Material', id: 'Material', en: 'Materials' },
  { v: 'Sewa Alat', id: 'Sewa Alat', en: 'Equipment Rental' },
  { v: 'Subkon', id: 'Subkon', en: 'Subcontractor' },
  { v: 'Transport', id: 'Transport / Ongkir', en: 'Transport / Delivery' },
  { v: 'Alat Habis Pakai', id: 'Alat Habis Pakai', en: 'Consumables' },
]
export const STATUS_KASBON: Opt[] = [
  { v: 'terbuka', id: 'Terbuka', en: 'Open' },
  { v: 'selesai', id: 'Selesai', en: 'Settled' },
]
export const TIPE_GAJI: Opt[] = [
  { v: 'mingguan', id: 'Mingguan', en: 'Weekly' },
  { v: 'bulanan', id: 'Bulanan', en: 'Monthly' },
]
