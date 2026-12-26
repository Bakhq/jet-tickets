-- Disposable empty PostgreSQL database only. Never run on a Supabase project.
create role anon;
create role authenticated;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
create table profiles(id uuid,role text);
create table events(id uuid,organizer_id uuid,status text,title text,event_date date,event_time time,city text,address text,venue text);
create table ticket_tiers(id uuid primary key,event_id uuid,archived boolean,price numeric,name text);
insert into auth.users select gen_random_uuid() from generate_series(1,4);
insert into profiles select id,'organizer' from auth.users;
insert into events select gen_random_uuid(),id,'active','Test',current_date+10,'18:00','Москва','A','B' from profiles;
insert into ticket_tiers select gen_random_uuid(),id,false,2000,'Test' from events;
