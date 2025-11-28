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