import React, { useEffect, useState } from 'react';
import DashboardLayout from './components/DashboardLayout';
import OpeningModal from './components/OpeningModal';
import Auth from './components/Auth';
import { supabase } from './supabaseClient';
import type { Session } from '@supabase/supabase-js';

const App: React.FC = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [showModal, setShowModal] = useState(true);

  useEffect(() => {
    const init = async () => {
      const { data } = await supabase.auth.getSession();
      setSession(data.session ?? null);
    };
    init();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleOpenRegister = (amount: string, note: string) => {
    console.log(`Opening register with amount: ${amount} and note: ${note}`);
    setIsRegisterOpen(true);
    setShowModal(false);
  };

  const handleDiscard = () => {
    console.log("Discard clicked");
    // In a real app, this might redirect or show a warning. 
    // For now, we just reset inputs visually.
  };

  if (!session) {
    return <Auth />
  }

  return (
    <div className="relative w-full h-screen overflow-hidden bg-gray-100">
      <DashboardLayout isBlurred={showModal} />
      {showModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-[2px]">
          <OpeningModal 
            onOpenRegister={handleOpenRegister}
            onDiscard={handleDiscard}
          />
        </div>
      )}
    </div>
  );
};

export default App;