// Edge Function: registrar_venta
// Método: POST
// Valida sesión, apertura de caja, e inserta venta completa

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RequestBody {
  user_id?: string
  payment_method: string
  items: Array<{
    product_id: number
    quantity: number
    unit_price: number
    subtotal: number
  }>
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

    // Leer body del request
    const body: RequestBody = await req.json()

    // Validar campos requeridos
    if (!body.payment_method) {
      return new Response(
        JSON.stringify({ error: 'payment_method es requerido' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
      return new Response(
        JSON.stringify({ error: 'items debe ser un array con al menos un producto' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Validar que el usuario tenga una caja abierta
    const { data: cashSession, error: sessionError } = await supabaseClient
      .from('cash_sessions')
      .select('id')
      .eq('user_id', user.id)
      .eq('status', 'abierta')
      .order('opened_at', { ascending: false })
      .limit(1)
      .single()

    if (sessionError || !cashSession) {
      return new Response(
        JSON.stringify({ error: 'El usuario no tiene una caja abierta. Debe abrir caja antes de registrar ventas.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Usar la función SQL existente para registrar la venta
    const itemsJsonb = body.items.map(item => ({
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
    }))

    const { data: saleResult, error: saleError } = await supabaseClient.rpc('fn_registrar_venta', {
      p_user_id: user.id,
      p_payment_method: body.payment_method,
      p_items: itemsJsonb,
    })

    if (saleError) {
      return new Response(
        JSON.stringify({ 
          error: 'Error al registrar la venta', 
          details: saleError.message 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Obtener los detalles de la venta registrada
    const { data: saleData, error: fetchError } = await supabaseClient
      .from('sales_header')
      .select('id, total, created_at')
      .eq('id', saleResult)
      .single()

    if (fetchError || !saleData) {
      return new Response(
        JSON.stringify({ 
          error: 'Venta registrada pero no se pudo obtener la información', 
          sale_id: saleResult 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    return new Response(
      JSON.stringify({
        status: 'success',
        sale_id: saleData.id,
        total: Number(saleData.total),
        created_at: saleData.created_at,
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

