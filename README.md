# Campus (college network)

A private Facebook-style campus: news feed, people, follow, like and comment. Data lives in Supabase.

## Setup

1. Supabase → SQL Editor, in this order:
   - `schema.sql` (new project) **or** `schema-additions.sql` (existing project)
   - `seed.sql` (loads 6 classmates, posts, comments, follows)
   - `confirm-users.sql` if old accounts cannot sign in
2. Authentication → Providers → Email: Email **on**, Confirm email **off**
3. Authentication → URL Configuration: add your live site, e.g. `https://alumni-connect-react-1.onrender.com` and `https://alumni-connect-react-1.onrender.com/**`
4. Copy `.env.example` to `.env` with your anon key. Set `VITE_SCHOOL_NAME`.
5. `npm install` then `npm run dev`

Seed logins (password `Campus123!`):

- `priya.nair@campus.edu`
- `aisha.rahman@campus.edu`
- `james.okonkwo@campus.edu`

On Render: build `npm run build`, publish `dist`, set the three `VITE_` env vars, then **Clear build cache & deploy**.
