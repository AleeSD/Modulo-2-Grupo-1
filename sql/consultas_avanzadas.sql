select p.name, sum(si.qty) as qty_vendida from public.sale_items si join public.products p on p.id = si.product_id group by p.name order by qty_vendida desc limit 10;

select date_trunc('day', s.created_at) as dia, sum(s.total) as total from public.sales s group by dia order by dia desc;

select u.full_name, sum(s.total) as total from public.sales s join public.profiles u on u.id = s.cashier_id group by u.full_name order by total desc;

select payment_method, sum(total) as total from public.sales group by payment_method;

select date_trunc('day', created_at) as dia, sum(case when delta > 0 then delta else 0 end) as entradas, sum(case when delta < 0 then -delta else 0 end) as salidas from public.inventory_movements group by dia order by dia desc;

select c.name, sum(si.line_total) as ingreso from public.sale_items si join public.products p on p.id = si.product_id join public.categories c on c.id = p.category_id group by c.name order by ingreso desc;
