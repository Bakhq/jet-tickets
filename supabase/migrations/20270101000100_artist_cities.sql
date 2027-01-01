begin;
-- Only a trusted operator can assign a verified artist in the database.
create table public.artist_managers (
 artist_slug text references public.artists(slug) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 primary key(user_id,artist_slug)
);
create table public.artist_cities (
 artist_slug text references public.artists(slug) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 city text not null check(city in ('Москва','Санкт-Петербург','Казань','Екатеринбург','Новосибирск','Самара','Уфа','Краснодар','Душанбе','Худжанд','Хорог')),
 primary key(user_id,artist_slug)
);
create index artist_city_totals on public.artist_cities(artist_slug,city);
alter table public.artist_managers enable row level security;
alter table public.artist_cities enable row level security;
revoke all on public.artist_managers, public.artist_cities from public,anon,authenticated;
grant select,insert,update(city),delete on public.artist_cities to authenticated;
create policy city_owner on public.artist_cities for all to authenticated
using (user_id=auth.uid() and (auth.jwt()->>'is_anonymous')='false')
with check (user_id=auth.uid() and (auth.jwt()->>'is_anonymous')='false'
 and exists(select from public.artists a where a.slug=artist_slug and a.published));

create function public.my_artist_dashboard() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'slug',a.slug,'name',a.display_name,'bio',a.description,
 'followers',(select count(*) from public.artist_follows f where f.artist_slug=a.slug),
 'cities',(select coalesce(jsonb_agg(c order by c.total desc,c.city),'[]'::jsonb)
 from (select city,count(*) total from public.artist_cities v where v.artist_slug=a.slug group by city) c)
 ) order by a.display_name),'[]'::jsonb)
 from public.artist_managers m join public.artists a on a.slug=m.artist_slug
 where m.user_id=auth.uid() and (auth.jwt()->>'is_anonymous')='false' and a.published
$$;
revoke all on function public.my_artist_dashboard() from public,anon,authenticated;
grant execute on function public.my_artist_dashboard() to authenticated;
commit;
