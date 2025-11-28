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