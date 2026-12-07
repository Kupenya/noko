'use client'

import { useEffect, useRef } from 'react'

// Lightweight WYSIWYG editor built on contentEditable. Output HTML is sanitized on the
// server (lib/emailTemplate.ts) before it is ever sent, so only basic formatting survives.
type Props = {
  value: string
  onChange: (html: string) => void
  placeholders?: readonly { key: string; label: string }[]
  minHeight?: number
}

const tools: { label: string; title: string; cmd: string; arg?: string; cls?: string }[] = [
  { label: 'B', title: 'Bold', cmd: 'bold', cls: 'font-bold' },
  { label: 'I', title: 'Italic', cmd: 'italic', cls: 'italic font-display text-base' },
  { label: 'U', title: 'Underline', cmd: 'underline', cls: 'underline' },
  { label: 'S', title: 'Strikethrough', cmd: 'strikeThrough', cls: 'line-through' },
  { label: 'H', title: 'Heading', cmd: 'formatBlock', arg: 'h2', cls: 'font-display text-base font-semibold' },
  { label: '¶', title: 'Normal text', cmd: 'formatBlock', arg: 'p' },
  { label: '• List', title: 'Bulleted list', cmd: 'insertUnorderedList' },
  { label: '1. List', title: 'Numbered list', cmd: 'insertOrderedList' },
  { label: '❝', title: 'Quote', cmd: 'formatBlock', arg: 'blockquote' },
  { label: '⇤', title: 'Align left', cmd: 'justifyLeft' },
  { label: '⇔', title: 'Align centre', cmd: 'justifyCenter' },
  { label: '⇥', title: 'Align right', cmd: 'justifyRight' },
]

export default function RichTextEditor({ value, onChange, placeholders, minHeight = 220 }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  // Only push outside changes into the DOM, so typing doesn't reset the caret.
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value || ''
  }, [value])

  const emit = () => onChange(ref.current?.innerHTML || '')

  function run(cmd: string, arg?: string) {
    ref.current?.focus()
    document.execCommand('styleWithCSS', false, 'false')
    document.execCommand(cmd, false, arg)
    emit()
  }

  function link() {
    const url = window.prompt('Link address (https://…), or {{website}}')
    if (!url) return
    run('createLink', url.trim())
  }

  function insert(text: string) {
    ref.current?.focus()
    document.execCommand('insertText', false, text)
    emit()
  }

  const btn = 'min-w-9 h-9 px-2 rounded-[3px] text-sm text-ink hover:bg-primary/10 transition-colors'

  return (
    <div className="border border-line rounded-[12px] bg-paper overflow-hidden focus-within:border-accent">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-line bg-soft/60 px-2 py-1.5">
        {tools.map(t => (
          <button key={t.title} type="button" title={t.title} aria-label={t.title} className={`${btn} ${t.cls || ''}`}
            onMouseDown={e => e.preventDefault()} onClick={() => run(t.cmd, t.arg)}>{t.label}</button>
        ))}
        <button type="button" title="Insert link" className={btn} onMouseDown={e => e.preventDefault()} onClick={link}>Link</button>
        <button type="button" title="Remove formatting" className={btn} onMouseDown={e => e.preventDefault()} onClick={() => { run('removeFormat'); run('unlink') }}>Clear</button>
      </div>
      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        className="rich-text px-4 py-3 text-[15px] leading-7 text-ink outline-none"
        style={{ minHeight }}
        onInput={emit}
        onBlur={emit}
      />
      {placeholders && (
        <div className="border-t border-line px-3 py-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.14em] text-muted mr-1">Insert</span>
          {placeholders.map(p => (
            <button key={p.key} type="button" title={`Inserts {{${p.key}}}`} onMouseDown={e => e.preventDefault()} onClick={() => insert(`{{${p.key}}}`)}
              className="px-2.5 py-1 rounded-full bg-accent/10 text-accent-dark text-xs hover:bg-accent/20">{p.label}</button>
          ))}
        </div>
      )}
    </div>
  )
}
