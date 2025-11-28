# POS Verdulería – Módulo 4: Edge Functions & Serverless

## Preparación (CLI y entorno)

- Windows (Scoop):
  ```
  scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
  scoop install supabase
  supabase --version
  ```
- Alternativa local (sin instalar global):
  ```
  npm i -D supabase
  npx supabase --version
  ```
- Autenticación CLI:
  ```
  supabase login
  ```
- Vincular proyecto:
  ```
  supabase link --project-ref kggmzjdmemjiofdjcqpc
  ```
- Variables/Secretos para Edge Functions:
  ```
  supabase secrets set --env-file .env.local
  # .env.local debe contener:
  # SUPABASE_URL=https://<project>.supabase.co
  # SUPABASE_ANON_KEY=<anon-key>
  ```

## Ajustes mínimos en BD (SQL)

- Confirmar estructura actual (tu esquema): `cash_openings`, `sales`, `sale_items`, `products`, `profiles`, `inventory_movements`.
- Asegurar RLS habilitado en tablas públicas:
  ```sql
  alter table public.profiles enable row level security;
  alter table public.categories enable row level security;
  alter table public.products enable row level security;
  alter table public.sales enable row level security;
  alter table public.sale_items enable row level security;
  alter table public.inventory_movements enable row level security;
  alter table public.cash_openings enable row level security;
  ```
- Políticas clave (resumen, ajustar si ya existen):
  ```sql
  create or replace function public.is_admin() returns boolean as $$
    select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
  $$ language sql stable security definer set search_path = pg_catalog, public;
  create or replace function public.is_cashier() returns boolean as $$
    select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'cashier');
  $$ language sql stable security definer set search_path = pg_catalog, public;

  create policy if not exists products_read_auth on public.products for select using (auth.uid() is not null);
  create policy if not exists products_admin_write on public.products for all using (public.is_admin()) with check (public.is_admin());

  create policy if not exists sales_insert_self on public.sales for insert with check ((public.is_cashier() or public.is_admin()) and cashier_id = auth.uid());
  create policy if not exists sales_select_admin on public.sales for select using (public.is_admin());
  create policy if not exists sales_select_self on public.sales for select using (cashier_id = auth.uid());

  create policy if not exists sale_items_insert_from_own_sale on public.sale_items for insert with check (exists (select 1 from public.sales s where s.id = sale_id and (s.cashier_id = auth.uid() or public.is_admin())));
  create policy if not exists sale_items_select_admin on public.sale_items for select using (public.is_admin());
  create policy if not exists sale_items_select_from_own_sale on public.sale_items for select using (exists (select 1 from public.sales s where s.id = sale_id and s.cashier_id = auth.uid()));

  create policy if not exists cash_openings_select_self on public.cash_openings for select using (user_id = auth.uid() or public.is_admin());
  create policy if not exists cash_openings_insert_self on public.cash_openings for insert with check (user_id = auth.uid());
  ```

## Crear Edge Functions

- Estructura y comandos:
  ```
  supabase functions new registrar_venta
  supabase functions new obtener_dashboard_caja
  supabase functions new registrar_movimiento_caja
  ```

- `supabase/functions/registrar_venta/index.ts`:
  ```ts
  // Deno
  import { createClient } from 'jsr:@supabase/supabase-js@2'

  Deno.serve(async (req) => {
    try {
      const auth = req.headers.get('Authorization')
      if (!auth) return new Response(JSON.stringify({ error: 'missing Authorization header' }), { status: 401 })

      const url = Deno.env.get('SUPABASE_URL')!
      const key = Deno.env.get('SUPABASE_ANON_KEY')!
      const supabase = createClient(url, key, { global: { headers: { Authorization: auth } } })

      const body = await req.json()
      const { payment_method, items } = body
      const { data: userResp, error: userErr } = await supabase.auth.getUser()
      if (userErr || !userResp?.user) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })
      const user_id = userResp.user.id

      const { data: opening } = await supabase
        .from('cash_openings')
        .select('id')
        .eq('user_id', user_id)
        .is('closed_at', null)
        .limit(1)
        .maybeSingle()
      if (!opening) return new Response(JSON.stringify({ error: 'caja no abierta' }), { status: 400 })

      const total = (items ?? []).reduce((s: number, i: any) => s + Number(i.unit_price) * Number(i.quantity ?? i.qty), 0)
      const { data: sale, error: saleErr } = await supabase
        .from('sales')
        .insert({ cashier_id: user_id, payment_method, total })
        .select()
        .single()
      if (saleErr || !sale) return new Response(JSON.stringify({ error: 'no se pudo registrar la venta' }), { status: 400 })

      const payload = (items ?? []).map((i: any) => ({
        sale_id: sale.id,
        product_id: Number(i.product_id),
        qty: Number(i.quantity ?? i.qty),
        unit_price: Number(i.unit_price)
      }))
      const { error: itemsErr } = await supabase.from('sale_items').insert(payload)
      if (itemsErr) return new Response(JSON.stringify({ error: 'no se pudo registrar items' }), { status: 400 })

      return new Response(JSON.stringify({ sale_id: sale.id, total, status: 'success' }), { status: 200 })
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
    }
  })
  ```

- `supabase/functions/obtener_dashboard_caja/index.ts`:
  ```ts
  import { createClient } from 'jsr:@supabase/supabase-js@2'

  Deno.serve(async (req) => {
    try {
      const auth = req.headers.get('Authorization')
      if (!auth) return new Response(JSON.stringify({ error: 'missing Authorization header' }), { status: 401 })
      const url = Deno.env.get('SUPABASE_URL')!
      const key = Deno.env.get('SUPABASE_ANON_KEY')!
      const supabase = createClient(url, key, { global: { headers: { Authorization: auth } } })

      const { data: userResp } = await supabase.auth.getUser()
      const user_id = userResp?.user?.id
      if (!user_id) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })

      const { data: profile } = await supabase.from('profiles').select('role').eq('id', user_id).single()
      const as_admin = profile?.role === 'admin'
      const { data, error } = await supabase.rpc('fn_obtener_dashboard_caja', { user_id, as_admin })
      if (error) return new Response(JSON.stringify({ error: 'rpc error' }), { status: 400 })

      return new Response(JSON.stringify(data), { status: 200 })
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
    }
  })
  ```

- `supabase/functions/registrar_movimiento_caja/index.ts`:
  ```ts
  import { createClient } from 'jsr:@supabase/supabase-js@2'

  Deno.serve(async (req) => {
    try {
      const auth = req.headers.get('Authorization')
      if (!auth) return new Response(JSON.stringify({ error: 'missing Authorization header' }), { status: 401 })
      const url = Deno.env.get('SUPABASE_URL')!
      const key = Deno.env.get('SUPABASE_ANON_KEY')!
      const supabase = createClient(url, key, { global: { headers: { Authorization: auth } } })

      const body = await req.json()
      const { type, amount, note } = body
      const { data: userResp } = await supabase.auth.getUser()
      const user_id = userResp?.user?.id
      if (!user_id) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401 })

      // Ejemplo guardando en cash_openings como notas o en una tabla propia cash_movements (recomendada)
      // Si tienes cash_movements:
      // await supabase.from('cash_movements').insert({ user_id, type, amount, note })
      // Aquí usamos cash_openings como ejemplo mínimo (apertura/nota):
      if (type === 'apertura') {
        const { error } = await supabase.from('cash_openings').insert({ user_id, initial_amount: Number(amount), note })
        if (error) return new Response(JSON.stringify({ error: 'no se pudo abrir caja' }), { status: 400 })
      }
      // Para ingreso/salida/cierre, crea cash_movements y gestiona acumulado según tu modelo.

      return new Response(JSON.stringify({ status: 'success' }), { status: 200 })
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e) }), { status: 500 })
    }
  })
  ```

## Despliegue y pruebas

- Servir localmente:
  ```
  supabase functions serve registrar_venta --env-file .env.local
  supabase functions serve obtener_dashboard_caja --env-file .env.local
  supabase functions serve registrar_movimiento_caja --env-file .env.local
  ```
- Desplegar:
  ```
  supabase functions deploy registrar_venta
  supabase functions deploy obtener_dashboard_caja
  supabase functions deploy registrar_movimiento_caja
  supabase functions list
  ```
- Endpoints:
  - `POST https://<project>.functions.supabase.co/registrar_venta`
  - `GET/POST https://<project>.functions.supabase.co/obtener_dashboard_caja`
  - `POST https://<project>.functions.supabase.co/registrar_movimiento_caja`

## Pruebas con curl (ejemplos)

- Registrar venta:
  ```
  curl -X POST \
    -H "Authorization: Bearer <JWT>" \
    -H "Content-Type: application/json" \
    -d '{
      "payment_method":"efectivo",
      "items":[{"product_id":1,"quantity":1.5,"unit_price":5.2}]
    }' \
    https://<project>.functions.supabase.co/registrar_venta
  ```
- Dashboard:
  ```
  curl -H "Authorization: Bearer <JWT>" https://<project>.functions.supabase.co/obtener_dashboard_caja
  ```
- Movimiento de caja:
  ```
  curl -X POST \
    -H "Authorization: Bearer <JWT>" \
    -H "Content-Type: application/json" \
    -d '{"type":"apertura","amount":100.00,"note":"inicio"}' \
    https://<project>.functions.supabase.co/registrar_movimiento_caja
  ```

## Integración Frontend (opcional)

- Llamar Edge Functions desde el cliente:
  ```ts
  const token = (await supabase.auth.getSession()).data.session?.access_token
  const res = await fetch('https://<project>.functions.supabase.co/registrar_venta', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ payment_method, items })
  })
  const json = await res.json()
  ```

## Manejo de advertencias (Linter)

- Fijar `search_path` en funciones `security definer`:
  ```
  alter function public.is_admin() set search_path to pg_catalog, public;
  alter function public.is_cashier() set search_path to pg_catalog, public;
  ```
- Auth → Configuration → Password: habilitar “Leaked password protection”.

## Notas finales

- El frontend actual ya registra ventas vía RPC. Puedes migrar a Edge Functions cambiando la llamada en `components/DashboardLayout.tsx` por `fetch` al endpoint con `Authorization: Bearer <JWT>`.
- Para `registrar_movimiento_caja`, se recomienda crear `cash_movements` (tabla dedicada) y sus políticas si vas a manejar ingresos/salidas/cierre detallados.
