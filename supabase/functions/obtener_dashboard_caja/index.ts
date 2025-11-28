// Edge Function: obtener_dashboard_caja
// Método: GET o POST
// Devuelve resumen de ventas y movimientos de caja del día

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RequestBody {
  fecha?: string // Formato: YYYY-MM-DD, por defecto hoy
}

serve(async (req) => {
  // Manejar CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Obtener JWT del header Authorization
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No se proporcionó token de autorización' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const token = authHeader.replace('Bearer ', '')
    
    // Crear cliente de Supabase con el token
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: authHeader },
        },
      }
    )

    // Verificar y obtener usuario del token
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Token inválido o sesión expirada', details: userError?.message }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Obtener fecha del body (si es POST) o usar hoy
    let fecha: string
    if (req.method === 'POST') {
      const body: RequestBody = await req.json().catch(() => ({}))
      fecha = body.fecha || new Date().toISOString().split('T')[0]
    } else {
      fecha = new Date().toISOString().split('T')[0]
    }

    // Usar la función SQL existente para obtener el dashboard
    const { data: dashboardData, error: dashboardError } = await supabaseClient.rpc('fn_obtener_dashboard_caja', {
      p_fecha: fecha,
      p_user_id: user.id,
    })

    if (dashboardError) {
      return new Response(
        JSON.stringify({ 
          error: 'Error al obtener el dashboard de caja', 
          details: dashboardError.message 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const result = Array.isArray(dashboardData) ? dashboardData[0] : dashboardData

    // Obtener número de ventas del día
    const { count: ventasCount, error: countError } = await supabaseClient
      .from('sales_header')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', `${fecha}T00:00:00`)
      .lt('created_at', `${fecha}T23:59:59`)

    const numero_ventas = countError ? 0 : (ventasCount || 0)

    return new Response(
      JSON.stringify({
        status: 'success',
        fecha: fecha,
        total_vendido: Number(result?.total_vendido || 0),
        totales_pago: result?.totales_pago || {},
        numero_ventas: numero_ventas,
        movimientos: result?.movimientos || [],
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    return new Response(
      JSON.stringify({ 
        error: 'Error interno del servidor', 
        details: error instanceof Error ? error.message : String(error) 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})

