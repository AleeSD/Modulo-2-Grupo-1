# 🧪 Guía Paso a Paso para Probar en Postman

## 📋 ANTES DE EMPEZAR

### 1. Obtener tu Token JWT

1. Abre tu app en el navegador
2. Inicia sesión
3. Presiona `F12` → Console
4. Ejecuta este código:

```javascript
// Buscar token en localStorage
let token = null;
for (let i = 0; i < localStorage.length; i++) {
  const key = localStorage.key(i);
  if (key && key.includes('supabase')) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (value?.access_token) {
        token = value.access_token;
        break;
      }
    } catch (e) {}
  }
}

if (token) {
  console.log('✅ Token encontrado!');
  console.log('🔑 Token:', token);
  navigator.clipboard.writeText(token).then(() => {
    console.log('✅ Token copiado al portapapeles!');
  });
} else {
  console.log('❌ No se encontró token. Inicia sesión primero.');
}
```

5. **Copia el token** que aparece (o ya está en tu portapapeles)

### 2. Configurar Postman

1. Abre Postman
2. Crea una nueva colección: **"POS Edge Functions"**
3. Ve a **Variables** de la colección
4. Agrega:
   - `base_url`: `https://rscnopdbrxdypxipjwjd.supabase.co/functions/v1`
   - `jwt_token`: `[PEGA_TU_TOKEN_AQUI]`

---

## 🧪 FUNCIÓN 1: Obtener Dashboard de Caja

### Configuración del Request

1. **Nuevo Request** → Nombre: `1. Obtener Dashboard - GET`
2. **Method**: Selecciona `GET`
3. **URL**: `{{base_url}}/obtener_dashboard_caja`
   - O directamente: `https://rscnopdbrxdypxipjwjd.supabase.co/functions/v1/obtener_dashboard_caja`

### Headers

Click en **"Headers"** y agrega:

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |

**⚠️ IMPORTANTE**: 
- Debe ser solo el token, NO el objeto JSON completo
- Formato: `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

### Body

No necesita body (es GET)

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "fecha": "2025-11-27",
  "total_vendido": 0,
  "totales_pago": {},
  "numero_ventas": 0,
  "movimientos": []
}
```

### ❌ Si sale Error 401

- Tu token expiró, obtén uno nuevo
- Verifica que el token sea solo la cadena, no el objeto JSON

---

## 🧪 FUNCIÓN 2: Abrir Caja

**⚠️ IMPORTANTE**: Haz esto ANTES de registrar ventas

### Configuración del Request

1. **Nuevo Request** → Nombre: `2. Abrir Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body

1. Click en **"Body"**
2. Selecciona **"raw"**
3. En el dropdown de la derecha, selecciona **"JSON"**
4. Pega esto:

```json
{
  "type": "apertura",
  "amount": 100.00,
  "note": "Apertura de caja desde Postman"
}
```

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "movement_id": 123,
  "type": "apertura",
  "amount": 100.00,
  "direction": "entrada",
  "balance_actual": 100.00,
  "created_at": "2025-11-27T18:30:00Z"
}
```

### ❌ Si sale Error 400 "Ya existe una caja abierta"

- Primero cierra la caja (Función 4) o
- Elimínala desde Supabase Dashboard → `cash_sessions`

---

## 🧪 FUNCIÓN 3: Registrar Venta

**⚠️ IMPORTANTE**: 
- Debes tener una caja abierta primero (Función 2)
- Verifica que tengas productos en tu base de datos

### Configuración del Request

1. **Nuevo Request** → Nombre: `3. Registrar Venta`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_venta`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body (raw JSON)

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

**⚠️ ANTES DE ENVIAR**:
1. Ve a Supabase Dashboard → Table Editor → `products`
2. Verifica que el `product_id: 1` exista
3. Si no existe, cambia el `product_id` por uno que sí exista
4. Ejemplo: si tienes productos con ID 1, 2, 3, etc., usa uno de esos

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "sale_id": "550e8400-e29b-41d4-a716-446655440000",
  "total": 13.00,
  "created_at": "2025-11-27T18:35:00Z"
}
```

### ❌ Errores Comunes

**400 "No tiene caja abierta"**:
- Ejecuta primero "Abrir Caja" (Función 2)
- Espera a recibir el response exitoso
- Luego ejecuta "Registrar Venta"

**500 "Error al registrar"**:
- Verifica que el `product_id` exista en tu base de datos
- Verifica que tenga stock suficiente
- Usa un `product_id` válido

---

## 🧪 FUNCIÓN 4: Obtener Dashboard (POST con fecha)

### Configuración del Request

1. **Nuevo Request** → Nombre: `4. Obtener Dashboard - POST`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/obtener_dashboard_caja`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body (raw JSON)

```json
{
  "fecha": "2025-11-27"
}
```

**Nota**: Cambia la fecha por la de hoy en formato `YYYY-MM-DD`

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "fecha": "2025-11-27",
  "total_vendido": 13.00,
  "totales_pago": {
    "efectivo": 13.00
  },
  "numero_ventas": 1,
  "movimientos": [
    {
      "id": 1,
      "type": "apertura",
      "direction": "entrada",
      "amount": 100.00,
      "note": "Apertura de caja desde Postman",
      "created_at": "2025-11-27T18:30:00Z",
      "cash_session_id": "..."
    }
  ]
}
```

---

## 🧪 FUNCIÓN 5: Registrar Ingreso

### Configuración del Request

1. **Nuevo Request** → Nombre: `5. Registrar Ingreso`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body (raw JSON)

```json
{
  "type": "ingreso",
  "amount": 50.00,
  "note": "Ingreso adicional desde Postman"
}
```

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "movement_id": 124,
  "type": "ingreso",
  "amount": 50.00,
  "direction": "entrada",
  "balance_actual": 150.00,
  "created_at": "2025-11-27T18:40:00Z"
}
```

---

## 🧪 FUNCIÓN 6: Registrar Salida

### Configuración del Request

1. **Nuevo Request** → Nombre: `6. Registrar Salida`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body (raw JSON)

```json
{
  "type": "salida",
  "amount": 20.00,
  "note": "Retiro para cambio"
}
```

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "movement_id": 125,
  "type": "salida",
  "amount": 20.00,
  "direction": "salida",
  "balance_actual": 130.00,
  "created_at": "2025-11-27T18:45:00Z"
}
```

---

## 🧪 FUNCIÓN 7: Cerrar Caja

### Configuración del Request

1. **Nuevo Request** → Nombre: `7. Cerrar Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`

### Headers

| Key | Value |
|-----|-------|
| `Authorization` | `Bearer {{jwt_token}}` |
| `Content-Type` | `application/json` |

### Body (raw JSON)

```json
{
  "type": "cierre",
  "amount": 500.00,
  "note": "Cierre de caja del día"
}
```

### Click "Send"

### ✅ Response Esperado (200)

```json
{
  "status": "success",
  "movement_id": 126,
  "type": "cierre",
  "amount": 500.00,
  "direction": "salida",
  "balance_actual": 630.00,
  "created_at": "2025-11-27T18:50:00Z"
}
```

---

## ✅ Cómo Verificar que Funciona

### 1. Status Code
- **200** = ✅ Todo bien
- **400** = ⚠️ Error en los datos (revisa el mensaje)
- **401** = ❌ Token inválido (obtén uno nuevo)
- **500** = ❌ Error del servidor

### 2. Response Body
- Debe tener `"status": "success"` si funcionó
- Debe tener `"error"` si hubo un problema

### 3. Verificar en Supabase Dashboard

Después de cada request exitoso:

#### Para Ventas:
1. Ve a **Table Editor** → `sales_header`
2. Deberías ver la nueva venta con el `sale_id` del response
3. Ve a `sales_detail` y verifica los items

#### Para Movimientos:
1. Ve a **Table Editor** → `cash_movements`
2. Deberías ver el nuevo movimiento con el `movement_id` del response

#### Para Sesiones:
1. Ve a **Table Editor** → `cash_sessions`
2. Deberías ver la sesión de caja con status "abierta" o "cerrada"

---

## 📋 Orden Recomendado de Pruebas

1. ✅ **Obtener Dashboard (GET)** - Ver estado inicial
2. ✅ **Abrir Caja** - Crear sesión de caja
3. ✅ **Registrar Venta** - Probar venta completa
4. ✅ **Obtener Dashboard (POST)** - Ver cambios
5. ✅ **Registrar Ingreso** - Probar ingreso
6. ✅ **Registrar Salida** - Probar salida
7. ✅ **Cerrar Caja** - Cerrar sesión

---

## 🔧 Solución de Problemas

### Error 401: "Token inválido"
**Solución**: 
1. Obtén un nuevo token (método del inicio)
2. Actualiza la variable `jwt_token` en Postman
3. Vuelve a enviar el request

### Error 400: "No tiene caja abierta"
**Solución**: 
1. Ejecuta primero "Abrir Caja" (Función 2)
2. Espera a recibir el response exitoso
3. Luego ejecuta "Registrar Venta"

### Error 400: "Ya existe una caja abierta"
**Solución**: 
1. Ejecuta "Cerrar Caja" (Función 7) primero
2. O elimina la sesión desde Supabase Dashboard → `cash_sessions`

### Error 500: "Error al registrar"
**Solución**: 
1. Verifica en Supabase Dashboard → `products` que el `product_id` exista
2. Verifica que tenga stock suficiente
3. Usa un `product_id` válido

---

## 💡 Tips Importantes

1. **Guarda los Requests**: Guarda todos en la colección para reutilizarlos
2. **Usa Variables**: Solo actualiza `jwt_token` cuando expire
3. **Token Expira**: Los tokens expiran después de ~1 hora, obtén uno nuevo cuando sea necesario
4. **Header Authorization**: Debe ser solo el token, NO el objeto JSON completo

---

¡Listo! Con esto deberías poder probar todas las funciones sin problemas. 🚀

