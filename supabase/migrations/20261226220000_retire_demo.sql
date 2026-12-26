begin;
-- Keep historical sandbox rows isolated. Old clients cannot reserve, issue or scan.
revoke execute on function public.demo_cart(text,uuid,integer[],text,uuid,numeric) from public,anon,authenticated;
revoke execute on function public.demo_wallet(text,uuid,uuid,text,text) from public,anon,authenticated;
commit;
