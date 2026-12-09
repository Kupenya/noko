create table if not exists admins (
  id bigint generated always as identity primary key,
  email text unique not null,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists site_settings (
  id smallint primary key default 1 check (id = 1),
  couple_names text not null default 'Our Wedding',
  wedding_date date,
  venue text,
  tagline text,
  hero_image text,
  currency text not null default '₦',
  bank_name text,
  account_name text,
  account_number text,
  dress_code text,
  music_url text,
  primary_color text not null default '#173f3b',
  accent_color text not null default '#b38a62',
  sage_color text not null default '#edf1ec',
  cream_color text not null default '#f8f5ef',
  updated_at timestamptz not null default now()
);

alter table site_settings add column if not exists music_url text;
alter table site_settings add column if not exists primary_color text;
alter table site_settings add column if not exists accent_color text;
alter table site_settings add column if not exists sage_color text;
alter table site_settings add column if not exists cream_color text;

create table if not exists story_sections (id bigint generated always as identity primary key, position int not null default 0, title text not null, body text not null default '', image text, created_at timestamptz not null default now());
create table if not exists events (id bigint generated always as identity primary key, position int not null default 0, title text not null, event_date date, start_time text, venue text, map_url text, description text, created_at timestamptz not null default now());
create table if not exists color_palette (id bigint generated always as identity primary key, position int not null default 0, role text, name text, hex text, note text, created_at timestamptz not null default now());
create table if not exists registry_items (id bigint generated always as identity primary key, position int not null default 0, name text not null, description text not null default '', price numeric(12,2) not null default 0, image text, active boolean not null default true, created_at timestamptz not null default now());
create table if not exists gallery_images (id bigint generated always as identity primary key, position int not null default 0, image text not null, caption text, created_at timestamptz not null default now());
create table if not exists faqs (id bigint generated always as identity primary key, position int not null default 0, question text not null, answer text not null, created_at timestamptz not null default now());
create table if not exists rsvps (id bigint generated always as identity primary key, name text not null, email text unique not null, attending boolean not null, guests int not null default 1, dietary text, message text, invitation_id bigint, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists reservations (id bigint generated always as identity primary key, item_id bigint not null references registry_items(id) on delete cascade, guest_name text, display_name text not null, status text not null default 'pending' check (status in ('pending','confirmed','removed')), created_at timestamptz not null default now());
create table if not exists password_reset_tokens (
  token_hash text primary key,
  email text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

insert into site_settings (id) values (1) on conflict (id) do nothing;

update site_settings set
  primary_color=coalesce(primary_color,'#173f3b'),
  accent_color=coalesce(accent_color,'#b38a62'),
  sage_color=coalesce(sage_color,'#edf1ec'),
  cream_color=coalesce(cream_color,'#f8f5ef')
where id=1;

create table if not exists site_sections (
  id bigint generated always as identity primary key,
  section_key text unique not null,
  title text not null,
  enabled boolean not null default true,
  position int not null default 0
);

insert into site_sections (section_key,title,enabled,position) values
('story','Our Story',true,1),('schedule','Schedule',true,2),('colours','Colours of the day',true,3),
('rsvp','RSVP',true,4),('registry','Gift Registry',true,5),('gallery','Gallery',true,6),('faq','Questions',true,7)
on conflict (section_key) do nothing;

create table if not exists custom_sections (
  id bigint generated always as identity primary key,
  position int not null default 0,
  title text not null,
  body text not null default '',
  image text,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists invitations (
  id bigint generated always as identity primary key,
  code text unique not null,
  household_name text not null,
  email text,
  phone text,
  allowed_guests int not null default 1,
  expires_at timestamptz,
  status text not null default 'active' check (status in ('active','used','revoked','expired')),
  used_at timestamptz,
  rsvp_id bigint references rsvps(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists invitations_code_idx on invitations(code);

alter table rsvps add column if not exists invitation_id bigint;

-- Invitations are seat-based: one code can be shared by several people until its seats
-- (allowed_guests) are claimed by attending RSVPs. Seats claimed are always computed from rsvps.
drop index if exists rsvps_one_per_invitation_idx;
create index if not exists rsvps_invitation_idx on rsvps(invitation_id);
alter table invitations drop constraint if exists invitations_allowed_guests_check;
alter table rsvps drop constraint if exists rsvps_guests_check;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'invitations_allowed_guests_range') then
    alter table invitations add constraint invitations_allowed_guests_range check (allowed_guests between 1 and 1000);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'rsvps_guests_range') then
    alter table rsvps add constraint rsvps_guests_range check (guests between 0 and 1000);
  end if;
end $$;
-- 'used' was the old one-time-use status; fullness is now derived from seats.
update invitations set status = 'active' where status = 'used';

-- Editable RSVP confirmation emails (HTML from the admin rich-text editor)
alter table site_settings add column if not exists email_enabled boolean not null default true;
alter table site_settings add column if not exists email_attending_subject text;
alter table site_settings add column if not exists email_attending_body text;
alter table site_settings add column if not exists email_declined_subject text;
alter table site_settings add column if not exists email_declined_body text;

-- Phase 2: door check-in, branding, reservation alerts
alter table site_settings add column if not exists font_display text;
alter table site_settings add column if not exists font_body text;
alter table site_settings add column if not exists favicon text;
alter table site_settings add column if not exists share_image text;
alter table site_settings add column if not exists share_description text;
alter table site_settings add column if not exists notify_email text;
alter table site_settings add column if not exists door_key text;
alter table site_settings add column if not exists guest_categories text not null default 'VVIP,VIP,Regular';

-- Seating defaults on the invitation; each RSVP inherits them unless overridden.
alter table invitations add column if not exists category text;
alter table invitations add column if not exists table_no text;

alter table rsvps add column if not exists category text;
alter table rsvps add column if not exists table_no text;
alter table rsvps add column if not exists seat_no text;
alter table rsvps add column if not exists checked_in int not null default 0;
alter table rsvps add column if not exists checked_in_at timestamptz;
alter table rsvps add column if not exists checked_in_by text;

alter table reservations add column if not exists invitation_id bigint references invitations(id) on delete set null;

-- Phase 3: QR entry passes
alter table rsvps add column if not exists pass_token text;
alter table rsvps add column if not exists pass_sent_at timestamptz;
create unique index if not exists rsvps_pass_token_idx on rsvps(pass_token) where pass_token is not null;
alter table site_settings add column if not exists email_pass_subject text;
alter table site_settings add column if not exists email_pass_body text;
-- Count sends and mark replaced passes so resent emails get a distinct subject and notice.
alter table rsvps add column if not exists pass_send_count int not null default 0;
alter table rsvps add column if not exists pass_reissued_at timestamptz;

-- Delivery log: every email the site tries to send, with the mail server's answer.
create table if not exists email_log (
  id bigint generated always as identity primary key,
  kind text not null,
  recipient text not null,
  subject text not null,
  status text not null check (status in ('sent','failed')),
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists email_log_created_idx on email_log(created_at desc);

-- Public vs invited views: each section is shown to everyone or only to invited guests.
-- Set the defaults once (when the column is first added) so couples' later choices are kept.
do $$ begin
  if not exists (select 1 from information_schema.columns where table_name = 'site_sections' and column_name = 'visibility') then
    alter table site_sections add column visibility text not null default 'everyone';
    update site_sections set visibility = 'invited' where section_key in ('schedule', 'rsvp');
  end if;
end $$;
alter table custom_sections add column if not exists visibility text not null default 'everyone';

-- Wedding budget: planned costs, payments made against them, and money received.
alter table site_settings add column if not exists budget_total numeric(14,2) check (budget_total is null or budget_total >= 0);
create table if not exists budget_items (
  id bigint generated always as identity primary key,
  category text not null default 'Other',
  name text not null,
  vendor text,
  estimate numeric(14,2) not null default 0 check (estimate >= 0),
  cost numeric(14,2) check (cost is null or cost >= 0), -- agreed price; empty until booked
  due_date date,
  notes text,
  created_at timestamptz not null default now()
);
create table if not exists budget_payments (
  id bigint generated always as identity primary key,
  item_id bigint not null references budget_items(id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0),
  paid_on date not null default current_date,
  paid_by text,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists budget_payments_item_idx on budget_payments(item_id);
create table if not exists budget_income (
  id bigint generated always as identity primary key,
  kind text not null default 'gift' check (kind in ('gift','contribution')),
  from_name text not null,
  amount numeric(14,2) not null check (amount > 0),
  received_on date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
