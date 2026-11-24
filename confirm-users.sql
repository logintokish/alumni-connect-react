-- Run once in Supabase → SQL Editor, then sign in again.
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now()),
    confirmed_at = coalesce(confirmed_at, now())
where email_confirmed_at is null;

update auth.identities
set identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email_verified}', 'true', true)
where provider = 'email';
