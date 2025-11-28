alter table public.categories add constraint categories_name_unique unique (name);

alter table public.products alter column stock set default 0;
alter table public.products add constraint products_price_nonneg check (price >= 0);

alter table public.sales alter column total set not null;

alter table public.sale_items add constraint sale_items_qty_positive check (qty > 0);
