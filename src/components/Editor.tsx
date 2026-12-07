'use client'
import { uploadFile, uploadErrorMessage } from '@/lib/upload'
import { useEffect, useState } from 'react'
import Modal from '@/components/Modal'
export type Col = { key: string; label: string; type?: 'text' | 'number' | 'textarea' | 'date' | 'bool' | 'image' | 'audio' | 'color' | 'select'; options?: string[]; readonly?: boolean }

export default function Editor({ table, cols, single, noAdd, csv }: { table: string; cols: Col[]; single?: boolean; noAdd?: boolean; csv?: boolean }) {
  const [rows, setRows] = useState<any[]>([])
  const [q, setQ] = useState('')
  const [modal, setModal] = useState<{ type?: 'delete' | 'save'; row?: any }>()
  const [loading, setLoading] = useState(false)

  const load = async () => {
    const response = await fetch(`/api/admin/crud?table=${encodeURIComponent(table)}`)
    if (!response.ok) return
    const body = await response.json()
    setRows(body.rows?.map((r: any) => {
      const normalized = { ...r }
      cols.filter(c => c.type === 'date').forEach(c => {
        if (normalized[c.key]) {
          if (typeof normalized[c.key] === 'string') {
            normalized[c.key] = normalized[c.key].match(/^\d{4}-\d{2}-\d{2}/)?.[0] || ''
          } else {
            const date = new Date(normalized[c.key])
            normalized[c.key] = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
          }
        }
      })
      return normalized
    }) || [])
  }

  useEffect(() => { load() }, [table])
  const upd = (i: number, k: string, v: any) => setRows(r => r.map((x, j) => j === i ? { ...x, [k]: v } : x))

  async function save(r: any) {
    setLoading(true)
    const id = r.id
    // Only send fields this editor shows and can change; joined/derived values stay out.
    const rest: any = {}
    cols.filter(c => !c.readonly && c.key in r).forEach(c => { rest[c.key] = r[c.key] === '' ? null : r[c.key] })

    const response = await fetch('/api/admin/crud', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table, id, data: rest }),
    })
    const body = await response.json()
    setLoading(false)
    if (!response.ok) {
      setModal({ type: 'save', row: { title: 'Could not save', message: body.error || 'Please check the date and try again.' } })
      return
    }
    setModal({ type: 'save', row: { title: 'Changes saved', message: 'Your update is now available on the wedding website.' } })
    setTimeout(() => { setModal(undefined); load() }, 700)
  }

  async function del(r: any) {
    setModal({ type: 'delete', row: r })
  }

  async function confirmDelete() {
    const r = modal?.row
    if (!r?.id) { setModal(undefined); return }
    setLoading(true)
    const response = await fetch('/api/admin/crud', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table, id: r.id }) })
    const body = await response.json()
    setLoading(false)
    if (!response.ok) {
      setModal({ type: 'save', row: { title: 'Could not delete', message: body.error || 'Please try again.' } })
      return
    }
    setModal({ type: 'save', row: { title: 'Deleted', message: 'The record has been removed.' } })
    setTimeout(() => { setModal(undefined); load() }, 700)
  }

  async function upload(i: number, key: string, file?: File) {
    if (!file) return
    setLoading(true)
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 180000)
    try {
      const url = await uploadFile(file, controller.signal)
      upd(i, key, url)
      await save({ ...rows[i], [key]: url })
    } catch (error: any) {
      setModal({ type: 'save', row: { title: 'Upload failed', message: uploadErrorMessage(error) } })
    } finally {
      clearTimeout(timeout)
      setLoading(false)
    }
  }
  function exportCsv() {
    const keys = ['created_at', ...cols.map(c => c.key)]
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const blob = new Blob([[keys.join(','), ...rows.map(r => keys.map(k => esc(r[k])).join(','))].join('\n')], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${table}.csv`; a.click()
  }
  const shown = rows.filter(r => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <div className="flex gap-3 mb-5 flex-wrap items-center">
        {!single && <input className="inp !w-auto min-w-[220px]" placeholder="Search" value={q} onChange={e => setQ(e.target.value)} />}
        {!single && !noAdd && <button className="btn" onClick={() => setRows([{ position: rows.length + 1 }, ...rows])}>＋ Add new</button>}
        {csv && <button className="btn !bg-paper !text-primary !border !border-primary/20" onClick={exportCsv}>Export CSV</button>}
        <span className="ml-auto text-[10px] uppercase tracking-[0.16em] text-muted-light">{rows.length} records</span>
      </div>
      <div className="space-y-5">
        {shown.map((r, i) => (
          <div key={r.id ?? 'new' + i} className="bg-paper p-5 md:p-6 rounded-[3px] border border-primary/10 shadow-[0_10px_30px_rgb(var(--c-primary)/.04)] grid md:grid-cols-2 gap-4">
            {cols.map(c => (
              <Field key={c.key} as={c.type === 'image' || c.type === 'audio' ? 'div' : 'label'} className={`text-sm ${c.type === 'textarea' || c.type === 'image' || c.type === 'audio' ? 'md:col-span-2' : ''}`}>{c.label}
                {c.type === 'textarea' ? <textarea className="inp mt-1" rows={3} value={r[c.key] ?? ''} onChange={e => upd(i, c.key, e.target.value)} />
                  : c.type === 'bool' ? <input type="checkbox" className="ml-2" checked={!!r[c.key]} disabled={c.readonly} onChange={e => upd(i, c.key, e.target.checked)} />
                  : c.type === 'select' ? <select className="inp mt-1" value={r[c.key] ?? ''} onChange={e => upd(i, c.key, e.target.value)}>{c.options!.map(o => <option key={o}>{o}</option>)}</select>
                  : c.type === 'image' ? <div className="mt-2 flex flex-wrap items-center gap-4">{r[c.key] && <div className="relative w-fit"><img src={r[c.key]} className="h-24 rounded-md object-cover border border-primary/10" alt="" /><button type="button" className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-red-700 text-white text-xs shadow" onClick={() => save({ ...r, [c.key]: null })} aria-label="Remove image">×</button></div>}<label className="inline-flex items-center min-h-10 px-4 rounded-full border border-primary/15 bg-paper text-xs text-primary cursor-pointer hover:border-primary/40 transition-colors">{r[c.key] ? 'Change photo' : 'Upload photo'}<input type="file" accept="image/*" className="hidden" onChange={e => { upload(i, c.key, e.target.files?.[0]); e.target.value = '' }} /></label></div>
                  : c.type === 'audio' ? <div className="mt-2 rounded-[4px] border border-primary/10 bg-paper p-4 space-y-4">{r[c.key] ? <><div className="flex items-center gap-3 text-primary"><span className="w-9 h-9 shrink-0 rounded-full bg-primary/10 flex items-center justify-center" aria-hidden="true">♪</span><span className="text-sm truncate">{decodeURIComponent(String(r[c.key]).split('/').pop() || 'Wedding music')}</span></div><audio controls preload="metadata" className="w-full" src={r[c.key]} /></> : <p className="text-sm text-muted">No music yet. Upload an MP3 and it plays on the website, with a button for guests to pause it.</p>}<div className="flex flex-wrap gap-3"><label className="inline-flex items-center min-h-10 px-4 rounded-full border border-primary/15 bg-paper text-xs text-primary cursor-pointer hover:border-primary/40 transition-colors">{r[c.key] ? 'Replace music' : 'Upload music'}<input type="file" accept="audio/*,.mp3,.m4a" className="hidden" onChange={e => { upload(i, c.key, e.target.files?.[0]); e.target.value = '' }} /></label>{r[c.key] && <button type="button" className="inline-flex items-center min-h-10 px-4 rounded-full border border-red-700/20 text-xs text-red-700 hover:bg-red-700 hover:text-white transition-colors" onClick={() => { if (confirm('Remove the music from the website?')) save({ ...r, [c.key]: null }) }}>Remove music</button>}</div></div>
                  : c.type === 'color' ? <input className="inp mt-1 h-14 cursor-pointer p-1" type="color" value={/^#[0-9a-f]{6}$/i.test(r[c.key] || '') ? r[c.key] : '#000000'} onChange={e => upd(i, c.key, e.target.value)} />
                  : c.type === 'date' ? <input className="inp mt-2 h-14 cursor-pointer text-primary [color-scheme:light]" type="date" value={r[c.key] ?? ''} onChange={e => upd(i, c.key, e.target.value)} />
                  : <input className="inp mt-1" type={c.type === 'number' ? 'number' : 'text'} readOnly={c.readonly} value={r[c.key] ?? ''} onChange={e => upd(i, c.key, c.type === 'number' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value)} />}
              </Field>))}
            <div className="md:col-span-2 flex items-center gap-3"><button className="btn" onClick={() => save(r)}>Save</button>{!single && <button className="ml-auto min-h-9 rounded-full px-4 text-xs font-medium border border-red-700/20 text-red-700 hover:bg-red-700 hover:text-white transition-colors" onClick={() => del(r)}>Delete</button>}</div>
          </div>))}
        {!shown.length && <p className="text-taupe">Nothing here yet.</p>}
      </div>
      {modal?.type === 'delete' && <Modal open title="Remove this record?" message="This action cannot be undone." confirmLabel="Delete" danger onConfirm={confirmDelete} onClose={() => setModal(undefined)} />}
      {modal?.type === 'save' && <Modal open title={modal.row?.title || 'Saved'} message={modal.row?.message || 'Your changes are now available on the wedding website.'} confirmLabel="Done" onClose={() => setModal(undefined)} />}
      {loading && <div className="fixed inset-0 z-[90] bg-primary-deep/20 backdrop-blur-[2px] flex items-center justify-center"><div className="w-10 h-10 rounded-full border-2 border-primary/20 border-t-primary animate-spin" /></div>}
    </div>)
}

// Upload fields hold several buttons, so they must not sit inside a <label>
// (a click anywhere in a label activates its first control, e.g. "Remove").
function Field({ as, children, className }: { as: 'div' | 'label'; children: React.ReactNode; className: string }) {
  return as === 'div' ? <div className={className}>{children}</div> : <label className={className}>{children}</label>
}
