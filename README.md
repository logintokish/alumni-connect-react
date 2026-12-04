# Alumni Connect (React + Supabase)

A private school network: blogs, discussions, a people directory, mentors, events, jobs and counselling-staff review.

## Setup

1. Supabase → SQL Editor: run `schema.sql` (set your school's email domain in `allowed_domains` first).
   If you already ran an older `schema.sql`, run `schema-additions.sql` instead — it adds events, RSVPs, jobs, follows and guidance-book authors.
2. Copy `.env.example` to `.env` and paste your anon key (Project Settings → API). Set `VITE_SCHOOL_NAME`.
3. `npm install` then `npm run dev`
4. In Supabase → Authentication → Providers → Email: turn **Email** on, then turn **Confirm email** off (otherwise you cannot sign in until a confirmation email arrives). Save.
5. Create an account in the app, then run the "first admin" SQL at the bottom of `schema.sql` with your email.
6. Deploy: `npm run build`, set the same three `VITE_` variables on the host, and add the live site URL under Supabase Authentication → URL Configuration (Site URL + Redirect URLs). For Render that is `https://alumni-connect-react.onrender.com`.
