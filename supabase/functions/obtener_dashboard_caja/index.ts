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