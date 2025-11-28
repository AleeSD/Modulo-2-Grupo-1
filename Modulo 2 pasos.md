# POS Verdulería – Backend Módulos 1 + 2 con Supabase

Fecha: 19-11-2025 | Entrega: 21-11-2025

## Objetivo

- Implementar la primera versión real del backend del POS usando Supabase (Base de datos, Autenticación y Seguridad).
- Crear el esquema real de la base de datos.
- Autenticación por rol (cajero/admin).
- Activar RLS en tablas críticas.
- Reemplazar parte de `localStorage` por datos reales desde Supabase.
- Ajustar el frontend para consumir estos datos.

## Preparación

- Crear proyecto en Supabase y obtener `SUPABASE_URL` y `anon key`.
- Todas las sentencias SQL se ejecutan en el Editor SQL de Supabase.
- Para imágenes de productos, opcionalmente configurar Storage.

## Esquema de Base de Datos (SQL)

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null check (role in ('admin','cashier')),
  created_at timestamptz default now()
);

create table public.categories (
  id text primary key,
  name text not null
);

create table public.products (
  id bigserial primary key,
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  unit text not null,
  category_id text references public.categories(id) on update cascade,
  image_url text,
  is_active boolean default true,
  stock numeric(12,3) default 0
);

create table public.sales (
  id bigserial primary key,
  created_at timestamptz default now(),
  cashier_id uuid not null references public.profiles(id) on delete restrict,
  payment_method text not null check (payment_method in ('efectivo','tarjeta','yape','plin','otros')),
  total numeric(12,2) not null
);

create table public.sale_items (
  id bigserial primary key,
  sale_id bigint not null references public.sales(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete restrict,
  qty numeric(12,3) not null check (qty > 0),
  unit_price numeric(12,2) not null,
  line_total numeric(12,2) generated always as (qty * unit_price) stored
);

create table public.inventory_movements (
  id bigserial primary key,
  product_id bigint not null references public.products(id) on delete restrict,
  delta numeric(12,3) not null,
  reason text not null check (reason in ('ajuste','compra','correccion')),
  created_at timestamptz default now(),
  created_by uuid not null references public.profiles(id)
);

create index products_category_idx on public.products (category_id);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sales_cashier_created_idx on public.sales (cashier_id, created_at);
```

## Funciones de Rol (SQL)

```sql
create or replace function public.is_admin() returns boolean as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$ language sql stable security definer set search_path = pg_catalog, public;

create or replace function public.is_cashier() returns boolean as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cashier');
$$ language sql stable security definer set search_path = pg_catalog, public;
```

## Activar RLS (SQL)

```sql
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.inventory_movements enable row level security;
```

## Políticas por Rol (SQL)

```sql
-- profiles
create policy profiles_self_read on public.profiles for select using (id = auth.uid());
create policy profiles_admin_read on public.profiles for select using (public.is_admin());
create policy profiles_admin_write on public.profiles for insert with check (public.is_admin());
create policy profiles_admin_update on public.profiles for update using (public.is_admin()) with check (public.is_admin());

-- categories
create policy categories_read_auth on public.categories for select using (auth.uid() is not null);
create policy categories_admin_write on public.categories for all using (public.is_admin()) with check (public.is_admin());

-- products
create policy products_read_auth on public.products for select using (auth.uid() is not null);
create policy products_admin_write on public.products for all using (public.is_admin()) with check (public.is_admin());

-- sales
create policy sales_insert_self on public.sales for insert with check ((public.is_cashier() or public.is_admin()) and cashier_id = auth.uid());
create policy sales_select_admin on public.sales for select using (public.is_admin());
create policy sales_select_self on public.sales for select using (cashier_id = auth.uid());
create policy sales_update_admin on public.sales for update using (public.is_admin()) with check (public.is_admin());
create policy sales_delete_admin on public.sales for delete using (public.is_admin());

-- sale_items
create policy sale_items_insert_from_own_sale on public.sale_items for insert with check (exists (select 1 from public.sales s where s.id = sale_id and (s.cashier_id = auth.uid() or public.is_admin())));
create policy sale_items_select_admin on public.sale_items for select using (public.is_admin());
create policy sale_items_select_from_own_sale on public.sale_items for select using (exists (select 1 from public.sales s where s.id = sale_id and s.cashier_id = auth.uid()));
create policy sale_items_update_admin on public.sale_items for update using (public.is_admin()) with check (public.is_admin());
create policy sale_items_delete_admin on public.sale_items for delete using (public.is_admin());

-- inventory_movements
create policy inv_mov_select_admin on public.inventory_movements for select using (public.is_admin());
create policy inv_mov_insert_admin on public.inventory_movements for insert with check (public.is_admin() and created_by = auth.uid());
```

## Triggers de Stock (SQL)

```sql
create or replace function public.apply_sale_item_to_stock() returns trigger as $$
begin
  update public.products set stock = stock - new.qty where id = new.product_id;
  return new;
end;
$$ language plpgsql security definer set search_path = pg_catalog, public;

create or replace function public.apply_inventory_movement_to_stock() returns trigger as $$
begin
  update public.products set stock = stock + new.delta where id = new.product_id;
  return new;
end;
$$ language plpgsql security definer set search_path = pg_catalog, public;

create trigger trg_sale_item_stock after insert on public.sale_items for each row execute procedure public.apply_sale_item_to_stock();
create trigger trg_inventory_movement_stock after insert on public.inventory_movements for each row execute procedure public.apply_inventory_movement_to_stock();
```

## Semillas Iniciales (SQL)

```sql
insert into public.categories (id, name) values
('all','Todo'),
('frutas','Frutas'),
('verduras','Verduras'),
('tuberculos','Tubérculos'),
('frutales','Frutales'),
('hortalizas','Hortalizas'),
('bulbos','Bulbos'),
('legumbres','Legumbres'),
('citricos','Cítricos'),
('tropicales','Tropicales'),
('hierbas','Hierbas');

insert into public.products (name, price, unit, category_id, image_url, stock) values
('Manzana Roja', 5.20, 'kg', 'frutas', 'https://images.unsplash.com/photo-1570913149827-d2ac84ab3f9a?auto=format&fit=crop&w=600&q=80', 100),
('Plátano Seda', 2.50, 'kg', 'tropicales', 'https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=600&q=80', 100),
('Papa Amarilla', 3.80, 'kg', 'tuberculos', 'https://images.unsplash.com/photo-1633013649620-420897578669?auto=format&fit=crop&w=600&q=80', 100),
('Zanahoria', 1.90, 'kg', 'verduras', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80', 100),
('Cebolla Roja', 2.20, 'kg', 'bulbos', 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80', 100),
('Tomate', 3.50, 'kg', 'verduras', 'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80', 100),
('Naranja Jugo', 3.00, 'kg', 'citricos', 'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?auto=format&fit=crop&w=600&q=80', 100),
('Piña Golden', 4.50, 'un', 'tropicales', 'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=600&q=80', 100),
('Perejil', 1.00, 'un', 'hierbas', 'https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=600&q=80', 100),
('Lechuga', 2.00, 'un', 'hortalizas', 'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?auto=format&fit=crop&w=600&q=80', 100),
('Camote Morado', 2.80, 'kg', 'tuberculos', 'https://images.unsplash.com/photo-1596097635121-14b63b8a66cf?auto=format&fit=crop&w=600&q=80', 100),
('Fresa', 8.00, 'kg', 'frutales', 'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=600&q=80', 100),
('Mandarina', 3.50, 'kg', 'citricos', 'https://images.unsplash.com/photo-1611105637889-281587d2c9b9?auto=format&fit=crop&w=600&q=80', 100),
('Brócoli', 4.20, 'un', 'verduras', 'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=600&q=80', 100),
('Ajo', 15.00, 'kg', 'bulbos', 'https://images.unsplash.com/photo-1588855933979-25d2997538eb?auto=format&fit=crop&w=600&q=80', 100),
('Pimiento', 4.80, 'kg', 'verduras', 'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?auto=format&fit=crop&w=600&q=80', 100),
('Limón', 4.50, 'kg', 'citricos', 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80', 100),
('Palta Fuerte', 9.50, 'kg', 'tropicales', 'https://images.unsplash.com/photo-1596151782685-2214e70d280a?auto=format&fit=crop&w=600&q=80', 100),
('Espinaca', 2.50, 'atado', 'hortalizas', 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=80', 100),
('Apio', 3.00, 'atado', 'hortalizas', 'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80', 100);
```

## Usuarios y Roles (SQL)

- Crear usuarios desde Auth > Users en el dashboard.
- Asignar roles en `profiles` usando los `id` de `auth.users`:

```sql
select id, email from auth.users;

insert into public.profiles (id, full_name, role) values
('<UUID_ADMIN>', 'Admin POS', 'admin'),
('<UUID_CAJERO>', 'Cajero 01', 'cashier');
```

## Storage (opcional, SQL)

```sql
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true);

create policy bucket_read_public on storage.objects for select using (bucket_id = 'product-images');
create policy bucket_write_admin on storage.objects for insert to authenticated using (bucket_id = 'product-images' and public.is_admin()) with check (bucket_id = 'product-images' and public.is_admin());
```

## Integración Frontend (Vite + React)

### Instalar cliente Supabase

```sh
npm i @supabase/supabase-js
```

### Variables de entorno

```sh
# .env.local
VITE_SUPABASE_URL=... 
VITE_SUPABASE_ANON_KEY=...
```

### Cliente Supabase

```ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

### Reemplazar localStorage por datos reales

Pasos completos para conectar el catálogo del POS a Supabase:

1) Preparar el cliente Supabase

- Archivo `src/lib/supabase.ts` debe existir con:

```ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL!
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
```

2) Asegurar variables de entorno (fuera de Visual Studio)

- En el proyecto Supabase: copiar `SUPABASE_URL` y `anon key`.
- En el archivo `./.env` del proyecto:

```sh
VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
VITE_SUPABASE_ANON_KEY=<tu-anon-key>
```

- Reiniciar el servidor de desarrollo si está corriendo: `npm run dev`.

3) Cargar productos desde Supabase en `components/DashboardLayout.tsx`

- Ubicación actual del uso de `localStorage`: `components/DashboardLayout.tsx:44-62`.
- Reemplazar inicialización y persistencia por lectura desde Supabase usando `useEffect`:

```ts
useEffect(() => {
  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from('products')
      .select('id,name,price,unit,category_id,image_url,is_active')
      .eq('is_active', true)
    if (error) return
    const mapped = (data ?? []).map(p => ({
      id: p.id,
      name: p.name,
      price: Number(p.price),
      unit: p.unit,
      category: p.category_id,
      image: p.image_url
    }))
    setProducts(mapped.length ? mapped : DEFAULT_PRODUCTS)
  }
  fetchProducts()
}, [])
```

- Eliminar la escritura en `localStorage` para no sobrescribir los datos remotos.

4) Mostrar categorías desde la tabla `categories` (opcional)

- Si necesitas categorías dinámicas, leer `categories` y mapear a los ids usados en la UI.

```ts
const { data: cats } = await supabase.from('categories').select('id,name')
```

5) Verificación (fuera de Visual Studio)

- En el Editor SQL de Supabase, ejecutar las semillas de `categories` y `products` de este documento.
- En Auth de Supabase, crear un usuario autenticado para probar lectura (RLS requiere usuarios autenticados).
- Iniciar el proyecto local: `npm install` y luego `npm run dev`.
- Abrir el navegador y verificar que el catálogo se pobla con los productos remotos.

6) Manejo de errores básico (opcional)

- En el `fetchProducts`, manejar `error` con una notificación visual o mantener `DEFAULT_PRODUCTS` como fallback.

7) Registrar ventas respetando RLS (referencia)

- Usar el código de “Registrar venta e ítems” más abajo, verificando que tu usuario tenga rol en `profiles`.

### Autenticación por rol

```ts
const signIn = async (email: string, password: string) => {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  const userId = data.user?.id
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', userId).single()
  const role = profile?.role // 'admin' | 'cashier'
}
```

#### Dónde editar para Login

- Archivo `components/OpeningModal.tsx`:
  - Importar cliente: `import { supabase } from '@/src/lib/supabase'`.
  - Añadir estado `email`, `password` y botón "Entrar" que llama `supabase.auth.signInWithPassword(...)`.
  - Tras login exitoso, llamar `onOpenRegister('0','')` para cerrar el modal y abrir el POS.

- Archivo `components/DashboardLayout.tsx`:
  - Importar cliente: `import { supabase } from '@/src/lib/supabase'`.
  - Al montar, leer `profiles.full_name` del usuario autenticado y mostrarlo en el recibo.

### Registrar venta e ítems

```ts
const onCheckout = async () => {
  const { data: userData } = await supabase.auth.getUser()
  const cashier_id = userData.user?.id
  const total = cart.reduce((s, i) => s + i.qty * i.product.price, 0)
  const { data: sale, error: saleErr } = await supabase
    .from('sales')
    .insert({ cashier_id, payment_method, total })
    .select()
    .single()
  if (saleErr) return
  const items = cart.map(i => ({
    sale_id: sale.id,
    product_id: i.product.id,
    qty: i.qty,
    unit_price: i.product.price
  }))
  const { error: itemsErr } = await supabase.from('sale_items').insert(items)
  if (itemsErr) return
  setCart([])
  setView('receipt')
}
```

#### Dónde editar (frontend)

- Archivo `components/DashboardLayout.tsx`:
  - Importar cliente: `import { supabase } from '@/src/lib/supabase'` en `components/DashboardLayout.tsx:3`.
  - Añadir la función `onCheckout` dentro del componente después de `filteredProducts` en `components/DashboardLayout.tsx:115-118`.
  - Conectar el botón "Validar" del flujo de pago para que invoque `onCheckout` modificando `handleValidateSale` en `components/DashboardLayout.tsx:585-590`.
  - Verifica que `paymentMethod`, `cart` y `setView` existan tal como en el archivo actual.

#### Dónde configurar (Supabase)

- Auth > Users: crear usuarios; luego asignar rol en `public.profiles` con SQL (usar sección "Usuarios y Roles (SQL)").
- Database > SQL Editor: ejecutar el esquema, funciones, RLS y políticas de este documento antes de probar ventas.
- Opcional: Storage > Buckets: crear bucket `product-images` público si usarás imágenes gestionadas.

## Verificación (Manual)

- Crear un usuario admin y uno cajero; asignar roles en `profiles`.
- Como admin: insertar/actualizar productos y leer todo.
- Como cajero: leer productos, insertar venta e ítems; ver solo sus ventas.
- Confirmar decremento de `stock` tras una venta (trigger activo).
- Probar cierre de sesión desde el header del POS y reingreso con otro rol.

## Verificación de Rol (SQL y App)

- SQL (simular usuario autenticado):
  - Obtener UUIDs: `select id,email from auth.users;`
  - Simular `admin`:
    ```sql
    set local role to authenticated;
    set local request.jwt.claims = '{"sub":"<UUID_ADMIN>"}';
    select public.is_admin(), public.is_cashier();
    select * from public.products; -- debe permitir SELECT
    update public.products set price = price where false; -- permitido por política admin
    ```
  - Simular `cashier`:
    ```sql
    set local role to authenticated;
    set local request.jwt.claims = '{"sub":"<UUID_CAJERO>"}';
    select public.is_admin(), public.is_cashier();
    select * from public.products; -- lectura permitida
    insert into public.sales (cashier_id, payment_method, total)
    values ('<UUID_CAJERO>', 'efectivo', 10.00) returning id;
    -- debe permitir si cashier_id = auth.uid()
    update public.products set price = price where false; -- debe ser bloqueado por RLS
    ```

- App (flujo completo):
  - Iniciar `npm run dev` y loguear en el modal.
  - Como `admin`: ver y acceder al botón de backend para gestión.
  - Como `cajero`: el backend no debe abrirse, registrar venta y ver recibo con nombre.
  - Cerrar sesión desde el header y reingresar con el otro rol.

## Corrección de Warnings (Supabase Linter)

- Function Search Path Mutable:
  - Solución directa (si ya creaste las funciones):
    ```sql
    alter function public.is_admin() set search_path to pg_catalog, public;
    alter function public.is_cashier() set search_path to pg_catalog, public;
    alter function public.apply_sale_item_to_stock() set search_path to pg_catalog, public;
    alter function public.apply_inventory_movement_to_stock() set search_path to pg_catalog, public;
    ```
  - En este documento, las funciones se crean ya con `set search_path = pg_catalog, public` para evitar el warning.

- Leaked Password Protection Disabled:
  - En Auth → Configuration → Password, habilita “Leaked password protection”.
  - Opcional: aumenta la longitud mínima y complejidad de contraseñas.

## Módulo 3 – Ver documento dedicado

- Toda la implementación y pasos del Módulo 3 fueron movidos a `Modulo 3 pasos.md`.
- Incluye migraciones CLI, funciones/triggers, pruebas SQL, integración frontend y consultas avanzadas.

## Referencias del código actual

- Visualización de productos en catálogo: `components/DashboardLayout.tsx:359-384`
- Impresión de cajero en recibo: `components/DashboardLayout.tsx:666`

## Notas

- RLS protege datos: lectura de productos para autenticados; escritura solo admin.
- Ventas/ítems: cajero inserta sus ventas; admin puede leer/gestionar todo.
- Inventario: solo admin crea movimientos y ajusta stock.

## Pasos pendientes para completar

- Implementar UI de autenticación (login/logout) y lectura de `profiles.role`.
- Mostrar el cajero autenticado en el recibo leyendo `profiles.full_name`.
- Integrar registro de ventas e ítems en el flujo de pago y validar RLS.
- Habilitar gestión de inventario leyendo/escribiendo `inventory_movements` (solo admin).
- Conectar carga de imágenes a Storage y guardar `image_url` en `products`.
- Añadir estados de carga y manejo de errores en el catálogo y pago.
- Verificación final: pruebas con usuario admin y cajero en Supabase Auth.

### Pasos fuera de Visual Studio

- En Supabase Auth, crear usuarios y asignar roles en `public.profiles`.
- En el Editor SQL de Supabase, ejecutar políticas, triggers y semillas de este documento.
- En tu entorno local, definir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en `.env`.
- Reiniciar el servidor de desarrollo: `npm run dev`.

## Corrección de Lints de Seguridad (Supabase)

Los errores en `Supabase Performance Security Lints (...)` indican políticas creadas sin RLS habilitado y tablas públicas sin RLS. Ejecuta este bloque en el Editor SQL de Supabase:

```sql
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.inventory_movements enable row level security;
```

Verificación técnica (SQL):

```sql
select c.relname as table, c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('profiles','categories','products','sales','sale_items','inventory_movements');
```

Notas de seguridad:

- Las políticas ya definidas en este documento (lectura autenticada, escrituras solo admin, ventas por cajero/admin) comienzan a aplicarse en cuanto RLS está habilitado.
- No uses `service_role` en el frontend; usa únicamente `anon key`.
- Para probar lectura/escritura, inicia sesión como usuario autenticado en el POS y realiza acciones según el rol.
