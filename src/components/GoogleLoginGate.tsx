import React, { useState } from 'react';
import { Flame, Lock, ShieldCheck, Sparkles, Loader2, ExternalLink } from 'lucide-react';
import { signInWithPopup, signInWithRedirect, signOut } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

interface GoogleLoginGateProps {
  onSuccess?: () => void;
}

export const GoogleLoginGate: React.FC<GoogleLoginGateProps> = ({ onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const isStandalone =
    typeof window !== 'undefined' &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);

  const handleRedirectLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch {
      setErrorMsg('No se pudo redirigir al inicio de sesión de Google.');
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    setShowRedirectFallback(false);

    // Standalone Home-Screen web apps on iPadOS must use redirect instead of popup
    if (isStandalone && !isInIframe) {
      await handleRedirectLogin();
      return;
    }

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified) {
        await signOut(auth);
        setErrorMsg('Tu correo de Google debe estar verificado para entrar a la mazmorra.');
        setLoading(false);
        return;
      }
      onSuccess?.();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-environment') &&
        !isInIframe
      ) {
        await handleRedirectLogin();
        return;
      }

      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Cerraste la ventana de Google antes de completar el acceso.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg(
          'Safari en iPad bloqueó la ventana emergente. Pulsa "Permitir" o desactiva "Bloquear ventanas emergentes" en Ajustes > Safari.'
        );
        if (!isInIframe) setShowRedirectFallback(true);
      } else if (code === 'auth/unauthorized-domain') {
        setErrorMsg('Dominio no autorizado en Firebase Auth. Verifica la configuración del proyecto.');
      } else {
        setErrorMsg('No se pudo iniciar sesión con Google. Intenta nuevamente.');
        if (!isInIframe) setShowRedirectFallback(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-screen h-dvh bg-[#07090e] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] font-pixel select-none relative overflow-y-auto touch-pan-y">
      {/* Subtle Dungeon Ambient Glow */}
      <div className="fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(220,38,38,0.12)_0%,transparent_65%)] pointer-events-none" />
      <div className="fixed inset-0 bg-[radial-gradient(#38bdf815_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-md w-full bg-gradient-to-b from-slate-900/95 to-slate-950/95 border-2 border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[0_0_50px_rgba(0,0,0,0.85)] flex flex-col items-center text-center my-auto">
        <div className="flex items-center gap-2 text-amber-400 mb-2">
          <Flame className="w-4 h-4 animate-pulse" />
          <span className="text-[9px] tracking-widest uppercase">EDICIÓN LABERINTO • WEB & IPAD</span>
          <Flame className="w-4 h-4 animate-pulse" />
        </div>

        <h1 className="text-2xl sm:text-3xl text-transparent bg-clip-text bg-gradient-to-b from-slate-100 via-rose-300 to-red-600 uppercase tracking-widest drop-shadow-[0_4px_12px_rgba(220,38,38,0.7)]">
          ABYSSAL CRYPT
        </h1>

        {/* Pixel Knight Emblem */}
        <div className="my-5 w-20 h-20 rounded-2xl bg-slate-950 border-2 border-slate-800 flex items-center justify-center relative shadow-inner">
          <div className="w-10 h-10 rounded-full blur-md absolute bg-red-500/40" />
          <div className="relative flex flex-col items-center">
            <div className="w-7 h-5 rounded-t-sm bg-rose-700" />
            <div className="w-5 h-3 bg-slate-950 flex justify-around items-center px-0.5">
              <div className="w-1.5 h-1.5 rounded-xs bg-amber-300" />
              <div className="w-1.5 h-1.5 rounded-xs bg-amber-300" />
            </div>
            <div className="w-8 h-4 rounded-b-sm border-t border-white/20 bg-slate-700" />
          </div>
        </div>

        <div className="flex items-center gap-2 text-sky-300 text-[10px] uppercase mb-2">
          <Lock className="w-3.5 h-3.5 text-amber-400" />
          <span>Acceso con Cuenta de Google</span>
        </div>

        <p className="text-xs text-slate-400 font-sans leading-relaxed mb-6">
          Inicia sesión con tu correo de Google para entrar al laberinto, guardar tu progreso en la nube y conservar tus armas, mejoras y llaves entre tu iPad y otros dispositivos.
        </p>

        {errorMsg && (
          <div className="w-full mb-4 px-3 py-2.5 rounded-xl bg-red-950/80 border border-red-600/70 text-[11px] font-sans text-red-200">
            {errorMsg}
          </div>
        )}

        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-slate-100 text-slate-900 font-sans font-bold text-sm flex items-center justify-center gap-3 shadow-[0_0_25px_rgba(255,255,255,0.18)] active:scale-98 cursor-pointer transition-all disabled:opacity-60 disabled:cursor-not-allowed border-2 border-slate-200"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin text-slate-700" />
              <span>Conectando con Google...</span>
            </>
          ) : (
            <>
              {/* Official 4-color Google G SVG */}
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Iniciar sesión con Google</span>
            </>
          )}
        </button>

        {showRedirectFallback && !isInIframe && (
          <button
            onClick={handleRedirectLogin}
            disabled={loading}
            className="w-full mt-2.5 py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-sky-500/60 text-sky-200 font-sans text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Continuar con redirección de Safari</span>
          </button>
        )}

        <div className="mt-5 flex items-center justify-center gap-4 text-[9px] text-slate-500 font-sans">
          <span className="flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            Sesión segura Firebase
          </span>
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            Guardado en la nube
          </span>
        </div>
      </div>
    </div>
  );
};
