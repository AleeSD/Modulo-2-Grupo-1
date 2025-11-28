// ============================================================
// SCRIPT PARA OBTENER TOKEN JWT DESDE LA CONSOLA DEL NAVEGADOR
// ============================================================
// 
// INSTRUCCIONES:
// 1. Abre tu app en el navegador
// 2. Inicia sesión
// 3. Presiona F12 → Pestaña Console
// 4. Copia y pega TODO este código
// 5. Presiona Enter
//
// ============================================================

(async () => {
  try {
    // Método 1: Intentar desde localStorage (donde Supabase guarda la sesión)
    const supabaseSessionKey = Object.keys(localStorage).find(key => 
      key.includes('supabase') && key.includes('auth-token')
    );
    
    if (supabaseSessionKey) {
      const sessionData = JSON.parse(localStorage.getItem(supabaseSessionKey));
      if (sessionData?.access_token) {
        console.log('✅ Token obtenido desde localStorage!');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔑 JWT Token:');
        console.log(sessionData.access_token);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        
        // Copiar al portapapeles
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(sessionData.access_token);
          console.log('✅ Token copiado al portapapeles!');
        }
        return;
      }
    }
    
    // Método 2: Buscar en todas las keys de localStorage
    console.log('🔍 Buscando token en localStorage...');
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.includes('supabase')) {
        try {
          const value = JSON.parse(localStorage.getItem(key));
          if (value?.access_token) {
            console.log('✅ Token encontrado!');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('🔑 JWT Token:');
            console.log(value.access_token);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            
            if (navigator.clipboard) {
              await navigator.clipboard.writeText(value.access_token);
              console.log('✅ Token copiado al portapapeles!');
            }
            return;
          }
        } catch (e) {
          // Continuar buscando
        }
      }
    }
    
    // Método 3: Intentar acceder al objeto supabase desde window
    if (window.supabase) {
      const { data: { session }, error } = await window.supabase.auth.getSession();
      if (error) throw error;
      if (session?.access_token) {
        console.log('✅ Token obtenido desde window.supabase!');
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        console.log('🔑 JWT Token:');
        console.log(session.access_token);
        console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
        
        if (navigator.clipboard) {
          await navigator.clipboard.writeText(session.access_token);
          console.log('✅ Token copiado al portapapeles!');
        }
        return;
      }
    }
    
    // Método 4: Buscar en sessionStorage
    console.log('🔍 Buscando en sessionStorage...');
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.includes('supabase')) {
        try {
          const value = JSON.parse(sessionStorage.getItem(key));
          if (value?.access_token) {
            console.log('✅ Token encontrado en sessionStorage!');
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            console.log('🔑 JWT Token:');
            console.log(value.access_token);
            console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
            
            if (navigator.clipboard) {
              await navigator.clipboard.writeText(value.access_token);
              console.log('✅ Token copiado al portapapeles!');
            }
            return;
          }
        } catch (e) {
          // Continuar buscando
        }
      }
    }
    
    console.error('❌ No se pudo encontrar el token automáticamente.');
    console.log('');
    console.log('💡 SOLUCIÓN ALTERNATIVA:');
    console.log('1. Ve a Application (F12 → Application tab)');
    console.log('2. Local Storage → tu dominio');
    console.log('3. Busca una key que contenga "supabase" y "auth"');
    console.log('4. Copia el valor de "access_token" del JSON');
    
  } catch (error) {
    console.error('❌ Error:', error);
    console.log('');
    console.log('💡 SOLUCIÓN MANUAL:');
    console.log('1. Presiona F12 → Application tab');
    console.log('2. Local Storage → [tu-dominio]');
    console.log('3. Busca keys que contengan "supabase"');
    console.log('4. Abre cada una y busca "access_token"');
    console.log('5. Copia el valor del token');
  }
})();

