// Edge Function: registrar_movimiento_caja
// Método: POST
// Registra movimientos de caja (apertura, ingreso, salida, cierre)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface RequestBody {
  type: 'apertura' | 'ingreso' | 'salida' | 'cierre'
  amount: number
  note?: string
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
    if (!body.type || !['apertura', 'ingreso', 'salida', 'cierre'].includes(body.type)) {
      return new Response(
        JSON.stringify({ error: 'type debe ser: apertura, ingreso, salida o cierre' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (typeof body.amount !== 'number' || body.amount < 0) {
      return new Response(
        JSON.stringify({ error: 'amount debe ser un número mayor o igual a 0' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let cash_session_id: string | null = null

    // Si es apertura, crear una nueva sesión de caja
    if (body.type === 'apertura') {
      // Verificar que no haya una caja ya abierta
      const { data: existingSession } = await supabaseClient
        .from('cash_sessions')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'abierta')
        .limit(1)
        .single()

      if (existingSession) {
        return new Response(
          JSON.stringify({ error: 'Ya existe una caja abierta para este usuario' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      // Crear nueva sesión de caja
      const { data: newSession, error: sessionError } = await supabaseClient
        .from('cash_sessions')
        .insert({
          user_id: user.id,
          opening_amount: body.amount,
          note: body.note || null,
          status: 'abierta',
        })
        .select('id')
        .single()

      if (sessionError || !newSession) {
        return new Response(
          JSON.stringify({ 
            error: 'Error al crear la sesión de caja', 
            details: sessionError?.message 
          }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      cash_session_id = newSession.id
    } else {
      // Para otros tipos, obtener la sesión activa
      const { data: activeSession, error: sessionError } = await supabaseClient
        .from('cash_sessions')
        .select('id')
        .eq('user_id', user.id)
        .eq('status', 'abierta')
        .order('opened_at', { ascending: false })
        .limit(1)
        .single()

      if (sessionError || !activeSession) {
        return new Response(
          JSON.stringify({ error: 'No existe una caja abierta. Debe abrir caja primero.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      cash_session_id = activeSession.id

      // Si es cierre, actualizar la sesión
      if (body.type === 'cierre') {
        const { error: closeError } = await supabaseClient
          .from('cash_sessions')
          .update({
            status: 'cerrada',
            closing_amount: body.amount,
            closed_at: new Date().toISOString(),
          })
          .eq('id', cash_session_id)

        if (closeError) {
          return new Response(
            JSON.stringify({ 
              error: 'Error al cerrar la caja', 
              details: closeError.message 
            }),
            { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
      }
    }

    // Insertar el movimiento de caja
    const { data: movement, error: movementError } = await supabaseClient
      .from('cash_movements')
      .insert({
        cash_session_id: cash_session_id,
        user_id: user.id,
        type: body.type,
        amount: body.amount,
        note: body.note || null,
      })
      .select('id, type, amount, direction, created_at')
      .single()

    if (movementError) {
      return new Response(
        JSON.stringify({ 
          error: 'Error al registrar el movimiento de caja', 
          details: movementError.message 
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Calcular balance actual (suma de entradas - suma de salidas)
    const { data: movements, error: balanceError } = await supabaseClient
      .from('cash_movements')
      .select('direction, amount')
      .eq('cash_session_id', cash_session_id)

    let balance = 0
    if (!balanceError && movements) {
      movements.forEach((m: any) => {
        if (m.direction === 'entrada') {
          balance += Number(m.amount)
        } else {
          balance -= Number(m.amount)
        }
      })
    }

    return new Response(
      JSON.stringify({
        status: 'success',
        movement_id: movement.id,
        type: movement.type,
        amount: Number(movement.amount),
        direction: movement.direction,
        balance_actual: balance,
        created_at: movement.created_at,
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

