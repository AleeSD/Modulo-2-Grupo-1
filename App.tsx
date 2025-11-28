import React, { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import DashboardLayout from './components/DashboardLayout'
import OpeningModal from './components/OpeningModal'
import Auth from './components/Auth'
import AdminLayout from './components/AdminLayout'
import { supabase } from './supabaseClient'

type Role = 'admin' | 'cajero'

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null)
  const [role, setRole] = useState<Role>('cajero')
  const [showModal, setShowModal] = useState(true)
  const [openingLoading, setOpeningLoading] = useState(false)
  const [cashReloadSignal, setCashReloadSignal] = useState(0)

  const resolveRole = useCallback(async (currentSession: Session | null) => {
    const fallbackRole = (currentSession?.user?.app_metadata?.role as Role) ?? 'cajero'
    const userId = currentSession?.user?.id
    if (!userId) {
      setRole('cajero')
      return
    }
    const { data, error } = await supabase.from('profiles').select('role').eq('id', userId).single()
    if (error || !data?.role) {
      setRole(fallbackRole)
    } else {
      setRole(data.role as Role)
    }
  }, [])

  const refreshOpeningStatus = useCallback(async () => {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) {
      return
    }
    const { data, error: validationError } = await supabase.rpc('fn_validar_apertura_caja', { p_user_id: user.id })
    if (validationError) {
      console.error('No se pudo validar la apertura de caja:', validationError.message)
      return
    }
    const status = Array.isArray(data) ? data[0] : data
    const isOpen = status?.is_open ?? false
    setShowModal(!isOpen && role !== 'admin')
  }, [role])

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession()
      setSession(data.session ?? null)
      await resolveRole(data.session ?? null)
    }

    init().catch(console.error)

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      resolveRole(newSession).catch(console.error)
    })

    return () => {
      sub.subscription.unsubscribe()
    }
  }, [resolveRole])

  useEffect(() => {
    if (!session) return
    if (role === 'admin') {
      setShowModal(false)
      return
    }
    refreshOpeningStatus().catch(console.error)
  }, [session, role, refreshOpeningStatus])

  const handleOpenRegister = async (amount: string, note: string) => {
    try {
      setOpeningLoading(true)
      const normalized = amount.replace(',', '.')
      const parsedAmount = Number(normalized) || 0

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('No hay usuario autenticado')

      const { data: validation } = await supabase.rpc('fn_validar_apertura_caja', { p_user_id: user.id })
      const currentStatus = Array.isArray(validation) ? validation[0] : validation
      if (currentStatus?.is_open) {
        alert(currentStatus.mensaje ?? 'Ya existe una caja abierta')
        setShowModal(false)
        return
      }

      const { error } = await supabase
        .from('cash_sessions')
        .insert({
          user_id: user.id,
          opening_amount: parsedAmount,
          note: note || null,
        })
        .select()
        .single()

      if (error) throw error

      await refreshOpeningStatus()
      setShowModal(false)
      setCashReloadSignal((prev) => prev + 1)
    } catch (err: any) {
      alert(`No se pudo registrar la apertura: ${err.message}`)
    } finally {
      setOpeningLoading(false)
    }
  }

  const handleDiscard = () => {
    setShowModal(false)
  }

  if (!session) {
    return <Auth />
  }

  if (role === 'admin') {
    return <AdminLayout />
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-gray-100">
      <DashboardLayout
        isBlurred={showModal}
        userRole={role}
        cashReloadSignal={cashReloadSignal}
      />
      {showModal && role !== 'admin' && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          <OpeningModal
            onOpenRegister={handleOpenRegister}
            onDiscard={handleDiscard}
            disabled={openingLoading}
          />
        </div>
      )}
    </div>
  )
}

export default App
