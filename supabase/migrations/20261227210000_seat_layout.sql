begin;
alter table public.events
 add column seat_columns smallint not null default 0,
 add column seat_aisle boolean not null default false,
 add constraint event_seat_layout_valid check (
   (seat_columns=0 and not seat_aisle) or
   (seat_columns between 2 and 30 and free_registration_enabled is false)
 );
commit;
