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

grant insert on profiles to authenticated;

-- Follows, guidance-book authors, and a profile row for every login.
alter table resources add column if not exists author uuid references profiles;
create table if not exists follows(
  follower uuid not null default auth.uid() references profiles on delete cascade,
  following uuid not null references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (follower, following),
  check (follower <> following));

alter table follows enable row level security;

drop policy if exists "profiles insert own" on profiles;
create policy "profiles insert own" on profiles for insert to authenticated with check(id=auth.uid());

drop policy if exists "resources staff" on resources;
drop policy if exists "resources read" on resources;
drop policy if exists "resources create" on resources;
drop policy if exists "resources update own" on resources;
drop policy if exists "resources delete own" on resources;
create policy "resources read" on resources for select to authenticated using(true);
create policy "resources create" on resources for insert to authenticated
  with check(coalesce(author, auth.uid())=auth.uid() and is_verified());
create policy "resources update own" on resources for update to authenticated
  using(author=auth.uid() or author is null and is_staff() or is_staff());
create policy "resources delete own" on resources for delete to authenticated
  using(author=auth.uid() or is_staff());

drop policy if exists "follows read" on follows;
drop policy if exists "follows create" on follows;
drop policy if exists "follows delete" on follows;
create policy "follows read" on follows for select to authenticated
  using(follower=auth.uid() or following=auth.uid());
create policy "follows create" on follows for insert to authenticated
  with check(follower=auth.uid());
create policy "follows delete" on follows for delete to authenticated
  using(follower=auth.uid());

create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','student');
begin
  if exists(select 1 from allowed_domains)
     and not exists(select 1 from allowed_domains where lower(split_part(new.email,'@',2))=lower(domain)) then
    raise exception 'Sign up with your school email address.';
  end if;
  if r not in('student','graduate','professor') then r:='student'; end if;
  insert into profiles(id,full_name,role,verified)
  values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),r,true)
  on conflict (id) do nothing;
  return new;
end $$;

-- Live campus feed: post, comment and like without a staff queue.
alter table posts alter column status set default 'approved';

drop policy if exists "posts create" on posts;
create policy "posts create" on posts for insert to authenticated
  with check(author=auth.uid());

drop policy if exists "posts read" on posts;
create policy "posts read" on posts for select to authenticated
  using(status='approved' or author=auth.uid() or is_staff());

drop policy if exists "replies create" on replies;
create policy "replies create" on replies for insert to authenticated
  with check(author=auth.uid());

drop policy if exists "replies read" on replies;
create policy "replies read" on replies for select to authenticated using(true);

create table if not exists post_likes(
  post_id bigint not null references posts on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key(post_id, user_id));
alter table post_likes enable row level security;
drop policy if exists "likes read" on post_likes;
drop policy if exists "likes create" on post_likes;
drop policy if exists "likes delete" on post_likes;
create policy "likes read" on post_likes for select to authenticated using(true);
create policy "likes create" on post_likes for insert to authenticated with check(user_id=auth.uid());
create policy "likes delete" on post_likes for delete to authenticated using(user_id=auth.uid());

drop policy if exists "follows read" on follows;
create policy "follows read" on follows for select to authenticated using(true);
