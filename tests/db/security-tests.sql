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
\echo T20 Phenix invoice number → Preparing automatically (no status click)
reset role; select set_config('t.oid', (select id from orders where data#>>'{customer,name}' = 'Near' order by created_at desc limit 1), false);
set role authenticated; select set_config('request.jwt.claims', '{"email":"clerk@test.ae"}', false);
update orders set data = jsonb_set(data, '{phenixInvoice}', '"INV-5531"') where id = current_setting('t.oid');
reset role; select status = 'preparing' and history->-1->>'note' like 'auto: in Phenix #INV-5531' from orders where id = current_setting('t.oid');
\echo T21 driver link: wrong token refused, right token → Out for delivery → Delivered + cash → Completed
set role anon;
select driver_order(current_setting('t.oid'), 'wrong-token-wrong-token') is null;
reset role; select set_config('t.tok', (select driver_token from orders where id = current_setting('t.oid')), false); set role anon;
select (driver_action(current_setting('t.oid'), current_setting('t.tok'), 'picked'))->>'status' = 'out';
select (driver_action(current_setting('t.oid'), current_setting('t.tok'), 'delivered', 45.5))->>'status' = 'done';
\echo T22 closed order: driver cannot change it again (ORDER_CLOSED)
select driver_action(current_setting('t.oid'), current_setting('t.tok'), 'picked');
\echo T23 anon cannot mark an order paid; customer tracking never shows the driver token
select mark_paid(current_setting('t.oid'), 'card', 'x', 1);
select (track_order(r.number, '+971506666666') ? 'driver_token') = false from (select number from orders where id = current_setting('t.oid')) r;
\echo T24 visitors and staff (not owner) cannot see or make backups
set role anon; select count(*) = 0 from backups;
select backup_now();
set role authenticated; select set_config('request.jwt.claims', '{"email":"clerk@test.ae"}', false); select count(*) = 0 from backups;
select backup_now();
\echo T25 owner: backup, change a price by mistake, restore products only → price back, safety copy made, orders untouched
select set_config('request.jwt.claims', '{"email":"owner@test.ae"}', false);
select set_config('t.bk', backup_now()::text, false);
reset role; select set_config('t.p', (select data->>'price' from products where id = :'pid'), false); select set_config('t.n', (select count(*)::text from orders), false);
update products set data = jsonb_set(data, '{price}', '999') where id = :'pid';
set role authenticated; select set_config('request.jwt.claims', '{"email":"owner@test.ae"}', false);
select (restore_backup(current_setting('t.bk')::bigint, array['products']))->>'safety' is not null;
reset role; select data->>'price' = current_setting('t.p') from products where id = :'pid';
select count(*)::text = current_setting('t.n') from orders;
select count(*) >= 1 from backups where kind = 'pre-restore';
\echo T26 features (D-54): everyone reads, visitors and staff without "Edit categories" cannot write
reset role; insert into features values ('origin', '{"id":"origin","name":{"en":"Origin","ar":"المنشأ"},"kind":"select","values":[],"filter":true,"onPage":true,"cats":[],"sort":1,"active":true}');
set role anon; select set_config('request.jwt.claims','{}',false); select count(*) = 1 from features;
insert into features values ('hack', '{}');
set role authenticated; select set_config('request.jwt.claims', '{"email":"mgr@test.ae"}', false);
insert into features values ('hack2', '{}');
with u as (update features set data = '{}' returning 1) select count(*) = 0 from u;
\echo T27 owner edits features; backup + restore brings a deleted feature back
select set_config('request.jwt.claims', '{"email":"owner@test.ae"}', false);
insert into features values ('diet', '{"id":"diet"}'); select count(*) = 2 from features;
select set_config('t.bk2', backup_now()::text, false);
delete from features where id = 'diet'; select count(*) = 1 from features;
select (restore_backup(current_setting('t.bk2')::bigint, array['features']))->>'safety' is not null;
select count(*) = 2 from features;
\echo T28 settings scope (D-55): marketing staff change collections/offers only; page staff cannot touch payments or prices; owner can change all
reset role; insert into staff (email,name,owner,perms) values ('mkt@test.ae','Mkt',false,'{marketing.edit}'),('pg@test.ae','Pages',false,'{content.edit}');
set role authenticated; select set_config('request.jwt.claims', '{"email":"mkt@test.ae"}', false);
with u as (update settings set data = data || '{"offers":{"emoji":"🔥"}}' where id = 1 returning 1) select count(*) = 1 from u;
update settings set data = data || '{"vatRate":0}' where id = 1;
select set_config('request.jwt.claims', '{"email":"pg@test.ae"}', false);
update settings set data = jsonb_set(data, '{payments,cod}', 'false') where id = 1;
with u as (update settings set data = data || '{"pages":{"about":{"en":"Hi","ar":"مرحبا"}}}' where id = 1 returning 1) select count(*) = 1 from u;
select set_config('request.jwt.claims', '{"email":"clerk@test.ae"}', false);
with u as (update settings set data = data || '{"offers":{"emoji":"x"}}' where id = 1 returning 1) select count(*) = 0 from u;
select set_config('request.jwt.claims', '{"email":"owner@test.ae"}', false);
with u as (update settings set data = data || '{"storeOpen":true}' where id = 1 returning 1) select count(*) = 1 from u;
reset role; select data->'offers'->>'emoji' = '🔥' and data->'pages'->'about'->>'en' = 'Hi' from settings;
\echo T29 batches + staff_config (D-56): customers can never read expiry data; staff read; only "Edit products" writes
reset role; insert into batches values ('b1', '{"product":"p1","qty":5,"expires":"2026-12-01"}'); insert into staff_config values ('expiry', '{"warnDays":5}');
set role anon; select set_config('request.jwt.claims','{}',false);
select count(*) from batches;
select count(*) from staff_config;
set role authenticated; select set_config('request.jwt.claims', '{"email":"clerk@test.ae"}', false);
select count(*) = 1 from batches;
insert into batches values ('b2', '{}');
select set_config('request.jwt.claims', '{"email":"owner@test.ae"}', false);
with u as (insert into batches values ('b3', '{"product":"p1","qty":1,"expires":"2026-12-09"}') returning 1) select count(*) = 1 from u;
\echo T30 offer ends by itself when its quantity is sold (floor) and when its time is over (restore exact prices)
reset role;
select id as pid from products where coalesce((data->>'stock')::int,0) >= 5 and coalesce(jsonb_array_length(data->'variants'),0) = 0 limit 1 \gset
update products set data = data || jsonb_build_object('price', 2, 'oldPrice', 4, 'offer', jsonb_build_object('floor', (data->>'stock')::int - 2, 'restore', jsonb_build_object('price', 4, 'oldPrice', null, 'variants', '[]'::jsonb))) where id = :'pid';
select (data->>'price')::numeric = 2 and data ? 'offer' from products where id = :'pid';
update products set data = jsonb_set(data, '{stock}', to_jsonb((data->>'stock')::int - 2)) where id = :'pid';
select (data->>'price')::numeric = 4 and not data ? 'offer' and data->'oldPrice' = 'null'::jsonb from products where id = :'pid';
update products set data = data || jsonb_build_object('price', 3, 'oldPrice', 4, 'offer', jsonb_build_object('until', 1000, 'restore', jsonb_build_object('price', 4, 'oldPrice', null, 'variants', '[]'::jsonb))) where id = :'pid';
select private.end_due_offers() >= 1;
select (data->>'price')::numeric = 4 and not data ? 'offer' from products where id = :'pid';
update products set data = data || jsonb_build_object('price', 3, 'oldPrice', 4, 'offer', jsonb_build_object('until', 9999999999999)) where id = :'pid';
select private.end_due_offers() = 0;
set role anon; select private.end_due_offers();
