# Edge Functions - POS Verdulería

Este directorio contiene las Edge Functions de Supabase para el sistema POS Verdulería.

## Estructura

```
edge_functions_pos_fin_de_semana/
├── registrar_venta/
│   └── index.ts
├── obtener_dashboard_caja/
│   └── index.ts
├── registrar_movimiento_caja/
│   └── index.ts
├── documentacion_endpoints_frontend.md
└── README.md
```

## Funciones Implementadas

1. **registrar_venta**: Registra una venta completa validando sesión y apertura de caja
2. **obtener_dashboard_caja**: Obtiene resumen de ventas y movimientos del día
3. **registrar_movimiento_caja**: Registra movimientos de caja (apertura, ingreso, salida, cierre)

## Requisitos Previos

- Supabase CLI instalado: `npm install -g supabase`
- Proyecto Supabase inicializado
- Variables de entorno configuradas

## Despliegue

### 1. Instalar Supabase CLI (si no lo tienes)

```bash
npm install -g supabase
```

### 2. Iniciar sesión en Supabase

```bash
supabase login
```

### 3. Vincular tu proyecto

```bash
supabase link --project-ref [TU_PROJECT_REF]
```

Obtén tu `PROJECT_REF` desde la URL de tu proyecto Supabase:
`https://[PROJECT_REF].supabase.co`

### 4. Desplegar las funciones

```bash
# Desplegar todas las funciones
supabase functions deploy registrar_venta
supabase functions deploy obtener_dashboard_caja
supabase functions deploy registrar_movimiento_caja
```

O desde la raíz del proyecto:

```bash
cd edge_functions_pos_fin_de_semana
supabase functions deploy registrar_venta --project-ref [TU_PROJECT_REF]
supabase functions deploy obtener_dashboard_caja --project-ref [TU_PROJECT_REF]
supabase functions deploy registrar_movimiento_caja --project-ref [TU_PROJECT_REF]
```

## Pruebas Locales

### 1. Iniciar Supabase localmente (opcional)

```bash
supabase start
```

### 2. Probar funciones localmente

```bash
# Registrar venta
supabase functions serve registrar_venta

# Obtener dashboard
supabase functions serve obtener_dashboard_caja

# Registrar movimiento
supabase functions serve registrar_movimiento_caja
```

### 3. Probar con curl o Postman

#### Registrar Venta
```bash
curl -X POST http://localhost:54321/functions/v1/registrar_venta \
  -H "Authorization: Bearer [TU_JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "payment_method": "efectivo",
    "items": [
      {
        "product_id": 1,
        "quantity": 2.5,
        "unit_price": 5.20,
        "subtotal": 13.00
      }
    ]
  }'
```

#### Obtener Dashboard
```bash
curl -X GET http://localhost:54321/functions/v1/obtener_dashboard_caja \
  -H "Authorization: Bearer [TU_JWT_TOKEN]"
```

#### Registrar Movimiento
```bash
curl -X POST http://localhost:54321/functions/v1/registrar_movimiento_caja \
  -H "Authorization: Bearer [TU_JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "apertura",
    "amount": 100.00,
    "note": "Apertura de caja"
  }'
```

## Variables de Entorno

Las funciones usan automáticamente las variables de entorno de Supabase:
- `SUPABASE_URL`: URL de tu proyecto
- `SUPABASE_ANON_KEY`: Clave anónima de tu proyecto

Estas se configuran automáticamente al desplegar.

## Documentación para Frontend

Ver `documentacion_endpoints_frontend.md` para:
- URLs de los endpoints
- Ejemplos de requests y responses
- Manejo de errores
- Código de integración

## Notas

- Las funciones respetan las políticas RLS configuradas en la base de datos
- Todas las funciones validan el JWT token del usuario
- Los errores se devuelven en formato JSON consistente
- CORS está habilitado para todas las funciones

## Troubleshooting

### Error: "Function not found"
- Verifica que hayas desplegado la función correctamente
- Revisa que el nombre de la función coincida exactamente

### Error: "Invalid JWT"
- Asegúrate de enviar el token en el header `Authorization: Bearer [token]`
- Verifica que el token no haya expirado

### Error: "RLS policy violation"
- Revisa las políticas RLS en tu base de datos
- Asegúrate de que el usuario tenga permisos para las operaciones

