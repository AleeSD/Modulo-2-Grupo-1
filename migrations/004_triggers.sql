create or replace function public.apply_sale_item_check_stock()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
declare
  v_stock numeric(12,3);
begin
  select coalesce(stock,0) into v_stock from public.products where id = new.product_id;
  if v_stock < new.qty then
    raise exception 'stock insuficiente';
  end if;
  return new;
end;
$$;

create or replace function public.apply_sale_item_to_stock()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.products set stock = coalesce(stock,0) - new.qty where id = new.product_id;
  return new;
end;
$$;

create or replace function public.set_sales_correlativo()
returns trigger
language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if new.correlativo is null then
    new.correlativo := nextval('public.sales_correlativo_seq');
  end if;
  return new;
end;
$$;

drop trigger if exists trg_sale_item_check_stock on public.sale_items;
create trigger trg_sale_item_check_stock before insert on public.sale_items for each row execute procedure public.apply_sale_item_check_stock();

drop trigger if exists trg_sale_item_stock on public.sale_items;
create trigger trg_sale_item_stock after insert on public.sale_items for each row execute procedure public.apply_sale_item_to_stock();

drop trigger if exists trg_sales_correlativo on public.sales;
create trigger trg_sales_correlativo before insert on public.sales for each row execute procedure public.set_sales_correlativo();
