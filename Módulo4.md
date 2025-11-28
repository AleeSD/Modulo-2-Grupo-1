EJERCICIO OFICIAL DEL ULTIMO CUARTO MODULO– BACKEND (FIN) 21/11/2025
Módulo 4: Edge Functions & Serverless aplicado al POS Verdulería
Objetivo general
Implementar Edge Functions en Supabase para centralizar la lógica crítica del POS (ventas y caja), listas para que el frontend las consuma el lunes.
Alcance
Este ejercicio aplica a todos los equipos de backend.
 Cada equipo trabaja en su propio repo/proyecto, pero con los mismos objetivos.

1. Edge Functions obligatorias
Cada equipo debe crear tres Edge Functions:
registrar_venta


Método: POST


Body (JSON):


user_id


payment_method


items: [ { product_id, quantity, unit_price, subtotal } ]


Debe:


Validar sesión (JWT desde headers)


Validar que exista apertura de caja


Insertar en sales_header


Insertar en sales_detail


(Opcional) Actualizar stock


Devolver: sale_id, total, status: "success" o error claro


obtener_dashboard_caja


Método: GET o POST simple


Debe devolver, filtrado por usuario autenticado:


total vendido en el día


total por método de pago


número de ventas


movimientos de caja relevantes


registrar_movimiento_caja


Método: POST


Body (JSON):


type: apertura | ingreso | salida | cierre


amount


note


Debe:


Validar sesión


Insertar movimiento en cash_movements


Devolver el nuevo balance o un resumen simple



2. Requisitos técnicos mínimos
En cada función:
Usar el cliente de Supabase para Edge Functions (Deno).


Leer el JWT desde headers (Authorization: Bearer ...).


Resolver el user_id a partir del token.


Respetar RLS configurado en la base de datos.


Manejar errores con respuestas JSON claras ({ error: "mensaje" }).