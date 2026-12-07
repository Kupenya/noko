'use client'

import { useState } from 'react'
import RichTextEditor from '@/components/RichTextEditor'

export type CustomSection = { id?: number; title: string; body: string; image: string | null; visibility: 'everyone' | 'invited' }

// Starters for the "Add section" catalogue; couples edit the wording after adding.
export const CUSTOM_STARTERS: { label: string; description: string; section: CustomSection }[] = [
  { label: 'Blank section', description: 'A title, text and an optional photo. Use it for anything.', section: { title: 'New section', body: '', image: null, visibility: 'everyone' } },
  { label: 'Accommodation', description: 'Hotels and places to stay near the venue.', section: { title: 'Where to stay', body: '<p>Here are some places to stay close to the venue:</p><ul><li><b>Hotel name</b>, 5 minutes away, phone number</li><li><b>Hotel name</b>, 10 minutes away, phone number</li></ul>', image: null, visibility: 'invited' } },
  { label: 'Travel & directions', description: 'Getting there, parking and transport.', section: { title: 'Getting there', body: '<p><b>By car:</b> parking is available at the venue.</p><p><b>From the airport:</b> about 40 minutes by taxi.</p>', image: null, visibility: 'invited' } },
  { label: 'Meet the wedding party', description: 'Introduce bridesmaids, groomsmen and family.', section: { title: 'The wedding party', body: '<p><b>Maid of honour:</b> Name</p><p><b>Best man:</b> Name</p>', image: null, visibility: 'everyone' } },
  { label: 'Livestream', description: 'A link for guests who cannot attend in person.', section: { title: 'Watch live', body: '<p>Can’t be with us? Join the livestream on the day:</p><p><a href="https://">Livestream link</a></p>', image: null, visibility: 'invited' } },
  { label: 'A note from us', description: 'A personal message from the couple.', section: { title: 'A note from us', body: '<p>Thank you for being part of our story. We can’t wait to celebrate with you.</p>', image: null, visibility: 'everyone' } },
]

export default function CustomSectionEditor({ initial, onSave, onClose }: {
  initial: CustomSection
  onSave: (section: CustomSection) => Promise<string | null>
  onClose: () => void
}) {
  const [section, setSection] = useState<CustomSection>(initial)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const set = (patch: Partial<CustomSection>) => setSection(s => ({ ...s, ...patch }))

  async function upload(file?: File) {
    if (!file) return
    setUploading(true); setError('')
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 90000)
    try {
      const form = new FormData(); form.append('file', file)
      const r = await fetch('/api/admin/upload', { method: 'POST', body: form, signal: controller.signal })
      const b = await r.json().catch(() => ({}))
      if (!r.ok) setError(b.error || 'Upload failed. Use an image under 4 MB.')
      else set({ image: b.url })
    } catch {
      setError('The upload did not finish. Use an image under 4 MB and try again.')
    } finally { clearTimeout(timeout); setUploading(false) }
  }

  async function save() {
    if (!section.title.trim()) return setError('Add a title.')
    setBusy(true); setError('')
    const problem = await onSave({ ...section, title: section.title.trim() })
    setBusy(false)
    if (problem) setError(problem)
  }

  return (
    <div className="fixed inset-0 z-[100] bg-primary-deep/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-5" onClick={onClose}>
      <div className="w-full sm:max-w-3xl max-h-[94vh] overflow-y-auto rounded-t-[24px] sm:rounded-[4px] bg-paper p-6 sm:p-8" onClick={e => e.stopPropagation()}>
        <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">{initial.id ? 'Edit section' : 'New section'}</p>
        <input className="inp mt-3 !text-2xl font-display text-primary" value={section.title} onChange={e => set({ title: e.target.value })} placeholder="Section title" />

        <div className="mt-5">
          <span className="text-xs text-muted">Text</span>
          <div className="mt-2"><RichTextEditor value={section.body} onChange={body => set({ body })} minHeight={180} /></div>
        </div>

        <div className="mt-5">
          <span className="text-xs text-muted">Photo (optional)</span>
          <div className="mt-2 flex flex-wrap items-center gap-4">
            {section.image && (
              <div className="relative">
                <img src={section.image} alt="" className="h-24 rounded-md object-cover border border-primary/10" />
                <button type="button" className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-red-700 text-white text-xs shadow" onClick={() => set({ image: null })} aria-label="Remove photo">×</button>
              </div>
            )}
            <label className="min-h-10 px-4 inline-flex items-center rounded-full border border-primary/15 text-xs text-primary cursor-pointer">
              {uploading ? 'Uploading…' : section.image ? 'Change photo' : 'Upload photo'}
              <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={e => upload(e.target.files?.[0])} />
            </label>
          </div>
        </div>

        <div className="mt-5">
          <span className="text-xs text-muted">Who can see it</span>
          <div className="mt-2 inline-flex rounded-full border border-primary/15 p-0.5 text-xs">
            {(['everyone', 'invited'] as const).map(v => (
              <button key={v} type="button" onClick={() => set({ visibility: v })} className={`px-4 py-2 rounded-full transition-colors ${section.visibility === v ? 'bg-primary text-white' : 'text-muted hover:text-primary'}`}>
                {v === 'everyone' ? 'Everyone (public site)' : 'Invited guests only'}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="mt-4 text-sm text-red-700">{error}</p>}
        <div className="mt-7 flex gap-3 justify-end">
          <button type="button" className="min-h-[48px] px-5 rounded-full border border-primary/15 text-sm text-primary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn" disabled={busy || uploading} onClick={save}>{busy ? 'Saving…' : 'Save section'}</button>
        </div>
      </div>
    </div>
  )
}
