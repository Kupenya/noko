'use client'

import { useEffect, useRef, useState } from 'react'
import Modal from '@/components/Modal'
import { applyThemeVars, contrastRatio, isHex, Palette, paletteFromSettings, PRESETS } from '@/lib/palette'
import { BODY_FONTS, DISPLAY_FONTS, fontsFromSettings, LOOKS } from '@/lib/fontOptions'

type Fonts = { display: string; body: string }
const applyFonts = (f: Fonts) => {
  const root = document.documentElement
  root.style.setProperty('--font-display', `var(${DISPLAY_FONTS.find(x => x.key === f.display)!.cssVar})`)
  root.style.setProperty('--font-body', `var(${BODY_FONTS.find(x => x.key === f.body)!.cssVar})`)
}

const FIELDS: { key: keyof Palette; column: string; label: string; help: string }[] = [
  { key: 'primary', column: 'primary_color', label: 'Main colour', help: 'Headings, buttons, admin sidebar, hero overlay' },
  { key: 'accent', column: 'accent_color', label: 'Accent colour', help: 'Ornaments, small labels, highlights' },
  { key: 'soft', column: 'sage_color', label: 'Soft section colour', help: 'Every other section background, info boxes' },
  { key: 'background', column: 'cream_color', label: 'Page background', help: 'Main page and card backgrounds' },
]

export default function ThemeManager() {
  const [palette, setPalette] = useState<Palette | null>(null)
  const saved = useRef<Palette | null>(null)
  const [fonts, setFonts] = useState<Fonts | null>(null)
  const savedFonts = useRef<Fonts | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)

  useEffect(() => {
    ;(async () => {
      const r = await fetch('/api/admin/crud?table=site_settings')
      if (!r.ok) return
      const row = (await r.json()).rows?.[0]
      const p = paletteFromSettings(row)
      const { display, body } = fontsFromSettings(row)
      saved.current = p
      savedFonts.current = { display: display.key, body: body.key }
      setPalette(p)
      setFonts(savedFonts.current)
    })()
    // Leaving the tab without saving puts the saved look back.
    return () => {
      if (saved.current) applyThemeVars(document.documentElement, saved.current)
      if (savedFonts.current) applyFonts(savedFonts.current)
    }
  }, [])

  useEffect(() => { if (fonts) applyFonts(fonts) }, [fonts])

  // Live preview across the whole admin while choosing.
  useEffect(() => { if (palette) applyThemeVars(document.documentElement, palette) }, [palette])

  async function save() {
    if (!palette) return
    setBusy(true)
    const data: any = Object.fromEntries(FIELDS.map(f => [f.column, palette[f.key]]))
    if (fonts) { data.font_display = fonts.display; data.font_body = fonts.body }
    const r = await fetch('/api/admin/crud', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ table: 'site_settings', data }) })
    setBusy(false)
    if (r.ok) { saved.current = palette; savedFonts.current = fonts }
    setMessage(r.ok ? { title: 'Theme saved', text: 'The new colours are live on the website and dashboard.' } : { title: 'Could not save', text: (await r.json()).error || 'Please try again.' })
  }

  if (!palette || !fonts) return <p className="text-sm text-muted">Loading…</p>

  const readable = contrastRatio(palette.primary, '#ffffff') >= 3
  const textOnBg = contrastRatio(palette.primary, palette.background) >= 3

  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.24em] text-accent-dark">Suggested looks</p>
      <p className="mt-1 text-sm text-muted">Not sure what to pick? Each look sets matching colours and fonts. You can still adjust anything below.</p>
      <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {LOOKS.map(look => {
          const d = DISPLAY_FONTS.find(f => f.key === look.display)!
          const b = BODY_FONTS.find(f => f.key === look.body)!
          return (
            <button key={look.name} type="button" onClick={() => { setPalette(look.palette); setFonts({ display: look.display, body: look.body }) }}
              className="text-left rounded-[4px] overflow-hidden border border-primary/10 hover:border-primary/40 transition-colors" style={{ background: look.palette.background }}>
              <div className="px-4 py-5 text-center" style={{ background: look.palette.primary, color: look.palette.background }}>
                <p className="text-2xl leading-tight" style={{ fontFamily: `var(${d.cssVar})` }}>Ada &amp; Tobi</p>
              </div>
              <div className="px-4 py-3" style={{ fontFamily: `var(${b.cssVar})` }}>
                <p className="text-sm" style={{ color: look.palette.primary }}>{look.name}</p>
                <p className="text-xs" style={{ color: look.palette.accent }}>{look.mood}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.1em] opacity-60">{d.label} · {b.label}</p>
              </div>
            </button>
          )
        })}
      </div>

      <p className="mt-8 text-[10px] uppercase tracking-[0.24em] text-accent-dark">Colour presets</p>
      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-3">
        {PRESETS.map(preset => {
          const active = FIELDS.every(f => preset.palette[f.key].toLowerCase() === palette[f.key].toLowerCase())
          return (
            <button key={preset.name} type="button" onClick={() => setPalette(preset.palette)}
              className={`text-left p-3 rounded-[4px] border bg-paper transition-colors ${active ? 'border-primary ring-2 ring-primary/20' : 'border-primary/10 hover:border-primary/40'}`}>
              <div className="flex h-8 rounded-[3px] overflow-hidden border border-black/5">
                {FIELDS.map(f => <span key={f.key} className="flex-1" style={{ background: preset.palette[f.key] }} />)}
              </div>
              <p className="mt-2 text-xs text-ink">{preset.name}</p>
            </button>
          )
        })}
      </div>

      <p className="mt-8 text-[10px] uppercase tracking-[0.24em] text-accent-dark">Custom colours</p>
      <div className="mt-3 grid md:grid-cols-2 gap-4">
        {FIELDS.map(f => (
          <div key={f.key} className="bg-paper border border-primary/10 rounded-[4px] p-4 flex items-center gap-4">
            <input type="color" aria-label={f.label} className="w-14 h-14 rounded-[4px] border border-line cursor-pointer bg-transparent" value={palette[f.key]} onChange={e => setPalette({ ...palette, [f.key]: e.target.value })} />
            <div className="flex-1 min-w-0">
              <p className="text-sm text-ink">{f.label}</p>
              <p className="text-xs text-muted">{f.help}</p>
              <input className="inp !py-1.5 !mt-2 !w-32 uppercase text-xs" defaultValue={palette[f.key]} key={palette[f.key]}
                onBlur={e => { const v = e.target.value.trim(); if (isHex(v)) setPalette({ ...palette, [f.key]: v.toLowerCase() }) }} />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-8 text-[10px] uppercase tracking-[0.24em] text-accent-dark">Fonts</p>
      <div className="mt-3 grid md:grid-cols-2 gap-4">
        {([['display', 'Headings & names', DISPLAY_FONTS], ['body', 'Body text', BODY_FONTS]] as const).map(([kind, label, options]) => (
          <div key={kind} className="bg-paper border border-primary/10 rounded-[4px] p-4">
            <p className="text-sm text-ink">{label}</p>
            <div className="mt-3 grid gap-1.5 max-h-80 overflow-y-auto pr-1">
              {options.map(f => (
                <button key={f.key} type="button" onClick={() => setFonts({ ...fonts, [kind]: f.key })}
                  className={`text-left px-3 py-2 rounded-[3px] border transition-colors ${fonts[kind] === f.key ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-soft'}`}>
                  <span className={`block text-ink ${kind === 'display' ? 'text-2xl' : 'text-base'}`} style={{ fontFamily: `var(${f.cssVar})` }}>{kind === 'display' ? 'Ada & Tobi' : 'We can’t wait to celebrate with you.'}</span>
                  <span className="block text-[10px] uppercase tracking-[0.1em] text-muted mt-0.5">{f.label} · {f.sample}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {(!readable || !textOnBg) && (
        <p className="mt-4 p-3 rounded-[4px] bg-red-700/10 text-sm text-red-800">
          {!readable ? 'The main colour is very light, so white button text will be hard to read. ' : ''}
          {!textOnBg ? 'Headings in the main colour may be hard to read on the page background. ' : ''}
          Try a deeper main colour.
        </p>
      )}

      <p className="mt-8 text-[10px] uppercase tracking-[0.24em] text-accent-dark">Preview</p>
      <div className="mt-3 rounded-[4px] overflow-hidden border border-primary/10">
        <div className="p-8 text-center text-cream" style={{ background: 'linear-gradient(135deg,rgb(var(--c-primary)),rgb(var(--c-accent)))' }}>
          <p className="text-[10px] uppercase tracking-[0.3em] text-accent-pale">Together with their families</p>
          <p className="mt-2 font-display text-4xl">Ada &amp; Tobi</p>
        </div>
        <div className="p-6 bg-cream text-center">
          <p className="text-[10px] uppercase tracking-[0.3em] text-accent-dark">The celebration</p>
          <p className="font-display text-3xl text-primary">Our Story</p>
          <div className="mt-2 flex justify-center items-center gap-3"><span className="w-10 h-px bg-accent-light" /><span className="text-accent-light">◆</span><span className="w-10 h-px bg-accent-light" /></div>
        </div>
        <div className="p-6 bg-soft flex flex-wrap gap-3 justify-center items-center">
          <span className="btn">Send RSVP</span>
          <span className="px-4 py-3 bg-paper border border-primary/10 text-sm text-muted rounded-[3px]">Card on soft section</span>
        </div>
      </div>

      <div className="mt-6 flex gap-3">
        <button className="btn" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save theme'}</button>
        <button className="btn !bg-paper !text-primary !border !border-primary/20" type="button" onClick={() => { if (saved.current) setPalette(saved.current); if (savedFonts.current) setFonts(savedFonts.current) }}>Undo changes</button>
      </div>

      {message && <Modal open title={message.title} message={message.text} confirmLabel="Done" onClose={() => setMessage(null)} />}
    </div>
  )
}
