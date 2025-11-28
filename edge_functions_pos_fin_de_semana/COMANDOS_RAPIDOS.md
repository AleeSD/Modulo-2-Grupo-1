# Comandos Rápidos para Postman

## 🚀 Setup Inicial (Una vez)

### 1. Obtener Token JWT

**Opción A: Desde la consola del navegador** (Recomendado)
1. Abre tu app en el navegador
2. Inicia sesión
3. Presiona `F12` → Pestaña `Console`
4. Copia y pega este código:

```javascript
const { data: { session } } = await supabase.auth.getSession();
console.log('Token:', session?.access_token);
console.log('User ID:', session?.user?.id);
```

5. **Copia el token** que aparece

**Opción B: Desde Postman directamente**
```
POST https://[TU_PROYECTO].supabase.co/auth/v1/token?grant_type=password
Headers:
  Content-Type: application/json
  apikey: [TU_SUPABASE_ANON_KEY]

Body (JSON):
{
  "email": "admin@posverduleria.com",
  "password": "Admin*123"
}
```

---

## 📝 Variables de Postman

Crea estas variables en tu colección:

| Variable | Valor |
|----------|-------|
| `base_url` | `https://[TU_PROYECTO].supabase.co/functions/v1` |
| `jwt_token` | `[PEGA_TU_TOKEN_AQUI]` |

---

## 🧪 Requests Listos para Copiar

### 1. Obtener Dashboard (GET)

```
GET {{base_url}}/obtener_dashboard_caja

Headers:
  Authorization: Bearer {{jwt_token}}
```

---

### 2. Abrir Caja

```
POST {{base_url}}/registrar_movimiento_caja

Headers:
  Authorization: Bearer {{jwt_token}}
  Content-Type: application/json

Body (JSON):
{
  "type": "apertura",
  "amount": 100.00,
  "note": "Apertura de caja"
}
```

---

### 3. Registrar Venta

```
POST {{base_url}}/registrar_venta

Headers:
  Authorization: Bearer {{jwt_token}}
  Content-Type: application/json

Body (JSON):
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

**⚠️ IMPORTANTE**: 
- Verifica que el `product_id` exista en tu base de datos
- Debes tener una caja abierta primero

---

### 4. Registrar Ingreso

```
POST {{base_url}}/registrar_movimiento_caja

Headers:
  Authorization: Bearer {{jwt_token}}
  Content-Type: application/json

Body (JSON):
{
  "type": "ingreso",
  "amount": 50.00,
  "note": "Ingreso adicional"
}
```

---

### 5. Registrar Salida

```
POST {{base_url}}/registrar_movimiento_caja

Headers:
  Authorization: Bearer {{jwt_token}}
  Content-Type: application/json

Body (JSON):
{
  "type": "salida",
  "amount": 20.00,
  "note": "Retiro para cambio"
}
```

---

### 6. Cerrar Caja

```
POST {{base_url}}/registrar_movimiento_caja

Headers:
  Authorization: Bearer {{jwt_token}}
  Content-Type: application/json

Body (JSON):
{
  "type": "cierre",
  "amount": 500.00,
  "note": "Cierre de caja"
}
```

---

## ✅ Verificación Rápida

### ¿Funcionó bien?

**✅ Éxito (200)**:
```json
{
  "status": "success",
  ...
}
```

**❌ Error (400/401/500)**:
```json
{
  "error": "mensaje de error",
  "details": "..."
}
```

### Verificar en Supabase Dashboard

1. **Ventas**: Table Editor → `sales_header` → Deberías ver la nueva venta
2. **Movimientos**: Table Editor → `cash_movements` → Deberías ver el nuevo movimiento
3. **Sesiones**: Table Editor → `cash_sessions` → Deberías ver la sesión de caja

---

## 🔧 Solución Rápida de Errores

| Error | Solución |
|-------|----------|
| `401 Token inválido` | Obtén un nuevo token |
| `400 No tiene caja abierta` | Ejecuta "Abrir Caja" primero |
| `400 Ya existe caja abierta` | Ejecuta "Cerrar Caja" primero |
| `500 Error al registrar` | Verifica que los `product_id` existan |

---

## 📋 Orden de Pruebas

1. Obtener Dashboard (GET)
2. Abrir Caja
3. Registrar Venta
4. Obtener Dashboard (POST)
5. Registrar Ingreso
6. Registrar Salida
7. Cerrar Caja

---

## 💡 Tip Pro

**Actualizar Token Automáticamente**:
1. Crea un Pre-request Script en la colección
2. Si el token expira, Postman puede pedir uno nuevo automáticamente
3. O simplemente actualiza la variable `jwt_token` cuando expire

