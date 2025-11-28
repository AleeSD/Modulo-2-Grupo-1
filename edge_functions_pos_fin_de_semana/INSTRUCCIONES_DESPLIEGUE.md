# Instrucciones de Despliegue - Edge Functions

## ✅ Checklist de Implementación

- [x] Edge Functions creadas (3 funciones)
- [x] Documentación para frontend
- [x] Ejemplos de pruebas
- [x] README con instrucciones

## 📋 Pasos para Desplegar

### 1. Instalar Supabase CLI

```bash
npm install -g supabase
```

### 2. Iniciar Sesión

```bash
supabase login
```

### 3. Obtener Project Reference

Ve a tu proyecto en Supabase Dashboard y copia el **Project Reference** de la URL:
- URL: `https://[PROJECT_REF].supabase.co`
- El `PROJECT_REF` es lo que necesitas

### 4. Vincular Proyecto (Opcional)

```bash
supabase link --project-ref [TU_PROJECT_REF]
```

### 5. Desplegar Funciones

Desde la raíz del proyecto:

```bash
# Opción 1: Desplegar individualmente
supabase functions deploy registrar_venta --project-ref [TU_PROJECT_REF]
supabase functions deploy obtener_dashboard_caja --project-ref [TU_PROJECT_REF]
supabase functions deploy registrar_movimiento_caja --project-ref [TU_PROJECT_REF]

# Opción 2: Desde la carpeta edge_functions_pos_fin_de_semana
cd edge_functions_pos_fin_de_semana
supabase functions deploy registrar_venta --project-ref [TU_PROJECT_REF]
supabase functions deploy obtener_dashboard_caja --project-ref [TU_PROJECT_REF]
supabase functions deploy registrar_movimiento_caja --project-ref [TU_PROJECT_REF]
```

### 6. Verificar Despliegue

Ve a tu Supabase Dashboard > Edge Functions y verifica que las 3 funciones aparezcan.

## 🧪 Probar las Funciones

### Opción 1: Desde el Dashboard de Supabase

1. Ve a **Edge Functions** en tu Dashboard
2. Selecciona una función
3. Usa el editor de pruebas integrado

### Opción 2: Con curl

Ver `ejemplos_pruebas.md` para ejemplos completos.

### Opción 3: Desde el Frontend

Ver `documentacion_endpoints_frontend.md` para código de integración.

## 📝 URLs de las Funciones

Una vez desplegadas, las URLs serán:

```
https://[TU_PROYECTO].supabase.co/functions/v1/registrar_venta
https://[TU_PROYECTO].supabase.co/functions/v1/obtener_dashboard_caja
https://[TU_PROYECTO].supabase.co/functions/v1/registrar_movimiento_caja
```

## ⚠️ Notas Importantes

1. **No afecta el código actual**: Las Edge Functions son una alternativa a las funciones RPC. Tu código actual seguirá funcionando.

2. **Variables de entorno**: Se configuran automáticamente al desplegar. No necesitas configurarlas manualmente.

3. **Permisos**: Las funciones respetan las políticas RLS configuradas en tu base de datos.

4. **JWT Token**: Necesitas un token válido para probar. Obtén uno desde tu frontend o usando la API de autenticación.

## 🔧 Troubleshooting

### Error: "Function not found"
- Verifica que hayas desplegado correctamente
- Revisa el nombre de la función (debe coincidir exactamente)

### Error: "Invalid JWT"
- Asegúrate de usar un token válido
- Los tokens expiran, genera uno nuevo si es necesario

### Error: "RLS policy violation"
- Revisa las políticas RLS en tu base de datos
- Asegúrate de que el usuario tenga permisos

## 📚 Documentación Adicional

- `documentacion_endpoints_frontend.md`: Cómo consumir desde el frontend
- `ejemplos_pruebas.md`: Ejemplos de requests y responses
- `README.md`: Información general sobre las funciones

