import React from 'react';
import { AlertTriangle, RotateCcw, LogOut } from 'lucide-react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado en la mazmorra.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-screen h-screen bg-[#07090e] text-slate-100 flex flex-col items-center justify-center p-6 font-pixel text-center">
          <div className="max-w-md w-full bg-slate-900 border-2 border-red-600/80 rounded-2xl p-6 shadow-2xl flex flex-col items-center gap-4">
            <AlertTriangle className="w-10 h-10 text-red-500 animate-pulse" />
            <h2 className="text-sm text-red-400 uppercase tracking-wider">Error de Conexión o Sesión</h2>
            <p className="text-xs text-slate-300 font-sans leading-relaxed break-words max-w-full">
              {this.state.message}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => window.location.reload()}
                className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs uppercase flex items-center gap-2 cursor-pointer active:scale-95 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reintentar</span>
              </button>
              <button
                onClick={async () => {
                  await signOut(auth).catch(() => {});
                  window.location.reload();
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-xs uppercase flex items-center gap-2 cursor-pointer active:scale-95 transition-all"
              >
                <LogOut className="w-4 h-4" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
