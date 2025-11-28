# POS Verdulería – Módulo 3: Backend Avanzado y Migraciones

## Migraciones (Supabase CLI)

- Crear carpeta `migrations/` y colocar:
  - `001_create_tables.sql`: `cash_openings`, secuencia `sales_correlativo_seq`, columna `sales.correlativo`.
  - `002_add_constraints.sql`: constraints y ajustes.
  - `003_functions.sql`: `fn_validar_apertura_caja`, `fn_abrir_caja`, `fn_registrar_venta`, `fn_obtener_dashboard_caja`.
  - `004_triggers.sql`: `check_stock`, `update_stock`, `set_correlativo`.
  - `005_seed.sql`: categorías y productos.

- Aplicar migraciones:
  - Instalar CLI (Windows con Scoop):
    ```
    scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
    scoop install supabase
    supabase --version
    ```
  - Alternativa (proyecto local, sin instalar global):
    ```
    npm i -D supabase
    npx supabase --version
    ```
  - Login: `supabase login` (o `npx supabase login` si usas la alternativa local)
  - Link: `supabase link --project-ref <REF>`
  - Push: `supabase db push`

## Pruebas SQL fuera de VSCode

- Apertura de caja:
  - `select public.fn_validar_apertura_caja('<UUID_CAJERO>');`
  - Si `false`: `select public.fn_abrir_caja('<UUID_CAJERO>', 100.00, 'apertura');`

- Registrar venta:
  - `select public.fn_registrar_venta('<UUID_CAJERO>', 'efectivo', '[{"product_id":1,"qty":1.5,"unit_price":5.2}]'::jsonb);`

- Dashboard:
  - `select public.fn_obtener_dashboard_caja('<UUID_CAJERO>', false);`
  - Admin: `select public.fn_obtener_dashboard_caja('<UUID_ADMIN>', true);`

## Integración Frontend

- Checkout usa RPC: `components/DashboardLayout.tsx:137-145`.
- Apertura en modal: botón “Abrir caja” llama RPC: `components/OpeningModal.tsx:46-70`.
- Dashboard backend: lectura de RPC y render: `components/DashboardLayout.tsx:121-131` y `components/DashboardLayout.tsx:295-311`.

## Consultas avanzadas

- Archivo `sql/consultas_avanzadas.sql` con 6 consultas obligatorias para validación.

## Notas

- RLS protege datos: lectura de productos para autenticados; escritura solo admin.
- Ventas/ítems: cajero inserta sus ventas; admin puede leer/gestionar todo.
- Inventario: solo admin crea movimientos y ajusta stock.

## Pasos fuera de Visual Studio

- En Supabase Auth, crear usuarios y asignar roles en `public.profiles`.
- En el Editor SQL de Supabase, ejecutar políticas, triggers y semillas.
- En tu entorno local, definir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env`.
- Reiniciar el servidor de desarrollo: `npm run dev`.

## Diagnóstico del esquema y correcciones

- Observaciones:
  - Falta `cash_openings` para aperturas de caja (necesaria para RPCs de apertura/validación).
  - `sale_items.line_total` está como `DEFAULT (qty * unit_price)`: usa columnas en el default, lo correcto es columna generada.
  - Faltan índices de uso común (`products.category_id`, `sale_items.sale_id`, `(sales.cashier_id, sales.created_at)`).
  - Sugerencia de `ON DELETE CASCADE` en `sale_items.sale_id` (detalle se elimina al borrar la venta).
  - Tipos `numeric` sin precisión; recomendado `numeric(12,2)` precios/total y `numeric(12,3)` cantidades.
  - Si se usa correlativo de venta, se requiere secuencia y trigger.

### Correcciones SQL (ejecutar en SQL Editor)

```sql
-- 1) Tabla de aperturas de caja
create table if not exists public.cash_openings (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete restrict,
  opened_at timestamptz default now(),
  closed_at timestamptz,
  initial_amount numeric(12,2) not null,
  note text
);
create index if not exists cash_openings_user_open_idx on public.cash_openings (user_id, opened_at) where closed_at is null;

-- 2) Índices
create index if not exists products_category_idx on public.products (category_id);
create index if not exists sale_items_sale_idx on public.sale_items (sale_id);
create index if not exists sales_cashier_created_idx on public.sales (cashier_id, created_at);

-- 3) Mejora de tipos (ajusta si ya tienes datos grandes)
alter table public.products alter column price type numeric(12,2) using price::numeric;
alter table public.products alter column stock type numeric(12,3) using stock::numeric;
alter table public.sale_items alter column qty type numeric(12,3) using qty::numeric;
alter table public.sale_items alter column unit_price type numeric(12,2) using unit_price::numeric;
alter table public.sales alter column total type numeric(12,2) using total::numeric;

-- 4) Detalle como columna generada
alter table public.sale_items alter column line_total drop default;
alter table public.sale_items alter column line_total type numeric(12,2);
alter table public.sale_items alter column line_total add generated always as (qty * unit_price) stored;

-- 5) ON DELETE CASCADE en detalle
alter table public.sale_items drop constraint if exists sale_items_sale_id_fkey;
alter table public.sale_items add constraint sale_items_sale_id_fkey
  foreign key (sale_id) references public.sales(id) on delete cascade;

-- 6) Correlativo (opcional pero recomendado)
create sequence if not exists public.sales_correlativo_seq start 1;
alter table public.sales add column if not exists correlativo bigint;
create or replace function public.set_sales_correlativo()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  if new.correlativo is null then
    new.correlativo := nextval('public.sales_correlativo_seq');
  end if;
  return new;
end;$$;
drop trigger if exists trg_sales_correlativo on public.sales;
create trigger trg_sales_correlativo before insert on public.sales for each row execute procedure public.set_sales_correlativo();

-- 7) Funciones de rol (con search_path fijo)
create or replace function public.is_admin() returns boolean as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$ language sql stable security definer set search_path = pg_catalog, public;
create or replace function public.is_cashier() returns boolean as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cashier');
$$ language sql stable security definer set search_path = pg_catalog, public;

-- 8) Triggers de stock
create or replace function public.apply_sale_item_check_stock()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
declare v_stock numeric(12,3); begin
  select coalesce(stock,0) into v_stock from public.products where id = new.product_id;
  if v_stock < new.qty then raise exception 'stock insuficiente'; end if;
  return new;
end;$$;
create or replace function public.apply_sale_item_to_stock()
returns trigger language plpgsql security definer set search_path = pg_catalog, public as $$
begin
  update public.products set stock = coalesce(stock,0) - new.qty where id = new.product_id;
  return new;
end;$$;
drop trigger if exists trg_sale_item_check_stock on public.sale_items;
create trigger trg_sale_item_check_stock before insert on public.sale_items for each row execute procedure public.apply_sale_item_check_stock();
drop trigger if exists trg_sale_item_stock on public.sale_items;
create trigger trg_sale_item_stock after insert on public.sale_items for each row execute procedure public.apply_sale_item_to_stock();

-- 9) RLS (asegurar habilitado)
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.cash_openings enable row level security;

-- 10) Políticas sugeridas (ajusta a tu caso)
create policy if not exists profiles_self_read on public.profiles for select using (id = auth.uid());
create policy if not exists profiles_admin_read on public.profiles for select using (public.is_admin());
create policy if not exists profiles_admin_write on public.profiles for insert with check (public.is_admin());
create policy if not exists profiles_admin_update on public.profiles for update using (public.is_admin()) with check (public.is_admin());

create policy if not exists categories_read_auth on public.categories for select using (auth.uid() is not null);
create policy if not exists categories_admin_write on public.categories for all using (public.is_admin()) with check (public.is_admin());

create policy if not exists products_read_auth on public.products for select using (auth.uid() is not null);
create policy if not exists products_admin_write on public.products for all using (public.is_admin()) with check (public.is_admin());

create policy if not exists sales_insert_self on public.sales for insert with check ((public.is_cashier() or public.is_admin()) and cashier_id = auth.uid());
create policy if not exists sales_select_admin on public.sales for select using (public.is_admin());
create policy if not exists sales_select_self on public.sales for select using (cashier_id = auth.uid());
create policy if not exists sales_update_admin on public.sales for update using (public.is_admin()) with check (public.is_admin());
create policy if not exists sales_delete_admin on public.sales for delete using (public.is_admin());

create policy if not exists sale_items_insert_from_own_sale on public.sale_items for insert with check (exists (select 1 from public.sales s where s.id = sale_id and (s.cashier_id = auth.uid() or public.is_admin())));
create policy if not exists sale_items_select_admin on public.sale_items for select using (public.is_admin());
create policy if not exists sale_items_select_from_own_sale on public.sale_items for select using (exists (select 1 from public.sales s where s.id = sale_id and s.cashier_id = auth.uid()));
create policy if not exists sale_items_update_admin on public.sale_items for update using (public.is_admin()) with check (public.is_admin());
create policy if not exists sale_items_delete_admin on public.sale_items for delete using (public.is_admin());

create policy if not exists inv_mov_select_admin on public.inventory_movements for select using (public.is_admin());
create policy if not exists inv_mov_insert_admin on public.inventory_movements for insert with check (public.is_admin() and created_by = auth.uid());

create policy if not exists cash_openings_select_self on public.cash_openings for select using (user_id = auth.uid() or public.is_admin());
create policy if not exists cash_openings_insert_self on public.cash_openings for insert with check (user_id = auth.uid());
```

### Llamadas con tipos explícitos (evita errores de `unknown`)

```sql
select public.fn_validar_apertura_caja('<UUID_CAJERO>'::uuid);
select public.fn_abrir_caja('<UUID_CAJERO>'::uuid, 100.00::numeric, 'apertura'::text);
select public.fn_registrar_venta('<UUID_CAJERO>'::uuid, 'efectivo'::text, '[{"product_id":1,"qty":1.5,"unit_price":5.2}]'::jsonb);
```

## Corrección de Lints de Seguridad (Supabase)

- Function Search Path Mutable:
  - Ejecuta en SQL Editor para fijar `search_path` en funciones con `security definer`:
    ```sql
    alter function public.is_admin() set search_path to pg_catalog, public;
    alter function public.is_cashier() set search_path to pg_catalog, public;
    alter function public.apply_sale_item_to_stock() set search_path to pg_catalog, public;
    alter function public.apply_inventory_movement_to_stock() set search_path to pg_catalog, public;
    -- Si tienes otras funciones definer, aplícales lo mismo
    ```
  - Alternativa: recrear funciones incluyendo `set search_path = pg_catalog, public` en la definición.

- Verificación del fix:
  ```sql
  select p.proname, p.proconfig
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('is_admin','is_cashier','apply_sale_item_to_stock','apply_inventory_movement_to_stock');
  -- Debe mostrar proconfig con {'search_path=pg_catalog, public'}
  ```

- Leaked Password Protection Disabled:
  - En Auth → Configuration → Password:
    - Habilitar “Leaked password protection”.
    - Opcional: exigir longitud mínima y complejidad.

- Re-ejecutar el linter desde el panel y confirmar que ya no hay warnings.

## Solución de errores al ejecutar funciones SQL

- Error: `function public.fn_abrir_caja(unknown, numeric, unknown) does not exist`
  - Causa: Postgres trata literales como `unknown` y no puede castear automáticamente al tipo esperado. La función está definida como `(uuid, numeric, text)`.
  - Soluciones:
    - Usar casts explícitos:
      ```sql
      select public.fn_validar_apertura_caja('36327388-ccfe-43ea-9ddd-f21a6eca53c6'::uuid);
      select public.fn_abrir_caja('36327388-ccfe-43ea-9ddd-f21a6eca53c6'::uuid, 100.00::numeric, 'apertura'::text);
      ```
    - Verificar que la función existe con la firma correcta:
      ```sql
      select n.nspname as schema, p.proname as name, pg_get_functiondef(p.oid) as definition
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname in ('fn_validar_apertura_caja','fn_abrir_caja');
      ```
    - Si no existe, crea/recrea la función (firma exacta):
      ```sql
      create or replace function public.fn_abrir_caja(user_id uuid, amount numeric, note text)
      returns boolean
      language sql volatile security definer set search_path = pg_catalog, public as $$
        insert into public.cash_openings(user_id, initial_amount, note) values (user_id, amount, note);
        select true;
      $$;
      ```
  - Tip: En el editor de Supabase, selecciona “No limit” si notas truncado en resultados.
