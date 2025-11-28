TERCER MODULO JUEVES 20/11/2025
Módulo 3: PostgreSQL en Supabase aplicado al POS Verdulería
Objetivo global
Fortalecer el backend del POS implementando modelado profesional, funciones, triggers, migraciones, seeds de datos, y consultas avanzadas, para dejar lista la capa de datos que el frontend consumirá mañana.

SALA A – Backend Supabase (5 practicantes)
ENTREGABLE (Sala A)
Una carpeta llamada:
 Grupo_SalaA_Supabase_POS_Jueves
Debe incluir:
1. Ajuste profesional del modelo de datos
Corregir y mejorar las tablas creadas ayer:
Añadir constraints (NOT NULL, CHECK, UNIQUE donde corresponda)


Añadir índices a columnas usadas en joins (product_id, sale_id, user_id)


Revisar tipos numéricos (precio numeric(10,2), cantidad numeric(10,3), etc.)


Verificar llaves foráneas con ON DELETE adecuado


Documentar los cambios en un archivo modelo_final.txt


Entrega:
 Archivo SQL de migración + capturas del resultado final.

2. Crear 3 funciones PostgreSQL que el POS utilizará
Obligatorias:
fn_registrar_venta()
 Recibe: user_id, payment_method, lista de items
 Hace:


Inserta sales_header


Inserta todos los sales_detail


Devuelve id de la venta


fn_validar_apertura_caja()


Valida si el usuario tiene apertura activa


Devuelve true/false con mensaje


fn_obtener_dashboard_caja()


Retorna en una sola consulta:


total vendido


total por forma de pago


movimientos de caja


Se usará para la pantalla de resumen


Entrega:
 Archivo SQL (functions.sql) + pruebas de cada función en el SQL Editor (capturas).

3. Crear 2 triggers obligatorios
Trigger actualizar_stock_en_venta


Cuando se inserta un detalle de venta, reduce inventario automáticamente.


Si el producto no tiene stock suficiente, debe rechazar la operación.


Trigger generar_correlativo


Genera un número secuencial para cada venta (campo opcional correlativo).


Entrega:
 Archivo SQL (triggers.sql) + capturas de pruebas.

4. Crear migraciones usando Supabase CLI
Generar migraciones consistentes:
001_create_tables.sql


002_add_constraints.sql


003_functions.sql


004_triggers.sql


005_seed.sql


Entrega:
 La carpeta migrations/ completa.

5. Seed de datos reales
Crear seed de:
10 categorías


25 productos reales con precios


5 usuarios (1 admin, 4 cajeros)


Productos con imagen_url (placeholder)


Entrega:
 seed.sql

6. Consultas SQL avanzadas (min. 6)
Consultas obligatorias:
Productos más vendidos


Ventas por día


Ventas por usuario


Total vendido por forma de pago


Caja del día (entradas/salidas)


Top categorías por ingreso


Entrega:
 consultas_avanzadas.sql + capturas del resultado.

SALA B – Integración del POS (5 practicantes)
ENTREGABLE (Sala B)
Una carpeta llamada:
 Grupo_SalaB_Supabase_POS_Jueves
Debe incluir:
1. Ajuste del frontend para consumir funciones PostgreSQL
Reemplazar la lógica actual del POS con llamadas a Supabase:
Cuando se procesa una venta → llamar fn_registrar_venta()


Al iniciar sesión → obtener datos del usuario real (rol, id)


Al abrir caja → llamar fn_validar_apertura_caja()


Pantalla de Dashboard → usar fn_obtener_dashboard_caja()


Entrega:
 Archivos TSX modificados + capturas mostrando el POS consumiendo funciones reales.

2. Reemplazar cualquier cálculo local por SQL real
Ejemplos:
El subtotal debe venir de la función SQL


El total de caja debe venir del dashboard SQL


El stock debe actualizarse por el trigger, no en frontend


Validación de apertura debe venir de la base de datos


Entrega:
 Explicación en integracion_sql.txt + capturas.

3. Depurar y limpiar el proyecto (frontend)
Ajustes obligatorios:
Eliminar console.log innecesarios


Quitar código muerto o funciones duplicadas


Revisar hooks y estados para que dependan de Supabase


Asegurar que el POS no inicia si no hay sesión válida


Entrega:
 Código limpio + capturas del POS funcionando.

4. Integrar RLS y JWT desde el frontend
Validar:
Cajero solo ve sus ventas


Admin ve todo


Ventas hechas por un usuario no se mezclan con otro


Entrega:
 Video corto demostrando la diferencia entre cajero y admin.

5. Integración de seeds reales (productos y categorías)
Cargar los productos que Sala A creó en el seed y mostrarlos en:
Página principal


Buscador


Panel de productos


Entrega:
 Capturas de los productos reales dentro del POS.

6. Simulación de una venta completa usando backend
Debe incluir:
Login


Apertura de caja


Añadir producto


Registrar venta


Ver venta registrada en Supabase


Ver stock actualizado


Ver dashboard actualizado


Entrega:
 Video corto (30–45 segundos).

Resumen ejecutivo
Hoy, las salas deben:
Sala A: convertir la BD del POS en un backend profesional (funciones, triggers, migraciones, seeds, consultas).


Sala B: integrar completamente el POS con ese backend avanzado (funciones SQL, Supabase Auth, RLS, stock, ventas reales).