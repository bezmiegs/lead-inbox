-- Lead Inbox: run once in Supabase → SQL Editor → New query → Run.

create table if not exists public.leads (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  name              text not null,
  phone             text not null,
  email             text not null,
  company           text,
  industry          text not null,
  revenue           text not null,
  goal              text not null,
  status            text not null default 'Jauns'
                    check (status in ('Jauns', 'Piezvanīts', 'Tikšanās norunāta', 'Nav aktuāls')),
  status_changed_at timestamptz,
  ai_score          text check (ai_score in ('Karsts', 'Silts', 'Auksts')),
  ai_reason         text,
  ai_opener         text
);

create index if not exists leads_created_at_idx on public.leads (created_at desc);

-- Row Level Security on, with no public policies: the table can only be
-- reached from the server with the service role key, never from a browser.
alter table public.leads enable row level security;

-- New Supabase projects don't grant table access to API roles automatically.
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.leads to service_role;
