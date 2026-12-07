'use client'

import { useEffect, useRef, useState } from 'react'
import jsQR from 'jsqr'

// Full-screen camera QR scanner. Uses the rear camera; works on iOS Safari and Android Chrome
// (camera access needs HTTPS, which the deployed site has).
export default function QrScanner({ onResult, onClose }: { onResult: (text: string) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [error, setError] = useState('')
  const done = useRef(false)
  const callback = useRef(onResult)
  callback.current = onResult

  useEffect(() => {
    let stream: MediaStream | null = null
    let frame = 0
    let cancelled = false
    done.current = false

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      } catch {
        setError('Camera access was blocked. Allow camera access for this site in your browser settings, then try again.')
        return
      }
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return }
      const video = videoRef.current!
      video.srcObject = stream
      await video.play().catch(() => {})
      tick()
    }

    function tick() {
      const video = videoRef.current, canvas = canvasRef.current
      if (!video || !canvas || done.current) return
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        const scale = Math.min(1, 640 / video.videoWidth)
        canvas.width = Math.round(video.videoWidth * scale)
        canvas.height = Math.round(video.videoHeight * scale)
        const ctx = canvas.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const code = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
        if (code?.data) {
          done.current = true
          navigator.vibrate?.(80)
          callback.current(code.data)
          return
        }
      }
      frame = requestAnimationFrame(tick)
    }

    start()
    return () => { cancelled = true; done.current = true; cancelAnimationFrame(frame); stream?.getTracks().forEach(t => t.stop()) }
  }, [])

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="relative flex-1 overflow-hidden">
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover" playsInline muted />
        <canvas ref={canvasRef} className="hidden" />
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-64 h-64 rounded-[18px] border-4 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,.45)]" />
        </div>
        <p className="absolute top-6 inset-x-0 text-center text-white text-sm">Point the camera at the guest&apos;s QR code</p>
        {error && <p className="absolute bottom-24 inset-x-6 p-3 rounded-[4px] bg-white text-sm text-red-800 text-center">{error}</p>}
      </div>
      <button className="m-4 min-h-14 rounded-full bg-white text-black text-sm font-bold uppercase tracking-[0.14em]" onClick={onClose}>Cancel</button>
    </div>
  )
}
