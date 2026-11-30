alter table public.group_rides
  add column if not exists destination_location text,
  add column if not exists route_coords jsonb not null default '[]'::jsonb,
  add column if not exists banner_url text;

insert into storage.buckets (id, name, public)
values ('group-ride-banners', 'group-ride-banners', true)
on conflict (id) do update set public = true;

drop policy if exists "group ride banners public read" on storage.objects;
create policy "group ride banners public read" on storage.objects
  for select using (bucket_id = 'group-ride-banners');

drop policy if exists "group ride banners admin upload" on storage.objects;
create policy "group ride banners admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'group-ride-banners' and public.is_admin());

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'group_rides'
  ) then
    alter publication supabase_realtime add table public.group_rides;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
