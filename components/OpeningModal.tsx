import React, { useState, useRef, useEffect } from 'react';
import { supabase } from '@/src/lib/supabase';
import { X, Banknote } from 'lucide-react';

interface OpeningModalProps {
  onOpenRegister: (amount: string, note: string) => void;
  onDiscard: () => void;
}

const OpeningModal: React.FC<OpeningModalProps> = ({ onOpenRegister, onDiscard }) => {
  const [amount, setAmount] = useState('0,00');
  const [note, setNote] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [openingError, setOpeningError] = useState<string | null>(null);

  // Auto-select the amount text on mount to match the image (blue highlight)
  useEffect(() => {
    if (inputRef.current) {
      inputRef.current.select();
    }
  }, []);

  const handleLogin = async () => {
    setAuthError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(error.message);
      return;
    }
    onOpenRegister('0', '');
  };

  const handleOpenCash = async () => {
    setOpeningError(null);
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData?.user?.id;
    if (!userId) {
      setOpeningError('');
      return;
    }
    const parsed = parseFloat(amount.replace(',', '.')) || 0;
    const { data: hasOpen } = await supabase.rpc('fn_validar_apertura_caja', { user_id: userId });
    if (!hasOpen) {
      const { error } = await supabase.rpc('fn_abrir_caja', { user_id: userId, amount: parsed, note });
      if (error) {
        setOpeningError('');
        return;
      }
    }
    onOpenRegister(amount, note);
  };

  return (
    <div className="w-[600px] bg-white rounded shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-200">
        <h2 className="text-lg font-bold text-gray-800">Control de apertura</h2>
      </div>

      {/* Body */}
      <div className="p-6 space-y-6">
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-600">Iniciar sesión</label>
          <div className="flex flex-col gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              className="w-full px-3 py-2 border border-gray-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="contraseña"
              className="w-full px-3 py-2 border border-gray-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <div className="flex gap-2">
              <button
                onClick={handleLogin}
                className="px-4 py-2 bg-[#704559] text-white rounded hover:bg-[#5a3748]"
              >
                Entrar
              </button>
              <button
                onClick={handleOpenCash}
                className="px-4 py-2 bg-[#28a745] text-white rounded hover:bg-[#218838]"
              >
                Abrir caja
              </button>
              <button
                onClick={onDiscard}
                className="px-4 py-2 bg-white border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
              >
                Cancelar
              </button>
            </div>
            {authError && (
              <div className="text-sm text-red-600">{authError}</div>
            )}
            {openingError && (
              <div className="text-sm text-red-600">{openingError}</div>
            )}
          </div>
        </div>
        
        {/* Amount Field */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-600">
            Caja de apertura
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                ref={inputRef}
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full pl-3 pr-10 py-2 border border-gray-300 rounded text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent font-bold selection:bg-blue-600 selection:text-white"
              />
              {/* Clear 'X' button inside input */}
              <button 
                onClick={() => {
                    setAmount('');
                    inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={16} strokeWidth={3} />
              </button>
            </div>
            
            {/* Cash Icon Button */}
            <button className="px-3 py-2 border border-gray-300 rounded bg-gray-50 text-gray-600 hover:bg-gray-100">
              <Banknote size={20} />
            </button>
          </div>
        </div>

        {/* Note Field */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-600">
            Nota de apertura
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Añadir una nota de apertura..."
            className="w-full h-32 p-3 border border-gray-300 rounded text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none text-sm"
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-6 py-4 bg-white flex items-center gap-3 mb-2">
        <button
          onClick={() => onOpenRegister(amount, note)}
          className="px-6 py-2.5 bg-[#704559] hover:bg-[#5a3748] text-white font-semibold rounded shadow-sm transition-colors text-sm"
        >
          Abrir caja registradora
        </button>
        <button
          onClick={onDiscard}
          className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 font-semibold rounded hover:bg-gray-50 transition-colors text-sm"
        >
          Descartar
        </button>
      </div>
    </div>
  );
};

export default OpeningModal;
