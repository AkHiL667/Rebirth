create table if not exists public.rebirth_private (
 owner uuid primary key default auth.uid() references auth.users(id),
 revision uuid not null,
 data jsonb not null
);
alter table public.rebirth_private enable row level security;
revoke all on public.rebirth_private from anon;
grant select,insert,update on public.rebirth_private to authenticated;
drop policy if exists own_backup on public.rebirth_private;
create policy own_backup on public.rebirth_private for all to authenticated
using (owner=auth.uid()) with check (owner=auth.uid());
