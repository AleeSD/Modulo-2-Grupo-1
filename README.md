# POS Verdulería – Backend Módulo 1 + 2

Implementación del MVP del backend del POS usando **React + Supabase** con autenticación real, RLS y persistencia de ventas/caja.

## Requerimientos cumplidos

- ✅ Tablas oficiales (profiles, categories, products, sales_header, sales_detail, cash_movements) con trigger `handle_new_user`.  
- ✅ Autenticación Supabase (email/password + OAuth opcional) y roles `admin` / `cajero` via JWT claim.  
- ✅ RLS activo con políticas para perfiles, ventas, detalles, productos, categorías y movimientos de caja.  
- ✅ POS consume productos/categorías reales desde Supabase y registra ventas reales.  
- ✅ Control de apertura registra movimientos en `cash_movements`.  
- ✅ Documentación del flujo y script SQL versionado (`supabase/schema.sql`).

## Instalación

1. **Clonar** el repositorio.
2. **Instalar dependencias**  
   ```bash
   npm install
   ```
3. **Configurar variables de entorno**  
   Crear `.env.local` en la raíz:
   ```
   VITE_SUPABASE_URL=https://<tu-proyecto>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon-key>
   # Opcional (solo desarrollo) para crear usuarios desde el panel admin:
   # VITE_SUPABASE_SERVICE_ROLE_KEY=<service-role>
   ```
4. **Levantar el POS**  
   ```bash
   npm run dev
   ```

## Configuración Supabase

1. Crear un proyecto Supabase.
2. Abrir **SQL Editor** y ejecutar `supabase/schema.sql` (incluye tablas, trigger, RLS y datos demo).  
3. Crear usuarios: `admin@test.com` (se actualiza a admin con el script) + cajeros adicionales.  
4. Verificar que el claim `role` aparezca en `app_metadata` tras relogin.  
5. (Opcional recomendado) Crear un bucket de Storage llamado `product-images` y marcarlo como público para soportar la subida de fotos desde el panel de inventario.

## Flujo funcional

1. **Login**  
   - El POS usa Supabase Auth. Solo se accede al dashboard si `session` es válida.  
   - El rol se obtiene de `session.user.app_metadata.role`.
2. **Cajeros**  
   - Ven el POS completo, con edición/eliminación de ítems en el carrito.  
   - Deben abrir caja (modal) para registrar un movimiento `cash_movements`.  
   - Registran ventas reales (`sales_header` + `sales_detail`) usando productos reales.
3. **Administradores**  
   - Ingresan directamente al panel admin (sin POS ni modal de apertura).  
   - CRUD completo de productos y categorías.  
   - Gestión de usuarios (cambio de rol y, opcionalmente, creación si se define `VITE_SUPABASE_SERVICE_ROLE_KEY`).  
   - Vista de ventas por cajero y movimientos de caja globales.

## Roles

- **Admin**  
  Acceso completo: ve todos los perfiles, ventas y movimientos; puede gestionar inventario y usuarios desde `AdminLayout` (requiere `VITE_SUPABASE_SERVICE_ROLE_KEY` para crear usuarios sin salir del panel).
- **Cajero**  
  Solo ve sus ventas, crea ventas y registra movimientos propios.

## Evidencias sugeridas

- Capturas o video corto mostrando:  
  1. Login (admin y cajero).  
  2. Apertura de caja y registro en `cash_movements`.  
  3. Venta completa (1.500 kg) reflejada en `sales_header` y `sales_detail`.  
  4. Vista de ventas filtrada por usuario y, para admin, vista global.

## Estructura relevante

- `App.tsx`: maneja sesión y apertura de caja.  
- `components/Auth.tsx`: login/registro con Supabase Auth y lectura de claims.  
- `components/DashboardLayout.tsx`: catálogo real, carrito, ventas y movimientos.  
- `supabase/schema.sql`: script para replicar la base.

Cualquier cambio adicional (nuevas tablas, Storage, etc.) debe reflejarse en el SQL y en este README.
