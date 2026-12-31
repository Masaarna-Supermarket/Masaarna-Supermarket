-- D-64 (1 Jan 2027): staff can open a cancelled order again, and a status chosen by staff stays as chosen.
-- Run once in Supabase → SQL Editor. Safe to run again. Replaces one function; no order, product or setting is changed.
--  · cancelled → any other status: the items are taken from the stock again. Not enough stock: the change is refused with the product id.
--  · automatic steps (Phenix number, driver link, payment) run only when one of those things changes, so they never undo a manual choice.
create or replace function private.orders_events() returns trigger language plpgsql security definer set search_path = public as $$
declare t text; ms bigint := (extract(epoch from now()) * 1000)::bigint; note text; l record; k text; moved boolean := false;
begin
  if new.status = 'done' and old.status <> 'done' and coalesce(new.data->>'phenixInvoice', '') = '' then
    new.status := old.status; new.history := old.history; new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(old.status)), '{history}', coalesce(old.history, '[]'::jsonb));
  end if;
  -- opened again: take the items from the stock once more (only when they were given back)
  if old.status = 'cancelled' and new.status <> 'cancelled' then
    if coalesce((old.data->>'restocked')::boolean, false) then
      for l in select x->>'id' as id, sum((x->>'qty')::int)::int as q from jsonb_array_elements(new.data->'lines') x where coalesce((x->>'missing')::boolean, false) = false group by 1 order by 1 loop
        update products set data = jsonb_set(data, '{stock}', to_jsonb(coalesce((data->>'stock')::int, 0) - l.q)), updated_at = now() where id = l.id and coalesce((data->>'stock')::int, 0) >= l.q;
        if not found and exists (select 1 from products where id = l.id) then raise exception 'NO_STOCK:%', l.id; end if;
      end loop;
    end if;
    new.data := new.data - 'restocked';
  end if;
  foreach k in array array['phenixInvoice', 'inPhenix', 'pickedAt', 'deliveredAt', 'paid'] loop
    if new.data->k is distinct from old.data->k then moved := true; end if;
  end loop;
  if moved then
    t := private.order_target(new.data, new.status);
    if t <> new.status then
      note := case t when 'preparing' then 'auto: in Phenix' || coalesce(' #' || nullif(new.data->>'phenixInvoice', ''), '')
                     when 'out' then 'auto: driver picked up' when 'done' then 'auto: delivered & paid' else 'auto' end;
      new.status := t;
      new.history := coalesce(new.history, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('status', t, 'at', ms, 'note', note));
      new.data := jsonb_set(jsonb_set(new.data, '{status}', to_jsonb(t)), '{history}', new.history);
    end if;
  end if;
  -- cancelled: every item that was not marked "not available" goes back on the shelf, once
  if new.status = 'cancelled' and old.status <> 'cancelled' and coalesce((new.data->>'restocked')::boolean, false) = false then
    for l in select x->>'id' as id, sum((x->>'qty')::int) as q from jsonb_array_elements(new.data->'lines') x where coalesce((x->>'missing')::boolean, false) = false group by 1 loop
      update products set data = jsonb_set(data, '{stock}', to_jsonb(coalesce((data->>'stock')::int, 0) + l.q::int)), updated_at = now() where id = l.id;
    end loop;
    new.data := jsonb_set(new.data, '{restocked}', 'true');
  end if;
  return new;
end $$;
