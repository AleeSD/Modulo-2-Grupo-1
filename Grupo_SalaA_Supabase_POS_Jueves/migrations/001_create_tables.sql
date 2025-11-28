-- 001_create_tables.sql
-- Definición base del modelo profesional del POS Verdulería

create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";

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

create sequence if not exists public.sales_correlativo_seq;

