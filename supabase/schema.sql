-- 0. Extensiones necesarias
create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";

-- 1. Tablas base (modelo profesional)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'cajero' check (role in ('admin','cajero')),
  full_name text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.categories (
  id bigserial primary key,
  name text not null unique,
  description text,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.products (
  id bigserial primary key,
  sku text not null unique,
  name text not null,
  price numeric(10,2) not null check (price >= 0),
  stock numeric(12,3) not null default 0 check (stock >= 0),
  unit text not null default 'kg',
  category_id bigint references public.categories(id) on delete set null,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  opening_amount numeric(10,2) not null check (opening_amount >= 0),
  closing_amount numeric(10,2),
  status text not null default 'abierta' check (status in ('abierta','cerrada')),
  opened_at timestamptz not null default timezone('utc', now()),
  closed_at timestamptz,
  note text
);

create table if not exists public.sales_header (
  id uuid primary key default gen_random_uuid(),
  correlativo bigint unique,
  user_id uuid not null references public.profiles(id) on delete cascade,
  cash_session_id uuid references public.cash_sessions(id) on delete set null,
  payment_method text not null check (payment_method in ('efectivo','tarjeta','yape','plin')),
  total_items numeric(12,3) not null default 0 check (total_items >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.sales_detail (
  id bigserial primary key,
  sale_id uuid not null references public.sales_header(id) on delete cascade,
  product_id bigint not null references public.products(id),
  quantity numeric(10,3) not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0)
);

create table if not exists public.cash_movements (
  id bigserial primary key,
  cash_session_id uuid references public.cash_sessions(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  type text not null check (type in ('apertura','ingreso','salida','cierre')),
  amount numeric(10,2) not null check (amount >= 0),
  note text,
  direction text generated always as (
    case
      when type in ('apertura','ingreso') then 'entrada'
      else 'salida'
    end
  ) stored,
  created_at timestamptz not null default timezone('utc', now())
);

-- 2. Índices y secuencias de soporte
create sequence if not exists public.sales_correlativo_seq;

create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_name on public.products(lower(name));
create index if not exists idx_sales_header_user on public.sales_header(user_id);
create index if not exists idx_sales_header_payment on public.sales_header(payment_method);
create index if not exists idx_sales_detail_sale on public.sales_detail(sale_id);
create index if not exists idx_sales_detail_product on public.sales_detail(product_id);
create index if not exists idx_cash_movements_user on public.cash_movements(user_id);
create index if not exists idx_cash_movements_session on public.cash_movements(cash_session_id);

-- 3. Funciones y triggers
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

-- 4. RLS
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
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Ver categorias publico" on public.categories;
drop policy if exists "Admin gestiona categorias" on public.categories;
create policy "Ver categorias publico"
  on public.categories for select using (true);
create policy "Admin gestiona categorias"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Cajero ve sus ventas" on public.sales_header;
drop policy if exists "Admin ve todas las ventas (JWT)" on public.sales_header;
drop policy if exists "Cajeros pueden crear ventas" on public.sales_header;
create policy "Cajero ve sus ventas"
  on public.sales_header for select using (
    auth.uid() = user_id or public.is_admin()
  );
create policy "Admin gestiona ventas"
  on public.sales_header for all using (public.is_admin())
  with check (public.is_admin());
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
  on public.sales_detail for all using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admin ve movimientos (JWT)" on public.cash_movements;
drop policy if exists "Cajero crea movimientos" on public.cash_movements;
create policy "Ver movimientos segun rol"
  on public.cash_movements for select using (
    public.is_admin() or auth.uid() = user_id
  );
create policy "Registrar movimientos propios"
  on public.cash_movements for insert with check (auth.uid() = user_id);

drop policy if exists "Ver sesiones segun rol" on public.cash_sessions;
create policy "Ver sesiones segun rol"
  on public.cash_sessions for select using (
    public.is_admin() or auth.uid() = user_id
  );
create policy "Abrir caja propia"
  on public.cash_sessions for insert with check (auth.uid() = user_id);

-- 5. Datos reales (seed)
insert into public.categories (name, description) values
('Frutas', 'Frutas frescas de temporada'),
('Verduras', 'Vegetales verdes y hortalizas'),
('Tubérculos', 'Productos ricos en almidón'),
('Tropicales', 'Frutas tropicales premium'),
('Bulbos', 'Bulbos aromáticos'),
('Cítricos', 'Cítricos para jugos y mesa'),
('Hierbas', 'Hierbas aromáticas'),
('Hortalizas', 'Verdes de hoja'),
('Frutales', 'Frutas dulces'),
('Legumbres', 'Variedades de legumbres')
on conflict (name) do nothing;

insert into public.products (sku, name, price, stock, unit, category_id, image_url) values
('FRU-001', 'Manzana Roja Premium', 5.20, 45.000, 'kg', (select id from public.categories where name='Frutas'),'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=600&q=80'),
('FRU-002', 'Plátano Seda', 2.50, 65.500, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=600&q=80'),
('TUB-001', 'Papa Amarilla', 3.80, 120.000, 'kg', (select id from public.categories where name='Tubérculos'),'https://images.unsplash.com/photo-1655558131320-b7d6d3686e8d?auto=format&fit=crop&w=600&q=80'),
('VER-001', 'Zanahoria', 1.90, 80.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80'),
('BUL-001', 'Cebolla Roja', 2.20, 70.000, 'kg', (select id from public.categories where name='Bulbos'),'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80'),
('VER-002', 'Tomate Riñón', 3.50, 90.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'),
('CIT-001', 'Naranja Jugo', 3.00, 100.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?auto=format&fit=crop&w=600&q=80'),
('TRO-001', 'Piña Golden', 4.50, 30.000, 'unidad', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=600&q=80'),
('HIE-001', 'Perejil Fresco', 1.00, 15.000, 'manojo', (select id from public.categories where name='Hierbas'),'https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=600&q=80'),
('HOR-001', 'Lechuga Romana', 2.00, 40.000, 'unidad', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?auto=format&fit=crop&w=600&q=80'),
('TUB-002', 'Camote Morado', 2.80, 55.000, 'kg', (select id from public.categories where name='Tubérculos'),'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80'),
('FRU-003', 'Fresa San Andrés', 8.00, 25.000, 'kg', (select id from public.categories where name='Frutales'),'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=600&q=80'),
('CIT-002', 'Mandarina Satsuma', 3.50, 60.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1607116692929-ece4c84a5992?auto=format&fit=crop&w=600&q=80'),
('VER-003', 'Brócoli Premium', 4.20, 35.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=600&q=80'),
('BUL-002', 'Ajo Porro', 15.00, 18.000, 'kg', (select id from public.categories where name='Bulbos'),'https://plus.unsplash.com/premium_photo-1675731118551-79b3da05a5d4?auto=format&fit=crop&w=600&q=80'),
('VER-004', 'Pimiento Tricolor', 4.80, 45.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?auto=format&fit=crop&w=600&q=80'),
('CIT-003', 'Limón Sutil', 4.50, 85.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80'),
('TRO-002', 'Palta Fuerte', 9.50, 28.000, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1612506266679-606568a33215?auto=format&fit=crop&w=600&q=80'),
('HOR-002', 'Espinaca Baby', 2.50, 22.000, 'kg', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=80'),
('HOR-003', 'Apio Fresco', 3.00, 26.000, 'kg', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80'),
('LEG-001', 'Habas Verdes', 6.40, 32.000, 'kg', (select id from public.categories where name='Legumbres'),'https://images.unsplash.com/photo-1432139555190-58524dae6a55?auto=format&fit=crop&w=600&q=80'),
('LEG-002', 'Arveja Americana', 5.10, 37.000, 'kg', (select id from public.categories where name='Legumbres'),'https://images.unsplash.com/photo-1505253668822-42074d58a7f4?auto=format&fit=crop&w=600&q=80'),
('FRU-004', 'Mango Kent', 7.90, 33.000, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1439122736771-7680b8d9622f?auto=format&fit=crop&w=600&q=80'),
('FRU-005', 'Uva Red Globe', 9.20, 48.000, 'kg', (select id from public.categories where name='Frutales'),'https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=600&q=80'),
('VER-005', 'Pepino Holandés', 3.60, 41.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1566385101040-d4a97a055207?auto=format&fit=crop&w=600&q=80'),
('VER-006', 'Col Morada', 3.10, 29.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1612874472561-1f4690471f13?auto=format&fit=crop&w=600&q=80')
on conflict (sku) do nothing;

-- Usuarios de referencia (ejecutar con la clave de servicio en el SQL editor)
insert into auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data)
values
  (gen_random_uuid(), 'admin@posverduleria.com', crypt('Admin*123', gen_salt('bf')), now(), jsonb_build_object('role','admin')),
  (gen_random_uuid(), 'cajero1@posverduleria.com', crypt('Cajero*123', gen_salt('bf')), now(), jsonb_build_object('role','cajero')),
  (gen_random_uuid(), 'cajero2@posverduleria.com', crypt('Cajero*123', gen_salt('bf')), now(), jsonb_build_object('role','cajero')),
  (gen_random_uuid(), 'cajero3@posverduleria.com', crypt('Cajero*123', gen_salt('bf')), now(), jsonb_build_object('role','cajero')),
  (gen_random_uuid(), 'cajero4@posverduleria.com', crypt('Cajero*123', gen_salt('bf')), now(), jsonb_build_object('role','cajero'))
on conflict (email) do nothing;

update public.profiles
set role = 'admin'
where email = 'admin@posverduleria.com';
