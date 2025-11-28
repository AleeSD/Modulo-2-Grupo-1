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

    setLoading(false)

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
      const { error: signUpError } =
        await supabase.auth.signUp({ email, password })

      if (signUpError) throw signUpError

      alert("Usuario creado correctamente. Inicia sesión.")
      setMode("login")

    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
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
        
        <div className="flex justify-between items-center text-center w-full">
        <h1 className="font-bold text-gray-800 text-lg text-center w-full">
          {mode === "login" ? "Ingresar" : "Crear"}
      </h1>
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
      </div>
    </div>
  )
}

export default Auth
