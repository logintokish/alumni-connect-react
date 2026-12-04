-- Alumni Connect: run this whole file once in Supabase > SQL Editor.

create table profiles(
  id uuid primary key references auth.users on delete cascade,
  full_name text, dept text, bio text, interests text[] default '{}',
  role text not null default 'student' check(role in('student','graduate','professor','counsellor','admin')),
  verified boolean not null default true,
  created_at timestamptz default now());

create table posts(
  id bigint generated always as identity primary key,
  author uuid not null default auth.uid() references profiles,
  kind text not null check(kind in('blog','discussion')),
  title text not null, body text not null, topic text,
  status text not null default 'approved' check(status in('pending','approved','rejected')),
  created_at timestamptz default now());

create table replies(
  id bigint generated always as identity primary key,
  post_id bigint not null references posts on delete cascade,
  author uuid not null default auth.uid() references profiles,
  body text not null, created_at timestamptz default now());

create table mentor_requests(
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references profiles,
  to_user uuid not null references profiles,
  message text, status text not null default 'pending' check(status in('pending','accepted','declined')),
  created_at timestamptz default now());

create table resources(
  id bigint generated always as identity primary key,
  author uuid default auth.uid() references profiles,
  title text not null, topic text, url text, description text,
  created_at timestamptz default now());

create table follows(
  follower uuid not null default auth.uid() references profiles on delete cascade,
  following uuid not null references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key (follower, following),
  check (follower <> following));

create table events(
  id bigint generated always as identity primary key,
  title text not null, description text, location text,
  starts_at timestamptz not null,
  created_by uuid default auth.uid() references profiles,
  created_at timestamptz default now());

create table event_rsvps(
  event_id bigint not null references events on delete cascade,
  user_id uuid not null default auth.uid() references profiles,
  created_at timestamptz default now(),
  primary key(event_id, user_id));

create table opportunities(
  id bigint generated always as identity primary key,
  author uuid not null default auth.uid() references profiles,
  title text not null, company text,
  kind text not null default 'job' check(kind in('job','internship','other')),
  description text not null, url text,
  status text not null default 'pending' check(status in('pending','approved','rejected')),
  created_at timestamptz default now());

-- Only these email domains may sign up. Leave empty to allow anyone (testing only).
create table allowed_domains(domain text primary key);
-- insert into allowed_domains values ('yourschool.edu');

create function is_staff() returns boolean language sql security definer stable set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role in('counsellor','admin')) $$;
create function is_verified() returns boolean language sql security definer stable set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and verified) $$;

create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
declare r text := coalesce(new.raw_user_meta_data->>'role','student');
begin
  if exists(select 1 from allowed_domains)
     and not exists(select 1 from allowed_domains where lower(split_part(new.email,'@',2))=lower(domain)) then
    raise exception 'Sign up with your school email address.';
  end if;
  if r not in('student','graduate','professor') then r:='student'; end if;
  insert into profiles(id,full_name,role,verified) values(new.id,coalesce(new.raw_user_meta_data->>'full_name',split_part(new.email,'@',1)),r,true);
  return new;
end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();

create function set_verified(uid uuid, v boolean) returns void language plpgsql security definer set search_path=public as $$
begin
  if not is_staff() then raise exception 'Staff only'; end if;
  update profiles set verified=v where id=uid;
end $$;

alter table profiles enable row level security;
alter table posts enable row level security;
alter table replies enable row level security;
alter table mentor_requests enable row level security;
alter table resources enable row level security;
alter table follows enable row level security;
alter table events enable row level security;
alter table event_rsvps enable row level security;
alter table opportunities enable row level security;
alter table allowed_domains enable row level security;

-- people can edit only their own text fields, never role or verified
revoke update on profiles from authenticated, anon;
grant update(full_name,dept,bio,interests) on profiles to authenticated;

create policy "profiles read" on profiles for select to authenticated using(true);
create policy "profiles insert own" on profiles for insert to authenticated with check(id=auth.uid());
create policy "profiles edit own" on profiles for update to authenticated using(id=auth.uid());

create policy "posts read" on posts for select to authenticated
  using(status='approved' or author=auth.uid() or is_staff());
create policy "posts create" on posts for insert to authenticated
  with check(author=auth.uid());
create policy "posts review" on posts for update to authenticated using(is_staff());
create policy "posts delete" on posts for delete to authenticated using(author=auth.uid() or is_staff());

create policy "replies read" on replies for select to authenticated
  using(exists(select 1 from posts p where p.id=post_id and (p.status='approved' or is_staff())));
create policy "replies create" on replies for insert to authenticated
  with check(author=auth.uid());
create policy "replies delete" on replies for delete to authenticated using(author=auth.uid() or is_staff());

create policy "requests read" on mentor_requests for select to authenticated
  using(from_user=auth.uid() or to_user=auth.uid() or is_staff());
create policy "requests create" on mentor_requests for insert to authenticated
  with check(from_user=auth.uid() and is_verified());
create policy "requests answer" on mentor_requests for update to authenticated using(to_user=auth.uid());

create policy "resources read" on resources for select to authenticated using(true);
create policy "resources create" on resources for insert to authenticated
  with check(author=auth.uid() and is_verified());
create policy "resources update own" on resources for update to authenticated
  using(author=auth.uid() or is_staff());
create policy "resources delete own" on resources for delete to authenticated
  using(author=auth.uid() or is_staff());

create table post_likes(
  post_id bigint not null references posts on delete cascade,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  created_at timestamptz default now(),
  primary key(post_id, user_id));
alter table post_likes enable row level security;
create policy "likes read" on post_likes for select to authenticated using(true);
create policy "likes create" on post_likes for insert to authenticated with check(user_id=auth.uid());
create policy "likes delete" on post_likes for delete to authenticated using(user_id=auth.uid());

create policy "follows read" on follows for select to authenticated using(true);
create policy "follows create" on follows for insert to authenticated
  with check(follower=auth.uid());
create policy "follows delete" on follows for delete to authenticated
  using(follower=auth.uid());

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

-- If you signed up while Confirm email was on, confirm existing users:
-- update auth.users set email_confirmed_at = now() where email_confirmed_at is null;

-- After you sign up once, make yourself the first admin (replace the email):
-- update profiles set role='admin', verified=true where id=(select id from auth.users where email='you@yourschool.edu');
