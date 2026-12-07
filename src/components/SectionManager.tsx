'use client'

import { useEffect, useState } from 'react'
import Modal from '@/components/Modal'
import CustomSectionEditor, { CUSTOM_STARTERS, CustomSection } from '@/components/CustomSectionEditor'

const templates = [
  { key: 'story', title: 'Our Story', icon: '◌', description: 'A personal timeline or your shared story.' },
  { key: 'schedule', title: 'Schedule', icon: '◷', description: 'Ceremony, reception and celebration times.' },
  { key: 'colours', title: 'Colours of the day', icon: '◈', description: 'Dress colours and wedding party guidance.' },
  { key: 'rsvp', title: 'RSVP', icon: '♡', description: 'Attendance form for guests.' },
  { key: 'registry', title: 'Gift Registry', icon: '◇', description: 'Gift items and reservation details.' },
  { key: 'gallery', title: 'Gallery', icon: '▧', description: 'A curated collection of wedding photographs.' },
  { key: 'faq', title: 'Questions', icon: '?', description: 'Answers to common guest questions.' },
]
const tabFor: Record<string, string> = { story: 'Story', schedule: 'Schedule', colours: 'Colours', rsvp: 'RSVPs', registry: 'Registry', gallery: 'Gallery', faq: 'FAQ' }

// Built-in sections (site_sections) and the couple's own (custom_sections) share one ordering.
type Item = { kind: 'builtin' | 'custom'; table: 'site_sections' | 'custom_sections'; id: number; title: string; position: number; enabled: boolean; visibility: 'everyone' | 'invited'; section_key?: string; body?: string; image?: string | null }

const api = (method: string, body: any) => fetch('/api/admin/crud', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
const plainText = (html = '') => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()

export default function SectionManager({ onEdit }: { onEdit: (tab: string) => void }) {
  const [items, setItems] = useState<Item[]>([])
  const [catalogOpen, setCatalogOpen] = useState(false)
  const [removing, setRemoving] = useState<Item | null>(null)
  const [editing, setEditing] = useState<CustomSection | null>(null)
  const [busy, setBusy] = useState(false)

  async function load() {
    const [a, b] = await Promise.all([fetch('/api/admin/crud?table=site_sections'), fetch('/api/admin/crud?table=custom_sections')])
    if (!a.ok || !b.ok) return
    const builtins: Item[] = ((await a.json()).rows || []).map((s: any) => ({ ...s, id: Number(s.id), kind: 'builtin', table: 'site_sections', visibility: s.visibility || 'everyone' }))
    const customs: Item[] = ((await b.json()).rows || []).map((s: any) => ({ ...s, id: Number(s.id), kind: 'custom', table: 'custom_sections', visibility: s.visibility || 'everyone' }))
    setItems([...builtins, ...customs])
  }
  useEffect(() => { load() }, [])

  const active = items.filter(i => i.enabled).sort((a, b) => Number(a.position) - Number(b.position) || (a.kind === 'builtin' ? -1 : 1))
  const inactiveBuiltins = templates.filter(t => !items.find(i => i.kind === 'builtin' && i.section_key === t.key)?.enabled)
  const hiddenCustoms = items.filter(i => i.kind === 'custom' && !i.enabled)
  const nextPosition = active.length + 1

  // Write positions 1..n in the given order (only rows whose position changed).
  async function saveOrder(order: Item[]) {
    setItems(list => list.map(i => { const at = order.findIndex(o => o.table === i.table && o.id === i.id); return at >= 0 ? { ...i, position: at + 1 } : i }))
    await Promise.all(order.map((item, index) => item.position === index + 1 ? null : api('PUT', { table: item.table, id: item.id, data: { position: index + 1 } })))
    await load()
  }

  async function move(item: Item, direction: -1 | 1) {
    const order = [...active]
    const index = order.findIndex(i => i.table === item.table && i.id === item.id)
    const target = index + direction
    if (target < 0 || target >= order.length) return
    ;[order[index], order[target]] = [order[target], order[index]]
    await saveOrder(order)
  }

  async function setVisibility(item: Item, visibility: 'everyone' | 'invited') {
    setItems(list => list.map(i => i.table === item.table && i.id === item.id ? { ...i, visibility } : i))
    await api('PUT', { table: item.table, id: item.id, data: { visibility } })
  }

  async function addBuiltin(template: typeof templates[number]) {
    const row = items.find(i => i.kind === 'builtin' && i.section_key === template.key)
    if (row) await api('PUT', { table: 'site_sections', id: row.id, data: { enabled: true, position: nextPosition } })
    setCatalogOpen(false)
    await load()
  }

  async function restoreCustom(item: Item) {
    await api('PUT', { table: 'custom_sections', id: item.id, data: { enabled: true, position: nextPosition } })
    setCatalogOpen(false)
    await load()
  }

  async function saveCustom(section: CustomSection): Promise<string | null> {
    const data = { title: section.title, body: section.body || '', image: section.image || null, visibility: section.visibility, enabled: true }
    const r = section.id
      ? await api('PUT', { table: 'custom_sections', id: section.id, data })
      : await api('POST', { table: 'custom_sections', data: { ...data, position: nextPosition } })
    if (!r.ok) return (await r.json().catch(() => ({}))).error || 'Could not save. Please try again.'
    setEditing(null)
    await load()
    return null
  }

  async function remove(item: Item) {
    setRemoving(null); setBusy(true)
    if (item.kind === 'builtin') await api('PUT', { table: 'site_sections', id: item.id, data: { enabled: false, position: 0 } })
    else await api('DELETE', { table: 'custom_sections', id: item.id })
    await saveOrder(active.filter(i => !(i.table === item.table && i.id === item.id)))
    setBusy(false)
  }

  const openCustom = (item: Item) => setEditing({ id: item.id, title: item.title, body: item.body || '', image: item.image || null, visibility: item.visibility })

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div className="max-w-2xl"><p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Website structure</p><p className="mt-2 text-sm text-muted">Choose the sections, their order, and who sees each one. <b className="text-ink">Everyone</b> sections are on the public website; <b className="text-ink">Invited</b> sections only appear for guests who open their invitation link.</p></div>
        <button className="btn" onClick={() => setCatalogOpen(true)}>＋ Add section</button>
      </div>

      <div className="space-y-3">
        {active.map((item, index) => {
          const template = item.kind === 'builtin' ? templates.find(t => t.key === item.section_key) : null
          const summary = item.kind === 'custom' ? (plainText(item.body).slice(0, 90) || 'No text yet') : template?.description
          return (
            <div key={`${item.table}-${item.id}`} className="bg-paper border border-primary/10 rounded-[4px] p-4 flex flex-wrap items-center gap-4">
              {item.kind === 'custom' && item.image
                ? <img src={item.image} alt="" className="w-10 h-10 shrink-0 rounded-full object-cover" />
                : <span className="w-10 h-10 shrink-0 rounded-full bg-soft text-primary flex items-center justify-center font-display text-xl">{template?.icon || '✎'}</span>}
              <button className="text-left flex-1 min-w-[160px]" onClick={() => item.kind === 'custom' ? openCustom(item) : onEdit(tabFor[item.section_key!])}>
                <p className="font-display text-xl text-primary">{item.title}{item.kind === 'custom' && <span className="ml-2 align-middle text-[9px] uppercase tracking-[0.14em] text-accent-dark">Your section</span>}</p>
                <p className="text-xs text-muted-light mt-1 line-clamp-1">{summary}</p>
              </button>
              <div className="inline-flex shrink-0 rounded-full border border-primary/15 p-0.5 text-[11px]" role="group" aria-label="Who can see this section">
                {(['everyone', 'invited'] as const).map(v => (
                  <button key={v} type="button" onClick={() => setVisibility(item, v)}
                    className={`px-3 py-1.5 rounded-full transition-colors ${item.visibility === v ? 'bg-primary text-white' : 'text-muted hover:text-primary'}`}>
                    {v === 'everyone' ? 'Everyone' : 'Invited'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                {item.kind === 'custom' && <button title="Edit" onClick={() => openCustom(item)} className="h-9 px-3 rounded-full border border-primary/10 text-xs text-primary">Edit</button>}
                <button title="Move up" disabled={index === 0 || busy} onClick={() => move(item, -1)} className="w-9 h-9 rounded-full border border-primary/10 disabled:opacity-30">↑</button>
                <button title="Move down" disabled={index === active.length - 1 || busy} onClick={() => move(item, 1)} className="w-9 h-9 rounded-full border border-primary/10 disabled:opacity-30">↓</button>
                <button title="Remove section" onClick={() => setRemoving(item)} className="w-9 h-9 rounded-full border border-red-700/20 text-red-700 hover:bg-red-700 hover:text-white">×</button>
              </div>
            </div>
          )
        })}
        {!active.length && <p className="text-center text-sm text-muted py-12">No website sections are active. Add one to begin.</p>}
      </div>

      {catalogOpen && <div className="fixed inset-0 z-[100] bg-primary-deep/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5" onClick={() => setCatalogOpen(false)}>
        <div className="w-full sm:max-w-2xl max-h-[90vh] overflow-y-auto rounded-t-[24px] sm:rounded-[4px] bg-paper p-6 sm:p-8" onClick={e => e.stopPropagation()}>
          <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Section catalogue</p>
          <h3 className="mt-2 font-display text-4xl text-primary">Add to your website</h3>

          <p className="mt-6 text-[10px] uppercase tracking-[0.2em] text-muted">Your own sections</p>
          <div className="grid sm:grid-cols-2 gap-3 mt-3">
            {CUSTOM_STARTERS.map(starter => <button key={starter.label} onClick={() => { setCatalogOpen(false); setEditing({ ...starter.section }) }} className="text-left p-4 rounded-[4px] border border-primary/10 hover:border-primary/40 hover:bg-soft transition-colors"><div className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-soft text-primary flex items-center justify-center font-display text-xl">✎</span><p className="font-display text-xl text-primary">{starter.label}</p></div><p className="mt-3 text-xs leading-5 text-muted">{starter.description}</p></button>)}
            {hiddenCustoms.map(item => <button key={`hidden-${item.id}`} onClick={() => restoreCustom(item)} className="text-left p-4 rounded-[4px] border border-dashed border-primary/20 hover:border-primary/40 hover:bg-soft transition-colors"><p className="font-display text-xl text-primary">{item.title}</p><p className="mt-2 text-xs text-muted">Hidden section. Tap to show it again.</p></button>)}
          </div>

          {inactiveBuiltins.length > 0 && <>
            <p className="mt-7 text-[10px] uppercase tracking-[0.2em] text-muted">Built-in sections</p>
            <div className="grid sm:grid-cols-2 gap-3 mt-3">
              {inactiveBuiltins.map(template => <button key={template.key} onClick={() => addBuiltin(template)} className="text-left p-4 rounded-[4px] border border-primary/10 hover:border-primary/40 hover:bg-soft transition-colors"><div className="flex items-center gap-3"><span className="w-10 h-10 rounded-full bg-soft text-primary flex items-center justify-center font-display text-xl">{template.icon}</span><p className="font-display text-xl text-primary">{template.title}</p></div><p className="mt-3 text-xs leading-5 text-muted">{template.description}</p></button>)}
            </div>
          </>}
          <button className="mt-6 w-full min-h-11 rounded-full border border-primary/15 text-sm text-primary" onClick={() => setCatalogOpen(false)}>Close</button>
        </div>
      </div>}

      {editing && <CustomSectionEditor initial={editing} onSave={saveCustom} onClose={() => setEditing(null)} />}
      {removing && <Modal open title={`Remove ${removing.title}?`}
        message={removing.kind === 'custom' ? 'This section and its text and photo will be deleted. This cannot be undone.' : 'The section will disappear from the website. Its saved content can be restored by adding it again.'}
        confirmLabel={removing.kind === 'custom' ? 'Delete section' : 'Remove section'} danger onConfirm={() => remove(removing)} onClose={() => setRemoving(null)} />}
    </div>
  )
}
