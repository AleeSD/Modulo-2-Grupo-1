// ============================================================
// SCRIPT MEJORADO PARA OBTENER TOKEN JWT
// ============================================================
// 
// INSTRUCCIONES:
// 1. Asegúrate de estar LOGUEADO en tu app
// 2. Presiona F12 → Console
// 3. Copia y pega TODO este código
// 4. Presiona Enter
//
// ============================================================

(async () => {
  console.log('🔍 Buscando token JWT...');
  console.log('');
  
  let token = null;
  let foundIn = null;
  
  // Método 1: Buscar en localStorage (todas las keys)
  console.log('📦 Buscando en localStorage...');
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    try {
      const value = localStorage.getItem(key);
      // Intentar parsear como JSON
      try {
        const parsed = JSON.parse(value);
        if (parsed?.access_token) {
          token = parsed.access_token;
          foundIn = `localStorage['${key}']`;
          console.log(`✅ Token encontrado en: ${foundIn}`);
          break;
        }
      } catch (e) {
        // No es JSON, buscar directamente el string
        if (value && value.includes('eyJ') && value.length > 100) {
          // Parece un JWT token
          token = value;
          foundIn = `localStorage['${key}'] (directo)`;
          console.log(`✅ Token encontrado en: ${foundIn}`);
          break;
        }
      }
    } catch (e) {
      // Continuar buscando
    }
  }
  
  // Método 2: Buscar en sessionStorage
  if (!token) {
    console.log('📦 Buscando en sessionStorage...');
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      try {
        const value = sessionStorage.getItem(key);
        try {
          const parsed = JSON.parse(value);
          if (parsed?.access_token) {
            token = parsed.access_token;
            foundIn = `sessionStorage['${key}']`;
            console.log(`✅ Token encontrado en: ${foundIn}`);
            break;
          }
        } catch (e) {
          if (value && value.includes('eyJ') && value.length > 100) {
            token = value;
            foundIn = `sessionStorage['${key}'] (directo)`;
            console.log(`✅ Token encontrado en: ${foundIn}`);
            break;
          }
        }
      } catch (e) {}
    }
  }
  
  // Método 3: Intentar acceder a window.supabase si existe
  if (!token && window.supabase) {
    console.log('📦 Intentando obtener desde window.supabase...');
    try {
      const { data: { session }, error } = await window.supabase.auth.getSession();
      if (!error && session?.access_token) {
        token = session.access_token;
        foundIn = 'window.supabase.auth.getSession()';
        console.log(`✅ Token obtenido desde: ${foundIn}`);
      }
    } catch (e) {
      console.log('❌ Error al obtener desde window.supabase:', e.message);
    }
  }
  
  // Método 4: Buscar en todas las keys que contengan "supabase" o "auth"
  if (!token) {
    console.log('📦 Buscando en todas las keys relacionadas...');
    const allKeys = [];
    for (let i = 0; i < localStorage.length; i++) {
      allKeys.push(localStorage.key(i));
    }
    for (let i = 0; i < sessionStorage.length; i++) {
      allKeys.push(sessionStorage.key(i));
    }
    
    console.log('🔑 Keys encontradas:', allKeys.filter(k => k && (k.includes('supabase') || k.includes('auth'))));
    
    for (const key of allKeys) {
      if (!key) continue;
      try {
        const storage = key.startsWith('sb-') ? localStorage : sessionStorage;
        const value = storage.getItem(key);
        if (!value) continue;
        
        // Buscar access_token en el string
        if (value.includes('access_token')) {
          try {
            const parsed = JSON.parse(value);
            if (parsed?.access_token) {
              token = parsed.access_token;
              foundIn = `${storage === localStorage ? 'localStorage' : 'sessionStorage'}['${key}']`;
              console.log(`✅ Token encontrado en: ${foundIn}`);
              break;
            }
          } catch (e) {
            // Buscar directamente el patrón JWT
            const jwtMatch = value.match(/"access_token"\s*:\s*"([^"]+)"/);
            if (jwtMatch && jwtMatch[1]) {
              token = jwtMatch[1];
              foundIn = `${storage === localStorage ? 'localStorage' : 'sessionStorage'}['${key}'] (regex)`;
              console.log(`✅ Token encontrado en: ${foundIn}`);
              break;
            }
          }
        }
      } catch (e) {}
    }
  }
  
  // Resultado
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  
  if (token) {
    console.log('✅ TOKEN ENCONTRADO!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📍 Ubicación:', foundIn);
    console.log('');
    console.log('🔑 JWT Token:');
    console.log(token);
    console.log('');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    
    // Intentar copiar al portapapeles (solo si el documento está enfocado)
    try {
      await navigator.clipboard.writeText(token);
      console.log('✅ Token copiado al portapapeles!');
    } catch (e) {
      console.log('⚠️ No se pudo copiar automáticamente (haz click en la página primero)');
      console.log('💡 Copia manualmente el token de arriba');
    }
    
    // Mostrar instrucciones para Postman
    console.log('');
    console.log('📋 Para Postman:');
    console.log('1. Abre Postman');
    console.log('2. Ve a Variables de tu colección');
    console.log('3. Pega el token en la variable "jwt_token"');
    console.log('4. En los headers usa: Authorization: Bearer {{jwt_token}}');
    
  } else {
    console.log('❌ NO SE ENCONTRÓ TOKEN');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('💡 POSIBLES SOLUCIONES:');
    console.log('');
    console.log('1. ¿Estás logueado?');
    console.log('   → Ve a tu app y asegúrate de estar logueado');
    console.log('   → Si no estás logueado, inicia sesión primero');
    console.log('');
    console.log('2. Verificar manualmente:');
    console.log('   → Presiona F12 → Application tab');
    console.log('   → Local Storage → [tu-dominio]');
    console.log('   → Busca keys que contengan "supabase" o "auth"');
    console.log('   → Click en cada una y busca "access_token"');
    console.log('');
    console.log('3. Obtener token desde la app:');
    console.log('   → Abre tu app');
    console.log('   → Inicia sesión');
    console.log('   → Vuelve a ejecutar este script');
    console.log('');
    console.log('4. Método alternativo - Desde el código:');
    console.log('   → Agrega temporalmente en App.tsx:');
    console.log('   → supabase.auth.getSession().then(({data}) => console.log(data.session?.access_token));');
  }
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
})();

