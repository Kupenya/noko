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

## 8. Door check-in

In **Guest List**, assign categories (VVIP, VIP, …), tables and seats (or set them on the invitation so everyone on that code inherits them), then **Create usher link** and send it to the ushers. It opens `/door` on their phones: search, filter by category, and check guests in. It shows no emails or phone numbers and gives no dashboard access. **New link** immediately disables the old one.
