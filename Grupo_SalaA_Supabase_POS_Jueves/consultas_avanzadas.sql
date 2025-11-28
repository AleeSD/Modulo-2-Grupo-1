-- consultas_avanzadas.sql
-- Consultas avanzadas solicitadas para el módulo 3

-- 1. Productos más vendidos (cantidad total)
select
  p.sku,
  p.name,
  sum(sd.quantity) as kilos_vendidos,
  sum(sd.subtotal) as ingreso_total
from public.sales_detail sd
join public.products p on p.id = sd.product_id
group by p.sku, p.name
order by kilos_vendidos desc
limit 10;

-- 2. Ventas por día (últimos 7 días)
select
  date_trunc('day', sh.created_at) as fecha,
  count(*) as numero_ventas,
  sum(sh.total) as total_vendido
from public.sales_header sh
where sh.created_at >= timezone('utc', now()) - interval '7 days'
group by fecha
order by fecha desc;

-- 3. Ventas por usuario
select
  pr.email,
  pr.role,
  count(sh.id) as ventas_realizadas,
  coalesce(sum(sh.total), 0) as total_vendido
from public.profiles pr
left join public.sales_header sh on sh.user_id = pr.id
group by pr.email, pr.role
order by total_vendido desc;

-- 4. Total vendido por forma de pago
select
  payment_method,
  count(*) as cantidad_operaciones,
  sum(total) as monto_total
from public.sales_header
group by payment_method
order by monto_total desc;

-- 5. Caja del día (entradas vs salidas)
select
  cm.direction,
  sum(cm.amount) as monto
from public.cash_movements cm
where cm.created_at::date = timezone('utc', now())::date
group by cm.direction;

-- 6. Top categorías por ingreso
select
  c.name as categoria,
  sum(sd.subtotal) as ingreso
from public.sales_detail sd
join public.products p on p.id = sd.product_id
join public.categories c on c.id = p.category_id
group by c.name
order by ingreso desc
limit 5;

