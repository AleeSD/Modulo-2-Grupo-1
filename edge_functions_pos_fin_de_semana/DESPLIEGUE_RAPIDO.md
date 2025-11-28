# 🚀 Despliegue Rápido de Edge Functions

## ⚠️ IMPORTANTE: Las Edge Functions NO están desplegadas

El error 404 significa que las funciones no están en Supabase. Necesitas desplegarlas primero.

---

## 📋 PASO 1: Instalar Supabase CLI

Abre PowerShell o CMD y ejecuta:

```bash
npm install -g supabase
```

Verifica que se instaló:
```bash
supabase --version
```

---

## 📋 PASO 2: Iniciar Sesión en Supabase

```bash
supabase login
```

Esto abrirá tu navegador para autenticarte.

---

## 📋 PASO 3: Obtener tu Project Reference

1. Ve a tu **Supabase Dashboard**
2. Selecciona tu proyecto
3. Ve a **Settings** → **General**
4. Copia el **Reference ID** (ejemplo: `rscnopdbrxdypxipjwjd`)

---

## 📋 PASO 4: Desplegar las Funciones

Desde la raíz de tu proyecto, ejecuta:

```bash
# Desplegar función 1
supabase functions deploy registrar_venta --project-ref rscnopdbrxdypxipjwjd

# Desplegar función 2
supabase functions deploy obtener_dashboard_caja --project-ref rscnopdbrxdypxipjwjd

# Desplegar función 3
supabase functions deploy registrar_movimiento_caja --project-ref rscnopdbrxdypxipjwjd
```

**⚠️ IMPORTANTE**: Reemplaza `rscnopdbrxdypxipjwjd` con tu Project Reference real.

---

## 📋 PASO 5: Verificar Despliegue

1. Ve a tu **Supabase Dashboard**
2. Ve a **Edge Functions** en el menú lateral
3. Deberías ver las 3 funciones listadas

---

## 🔧 Si hay errores al desplegar

### Error: "Function not found locally"

Asegúrate de estar en la raíz del proyecto y que las funciones estén en:
```
edge_functions_pos_fin_de_semana/
├── registrar_venta/
│   └── index.ts
├── obtener_dashboard_caja/
│   └── index.ts
└── registrar_movimiento_caja/
    └── index.ts
```

### Error: "Not authenticated"

Ejecuta `supabase login` nuevamente.

---

## ✅ Después del Despliegue

Una vez desplegadas, vuelve a probar en Postman. El error 404 debería desaparecer.

