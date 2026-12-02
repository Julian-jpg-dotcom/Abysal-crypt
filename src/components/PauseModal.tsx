import React from 'react';
import { Play, Volume2, VolumeX, Home, Gamepad2, BookmarkCheck } from 'lucide-react';
import { soundManager } from '../audio/soundManager';

interface PauseModalProps {
  floorNumber: number;
  soundEnabled: boolean;
  bossPracticeName?: string | null;
  onResume: () => void;
  onToggleSound: () => void;
  onReturnToMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  floorNumber,
  soundEnabled,
  bossPracticeName = null,
  onResume,
  onToggleSound,
  onReturnToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] animate-in fade-in duration-150">
      <div className="bg-slate-900 border-2 border-slate-700 rounded-2xl w-full max-w-sm max-h-[90dvh] flex flex-col shadow-2xl overflow-y-auto touch-pan-y font-pixel">
        {/* Header */}
        <div className="p-4 border-b border-slate-800 bg-slate-950/70 text-center">
          <h2 className="text-sm text-slate-100 uppercase tracking-widest font-bold">
            JUEGO EN PAUSA
          </h2>
          <span className="text-[9px] text-purple-400 mt-1 block">
            {bossPracticeName ? `Arena de Jefes · ${bossPracticeName}` : `Piso Actual: ${floorNumber}`}
          </span>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3">
          {/* Altar-Only Save Notice */}
          <div className="bg-slate-950/60 p-3 rounded-xl border border-slate-800 flex items-center gap-2 text-[9px] text-slate-300 font-sans">
            <BookmarkCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <span>
              La única forma de guardar tu progreso es pulsando un <strong className="text-sky-300">Altar de Guardado</strong> tras despejar una sala.
            </span>
          </div>

          {/* Quick Guide */}
          <div className="bg-slate-950/40 p-2.5 rounded-xl border border-slate-800 text-[8px] text-slate-400 font-sans space-y-1">
            <div className="font-bold text-slate-300 font-pixel uppercase text-[8px] flex items-center gap-1.5 mb-1">
              <Gamepad2 className="w-3.5 h-3.5 text-sky-400" />
              Controles:
            </div>
            <div>• Móvil: Joystick Izquierdo (Mover) | Joystick Derecho (Apuntar y Disparar continuo) | Botón Atacar | Hotbar Minecraft (Tocar arma para equipar).</div>
            <div>• Teclado: WASD (Mover) | Click Izq (Atacar arma activa) | Teclas 1 a 5 (Equipar arma) | Espacio (Dash) | F (Vórtice CC) | R (Recargar) | E (Altar / Buhonero).</div>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <button
              onClick={() => {
                soundManager.playSwordSlash();
                onResume();
              }}
              className="w-full py-3 px-4 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[10px] uppercase font-bold tracking-wider flex items-center justify-center gap-2 active:scale-98 cursor-pointer shadow-md"
            >
              <Play className="w-4 h-4" />
              Reanudar Partida
            </button>

            <button
              onClick={onToggleSound}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[9px] uppercase tracking-wider flex items-center justify-center gap-2 border border-slate-700 active:scale-98 cursor-pointer"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-400" /> Sonido: Activado
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-red-400" /> Sonido: Silenciado
                </>
              )}
            </button>

            <button
              onClick={onReturnToMenu}
              className="w-full py-2.5 px-4 rounded-xl bg-red-950/60 hover:bg-red-900/60 text-red-200 text-[9px] uppercase font-bold tracking-wider flex items-center justify-center gap-2 border border-red-800/60 active:scale-98 cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" />
              Salir al Menú Principal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
