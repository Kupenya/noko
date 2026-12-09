'use client'
import { useEffect, useState } from 'react'
import Editor, { Col } from '@/components/Editor'
import SectionManager from '@/components/SectionManager'
import InvitationsManager from '@/components/InvitationsManager'
import ThemeManager from '@/components/ThemeManager'
import EmailTemplates from '@/components/EmailTemplates'
import GuestList from '@/components/GuestList'
import AdminsManager from '@/components/AdminsManager'
import BudgetManager from '@/components/BudgetManager'

const T: Col['type'] = 'text'
const tabs: Record<string, { cols: Col[]; single?: boolean; noAdd?: boolean; csv?: boolean }> = {
  Settings: { table: 'site_settings', single: true, cols: [
    { key: 'couple_names', label: 'Couple names' }, { key: 'tagline', label: 'Tagline' }, { key: 'wedding_date', label: 'Wedding date', type: 'date' },
    { key: 'venue', label: 'Main venue' }, { key: 'hero_image', label: 'Hero image', type: 'image' }, { key: 'currency', label: 'Currency symbol' },
    { key: 'bank_name', label: 'Bank name' }, { key: 'account_name', label: 'Account name' }, { key: 'account_number', label: 'Account number' },
    { key: 'dress_code', label: 'Dress code note', type: 'textarea' }, { key: 'music_url', label: 'Wedding music (MP3 or audio file)', type: 'audio' },
    { key: 'favicon', label: 'Browser tab icon (square image, e.g. your monogram)', type: 'image' },
    { key: 'share_image', label: 'Link preview image (shown when the link is shared on WhatsApp etc.; uses hero image if empty)', type: 'image' },
    { key: 'share_description', label: 'Link preview text (uses tagline, date and venue if empty)', type: 'textarea' }] },
  Theme: { cols: [] },
  Story: { table: 'story_sections', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'title', label: 'Title' }, { key: 'body', label: 'Text', type: 'textarea' }, { key: 'image', label: 'Photo', type: 'image' }] },
  Schedule: { table: 'events', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'title', label: 'Event' }, { key: 'event_date', label: 'Date', type: 'date' }, { key: 'start_time', label: 'Time' }, { key: 'venue', label: 'Venue' }, { key: 'map_url', label: 'Map link' }, { key: 'description', label: 'Details', type: 'textarea' }] },
  'Section Manager': { table: 'site_sections', noAdd: true, cols: [] },
  Colours: { table: 'color_palette', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'role', label: 'Who' }, { key: 'name', label: 'Colour name' }, { key: 'hex', label: 'Hex code (e.g. #9CAF88)' }, { key: 'note', label: 'Note' }] },
  RSVPs: { table: 'rsvps', noAdd: true, csv: true, cols: [{ key: 'name', label: 'Registered as' }, { key: 'invitation_name', label: 'Invitation', readonly: true }, { key: 'invitation_code', label: 'Invitation code', readonly: true }, { key: 'email', label: 'Email' }, { key: 'attending', label: 'Attending', type: 'bool' }, { key: 'guests', label: 'Guests', type: 'number' }, { key: 'dietary', label: 'Dietary' }, { key: 'message', label: 'Message', type: 'textarea' }] },
  Registry: { table: 'registry_items', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'name', label: 'Item' }, { key: 'price', label: 'Price', type: 'number' }, { key: 'description', label: 'Description' }, { key: 'image', label: 'Image', type: 'image' }] },
  Reservations: { table: 'reservations', noAdd: true, csv: true, cols: [{ key: 'item_name', label: 'Gift', readonly: true }, { key: 'guest_name', label: 'Guest name (private)' }, { key: 'display_name', label: 'Name shown publicly' }, { key: 'invitation_name', label: 'Invitation link used', readonly: true }, { key: 'invitation_code', label: 'Invitation code', readonly: true }, { key: 'status', label: 'Status', type: 'select', options: ['pending', 'confirmed', 'removed'] }] },
  Gallery: { table: 'gallery_images', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'image', label: 'Photo', type: 'image' }, { key: 'caption', label: 'Caption' }] },
  FAQ: { table: 'faqs', cols: [{ key: 'position', label: 'Order', type: 'number' }, { key: 'question', label: 'Question' }, { key: 'answer', label: 'Answer', type: 'textarea' }] },
  Invitations: { table: 'invitations', noAdd: true, cols: [] },
  'Guest List': { cols: [] },
  Budget: { cols: [] },
  Emails: { cols: [] },
  Admins: { cols: [] },
} as any

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null)
  const [tab, setTab] = useState('Overview')
  const [stats, setStats] = useState<any>({})
  useEffect(() => { (async () => {
    const me = await fetch('/api/admin/me')
    if (me.status === 401) return (window.location.href = '/admin/login')
    if (!me.ok) { setOk(false); return }
    setOk(true)
    const response = await fetch('/api/admin/stats')
    if (response.ok) setStats(await response.json())
  })() }, [])
  if (ok === null) return <p className="p-8">Loading…</p>
  if (!ok) return <p className="p-8">This account is not authorized. <button className="underline" onClick={() => fetch('/api/admin/logout', { method: 'POST' }).then(() => location.href = '/admin/login')}>Sign out</button></p>
  const cfg: any = tabs[tab]
  const card = (l: string, v: any) => <div className="bg-paper p-5 md:p-6 rounded-[3px] border border-primary/10 border-t-2 border-t-accent shadow-[0_10px_30px_rgb(var(--c-primary)/.05)]"><p className="text-4xl md:text-5xl font-display text-primary">{v ?? 0}</p><p className="mt-2 text-[10px] md:text-xs uppercase tracking-[0.12em] text-muted">{l}</p></div>
  return (
    <div className="min-h-screen md:flex bg-cream">
      <aside className="bg-primary text-cream md:w-64 md:min-h-screen p-4 md:p-6 flex md:flex-col gap-1 overflow-x-auto md:sticky md:top-0 md:h-screen">
        <div className="hidden md:block mb-8"><p className="text-[9px] uppercase tracking-[0.28em] text-accent-pale">Private suite</p><p className="font-display text-3xl mt-2">Wedding</p></div>
        <div className="flex md:flex-col gap-1">
          {['Overview', ...Object.keys(tabs)].map(t => <button key={t} onClick={() => setTab(t)} className={`text-left px-3 py-2.5 rounded-[3px] whitespace-nowrap text-xs md:text-sm transition-colors ${tab === t ? 'bg-cream text-primary' : 'text-white/70 hover:bg-white/10 hover:text-white'}`}>{t}</button>)}
        </div>
        <div className="hidden md:flex mt-auto flex-col gap-1">
          <a href="/" target="_blank" className="px-3 py-2.5 text-sm text-white/70 hover:text-white">View as invited guest</a>
          <a href="/?preview=public" target="_blank" className="px-3 py-2.5 text-sm text-white/70 hover:text-white">View as public</a>
          <button className="text-left px-3 py-2.5 text-sm text-white/70 hover:text-white" onClick={() => fetch('/api/admin/logout', { method: 'POST' }).then(() => location.href = '/admin/login')}>Sign out</button>
        </div>
      </aside>
      <main className="flex-1 p-5 md:p-10 lg:p-12 min-w-0">
        <div className={`${tab === 'Budget' ? 'max-w-6xl' : 'max-w-5xl'} mx-auto`}>
          <header className="flex items-end justify-between mb-8">
            <div><p className="text-[9px] uppercase tracking-[0.24em] text-accent-dark">Dashboard</p><h1 className="font-display text-5xl md:text-6xl text-primary mt-2">{tab}</h1></div>
            <div className="md:hidden flex flex-col items-end gap-1 text-xs"><a href="/" target="_blank" className="underline text-primary">View as invited</a><a href="/?preview=public" target="_blank" className="underline text-primary">View as public</a></div>
          </header>
          {tab === 'Overview' ? <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {card('RSVP responses', stats.rsvps)}{card('Attending', stats.yes)}{card('Guests attending', stats.guests)}
            {card('Declined', stats.no)}{card('Gifts reserved', stats.reserved)}{card('Awaiting confirmation', stats.pending)}
            {card('Reserved value', Number(stats.value || 0).toLocaleString())}{card('Invitation seats issued', stats.seatsIssued)}{card('Seats unclaimed', stats.seatsUnclaimed)}</div>
            : tab === 'Section Manager' ? <SectionManager onEdit={setTab} /> : tab === 'Invitations' ? <InvitationsManager /> : tab === 'Theme' ? <ThemeManager /> : tab === 'Emails' ? <EmailTemplates /> : tab === 'Guest List' ? <GuestList /> : tab === 'Admins' ? <AdminsManager /> : tab === 'Budget' ? <BudgetManager /> : <Editor key={tab} table={cfg.table} cols={cfg.cols} single={cfg.single} noAdd={cfg.noAdd} csv={cfg.csv} />}
        </div>
      </main>
    </div>)
}
