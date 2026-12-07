# Wedding Website

A Next.js wedding website backed by local PostgreSQL, with a public RSVP and gift registry plus a private admin dashboard.

## 1. Create the PostgreSQL database

Using TablePlus or PostgreSQL:

1. Create a database named `wedding`.
2. Note the host, port, username and password.

## 2. Configure environment variables

Copy `.env.example` to `.env`, then set:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=wedding
DB_USER=postgres
DB_PASSWORD=your-password
ADMIN_SESSION_SECRET=use-a-long-random-value
```

The app automatically applies `postgres/schema.sql` on its first database connection. No manual table seeding is required.

## 3. Create the first administrator

```bash
npm install
npm run dev
```

Open `http://localhost:3000/admin/login`.

If no administrator exists, the page opens in first-admin setup mode. Enter an email and password of at least eight characters. The account is stored securely with bcrypt and becomes the first administrator.

## 4. Use the dashboard

Open `http://localhost:3000/admin` to manage wedding settings, story, schedule, colours, gallery, FAQs, registry items, RSVP responses and reservations.

## 5. Optional RSVP email

Configure Gmail SMTP variables in `.env`:

```env
SMTP_USER=your@gmail.com
SMTP_FROM="Our Wedding <your@gmail.com>"
SMTP_PASS=your-app-password
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
```

The RSVP is saved even if email delivery fails.

## 6. Production build

```bash
npm run build
npm run start
```

For hosted deployments, point `DB_*` variables to a reachable PostgreSQL server and use persistent storage for uploaded images.

## 7. Deploying one site per couple

Each couple gets its own deployment and its own PostgreSQL database. Per deployment set:

- `DB_*` – that couple's database
- `ADMIN_SESSION_SECRET` – a long random value, different for every couple (also signs the gift "confirm/remove" email links)
- `ADMIN_SIGNUP_CODE` – private code for creating extra admins via `/admin/signup`
- `APP_URL` – the couple's public URL, e.g. `https://adaandtobi.com`. Required for link previews, the website link in RSVP emails and the gift confirmation links.
- `SMTP_*` – the Gmail account that sends RSVP confirmations and gift alerts
- `CLOUDINARY_*` – with a different `CLOUDINARY_FOLDER` per couple

In the dashboard, each couple can then set their **Theme** (colours, fonts, suggested looks), **Emails**, browser-tab icon and link-preview image (**Settings**), and invite co-admins (**Admins**).

## 8. QR entry passes and door check-in

1. In **Guest List**, set categories (VVIP, VIP, …), tables and seats. You can set them on the invitation so everyone on that code inherits them.
2. Click **Send to new guests**. Each attending guest gets an email with their QR code, category, table and seat, plus a link to their pass page (`/pass/…`). **Copy link** gives a pass link to send on WhatsApp. **Replace** cancels a leaked pass and issues a new one. Edit the wording under **Emails → Entry pass**.
3. Click **Create usher code** and send the code to your ushers privately. Ushers open `/door`, enter the code, and tap **Scan pass**. The page shows how many guests are expected, have arrived and are still to come. A pass scanned a second time shows a red **Already checked in**. Ushers can search by name for guests without a pass.

Ushers never see emails or phone numbers and cannot open the dashboard. **New code** signs out every usher immediately. The camera scanner needs HTTPS, which hosted sites already have.

## 9. Public site vs invited guests

The main address (`yoursite.com`) is the **public** site. It shows only sections set to **Everyone** in the Section Manager, hides the venue, and offers an "I have an invitation" box. Invited guests use their personal link (`yoursite.com/i/ABCD-1234`, from the Invitations tab). It unlocks the full site, including **Invited** sections such as Schedule and RSVP, on that device; revoking the invitation removes access. Admins see the invited view, with a "Preview public view" link in the corner.
