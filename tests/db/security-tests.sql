-- Database security tests (run on a throwaway local Postgres, never on the live project):
--   psql -f tests/db/fake-supabase.sql; psql -f supabase/schema.sql (pg_cron line removed); seeds; psql -At -f tests/db/security-tests.sql
\set QUIET on
select id as pid, data->>'price' as price, (select id from zones limit 1) as zone from products where (data->>'active')::boolean and (data->>'stock')::int >= 15 and (data->>'price')::numeric >= 4 and jsonb_array_length(data->'variants') = 0 limit 1 \gset
insert into staff (email,name,owner,perms) values ('owner@test.ae','Owner',true,'{}'),('clerk@test.ae','Clerk',false,'{orders.view,orders.status}'),('mgr@test.ae','Mgr',false,'{products.edit,staff.manage}');
set role anon; select set_config('request.jwt.claims','{}',false);
\echo T1 anon sees only active products
select count(*) = (select 466) from products;
\echo T2 anon cannot add a product
insert into products values ('hack','{"active":true}');
\echo T3 anon cannot change settings (0 rows)
with u as (update settings set data = '{}' returning 1) select count(*)=0 from u;
\echo T4 anon sees no orders, no staff, no log
select (select count(*) from orders)+(select count(*) from staff)+(select count(*) from activity_log) = 0;
\echo T5 anon places order with a fake low price: server uses real price, VAT 0 without TRN
select (r->>'number') like 'MS-%' , (r->'lines'->0->>'price')::numeric = :'price'::numeric, (r->>'vat')::numeric = 0 from (select place_order(('{"customer":{"name":"Test","phone":"+971501234567"},"method":"delivery","address":{"zone":"z1","building":"x","lat":25.2650,"lng":55.5900},"lines":[{"id":"' || :'pid' || '","qty":15,"price":0.01}],"slot":{"key":"k1"},"payment":"cod"}')::jsonb) r) x;
\echo T6 track with right phone works, wrong phone gets nothing
select track_order('MS-1001','0501234567') is not null, track_order('MS-1001','0509999999') is null;
\echo T7 anon cannot run the automation job
select auto_advance_orders();
\echo T8 anon cannot read the order sequence
select nextval('order_seq');
reset role; set role authenticated;
select set_config('request.jwt.claims','{"email":"clerk@test.ae"}',false);
\echo T9 clerk (orders only) sees the order but cannot edit products
select count(*) = 1 from orders;
with u as (update products set data = data where id = :'pid' returning 1) select count(*)=0 from u;
\echo T10 manager with products.edit can edit products
select set_config('request.jwt.claims','{"email":"mgr@test.ae"}',false);
with u as (update products set data = jsonb_set(data,'{price}','9.99') where id = :'pid' returning 1) select count(*)=1 from u;
\echo T11 manager (staff.manage, not owner) cannot create an owner
insert into staff (email,name,owner) values ('evil@test.ae','Evil',true);
\echo T12 manager cannot change settings
with u as (update settings set data = data returning 1) select count(*)=0 from u;
select set_config('request.jwt.claims','{"email":"owner@test.ae"}',false);
\echo T13 owner saves settings with a PIN: PIN is stripped
update settings set data = data || '{"adminPin":"1234","staff":[1]}';
select data ? 'adminPin' or data ? 'staff' from settings;
\echo T14 unknown signed-in user is not staff
select set_config('request.jwt.claims','{"email":"random@gmail.com"}',false);
select count(*) = 0 from orders; with u as (update products set data = data returning 1) select count(*)=0 from u;
\echo T15 same checkout key twice = one order only
reset role; set role anon;
select (place_order(('{"idem":"k-dup","customer":{"name":"Dup","phone":"+971501111111"},"method":"pickup","lines":[{"id":"' || :'pid' || '","qty":1}],"slot":{"key":"kd"},"payment":"cod"}')::jsonb))->>'number' = (place_order(('{"idem":"k-dup","customer":{"name":"Dup","phone":"+971501111111"},"method":"pickup","lines":[{"id":"' || :'pid' || '","qty":1}],"slot":{"key":"kd"},"payment":"cod"}')::jsonb))->>'number';
\echo T16 last item: first order wins, second gets NO_STOCK
reset role; update products set data = jsonb_set(data, '{stock}', '1') where id = :'pid'; set role anon;
select (place_order(('{"customer":{"name":"First","phone":"+971502222222"},"method":"pickup","lines":[{"id":"' || :'pid' || '","qty":1}],"slot":{"key":"kl"},"payment":"cod"}')::jsonb))->>'number' like 'MS-%';
select place_order(('{"customer":{"name":"Second","phone":"+971503333333"},"method":"pickup","lines":[{"id":"' || :'pid' || '","qty":1}],"slot":{"key":"kl"},"payment":"cod"}')::jsonb);
\echo T17 delivery without a map pin is refused (NEED_LOCATION)
reset role; update products set data = jsonb_set(data, '{stock}', '50') where id = :'pid'; set role anon;
select place_order(('{"customer":{"name":"NoPin","phone":"+971504444444"},"method":"delivery","address":{"zone":"z1","building":"x"},"lines":[{"id":"' || :'pid' || '","qty":15}],"slot":{"key":"kp"},"payment":"cod"}')::jsonb);
\echo T18 delivery 5 km away is refused (TOO_FAR), stock not taken
select place_order(('{"customer":{"name":"Far","phone":"+971505555555"},"method":"delivery","address":{"zone":"z1","building":"x","lat":25.3069,"lng":55.5870},"lines":[{"id":"' || :'pid' || '","qty":15}],"slot":{"key":"kf"},"payment":"cod"}')::jsonb);
reset role; select (data->>'stock')::int = 50 from products where id = :'pid'; set role anon;
\echo T19 delivery 0.4 km away is accepted and the server writes the distance
select (r#>>'{address,km}')::numeric between 0.3 and 0.6 from (select place_order(('{"customer":{"name":"Near","phone":"+971506666666"},"method":"delivery","address":{"zone":"z1","building":"x","lat":25.2650,"lng":55.5900,"km":0},"lines":[{"id":"' || :'pid' || '","qty":15}],"slot":{"key":"kn"},"payment":"cod"}')::jsonb) r) x;
