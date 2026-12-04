-- Friend requests: run once in Supabase → SQL Editor. Safe to re-run.
-- A row in follows is now a request from `follower` to `following`.
-- It stays 'pending' until the other person accepts it.

-- Existing rows were one-click adds; keep them as accepted friendships.
alter table follows add column if not exists status text not null default 'accepted';
alter table follows alter column status set default 'pending';
alter table follows drop constraint if exists follows_status_check;
alter table follows add constraint follows_status_check check (status in ('pending', 'accepted'));
create index if not exists follows_following_idx on follows(following, status);

drop policy if exists "follows read" on follows;
drop policy if exists "follows create" on follows;
drop policy if exists "follows update" on follows;
drop policy if exists "follows delete" on follows;

create policy "follows read" on follows for select to authenticated using (true);

-- You can only send a pending request, and not if they already sent one to you.
create policy "follows create" on follows for insert to authenticated
  with check (
    follower = auth.uid() and status = 'pending'
    and not exists (select 1 from follows f where f.follower = follows.following and f.following = auth.uid())
  );

-- Only the person who received the request can accept it.
create policy "follows update" on follows for update to authenticated
  using (following = auth.uid())
  with check (following = auth.uid() and status = 'accepted');

-- Either side can cancel, decline or unfriend.
create policy "follows delete" on follows for delete to authenticated
  using (follower = auth.uid() or following = auth.uid());

revoke update on follows from authenticated;
grant select, insert, delete on follows to authenticated;
grant update (status) on follows to authenticated;
