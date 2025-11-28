# Guía Completa para Probar Edge Functions en Postman

## 📋 Paso 1: Obtener tu URL de Supabase y Token JWT

### Opción A: Desde tu proyecto (Recomendado)

1. **Abre tu proyecto en el navegador** (tu aplicación React)
2. **Abre la consola del navegador** (F12 → Console)
3. **Ejecuta este código en la consola**:

```javascript
// Obtener URL y Token
const supabase = window.supabase || (await import('./supabaseClient')).supabase;
const { data: { session } } = await supabase.auth.getSession();
console.log('URL:', session?.user?.app_metadata?.supabase_url || 'Revisa tu .env');
console.log('Token:', session?.access_token);
console.log('User ID:', session?.user?.id);
```

**Copia el Token** que aparece en la consola.

### Opción B: Desde el código (si tienes acceso)

Abre `supabaseClient.ts` y revisa tu `.env`:
- `VITE_SUPABASE_URL` → Esa es tu URL base
- El token lo obtienes haciendo login en tu app y copiándolo de la consola

### Opción C: Login directo desde Postman

1. **Request de Login**:
   - **URL**: `https://[TU_PROYECTO].supabase.co/auth/v1/token?grant_type=password`
   - **Method**: POST
   - **Headers**: 
     ```
     Content-Type: application/json
     apikey: [TU_SUPABASE_ANON_KEY]
     ```
   - **Body** (raw JSON):
     ```json
     {
       "email": "admin@posverduleria.com",
       "password": "Admin*123"
     }
     ```
   - **Response**: Copia el `access_token` del JSON que recibes

---

## 📦 Paso 2: Configurar Postman

### 2.1 Crear Nueva Colección

1. Abre Postman
2. Click en **"New"** → **"Collection"**
3. Nombra la colección: **"POS Verdulería - Edge Functions"**

### 2.2 Configurar Variables de Colección

1. Click derecho en la colección → **"Edit"**
2. Ve a la pestaña **"Variables"**
3. Agrega estas variables:

| Variable | Valor Inicial | Current Value |
|----------|---------------|---------------|
| `base_url` | `https://[TU_PROYECTO].supabase.co/functions/v1` | (igual) |
| `jwt_token` | `[PEGA_AQUI_TU_TOKEN]` | (igual) |
| `project_id` | `[TU_PROJECT_ID]` | (igual) |

**Ejemplo**:
- `base_url`: `https://abcdefghijklmnop.supabase.co/functions/v1`
- `jwt_token`: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...` (tu token completo)
- `project_id`: `abcdefghijklmnop`

### 2.3 Configurar Headers Globales (Opcional)

1. En la colección → **"Authorization"** tab
2. Type: **"Bearer Token"**
3. Token: `{{jwt_token}}`

Esto aplicará el token automáticamente a todos los requests.

---

## 🧪 Paso 3: Crear los Requests

### Request 1: Obtener Dashboard de Caja (GET)

1. **Nuevo Request** → Nombre: `Obtener Dashboard - GET`
2. **Method**: `GET`
3. **URL**: `{{base_url}}/obtener_dashboard_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   ```
5. **Click "Send"**

**✅ Response Esperado (200)**:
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

**❌ Si sale error 401**: Tu token expiró, obtén uno nuevo.

---

### Request 2: Abrir Caja (Apertura)

1. **Nuevo Request** → Nombre: `Abrir Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → Selecciona **"raw"** → **"JSON"**:
   ```json
   {
     "type": "apertura",
     "amount": 100.00,
     "note": "Apertura de caja desde Postman"
   }
   ```
6. **Click "Send"**

**✅ Response Esperado (200)**:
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

**❌ Si sale error "Ya existe una caja abierta"**: 
- Primero cierra la caja (Request 5) o
- Espera a que expire o elimínala desde Supabase Dashboard

---

### Request 3: Registrar Venta

**⚠️ IMPORTANTE**: Primero debes tener productos en tu base de datos y una caja abierta.

1. **Nuevo Request** → Nombre: `Registrar Venta`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_venta`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → **"raw"** → **"JSON"**:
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

**⚠️ ANTES DE ENVIAR**: 
- Verifica que el `product_id` exista en tu base de datos
- Verifica que tengas una caja abierta (Request 2)

6. **Click "Send"**

**✅ Response Esperado (200)**:
```json
{
  "status": "success",
  "sale_id": "550e8400-e29b-41d4-a716-446655440000",
  "total": 16.50,
  "created_at": "2025-11-21T10:30:00Z"
}
```

**❌ Errores Comunes**:
- **400 "No tiene caja abierta"**: Ejecuta primero "Abrir Caja"
- **400 "items debe ser un array"**: Verifica el formato JSON
- **500 "Error al registrar"**: Verifica que los `product_id` existan

---

### Request 4: Obtener Dashboard (POST con fecha)

1. **Nuevo Request** → Nombre: `Obtener Dashboard - POST`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/obtener_dashboard_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → **"raw"** → **"JSON"**:
   ```json
   {
     "fecha": "2025-11-21"
   }
   ```
6. **Click "Send"**

**✅ Response Esperado (200)**:
```json
{
  "status": "success",
  "fecha": "2025-11-21",
  "total_vendido": 16.50,
  "totales_pago": {
    "efectivo": 16.50
  },
  "numero_ventas": 1,
  "movimientos": [...]
}
```

---

### Request 5: Registrar Ingreso

1. **Nuevo Request** → Nombre: `Registrar Ingreso`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → **"raw"** → **"JSON"**:
   ```json
   {
     "type": "ingreso",
     "amount": 50.00,
     "note": "Ingreso adicional desde Postman"
   }
   ```
6. **Click "Send"**

**✅ Response Esperado (200)**:
```json
{
  "status": "success",
  "movement_id": 124,
  "type": "ingreso",
  "amount": 50.00,
  "direction": "entrada",
  "balance_actual": 150.00,
  "created_at": "2025-11-21T10:35:00Z"
}
```

---

### Request 6: Registrar Salida

1. **Nuevo Request** → Nombre: `Registrar Salida`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → **"raw"** → **"JSON"**:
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

1. **Nuevo Request** → Nombre: `Cerrar Caja`
2. **Method**: `POST`
3. **URL**: `{{base_url}}/registrar_movimiento_caja`
4. **Headers**:
   ```
   Authorization: Bearer {{jwt_token}}
   Content-Type: application/json
   ```
5. **Body** → **"raw"** → **"JSON"**:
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

- **200**: ✅ Todo bien
- **400**: ⚠️ Error en los datos enviados (revisa el mensaje)
- **401**: ❌ Token inválido o expirado
- **500**: ❌ Error del servidor

### 2. Verificar Response Body

**✅ Éxito**: Debe tener `"status": "success"` y los datos esperados

**❌ Error**: Debe tener `"error"` con un mensaje claro

### 3. Verificar en Supabase Dashboard

Después de cada request exitoso, verifica en tu Dashboard de Supabase:

#### Para Ventas:
1. Ve a **Table Editor** → `sales_header`
2. Deberías ver la nueva venta con el `sale_id` del response
3. Ve a `sales_detail` y verifica los items

#### Para Movimientos:
1. Ve a **Table Editor** → `cash_movements`
2. Deberías ver el nuevo movimiento con el `movement_id` del response
3. Ve a `cash_sessions` y verifica la sesión de caja

#### Para Dashboard:
1. Compara los números del response con los datos reales en las tablas
2. `total_vendido` debe coincidir con la suma de `sales_header.total`
3. `numero_ventas` debe coincidir con el COUNT de ventas del día

---

## 🔧 Troubleshooting

### Error: "Token inválido o sesión expirada"

**Solución**:
1. Obtén un nuevo token (Paso 1)
2. Actualiza la variable `jwt_token` en Postman
3. Vuelve a enviar el request

### Error: "No tiene caja abierta"

**Solución**:
1. Ejecuta primero el Request "Abrir Caja"
2. Espera a recibir el response exitoso
3. Luego ejecuta "Registrar Venta"

### Error: "Ya existe una caja abierta"

**Solución**:
1. Ejecuta "Cerrar Caja" primero
2. O elimina la sesión desde Supabase Dashboard → `cash_sessions`

### Error: "Producto no existe" o "Stock insuficiente"

**Solución**:
1. Verifica en Supabase Dashboard → `products` que el `product_id` exista
2. Verifica que tenga stock suficiente
3. Usa un `product_id` válido en el body

### No veo los datos en Supabase

**Solución**:
1. Verifica que estés en el proyecto correcto
2. Verifica que las políticas RLS permitan ver tus propios datos
3. Si eres admin, deberías ver todo; si eres cajero, solo tus datos

---

## 📝 Orden Recomendado de Pruebas

1. ✅ **Obtener Dashboard** (GET) - Ver estado inicial
2. ✅ **Abrir Caja** - Crear sesión de caja
3. ✅ **Registrar Venta** - Probar venta completa
4. ✅ **Obtener Dashboard** (POST) - Ver cambios
5. ✅ **Registrar Ingreso** - Probar ingreso
6. ✅ **Registrar Salida** - Probar salida
7. ✅ **Obtener Dashboard** (GET) - Ver balance final
8. ✅ **Cerrar Caja** - Cerrar sesión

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

## 💡 Tips

1. **Guarda los Requests**: Guarda todos los requests en la colección para reutilizarlos
2. **Usa Variables**: Actualiza solo la variable `jwt_token` cuando expire
3. **Exporta la Colección**: File → Export para compartir con tu equipo
4. **Crea un Environment**: Para tener diferentes configuraciones (dev/prod)

¡Listo! Con esto deberías poder probar todas las funciones sin problemas. 🚀

