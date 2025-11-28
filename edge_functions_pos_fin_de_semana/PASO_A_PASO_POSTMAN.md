# 🚀 Guía Paso a Paso para Probar en Postman

## 📋 PASO 1: Obtener tu URL de Supabase

### Opción A: Desde tu archivo .env
1. Busca un archivo `.env` o `.env.local` en la raíz de tu proyecto
2. Busca la variable `VITE_SUPABASE_URL`
3. **Copia esa URL completa**

Ejemplo: `https://rscnopdbrxdypxipjwjd.supabase.co`

### Opción B: Desde la consola del navegador
1. Abre tu app en el navegador
2. Presiona `F12` → Pestaña **Console**
3. Ejecuta este código:
```javascript
console.log('URL:', import.meta.env.VITE_SUPABASE_URL || 'Revisa tu .env');
```

---

## 🔑 PASO 2: Obtener tu Token JWT

### Método Rápido (Recomendado):

1. **Abre tu app en el navegador** (debe estar corriendo)
2. **Inicia sesión** con cualquier usuario (admin o cajero)
3. **Presiona `F12`** → Pestaña **Console**
4. **Copia y pega este código**:

```javascript
const { data: { session } } = await supabase.auth.getSession();
if (session) {
  console.log('✅ Token obtenido!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('🔑 JWT Token:');
  console.log(session.access_token);
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  // Copiar automáticamente
  navigator.clipboard.writeText(session.access_token).then(() => {
    console.log('✅ Token copiado al portapapeles!');
  });
} else {
  console.log('❌ No hay sesión. Inicia sesión primero.');
}
```

5. **Copia el token** que aparece en la consola (o ya está en tu portapapeles)

---

## 📦 PASO 3: Configurar Postman

### 3.1 Crear Nueva Colección

1. Abre **Postman**
2. Click en **"New"** → **"Collection"**
3. Nombra: **"POS Verdulería - Edge Functions"**

### 3.2 Configurar Variables

1. Click derecho en la colección → **"Edit"**
2. Ve a la pestaña **"Variables"**
3. Agrega estas variables:

| Variable | Initial Value | Current Value |
|----------|---------------|---------------|
| `base_url` | `https://[TU_PROYECTO].supabase.co/functions/v1` | (igual) |
| `jwt_token` | `[PEGA_TU_TOKEN_AQUI]` | (igual) |

**Ejemplo real:**
- `base_url`: `https://rscnopdbrxdypxipjwjd.supabase.co/functions/v1`
- `jwt_token`: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhdWQiOiJhdXRoZW50aWNhdGVkIiwiZXhwIjoxNzM0OD...` (tu token completo)

4. **Guarda** (Ctrl+S o click en "Save")

---

## 🧪 PASO 4: Crear los Requests

### Request 1: Obtener Dashboard (GET) - El más fácil para empezar

1. **Nuevo Request** → Nombre: `1. Obtener Dashboard - GET`
2. **Method**: Selecciona `GET`
3. **URL**: Escribe `{{base_url}}/obtener_dashboard_caja`
4. **Headers**:
   - Click en **"Headers"**
   - Agrega:
     - **Key**: `Authorization`
     - **Value**: `Bearer {{jwt_token}}`
5. **Click "Send"**

**✅ Si funciona, verás:**
```json
{
  "status": "success",
  "fecha": "2025-11-21",
  "total_vendido": 0,
  "totales_pago": {},
  "numero_ventas": 0,
  "movimientos": []
}
```

**❌ Si sale error 401**: Tu token expiró, obtén uno nuevo (Paso 2)

---

### Request 2: Abrir Caja

**⚠️ IMPORTANTE**: Haz esto ANTES de registrar ventas

1. **Nuevo Request** → Nombre: `2. Abrir Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body**:
   - Selecciona **"raw"**
   - En el dropdown de la derecha, selecciona **"JSON"**
   - Pega esto:
   ```json
   {
     "type": "apertura",
     "amount": 100.00,
     "note": "Apertura de caja desde Postman"
   }
   ```
6. **Click "Send"**

**✅ Si funciona, verás:**
```json
{
  "status": "success",
  "movement_id": 123,
  "type": "apertura",
  "amount": 100.00,
  "direction": "entrada",
  "balance_actual": 100.00,
  "created_at": "2025-11-21T10:30:00Z"
}
```

**❌ Si sale "Ya existe una caja abierta"**: 
- Primero cierra la caja (Request 7) o
- Elimínala desde Supabase Dashboard

---

### Request 3: Registrar Venta

**⚠️ IMPORTANTE**: 
- Debes tener una caja abierta primero (Request 2)
- Verifica que tengas productos en tu base de datos

1. **Nuevo Request** → Nombre: `3. Registrar Venta`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_venta`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body** (raw JSON):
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
- Verifica en Supabase Dashboard → `products` que el `product_id: 1` exista
- Si no existe, cambia el `product_id` por uno que sí exista

6. **Click "Send"**

**✅ Si funciona, verás:**
```json
{
  "status": "success",
  "sale_id": "550e8400-e29b-41d4-a716-446655440000",
  "total": 13.00,
  "created_at": "2025-11-21T10:35:00Z"
}
```

**❌ Errores comunes**:
- **400 "No tiene caja abierta"**: Ejecuta primero "Abrir Caja" (Request 2)
- **500 "Error al registrar"**: Verifica que el `product_id` exista

---

### Request 4: Obtener Dashboard (POST con fecha)

1. **Nuevo Request** → Nombre: `4. Obtener Dashboard - POST`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/obtener_dashboard_caja`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body** (raw JSON):
   ```json
   {
     "fecha": "2025-11-21"
   }
   ```
   (Cambia la fecha por la de hoy en formato YYYY-MM-DD)
6. **Click "Send"**

**✅ Si funciona, verás los datos actualizados:**
```json
{
  "status": "success",
  "fecha": "2025-11-21",
  "total_vendido": 13.00,
  "totales_pago": {
    "efectivo": 13.00
  },
  "numero_ventas": 1,
  "movimientos": [...]
}
```

---

### Request 5: Registrar Ingreso

1. **Nuevo Request** → Nombre: `5. Registrar Ingreso`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body** (raw JSON):
   ```json
   {
     "type": "ingreso",
     "amount": 50.00,
     "note": "Ingreso adicional desde Postman"
   }
   ```
6. **Click "Send"**

**✅ Si funciona, verás:**
```json
{
  "status": "success",
  "movement_id": 124,
  "type": "ingreso",
  "amount": 50.00,
  "direction": "entrada",
  "balance_actual": 150.00,
  "created_at": "2025-11-21T10:40:00Z"
}
```

---

### Request 6: Registrar Salida

1. **Nuevo Request** → Nombre: `6. Registrar Salida`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body** (raw JSON):
   ```json
   {
     "type": "salida",
     "amount": 20.00,
     "note": "Retiro para cambio"
   }
   ```
6. **Click "Send"**

---

### Request 7: Cerrar Caja

1. **Nuevo Request** → Nombre: `7. Cerrar Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   - `Authorization`: `Bearer {{jwt_token}}`
   - `Content-Type`: `application/json`
5. **Body** (raw JSON):
   ```json
   {
     "type": "cierre",
     "amount": 500.00,
     "note": "Cierre de caja del día"
   }
   ```
6. **Click "Send"**

---

## ✅ Cómo Verificar que Funciona Bien

### 1. Verificar Status Code
- **200** = ✅ Todo bien
- **400** = ⚠️ Error en los datos (revisa el mensaje)
- **401** = ❌ Token inválido (obtén uno nuevo)
- **500** = ❌ Error del servidor

### 2. Verificar Response Body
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

## 🔧 Solución de Problemas

### Error 401: "Token inválido"
**Solución**: 
1. Obtén un nuevo token (Paso 2)
2. Actualiza la variable `jwt_token` en Postman
3. Vuelve a enviar el request

### Error 400: "No tiene caja abierta"
**Solución**: 
1. Ejecuta primero "Abrir Caja" (Request 2)
2. Espera a recibir el response exitoso
3. Luego ejecuta "Registrar Venta"

### Error 400: "Ya existe una caja abierta"
**Solución**: 
1. Ejecuta "Cerrar Caja" (Request 7) primero
2. O elimina la sesión desde Supabase Dashboard → `cash_sessions`

### Error 500: "Error al registrar"
**Solución**: 
1. Verifica en Supabase Dashboard → `products` que el `product_id` exista
2. Verifica que tenga stock suficiente
3. Usa un `product_id` válido

---

## 📋 Orden Recomendado de Pruebas

1. ✅ **Obtener Dashboard (GET)** - Ver estado inicial
2. ✅ **Abrir Caja** - Crear sesión de caja
3. ✅ **Registrar Venta** - Probar venta completa
4. ✅ **Obtener Dashboard (POST)** - Ver cambios
5. ✅ **Registrar Ingreso** - Probar ingreso
6. ✅ **Registrar Salida** - Probar salida
7. ✅ **Obtener Dashboard (GET)** - Ver balance final
8. ✅ **Cerrar Caja** - Cerrar sesión

---

## 💡 Tips Importantes

1. **Guarda los Requests**: Guarda todos en la colección para reutilizarlos
2. **Usa Variables**: Solo actualiza `jwt_token` cuando expire
3. **Exporta la Colección**: File → Export para compartir con tu equipo
4. **Token Expira**: Los tokens expiran después de ~1 hora, obtén uno nuevo cuando sea necesario

---

## 🎯 Checklist de Pruebas Exitosas

- [ ] Obtener Dashboard devuelve datos (aunque estén vacíos)
- [ ] Abrir Caja crea una sesión nueva
- [ ] Registrar Venta crea venta y detalles
- [ ] Dashboard muestra la venta registrada
- [ ] Registrar Ingreso aumenta el balance
- [ ] Registrar Salida disminuye el balance
- [ ] Cerrar Caja actualiza el status a "cerrada"
- [ ] Todos los datos aparecen en Supabase Dashboard

---

¡Listo! Con esto deberías poder probar todas las funciones sin problemas. 🚀

