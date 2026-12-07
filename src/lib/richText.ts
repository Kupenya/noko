import { sanitizeHtml } from './emailTemplate'

// Turns a section body from the admin editor into safe HTML for the website. Older bodies
// were plain text, so those are escaped and keep their line breaks.
export function richTextHtml(body: string | null | undefined) {
  const text = String(body || '')
  if (/<\/?[a-z][^>]*>/i.test(text)) return sanitizeHtml(text)
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')
}
