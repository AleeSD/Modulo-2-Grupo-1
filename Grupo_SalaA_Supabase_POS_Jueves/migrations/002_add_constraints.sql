-- 002_add_constraints.sql
-- Índices, políticas RLS y funciones utilitarias mínimas

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_name on public.products(lower(name));
create index if not exists idx_sales_header_user on public.sales_header(user_id);
create index if not exists idx_sales_header_payment on public.sales_header(payment_method);
create index if not exists idx_sales_detail_sale on public.sales_detail(sale_id);
create index if not exists idx_sales_detail_product on public.sales_detail(product_id);
create index if not exists idx_cash_movements_user on public.cash_movements(user_id);
create index if not exists idx_cash_movements_session on public.cash_movements(cash_session_id);

create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'role', 'cajero'))
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  result boolean;
begin
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  ) into result;
  return coalesce(result, false);
end;
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sales_header enable row level security;
alter table public.sales_detail enable row level security;
alter table public.cash_movements enable row level security;
alter table public.cash_sessions enable row level security;

drop policy if exists "Ver perfil propio" on public.profiles;
drop policy if exists "Admin ve todo profiles (JWT)" on public.profiles;
create policy "Ver perfil propio"
  on public.profiles for select
  using (auth.uid() = id);
create policy "Admin ve todo profiles (JWT)"
  on public.profiles for select
  using (public.is_admin());

drop policy if exists "Ver productos publico" on public.products;
drop policy if exists "Admin gestiona productos" on public.products;
create policy "Ver productos publico"
  on public.products for select using (true);
create policy "Admin gestiona productos"
  on public.products for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Ver categorias publico" on public.categories;
drop policy if exists "Admin gestiona categorias" on public.categories;
create policy "Ver categorias publico"
  on public.categories for select using (true);
create policy "Admin gestiona categorias"
  on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Cajero ve sus ventas" on public.sales_header;
drop policy if exists "Admin ve todas las ventas (JWT)" on public.sales_header;
drop policy if exists "Cajeros pueden crear ventas" on public.sales_header;
create policy "Cajero ve sus ventas"
  on public.sales_header for select using (auth.uid() = user_id or public.is_admin());
create policy "Admin gestiona ventas"
  on public.sales_header for all using (public.is_admin()) with check (public.is_admin());
create policy "Cajeros crean ventas"
  on public.sales_header for insert with check (auth.uid() = user_id);

drop policy if exists "Ver detalles segun cabecera" on public.sales_detail;
drop policy if exists "Crear detalles" on public.sales_detail;
create policy "Ver detalles segun cabecera"
  on public.sales_detail for select using (
    exists (
      select 1 from public.sales_header sh
      where sh.id = sale_id
        and (sh.user_id = auth.uid() or public.is_admin())
    )
  );
create policy "Admin gestiona detalles"
  on public.sales_detail for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Ver movimientos segun rol" on public.cash_movements;
drop policy if exists "Registrar movimientos propios" on public.cash_movements;
create policy "Ver movimientos segun rol"
  on public.cash_movements for select using (public.is_admin() or auth.uid() = user_id);
create policy "Registrar movimientos propios"
  on public.cash_movements for insert with check (auth.uid() = user_id);

drop policy if exists "Ver sesiones segun rol" on public.cash_sessions;
drop policy if exists "Abrir caja propia" on public.cash_sessions;
create policy "Ver sesiones segun rol"
  on public.cash_sessions for select using (public.is_admin() or auth.uid() = user_id);
create policy "Abrir caja propia"
  on public.cash_sessions for insert with check (auth.uid() = user_id);

