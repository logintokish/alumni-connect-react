-- Run this once if you already applied the original schema.sql.
-- New installs can ignore this file and just run schema.sql.

create table if not exists events(
  id bigint generated always as identity primary key,
  title text not null, description text, location text,
  starts_at timestamptz not null,
  created_by uuid default auth.uid() references profiles,
  created_at timestamptz default now());

create table if not exists event_rsvps(
  event_id bigint not null references events on delete cascade,
  user_id uuid not null default auth.uid() references profiles,
  created_at timestamptz default now(),
  primary key(event_id, user_id));

create table if not exists opportunities(
  id bigint generated always as identity primary key,
  author uuid not null default auth.uid() references profiles,
  title text not null, company text,
  kind text not null default 'job' check(kind in('job','internship','other')),
  description text not null, url text,
  status text not null default 'pending' check(status in('pending','approved','rejected')),
  created_at timestamptz default now());

alter table events enable row level security;
alter table event_rsvps enable row level security;
alter table opportunities enable row level security;

drop policy if exists "events read" on events;
drop policy if exists "events staff write" on events;
drop policy if exists "events staff update" on events;
drop policy if exists "events staff delete" on events;
drop policy if exists "rsvp read" on event_rsvps;
drop policy if exists "rsvp create" on event_rsvps;
drop policy if exists "rsvp delete" on event_rsvps;
drop policy if exists "jobs read" on opportunities;
drop policy if exists "jobs create" on opportunities;
drop policy if exists "jobs review" on opportunities;
drop policy if exists "jobs delete" on opportunities;

create policy "events read" on events for select to authenticated using(true);
create policy "events staff write" on events for insert to authenticated with check(is_staff());
create policy "events staff update" on events for update to authenticated using(is_staff());
create policy "events staff delete" on events for delete to authenticated using(is_staff());

create policy "rsvp read" on event_rsvps for select to authenticated using(true);
create policy "rsvp create" on event_rsvps for insert to authenticated
  with check(user_id=auth.uid() and is_verified());
create policy "rsvp delete" on event_rsvps for delete to authenticated
  using(user_id=auth.uid() or is_staff());

create policy "jobs read" on opportunities for select to authenticated
  using(status='approved' or author=auth.uid() or is_staff());
create policy "jobs create" on opportunities for insert to authenticated
  with check(author=auth.uid() and is_verified() and (status='pending' or (status='approved' and is_staff())));
create policy "jobs review" on opportunities for update to authenticated using(is_staff());
create policy "jobs delete" on opportunities for delete to authenticated using(author=auth.uid() or is_staff());
