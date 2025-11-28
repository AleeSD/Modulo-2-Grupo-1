# Ejemplos de Pruebas - Edge Functions

Este archivo contiene ejemplos de requests y responses para probar las Edge Functions.

## Configuración

Reemplaza:
- `[TU_PROYECTO]` con el ID de tu proyecto Supabase
- `[JWT_TOKEN]` con un token JWT válido de un usuario autenticado

## 1. Registrar Venta

### Request Válido

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "payment_method": "efectivo",
    "items": [
      {
        "product_id": 1,
        "quantity": 2.5,
        "unit_price": 5.20,
        "subtotal": 13.00
      },
      {
        "product_id": 2,
        "quantity": 1.0,
        "unit_price": 3.50,
        "subtotal": 3.50
      }
    ]
  }'
```

### Response Exitoso (200)

```json
{
  "status": "success",
  "sale_id": "550e8400-e29b-41d4-a716-446655440000",
  "total": 16.50,
  "created_at": "2025-11-21T10:30:00Z"
}
```

### Request con Token Inválido

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta \
  -H "Authorization: Bearer token_invalido" \
  -H "Content-Type: application/json" \
  -d '{
    "payment_method": "efectivo",
    "items": [{"product_id": 1, "quantity": 1, "unit_price": 5.20, "subtotal": 5.20}]
  }'
```

### Response de Error (401)

```json
{
  "error": "Token inválido o sesión expirada",
  "details": "Invalid JWT: JWT expired"
}
```

### Request sin Sesión

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta \
  -H "Content-Type: application/json" \
  -d '{
    "payment_method": "efectivo",
    "items": [{"product_id": 1, "quantity": 1, "unit_price": 5.20, "subtotal": 5.20}]
  }'
```

### Response de Error (401)

```json
{
  "error": "No se proporcionó token de autorización"
}
```

### Request sin Caja Abierta

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "payment_method": "efectivo",
    "items": [{"product_id": 1, "quantity": 1, "unit_price": 5.20, "subtotal": 5.20}]
  }'
```

### Response de Error (400)

```json
{
  "error": "El usuario no tiene una caja abierta. Debe abrir caja antes de registrar ventas."
}
```

---

## 2. Obtener Dashboard de Caja

### Request Válido (GET)

```bash
curl -X GET https://[TU_PROYECTO].supabase.co/functions/v1/obtener_dashboard_caja \
  -H "Authorization: Bearer [JWT_TOKEN]"
```

### Request Válido (POST con fecha)

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/obtener_dashboard_caja \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "fecha": "2025-11-21"
  }'
```

### Response Exitoso (200)

```json
{
  "status": "success",
  "fecha": "2025-11-21",
  "total_vendido": 1250.75,
  "totales_pago": {
    "efectivo": 800.50,
    "tarjeta": 300.25,
    "yape": 100.00,
    "plin": 50.00
  },
  "numero_ventas": 15,
  "movimientos": [
    {
      "id": 1,
      "type": "apertura",
      "direction": "entrada",
      "amount": 100.00,
      "note": "Apertura de caja",
      "created_at": "2025-11-21T08:00:00Z",
      "cash_session_id": "550e8400-e29b-41d4-a716-446655440000"
    },
    {
      "id": 2,
      "type": "ingreso",
      "direction": "entrada",
      "amount": 50.00,
      "note": "Venta #123",
      "created_at": "2025-11-21T09:15:00Z",
      "cash_session_id": "550e8400-e29b-41d4-a716-446655440000"
    }
  ]
}
```

### Response de Error (401)

```json
{
  "error": "Token inválido o sesión expirada",
  "details": "Invalid JWT: JWT expired"
}
```

---

## 3. Registrar Movimiento de Caja

### Request Válido - Apertura

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "apertura",
    "amount": 100.00,
    "note": "Apertura de caja del día"
  }'
```

### Response Exitoso (200) - Apertura

```json
{
  "status": "success",
  "movement_id": 123,
  "type": "apertura",
  "amount": 100.00,
  "direction": "entrada",
  "balance_actual": 100.00,
  "created_at": "2025-11-21T08:00:00Z"
}
```

### Request Válido - Ingreso

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "ingreso",
    "amount": 50.00,
    "note": "Ingreso adicional"
  }'
```

### Request Válido - Salida

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "salida",
    "amount": 20.00,
    "note": "Retiro para cambio"
  }'
```

### Request Válido - Cierre

```bash
curl -X POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja \
  -H "Authorization: Bearer [JWT_TOKEN]" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "cierre",
    "amount": 500.00,
    "note": "Cierre de caja del día"
  }'
```

### Response de Error (400) - Caja ya abierta

```json
{
  "error": "Ya existe una caja abierta para este usuario"
}
```

### Response de Error (400) - Caja no abierta

```json
{
  "error": "No existe una caja abierta. Debe abrir caja primero."
}
```

### Response de Error (400) - Tipo inválido

```json
{
  "error": "type debe ser: apertura, ingreso, salida o cierre"
}
```

### Response de Error (400) - Amount inválido

```json
{
  "error": "amount debe ser un número mayor o igual a 0"
}
```

---

## Pruebas con Postman

### Colección de Postman

1. **Crear nueva colección**: "POS Verdulería Edge Functions"

2. **Variables de colección**:
   - `base_url`: `https://[TU_PROYECTO].supabase.co/functions/v1`
   - `jwt_token`: `[TU_JWT_TOKEN]`

3. **Headers comunes**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`

4. **Requests**:
   - `Registrar Venta` (POST)
   - `Obtener Dashboard` (GET)
   - `Obtener Dashboard con Fecha` (POST)
   - `Abrir Caja` (POST)
   - `Registrar Ingreso` (POST)
   - `Registrar Salida` (POST)
   - `Cerrar Caja` (POST)

---

## Pruebas con Thunder Client (VS Code)

### Configuración

1. Instalar extensión "Thunder Client" en VS Code
2. Crear nueva colección
3. Configurar variables:
   - `base_url`: `https://[TU_PROYECTO].supabase.co/functions/v1`
   - `token`: `[TU_JWT_TOKEN]`

### Ejemplo de Request

**Name**: Registrar Venta  
**Method**: POST  
**URL**: `{{base_url}}/registrar_venta`  
**Headers**:
```
Authorization: Bearer {{token}}
Content-Type: application/json
```
**Body** (JSON):
```json
{
  "payment_method": "efectivo",
  "items": [
    {
      "product_id": 1,
      "quantity": 2.5,
      "unit_price": 5.20,
      "subtotal": 13.00
    }
  ]
}
```

---

## Verificación en Base de Datos

Después de ejecutar las funciones, verifica en Supabase:

### Verificar Venta Registrada

```sql
SELECT * FROM sales_header 
WHERE id = '[sale_id_del_response]';

SELECT * FROM sales_detail 
WHERE sale_id = '[sale_id_del_response]';
```

### Verificar Movimiento de Caja

```sql
SELECT * FROM cash_movements 
WHERE id = [movement_id_del_response];
```

### Verificar Sesión de Caja

```sql
SELECT * FROM cash_sessions 
WHERE user_id = '[user_id]' 
ORDER BY opened_at DESC 
LIMIT 1;
```

---

## Notas

- Todas las funciones requieren autenticación válida
- Los tokens JWT expiran después de un tiempo (típicamente 1 hora)
- Para pruebas locales, usa `http://localhost:54321/functions/v1/` en lugar de la URL de producción
- Las funciones respetan las políticas RLS configuradas en la base de datos

