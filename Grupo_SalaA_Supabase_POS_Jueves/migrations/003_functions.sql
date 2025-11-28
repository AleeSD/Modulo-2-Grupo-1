-- 003_functions.sql
-- Funciones que consume el POS

create or replace function public.fn_registrar_venta(
  p_user_id uuid,
  p_payment_method text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := coalesce(p_user_id, auth.uid());
  v_cash_session_id uuid;
  v_sale_id uuid;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta requiere al menos un item';
  end if;

  select id into v_cash_session_id
  from public.cash_sessions
  where user_id = v_user
    and status = 'abierta'
  order by opened_at desc
  limit 1;

  if v_cash_session_id is null then
    raise exception 'El usuario no tiene una caja abierta';
  end if;

  insert into public.sales_header (user_id, cash_session_id, payment_method)
  values (v_user, v_cash_session_id, p_payment_method)
  returning id into v_sale_id;

  insert into public.sales_detail (sale_id, product_id, quantity, unit_price, subtotal)
  select
    v_sale_id,
    (item->>'product_id')::bigint,
    ((item->>'quantity')::numeric(10,3)),
    ((item->>'unit_price')::numeric(10,2)),
    round(((item->>'quantity')::numeric(10,3) * (item->>'unit_price')::numeric(10,2)), 2)
  from jsonb_array_elements(p_items) as item;

  update public.sales_header
  set total = (
        select coalesce(sum(subtotal), 0) from public.sales_detail where sale_id = v_sale_id
      ),
      total_items = (
        select coalesce(sum(quantity), 0) from public.sales_detail where sale_id = v_sale_id
      )
  where id = v_sale_id;

  insert into public.cash_movements (cash_session_id, user_id, type, amount, note)
  select
    v_cash_session_id,
    v_user,
    'ingreso',
    total,
    concat('Venta #', v_sale_id)
  from public.sales_header
  where id = v_sale_id;

  return v_sale_id;
end;
$$;

create or replace function public.fn_validar_apertura_caja(p_user_id uuid default auth.uid())
returns table (
  is_open boolean,
  mensaje text,
  cash_session_id uuid,
  opened_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  select
    exists (
      select 1 from public.cash_sessions cs
      where cs.user_id = coalesce(p_user_id, auth.uid())
        and cs.status = 'abierta'
    ) as is_open,
    case
      when exists (
        select 1 from public.cash_sessions cs
        where cs.user_id = coalesce(p_user_id, auth.uid())
          and cs.status = 'abierta'
      ) then 'Caja aperturada'
      else 'No existe una apertura activa'
    end as mensaje,
    (
      select cs.id from public.cash_sessions cs
      where cs.user_id = coalesce(p_user_id, auth.uid())
        and cs.status = 'abierta'
      order by cs.opened_at desc limit 1
    ) as cash_session_id,
    (
      select cs.opened_at from public.cash_sessions cs
      where cs.user_id = coalesce(p_user_id, auth.uid())
        and cs.status = 'abierta'
      order by cs.opened_at desc limit 1
    ) as opened_at;
end;
$$;

create or replace function public.fn_obtener_dashboard_caja(
  p_fecha date default timezone('utc', now())::date,
  p_user_id uuid default auth.uid()
)
returns table (
  total_vendido numeric,
  totales_pago jsonb,
  movimientos jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_es_admin boolean := public.is_admin();
begin
  return query
  with ventas as (
    select sh.id, sh.user_id, sh.total, sh.payment_method, sh.created_at
    from public.sales_header sh
    where sh.created_at::date = p_fecha
      and (
        v_es_admin
        or sh.user_id = coalesce(p_user_id, auth.uid())
      )
  ),
  totales_por_pago as (
    select v.payment_method, coalesce(sum(v.total), 0) as total
    from ventas v
    group by v.payment_method
  )
  select
    coalesce((select sum(v.total) from ventas v), 0) as total_vendido,
    coalesce(
      (select jsonb_object_agg(tpp.payment_method, tpp.total)
       from totales_por_pago tpp),
      '{}'::jsonb
    ) as totales_pago,
    coalesce(
      (
        select jsonb_agg(jsonb_build_object(
          'id', cm.id,
          'type', cm.type,
          'direction', cm.direction,
          'amount', cm.amount,
          'note', cm.note,
          'created_at', cm.created_at,
          'cash_session_id', cm.cash_session_id
        ) order by cm.created_at desc)
        from public.cash_movements cm
        where cm.created_at::date = p_fecha
          and (
            v_es_admin
            or cm.user_id = coalesce(p_user_id, auth.uid())
          )
      ),
      '[]'::jsonb
    ) as movimientos;
end;
$$;

