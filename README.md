# Alumni Connect (React + Supabase)

A private school network: blogs, discussions, a people directory, mentors, events, jobs and counselling-staff review.

## Setup

1. Supabase → SQL Editor: run `schema.sql` (set your school's email domain in `allowed_domains` first).
   If you already ran an older `schema.sql`, run `schema-additions.sql` instead — it adds events, RSVPs and the jobs board.
2. Copy `.env.example` to `.env` and paste your anon key (Project Settings → API). Set `VITE_SCHOOL_NAME`.
3. `npm install` then `npm run dev`
4. In Supabase → Authentication → Providers → Email: turn **Email** on, then turn **Confirm email** off (otherwise you cannot sign in until a confirmation email arrives). Save.
5. Create an account in the app, then run the "first admin" SQL at the bottom of `schema.sql` with your email.
5. Deploy: `npm run build`, upload `dist/` to Netlify, Vercel or GitHub Pages, set the same three `VITE_` variables there, and add the site address under Authentication → URL Configuration.
