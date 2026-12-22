-- Extend the disposable Security Shield fixture to mirror real pricing columns.
ALTER TABLE public.ticket_tiers ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE public.ticket_tiers ADD COLUMN name text NOT NULL DEFAULT 'Входной билет';
ALTER TABLE public.ticket_tiers ADD COLUMN capacity integer NOT NULL DEFAULT 0;
ALTER TABLE public.ticket_tiers ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
ALTER TABLE public.order_items ADD COLUMN tier_id uuid REFERENCES public.ticket_tiers(id);
ALTER TABLE public.order_items ADD COLUMN price integer NOT NULL DEFAULT 1500;
UPDATE public.order_items SET tier_id='50000000-0000-4000-8000-000000000001';
-- New isolated examples independent of changes made by earlier assertions.
INSERT INTO public.events(id,organizer_id,slug,title,status,event_date,free_registration_enabled) VALUES
 ('20000000-0000-4000-8000-000000000010','10000000-0000-4000-8000-000000000002','price-pending','Pending test','pending_review','2099-05-02',false),
 ('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000002','price-active','Active test','active','2099-05-02',false),
 ('20000000-0000-4000-8000-000000000012','10000000-0000-4000-8000-000000000002','price-free','Free test','active','2099-05-02',true),
 ('20000000-0000-4000-8000-000000000013','10000000-0000-4000-8000-000000000002','price-past','Past test','active','2000-01-01',false);
INSERT INTO public.ticket_tiers(id,event_id,price,capacity) VALUES
 ('50000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000011',1500,100);
-- Preserve a referenced historical tier, using an eligible active event to
-- confirm the order-history check (rather than an event-date rejection).
UPDATE public.events SET event_date='2099-05-02' WHERE slug='public-event';
