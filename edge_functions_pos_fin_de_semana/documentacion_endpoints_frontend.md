# Documentación de Endpoints - Edge Functions POS Verdulería

Esta documentación describe cómo consumir las Edge Functions desde el frontend.

## Configuración Base

Todas las funciones requieren:
- **Base URL**: `https://[TU_PROYECTO].supabase.co/functions/v1/`
- **Header Authorization**: `Bearer [JWT_TOKEN]`
- **Content-Type**: `application/json` (para POST)

### Obtener el JWT Token

```typescript
import { supabase } from './supabaseClient'

const { data: { session } } = await supabase.auth.getSession()
const token = session?.access_token
```

---

## 1. registrar_venta

Registra una venta completa en el sistema, validando sesión y apertura de caja.

### URL
```
POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta
```

### Headers
```json
{
  "Authorization": "Bearer [JWT_TOKEN]",
  "Content-Type": "application/json"
}
```

### Body (JSON)
```json
{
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
}
```

### Ejemplo de Request (JavaScript/TypeScript)
```typescript
const registrarVenta = async (paymentMethod: string, items: CartItem[]) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('No hay sesión activa')

  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/registrar_venta`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        payment_method: paymentMethod,
        items: items.map(item => ({
          product_id: item.product.id,
          quantity: item.qty,
          unit_price: item.product.price,
          subtotal: item.qty * item.product.price,
        })),
      }),
    }
  )

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.error || 'Error al registrar venta')
  }

  return result
}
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

### Errores Comunes

#### 401 - Token inválido o sin sesión
```json
{
  "error": "Token inválido o sesión expirada",
  "details": "..."
}
```
**Solución**: Renovar sesión o hacer login nuevamente.

#### 400 - Caja no abierta
```json
{
  "error": "El usuario no tiene una caja abierta. Debe abrir caja antes de registrar ventas."
}
```
**Solución**: Abrir caja primero usando `registrar_movimiento_caja` con `type: "apertura"`.

#### 400 - Items inválidos
```json
{
  "error": "items debe ser un array con al menos un producto"
}
```
**Solución**: Verificar que el array de items no esté vacío.

#### 500 - Error del servidor
```json
{
  "error": "Error al registrar la venta",
  "details": "..."
}
```
**Solución**: Revisar logs del servidor o contactar soporte.

---

## 2. obtener_dashboard_caja

Obtiene el resumen de ventas y movimientos de caja del día actual o de una fecha específica.

### URL
```
GET https://[TU_PROYECTO].supabase.co/functions/v1/obtener_dashboard_caja
POST https://[TU_PROYECTO].supabase.co/functions/v1/obtener_dashboard_caja
```

### Headers
```json
{
  "Authorization": "Bearer [JWT_TOKEN]"
}
```

### Body (JSON) - Solo para POST, opcional
```json
{
  "fecha": "2025-11-21"
}
```
Si no se envía fecha, se usa la fecha actual.

### Ejemplo de Request (JavaScript/TypeScript)
```typescript
const obtenerDashboard = async (fecha?: string) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('No hay sesión activa')

  const url = `${SUPABASE_URL}/functions/v1/obtener_dashboard_caja`
  const options: RequestInit = {
    method: fecha ? 'POST' : 'GET',
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
  }

  if (fecha) {
    options.body = JSON.stringify({ fecha })
  }

  const response = await fetch(url, options)
  const result = await response.json()

  if (!response.ok) {
    throw new Error(result.error || 'Error al obtener dashboard')
  }

  return result
}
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
      "cash_session_id": "..."
    },
    {
      "id": 2,
      "type": "ingreso",
      "direction": "entrada",
      "amount": 50.00,
      "note": "Venta #123",
      "created_at": "2025-11-21T09:15:00Z",
      "cash_session_id": "..."
    }
  ]
}
```

### Errores Comunes

#### 401 - Token inválido
```json
{
  "error": "Token inválido o sesión expirada"
}
```

#### 500 - Error del servidor
```json
{
  "error": "Error al obtener el dashboard de caja",
  "details": "..."
}
```

---

## 3. registrar_movimiento_caja

Registra movimientos de caja: apertura, ingreso, salida o cierre.

### URL
```
POST https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja
```

### Headers
```json
{
  "Authorization": "Bearer [JWT_TOKEN]",
  "Content-Type": "application/json"
}
```

### Body (JSON)

#### Apertura de Caja
```json
{
  "type": "apertura",
  "amount": 100.00,
  "note": "Apertura de caja del día"
}
```

#### Ingreso
```json
{
  "type": "ingreso",
  "amount": 50.00,
  "note": "Ingreso adicional"
}
```

#### Salida
```json
{
  "type": "salida",
  "amount": 20.00,
  "note": "Retiro para cambio"
}
```

#### Cierre
```json
{
  "type": "cierre",
  "amount": 500.00,
  "note": "Cierre de caja del día"
}
```

### Ejemplo de Request (JavaScript/TypeScript)
```typescript
const registrarMovimiento = async (
  type: 'apertura' | 'ingreso' | 'salida' | 'cierre',
  amount: number,
  note?: string
) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('No hay sesión activa')

  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/registrar_movimiento_caja`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type,
        amount,
        note: note || null,
      }),
    }
  )

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.error || 'Error al registrar movimiento')
  }

  return result
}
```

### Response Exitoso (200)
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

### Errores Comunes

#### 401 - Token inválido
```json
{
  "error": "Token inválido o sesión expirada"
}
```

#### 400 - Tipo inválido
```json
{
  "error": "type debe ser: apertura, ingreso, salida o cierre"
}
```

#### 400 - Caja ya abierta (solo para apertura)
```json
{
  "error": "Ya existe una caja abierta para este usuario"
}
```
**Solución**: Cerrar la caja anterior primero.

#### 400 - Caja no abierta (para ingreso/salida/cierre)
```json
{
  "error": "No existe una caja abierta. Debe abrir caja primero."
}
```
**Solución**: Abrir caja primero con `type: "apertura"`.

#### 400 - Amount inválido
```json
{
  "error": "amount debe ser un número mayor o igual a 0"
}
```

#### 500 - Error del servidor
```json
{
  "error": "Error al registrar el movimiento de caja",
  "details": "..."
}
```

---

## Ejemplo de Integración Completa

```typescript
import { supabase } from './supabaseClient'

const SUPABASE_FUNCTIONS_URL = import.meta.env.VITE_SUPABASE_FUNCTIONS_URL || 
  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`

// Helper para obtener token
const getAuthToken = async () => {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('No hay sesión activa')
  return session.access_token
}

// Registrar venta
export const registrarVenta = async (paymentMethod: string, items: any[]) => {
  const token = await getAuthToken()
  const response = await fetch(`${SUPABASE_FUNCTIONS_URL}/registrar_venta`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      payment_method: paymentMethod,
      items: items.map(item => ({
        product_id: item.product.id,
        quantity: item.qty,
        unit_price: item.product.price,
        subtotal: item.qty * item.product.price,
      })),
    }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

// Obtener dashboard
export const obtenerDashboard = async (fecha?: string) => {
  const token = await getAuthToken()
  const url = fecha 
    ? `${SUPABASE_FUNCTIONS_URL}/obtener_dashboard_caja`
    : `${SUPABASE_FUNCTIONS_URL}/obtener_dashboard_caja`
  const options: RequestInit = {
    method: fecha ? 'POST' : 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  }
  if (fecha) {
    options.body = JSON.stringify({ fecha })
  }
  const response = await fetch(url, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

// Registrar movimiento
export const registrarMovimiento = async (
  type: 'apertura' | 'ingreso' | 'salida' | 'cierre',
  amount: number,
  note?: string
) => {
  const token = await getAuthToken()
  const response = await fetch(`${SUPABASE_FUNCTIONS_URL}/registrar_movimiento_caja`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ type, amount, note }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}
```

---

## Notas Importantes

1. **JWT Token**: El token expira después de un tiempo. Implementa renovación automática o manejo de errores 401 para pedir re-login.

2. **CORS**: Las funciones ya tienen CORS habilitado para `*`. Si necesitas restringirlo, modifica los headers en cada función.

3. **Validación**: Todas las funciones validan:
   - Token JWT válido
   - Sesión activa
   - Permisos según RLS configurado en la base de datos

4. **Errores**: Siempre devuelven JSON con formato `{ error: "mensaje", details?: "..." }` en caso de error.

5. **Compatibilidad**: Estas funciones son compatibles con las funciones SQL existentes (`fn_registrar_venta`, `fn_obtener_dashboard_caja`). Puedes usar cualquiera de las dos opciones.

