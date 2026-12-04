-- Run once in Supabase → SQL Editor, then sign in again.
-- confirmed_at is generated from email_confirmed_at and cannot be set directly.
update auth.users
set email_confirmed_at = coalesce(email_confirmed_at, now())
where email_confirmed_at is null;

update auth.identities
set identity_data = jsonb_set(coalesce(identity_data, '{}'::jsonb), '{email_verified}', 'true', true)
where provider = 'email';
