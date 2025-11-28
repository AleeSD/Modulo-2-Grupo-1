# Instalar Supabase CLI en Windows

## ❌ Error: "Installing Supabase CLI as a global module is not supported"

Supabase CLI no se puede instalar con `npm install -g`. Usa uno de estos métodos:

---

## ✅ OPCIÓN 1: Usar Scoop (Recomendado para Windows)

### Paso 1: Instalar Scoop (si no lo tienes)

Abre PowerShell como **Administrador** y ejecuta:

```powershell
Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
irm get.scoop.sh | iex
```

### Paso 2: Instalar Supabase CLI

```powershell
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase
```

### Paso 3: Verificar instalación

```powershell
supabase --version
```

---

## ✅ OPCIÓN 2: Usar Chocolatey

### Paso 1: Instalar Chocolatey (si no lo tienes)

Abre PowerShell como **Administrador** y ejecuta:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; [System.Net.ServicePointManager]::SecurityProtocol = [System.Net.ServicePointManager]::SecurityProtocol -bor 3072; iex ((New-Object System.Net.WebClient).DownloadString('https://community.chocolatey.org/install.ps1'))
```

### Paso 2: Instalar Supabase CLI

```powershell
choco install supabase
```

### Paso 3: Verificar instalación

```powershell
supabase --version
```

---

## ✅ OPCIÓN 3: Descargar Binario Directamente

### Paso 1: Descargar

1. Ve a: https://github.com/supabase/cli/releases
2. Descarga la versión para Windows (`.exe`)
3. Ejemplo: `supabase_windows_amd64.exe`

### Paso 2: Renombrar y mover

1. Renombra el archivo a `supabase.exe`
2. Muévelo a una carpeta en tu PATH (ej: `C:\Windows\System32\` o crea `C:\supabase\` y agrégalo al PATH)

### Paso 3: Agregar al PATH (si usaste carpeta personalizada)

1. Busca "Variables de entorno" en Windows
2. Edita la variable `Path`
3. Agrega la ruta donde pusiste `supabase.exe`
4. Reinicia PowerShell

### Paso 4: Verificar

```powershell
supabase --version
```

---

## ✅ OPCIÓN 4: Usar npx (Sin instalar)

Puedes usar Supabase CLI sin instalarlo usando `npx`:

```powershell
npx supabase@latest login
npx supabase@latest functions deploy registrar_venta --project-ref rscnopdbrxdypxipjwjd
```

**Nota**: Esto descargará el CLI cada vez, pero funciona sin instalación.

---

## 🚀 Después de Instalar

Una vez instalado, continúa con:

1. **Iniciar sesión**:
   ```powershell
   supabase login
   ```

2. **Desplegar funciones**:
   ```powershell
   supabase functions deploy registrar_venta --project-ref rscnopdbrxdypxipjwjd
   supabase functions deploy obtener_dashboard_caja --project-ref rscnopdbrxdypxipjwjd
   supabase functions deploy registrar_movimiento_caja --project-ref rscnopdbrxdypxipjwjd
   ```

---

## 💡 Recomendación

**Usa la Opción 1 (Scoop)** si es la primera vez, o **Opción 4 (npx)** si solo quieres probar rápido sin instalar nada.

