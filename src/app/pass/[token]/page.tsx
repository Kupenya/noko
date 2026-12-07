import { query } from '@/lib/postgres'
import { guestByPassToken, passUrl, qrSvg } from '@/lib/passes'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Your entry pass', robots: { index: false, follow: false } }

export default async function PassPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const [guest, settings] = await Promise.all([
    guestByPassToken(token),
    query('select couple_names, wedding_date, venue from site_settings where id=1').then(r => r.rows[0] || {}),
  ])

  if (!guest) return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-6 text-center text-cream">
      <div><p className="font-display text-4xl">Pass not found</p><p className="mt-3 text-sm opacity-75">This pass may have been replaced. Please contact the couple.</p></div>
    </main>
  )

  const svg = await qrSvg(passUrl(guest.pass_token))
  const date = settings.wedding_date ? new Date(`${settings.wedding_date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : ''
  const row = (label: string, value: any) => <div className="text-center"><p className="text-[10px] uppercase tracking-[0.2em] text-muted">{label}</p><p className="mt-1 font-display text-2xl text-primary">{value}</p></div>

  return (
    <main className="min-h-screen bg-primary flex items-center justify-center p-5">
      <div className="w-full max-w-sm bg-cream rounded-[6px] overflow-hidden shadow-2xl">
        <div className="bg-primary-deep text-cream text-center px-6 py-6">
          <p className="text-[10px] uppercase tracking-[0.3em] text-accent-pale">Entry pass</p>
          <p className="mt-2 font-display text-3xl">{settings.couple_names || 'Our Wedding'}</p>
          {date && <p className="mt-1 text-xs opacity-75">{date}{settings.venue ? ` · ${settings.venue}` : ''}</p>}
        </div>
        <div className="px-6 pt-6 text-center">
          <p className="font-display text-3xl text-ink">{guest.name}</p>
          {guest.category && <span className="inline-block mt-2 px-3 py-1 rounded-full bg-accent text-white text-[10px] uppercase tracking-[0.16em]">{guest.category}</span>}
        </div>
        <div className="mx-auto mt-5 w-64 h-64 bg-white p-2 rounded-[4px] [&_svg]:w-full [&_svg]:h-full" dangerouslySetInnerHTML={{ __html: svg }} />
        <div className="grid grid-cols-3 gap-2 px-6 py-6 border-t border-dashed border-primary/20 mt-6">
          {row('Admits', guest.guests)}{row('Table', guest.table_no || '—')}{row('Seat', guest.seat_no || '—')}
        </div>
        <p className={`text-center text-xs pb-6 ${guest.checked_in ? 'text-primary font-bold' : 'text-muted'}`}>
          {guest.checked_in >= guest.guests ? 'Checked in. Enjoy the celebration!' : guest.checked_in ? `${guest.checked_in} of ${guest.guests} checked in` : 'Show this code to an usher at the entrance. Do not share it.'}
        </p>
      </div>
    </main>
  )
}
