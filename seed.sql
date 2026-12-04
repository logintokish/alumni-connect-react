-- Campus people, posts, comments, follows.
-- Run in Supabase → SQL Editor AFTER schema.sql (or schema-additions.sql).
-- Demo login for these people: password Campus123!

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  u record;
  pw text := extensions.crypt('Campus123!', extensions.gen_salt('bf'));
begin
  for u in
    select * from (values
      ('a1111111-1111-4111-8111-111111111111'::uuid, 'priya.nair@campus.edu', 'Priya Nair', 'graduate', 'Computer Science, class of 2022', 'Product engineer. Internships, first jobs, and the messy bit between school and work.', array['internships','software','first-gen']),
      ('a2222222-2222-4222-8222-222222222222'::uuid, 'james.okonkwo@campus.edu', 'James Okonkwo', 'professor', 'Economics', 'I teach intro economics. Office hours are for the questions you think are too small.', array['applications','research','writing']),
      ('a3333333-3333-4333-8333-333333333333'::uuid, 'elena.vasquez@campus.edu', 'Elena Vasquez', 'counsellor', 'Student counselling', 'Confidential chats about stress, applications, and what happens after results day.', array['wellbeing','careers','parents']),
      ('a4444444-4444-4444-8444-444444444444'::uuid, 'samir.patel@campus.edu', 'Samir Patel', 'graduate', 'Medicine, class of 2019', 'Junior doctor. Admissions tests, interviews, and whether medicine is actually for you.', array['medicine','interviews','volunteering']),
      ('a5555555-5555-4555-8555-555555555555'::uuid, 'aisha.rahman@campus.edu', 'Aisha Rahman', 'student', 'Second year, History', 'College paper and debating society. Always around Hall after 6.', array['writing','history','debate']),
      ('a6666666-6666-4666-8666-666666666666'::uuid, 'tom.alvarez@campus.edu', 'Tom Álvarez', 'graduate', 'Architecture, class of 2021', 'Small studio in town. Portfolio reviews welcome, especially if you think yours is not ready.', array['portfolios','design','cities'])
    ) as t(id, email, full_name, role, dept, bio, interests)
  loop
    if not exists (select 1 from auth.users where id = u.id or email = u.email) then
      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, email_change, email_change_token_new, recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email, pw, now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', u.full_name, 'role', u.role),
        now(), now(), '', '', '', ''
      );
      insert into auth.identities (
        id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at, provider_id
      ) values (
        gen_random_uuid(), u.id,
        jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
        'email', now(), now(), now(), u.id::text
      );
    end if;

    insert into profiles(id, full_name, role, verified, dept, bio, interests)
    values (u.id, u.full_name, u.role, true, u.dept, u.bio, u.interests)
    on conflict (id) do update set
      full_name = excluded.full_name,
      role = excluded.role,
      verified = true,
      dept = excluded.dept,
      bio = excluded.bio,
      interests = excluded.interests;
  end loop;
end $$;

delete from posts where author in (
  'a1111111-1111-4111-8111-111111111111',
  'a2222222-2222-4222-8222-222222222222',
  'a3333333-3333-4333-8333-333333333333',
  'a4444444-4444-4444-8444-444444444444',
  'a5555555-5555-4555-8555-555555555555',
  'a6666666-6666-4666-8666-666666666666'
);

insert into posts(author, kind, title, body, topic, status, created_at) values
('a1111111-1111-4111-8111-111111111111','blog','First week away','Nobody tells you the hard part is Sunday evening when you cannot work out who to sit with at dinner. I lasted three days before I rang home and pretended I was fine. Go to one society in the first fortnight, even if you leave after twenty minutes.','campus', 'approved', now() - interval '4 days'),
('a5555555-5555-4555-8555-555555555555','discussion','Is a gap year a bad look?','I want a year to work and sit the tests properly. A teacher said universities will think I am not serious. Has anyone here taken a year and still got in?','applications', 'approved', now() - interval '2 days'),
('a6666666-6666-4666-8666-666666666666','blog','What they actually asked in interviews','Recruiters did not ask me to recite theory. They asked: can you explain a messy problem to a person who does not care about your course code? Three pages in a portfolio beat thirty.','work', 'approved', now() - interval '18 days'),
('a2222222-2222-4222-8222-222222222222','discussion','Office hours are not a trap','If you think the question is too small, that is exactly when to come. Stay after class. That is the whole job.','study', 'approved', now() - interval '1 day'),
('a4444444-4444-4444-8444-444444444444','blog','UCAT: twelve weeks, not six months','I did an hour after dinner, official mocks only. Sleep mattered more than a second question bank.','medicine', 'approved', now() - interval '8 days'),
('a3333333-3333-4333-8333-333333333333','blog','Drop-in is Fridays','If the first fortnight is rocky, come to drop-in on Fridays — no appointment. Fifteen minutes. No speech required.','wellbeing', 'approved', now() - interval '3 days');

insert into replies(post_id, author, body, created_at)
select p.id, 'a3333333-3333-4333-8333-333333333333', 'This is the message I wish every leaver heard.', now() - interval '3 days'
from posts p where p.author = 'a1111111-1111-4111-8111-111111111111' and p.title = 'First week away';

insert into replies(post_id, author, body, created_at)
select p.id, 'a1111111-1111-4111-8111-111111111111', 'I took a year, worked in a shop, sat the tests in January. Be ready to say what the year was for.', now() - interval '1 day'
from posts p where p.title = 'Is a gap year a bad look?';

insert into replies(post_id, author, body, created_at)
select p.id, 'a2222222-2222-4222-8222-222222222222', 'A year with a purpose is ordinary and fine. A year you cannot explain is the problem.', now() - interval '12 hours'
from posts p where p.title = 'Is a gap year a bad look?';

insert into follows(follower, following) values
('a5555555-5555-4555-8555-555555555555','a1111111-1111-4111-8111-111111111111'),
('a5555555-5555-4555-8555-555555555555','a4444444-4444-4444-8444-444444444444'),
('a1111111-1111-4111-8111-111111111111','a6666666-6666-4666-8666-666666666666'),
('a4444444-4444-4444-8444-444444444444','a3333333-3333-4333-8333-333333333333')
on conflict do nothing;

insert into post_likes(post_id, user_id)
select p.id, 'a5555555-5555-4555-8555-555555555555' from posts p where p.title = 'First week away'
on conflict do nothing;
insert into post_likes(post_id, user_id)
select p.id, 'a2222222-2222-4222-8222-222222222222' from posts p where p.title = 'First week away'
on conflict do nothing;
insert into post_likes(post_id, user_id)
select p.id, 'a1111111-1111-4111-8111-111111111111' from posts p where p.title = 'Is a gap year a bad look?'
on conflict do nothing;
