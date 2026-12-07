// Browser-side upload used by the admin. With Cloudinary configured the file goes
// straight from the browser to Cloudinary (signed by /api/admin/upload/sign), so the
// host's request size limit does not apply. Without Cloudinary (local development)
// it falls back to /api/admin/upload, which saves to disk.

export const MAX_IMAGE_MB = 10
export const MAX_AUDIO_MB = 30

export async function uploadFile(file: File, signal?: AbortSignal): Promise<string> {
  const isImage = file.type.startsWith('image/')
  const isAudio = file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg)$/i.test(file.name)
  if (!isImage && !isAudio) throw new Error('Choose an image or an audio file (such as an MP3).')
  const maxMb = isAudio ? MAX_AUDIO_MB : MAX_IMAGE_MB
  if (file.size > maxMb * 1024 * 1024) throw new Error(`${isAudio ? 'Audio files' : 'Images'} must be ${maxMb} MB or smaller. This one is ${(file.size / 1024 / 1024).toFixed(1)} MB.`)

  const sign = await fetch('/api/admin/upload/sign', { method: 'POST', signal })
  const s = await sign.json().catch(() => ({}))
  if (!sign.ok) throw new Error(s.error || 'Could not start the upload. Sign in again and retry.')

  if (s.direct) {
    const form = new FormData()
    form.append('file', file)
    form.append('api_key', s.apiKey)
    form.append('timestamp', String(s.timestamp))
    form.append('folder', s.folder)
    form.append('signature', s.signature)
    // Cloudinary stores audio under its "video" resource type.
    const r = await fetch(`https://api.cloudinary.com/v1_1/${s.cloudName}/${isAudio ? 'video' : 'image'}/upload`, { method: 'POST', body: form, signal })
    const b = await r.json().catch(() => ({}))
    if (!r.ok || !b.secure_url) throw new Error(b.error?.message ? `Upload failed: ${b.error.message}` : 'Upload failed. Try again.')
    return b.secure_url
  }

  const form = new FormData()
  form.append('file', file)
  const r = await fetch('/api/admin/upload', { method: 'POST', body: form, signal })
  const b = await r.json().catch(() => ({}))
  if (r.status === 413) throw new Error('That file is too large for the server. Set up Cloudinary to upload large files.')
  if (!r.ok || !b.url) throw new Error(b.error || 'Upload failed. Try again.')
  return b.url
}

export function uploadErrorMessage(error: any) {
  if (error?.name === 'AbortError') return 'The upload took too long. Check your connection and try again.'
  return error?.message || 'The upload could not finish. Try again.'
}
