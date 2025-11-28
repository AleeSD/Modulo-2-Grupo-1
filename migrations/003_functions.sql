create or replace function public.fn_validar_apertura_caja(user_id uuid)
returns boolean
language sql stable security definer set search_path = pg_catalog, public as $$
  select exists(
    select 1 from public.cash_openings o where o.user_id = user_id and o.closed_at is null
  );
$$;

create or replace function public.fn_abrir_caja(user_id uuid, amount numeric, note text)
returns boolean
language sql volatile security definer set search_path = pg_catalog, public as $$
  insert into public.cash_openings(user_id, initial_amount, note) values (user_id, amount, note);
  select true;
$$;

create or replace function public.fn_registrar_venta(user_id uuid, payment_method text, items jsonb)
returns bigint
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_total numeric(12,2);
  v_sale_id bigint;
begin
  if not (public.is_admin() or public.is_cashier()) then
    raise exception 'no autorizado';
  end if;
  if not exists(select 1 from public.cash_openings o where o.user_id = user_id and o.closed_at is null) then
    raise exception 'caja no abierta';
  end if;
  select coalesce(sum((x->>'unit_price')::numeric * (x->>'qty')::numeric),0) into v_total
  from jsonb_array_elements(items) x;
  insert into public.sales(cashier_id, payment_method, total) values (user_id, payment_method, v_total) returning id into v_sale_id;
  insert into public.sale_items(sale_id, product_id, qty, unit_price)
  select v_sale_id, (x->>'product_id')::bigint, (x->>'qty')::numeric, (x->>'unit_price')::numeric
  from jsonb_array_elements(items) x;
  return v_sale_id;
end;
$$;

create or replace function public.fn_obtener_dashboard_caja(user_id uuid, as_admin boolean)
returns jsonb
language sql stable security definer set search_path = pg_catalog, public as $$
  with s as (
    select * from public.sales where date_trunc('day', created_at) = date_trunc('day', now())
      and (as_admin or cashier_id = user_id)
  ),
  t as (
    select coalesce(sum(total),0) as total_vendido from s
  ),
  pm as (
    select payment_method, coalesce(sum(total),0) as total from s group by payment_method
  ),
  im as (
    select count(*) as movimientos from public.inventory_movements where date_trunc('day', created_at) = date_trunc('day', now())
  )
  select jsonb_build_object(
    'total_vendido', (select total_vendido from t),
    'por_metodo', (select jsonb_agg(jsonb_build_object('payment_method', payment_method, 'total', total)) from pm),
    'movimientos', (select movimientos from im)
  );
$$;
