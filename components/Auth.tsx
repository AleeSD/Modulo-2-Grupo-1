import React, { useState } from 'react'
import { supabase } from '../supabaseClient'

type Mode = 'login' | 'register'

const Auth: React.FC = () => {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // ----------------------------
  // LOGIN
  // ----------------------------
  const handleLogin = async () => {
    if (!email || !password) {
      setError("Ingrese email y contraseña")
      return
    }

    setLoading(true)
    setError(null)

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    // Sincronizar tabla users sin sobreescribir rol existente
    if (data.user) {
      const u = data.user
      const { data: existing } = await supabase
        .from('users')
        .select('role')
        .eq('auth_user_id', u.id)
        .single()
      if (!existing) {
        const role = (u.user_metadata as any)?.role || (u.email === 'admin@pos.com' ? 'admin' : 'cajero')
        await supabase
          .from('users')
          .insert({ auth_user_id: u.id, email: u.email!, role })
      }
    }

    setLoading(false)

    // Mostrar token decodificado
    const token = data.session?.access_token
    if (token) {
      console.log("JWT:", token)
      const payload = token.split('.')[1]
      try {
        const json = JSON.parse(
          atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
        )
        console.log("JWT payload:", json)
      } catch (e) {
        console.error("No se pudo decodificar el JWT")
      }
    }

    // Redirigir al POS
    window.location.href = "/"
  }

  // ----------------------------
  // REGISTRO REAL
  // ----------------------------
  const handleRegister = async () => {
    if (!email || !password) {
      setError("Ingrese email y contraseña")
      return
    }

    setLoading(true)
    setError(null)

    try {
      // 1) Crear usuario en AUTH
      const { data: authData, error: signUpError } =
        await supabase.auth.signUp({ email, password })

      if (signUpError) throw signUpError
      if (!authData.user?.id) throw new Error("No se obtuvo ID de usuario")

      const authId = authData.user.id

      // 2) Insertar en public.users
      const { error: insertError } = await supabase
        .from("users")
        .insert({ auth_user_id: authId, email, role: "cajero" })

      if (insertError) throw insertError

      // 3) Primer usuario = admin
      const { count } = await supabase
        .from("users")
        .select("*", { count: "exact", head: true })

      if (count === 1) {
        await supabase
          .from("users")
          .update({ role: "admin" })
          .eq("auth_user_id", authId)
      }

      alert("Usuario creado correctamente. Inicia sesión.")
      setMode("login")

    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // ----------------------------
  // OAUTH GITHUB
  // ----------------------------
  const oauthGithub = async () => {
    setError(null)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "github",
      options: { redirectTo: window.location.origin },
    })
    if (error) setError(error.message)
  }

  // ----------------------------
  // SUBMIT GENERAL
  // ----------------------------
  const submit = () => {
    if (mode === "login") handleLogin()
    else handleRegister()
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="w-[380px] bg-white border border-gray-200 rounded-lg shadow-sm p-6 space-y-4">
        
        <div className="flex justify-between items-center">
          <h1 className="font-bold text-gray-800 text-lg">
            {mode === "login" ? "Ingresar" : "Crear cuenta"}
          </h1>

          <div className="flex gap-2">
            <button
              onClick={() => setMode("login")}
              className={`px-3 py-1 rounded text-sm ${
                mode === "login"
                  ? "bg-gray-800 text-white"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              Ingresar
            </button>

            <button
              onClick={() => setMode("register")}
              className={`px-3 py-1 rounded text-sm ${
                mode === "register"
                  ? "bg-gray-800 text-white"
                  : "bg-gray-200 text-gray-700"
              }`}
            >
              Registrar
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            className="w-full border border-gray-300 rounded px-3 py-2"
          />

          {error && <div className="text-red-600 text-sm">{error}</div>}

          <button
            onClick={submit}
            disabled={loading}
            className="w-full bg-[#704559] hover:bg-[#5a3748] text-white font-semibold rounded px-3 py-2 disabled:opacity-60"
          >
            {loading ? "Procesando..." : mode === "login" ? "Ingresar" : "Registrar"}
          </button>
        </div>

        <button
          onClick={oauthGithub}
          className="w-full border border-gray-300 rounded px-3 py-2"
        >
          OAuth GitHub
        </button>

      </div>
    </div>
  )
}

export default Auth
