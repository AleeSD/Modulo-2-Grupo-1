-- 004_triggers.sql
-- Funciones y disparadores obligatorios

create or replace function public.fn_generar_correlativo()
returns trigger as $$
begin
  if new.correlativo is null then
    new.correlativo := nextval('public.sales_correlativo_seq');
  end if;
  return new;
end;
$$ language plpgsql;

create or replace function public.fn_actualizar_stock_en_venta()
returns trigger as $$
declare
  v_stock numeric(12,3);
begin
  select stock into v_stock
  from public.products
  where id = new.product_id
  for update;

  if v_stock is null then
    raise exception 'Producto % no existe', new.product_id;
  end if;

  if v_stock < new.quantity then
    raise exception 'Stock insuficiente para el producto %, disponible: %, solicitado: %',
      new.product_id, v_stock, new.quantity;
  end if;

  update public.products
  set stock = stock - new.quantity
  where id = new.product_id;

  new.subtotal := round(new.quantity * new.unit_price, 2);
  return new;
end;
$$ language plpgsql;

create or replace function public.fn_log_apertura()
returns trigger as $$
begin
  insert into public.cash_movements (cash_session_id, user_id, type, amount, note)
  values (new.id, new.user_id, 'apertura', new.opening_amount, coalesce(new.note, 'Apertura registrada'));
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_sales_correlativo on public.sales_header;
create trigger trg_sales_correlativo
before insert on public.sales_header
for each row execute function public.fn_generar_correlativo();

drop trigger if exists trg_sales_detail_stock on public.sales_detail;
create trigger trg_sales_detail_stock
before insert on public.sales_detail
for each row execute function public.fn_actualizar_stock_en_venta();

drop trigger if exists trg_cash_session_log_opening on public.cash_sessions;
create trigger trg_cash_session_log_opening
after insert on public.cash_sessions
for each row execute function public.fn_log_apertura();

