import { useState } from 'react';
import { motion } from 'motion/react';
import { Navigate, useNavigate } from 'react-router';
import { useAuth } from '../contexts/AuthContext';
import { homePathFor } from '../lib/auth';
import type { User } from '../types';
import { DinoSniffScene, Footprint } from '../components/FindlyArt.tsx';
import LoginForm from '../components/auth/LoginForm.tsx';
import RegisterForm from '../components/auth/RegisterForm.tsx';

type Tab = 'login' | 'register';

const TABS: { id: Tab; label: string }[] = [
  { id: 'login', label: 'Log In' },
  { id: 'register', label: 'Register' },
];

export default function Auth() {
  const [tab, setTab] = useState<Tab>('login');
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  // Already logged in? Skip the form.
  if (!loading && user) return <Navigate to={homePathFor(user.role)} replace />;

  function handleSuccess(user: User) {
    navigate(homePathFor(user.role), { replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3EEDF] px-4 py-6 sm:px-6">
      <motion.div
        className="flex w-full max-w-5xl flex-col justify-between overflow-hidden rounded-2xl border-2 shadow-[4px_4px_0px_#000000] md:min-h-[60vh] md:flex-row"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
      >
        <div className="flex w-full flex-col border-b-2 bg-[#DCEFC6] p-6 sm:p-8 md:w-1/2 md:border-b-0 md:border-r-2 md:p-10">
          <p className="font-bricolage text-3xl font-extrabold sm:text-4xl">findly</p>
          <p className="w-full -rotate-2 font-gaegu text-2xl font-extrabold sm:max-w-70">lost something? our dino has an awesome nose.</p>
          <div className="mt-3 hidden md:mt-5 md:block">
            <Footprint className="h-6 w-6 text-dino-ink rotate-150 -translate-x-5 text-[#5B5A4A]/50" />
            <Footprint className="h-6 w-6 text-dino-ink rotate-150 text-[#5B5A4A]/50" />
            <Footprint className="h-6 w-6 text-dino-ink rotate-150 translate-y-10 -translate-x-6 text-[#5B5A4A]/50" />
          </div>
          <DinoSniffScene className="mt-3 h-28 w-full md:mt-auto md:h-auto" />
        </div>

        <div className="flex w-full min-w-0 flex-col gap-4 bg-[#FFFDF6] p-5 sm:p-8 md:w-1/2 md:p-10">
          <div className="flex h-fit w-fit flex-row justify-center gap-2 rounded-xl border-2 bg-[#FFF6DC] p-1 font-nunito text-sm font-bold">
            {TABS.map(({ id, label }) => (
              <button key={id} type="button" className="relative px-5 py-2 rounded-lg" onClick={() => setTab(id)}>
                {tab === id && (
                  <motion.div
                    layoutId="auth-indicator"
                    className="absolute inset-0 bg-[#FFFDF6] border-2 rounded-lg"
                    transition={{ type: "spring", stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            ))}
          </div>

          <div className="relative w-full flex-1 overflow-x-clip">
            <motion.div
              className="flex w-[200%] h-full"
              animate={{ x: tab === 'login' ? '0%' : '-50%' }}
              transition={{ type: 'tween' }}
            >
              {/* `inert` keeps the off-screen form out of the tab order. */}
              <div className="w-1/2 shrink-0 h-full" inert={tab !== 'login'}>
                <LoginForm onSuccess={handleSuccess} />
              </div>
              <div className="w-1/2 shrink-0 h-full" inert={tab !== 'register'}>
                <RegisterForm onSuccess={handleSuccess} />
              </div>
            </motion.div>
          </div>

          <div className="self-center text-center text-md font-light">
            {tab === 'login' ? (
              <p>Don't have an account? <button type="button" onClick={() => setTab('register')} className="text-[#5E9440] hover:underline">Register</button></p>
            ) : (
              <p>Already have an account? <button type="button" onClick={() => setTab('login')} className="text-[#5E9440] hover:underline">Log in</button></p>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
