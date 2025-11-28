create table if not exists public.cash_openings (
  id bigserial primary key,
  user_id uuid not null references public.profiles(id) on delete restrict,
  opened_at timestamptz default now(),
  closed_at timestamptz,
  initial_amount numeric(12,2) not null,
  note text
);

create index if not exists cash_openings_user_open_idx on public.cash_openings (user_id, opened_at) where closed_at is null;

create sequence if not exists public.sales_correlativo_seq start 1;

alter table public.sales add column if not exists correlativo bigint default nextval('public.sales_correlativo_seq');
create unique index if not exists sales_correlativo_unique on public.sales (correlativo);
