-- Spustit pouze v NOVÉM projektu Supabase. Nahraď UUID správce.
create table public.turnaj (id integer primary key check(id=1), data jsonb not null, updated_at timestamptz not null default now());
insert into public.turnaj(id,data) values (1,'{"edition":11,"year":2026,"teams":[],"matches":[],"locked":false}');
alter table public.turnaj enable row level security;
revoke all on public.turnaj from anon, authenticated;
grant select on public.turnaj to anon, authenticated;
grant update(data,updated_at) on public.turnaj to authenticated;
create policy public_read on public.turnaj for select to anon,authenticated using (true);
create policy admin_update on public.turnaj for update to authenticated using (auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid) with check (auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid);
