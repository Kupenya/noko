'use client'

import { useEffect, useRef, useState } from 'react'

const PAUSED_KEY = 'wedding-music-paused'
// Events that count as a user gesture, so the browser lets audio start.
// (pointerdown from a touch and scroll do not count on phones.)
const GESTURES = ['click', 'touchend', 'keydown', 'pointerup'] as const

// Browsers block sound until the visitor interacts with the page. We try to play
// straight away (allowed on some desktops); if blocked, the music starts on the
// visitor's first tap or key press, and a small hint sits next to the button.
export default function WeddingMusic({ url }: { url?: string }) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [playing, setPlaying] = useState(false)
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    if (!url || !audio) return
    audio.volume = 0.35
    if (localStorage.getItem(PAUSED_KEY) === 'true') return

    const onGesture = (e: Event) => {
      stop()
      // A tap on the music button itself is handled by toggle(), not here.
      if (buttonRef.current?.contains(e.target as Node)) return
      audio.play().catch(() => {})
    }
    const stop = () => GESTURES.forEach(e => window.removeEventListener(e, onGesture, true))

    audio.play().then(() => setBlocked(false)).catch(() => {
      setBlocked(true)
      GESTURES.forEach(e => window.addEventListener(e, onGesture, true))
    })
    return stop
  }, [url])

  async function toggle() {
    const audio = audioRef.current
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      localStorage.setItem(PAUSED_KEY, 'true')
    } else {
      localStorage.removeItem(PAUSED_KEY)
      await audio.play().catch(() => {})
    }
  }

  if (!url) return null

  return (
    <>
      <audio ref={audioRef} src={url} loop preload="auto" onPlay={() => { setPlaying(true); setBlocked(false) }} onPause={() => setPlaying(false)} />
      <div className="fixed z-40 right-4 bottom-4 md:right-6 md:bottom-6 flex items-center gap-3">
        {blocked && !playing && (
          <span className="hidden sm:inline rounded-full bg-paper/95 text-primary text-[11px] uppercase tracking-[0.16em] px-4 py-2 shadow-lg border border-primary/10">Tap for music</span>
        )}
        <button
          ref={buttonRef}
          type="button"
          onClick={toggle}
          aria-label={playing ? 'Pause music' : 'Play music'}
          title={playing ? 'Pause music' : 'Play music'}
          className="w-12 h-12 rounded-full border border-white/40 bg-primary/95 text-cream shadow-[0_12px_35px_rgb(var(--c-primary)/.28)] backdrop-blur flex items-center justify-center hover:scale-105 transition-transform"
        >
          {playing ? (
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="2" width="3.5" height="12" rx="1" fill="currentColor" /><rect x="9.5" y="2" width="3.5" height="12" rx="1" fill="currentColor" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="ml-0.5"><path d="M4 2.5v11a.7.7 0 0 0 1.06.6l9-5.5a.7.7 0 0 0 0-1.2l-9-5.5A.7.7 0 0 0 4 2.5z" fill="currentColor" /></svg>
          )}
        </button>
      </div>
    </>
  )
}
