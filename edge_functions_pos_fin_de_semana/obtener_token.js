// Script para obtener el JWT Token desde la consola del navegador
// Copia y pega este código en la consola del navegador (F12) cuando estés logueado en tu app

(async () => {
  try {
    // Si usas el cliente de Supabase directamente
    const { supabase } = await import('./supabaseClient.ts');
    
    const { data: { session }, error } = await supabase.auth.getSession();
    
    if (error) {
      console.error('❌ Error al obtener sesión:', error.message);
      return;
    }
    
    if (!session) {
      console.error('❌ No hay sesión activa. Por favor, inicia sesión primero.');
      return;
    }
    
    console.log('✅ Token obtenido exitosamente!');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('📋 INFORMACIÓN PARA POSTMAN:');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('🔑 JWT Token:');
    console.log(session.access_token);
    console.log('');
    console.log('👤 User ID:');
    console.log(session.user.id);
    console.log('');
    console.log('📧 Email:');
    console.log(session.user.email);
    console.log('');
    console.log('🔗 Supabase URL:');
    console.log(window.location.origin.includes('supabase') 
      ? 'Revisa tu .env VITE_SUPABASE_URL'
      : 'Revisa tu .env VITE_SUPABASE_URL');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('');
    console.log('💡 Copia el JWT Token y pégalo en Postman como variable "jwt_token"');
    console.log('💡 El token expira después de ~1 hora, vuelve a ejecutar este script para obtener uno nuevo');
    
    // Copiar automáticamente al portapapeles (si el navegador lo permite)
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(session.access_token);
      console.log('✅ Token copiado al portapapeles!');
    }
    
  } catch (err) {
    console.error('❌ Error:', err);
    console.log('');
    console.log('💡 Alternativa: Abre la consola y ejecuta manualmente:');
    console.log('   const { data: { session } } = await supabase.auth.getSession();');
    console.log('   console.log(session?.access_token);');
  }
})();

