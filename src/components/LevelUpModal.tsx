import React, { useState } from 'react';
import { Trophy, Sparkles, Sword, Layers, Zap, Heart, Wind, ShieldAlert, Target, Package } from 'lucide-react';
import { LevelPerk } from '../types/game';
import { LEVEL_PERKS } from '../game/constants';
import { soundManager } from '../audio/soundManager';

interface LevelUpModalProps {
  floorNumber: number;
  onSelectPerkAndContinue: (perk: LevelPerk) => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({
  floorNumber,
  onSelectPerkAndContinue,
}) => {
  // Select 3 random perks
  const [perks] = useState<LevelPerk[]>(() => {
    const shuffled = [...LEVEL_PERKS].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 3);
  });

  const getPerkIcon = (icon: string) => {
    switch (icon) {
      case 'Sword': return <Sword className="w-6 h-6 text-amber-400" />;
      case 'Layers': return <Layers className="w-6 h-6 text-sky-400" />;
      case 'Zap': return <Zap className="w-6 h-6 text-yellow-400" />;
      case 'Heart': return <Heart className="w-6 h-6 text-red-500" />;
      case 'Wind': return <Wind className="w-6 h-6 text-cyan-400" />;
      case 'ShieldAlert': return <ShieldAlert className="w-6 h-6 text-rose-400" />;
      case 'Target': return <Target className="w-6 h-6 text-purple-400" />;
      case 'Package': return <Package className="w-6 h-6 text-emerald-400" />;
      default: return <Sparkles className="w-6 h-6 text-amber-400" />;
    }
  };

  const handlePickPerk = (perk: LevelPerk) => {
    soundManager.playLevelClear();
    onSelectPerkAndContinue(perk);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] animate-in fade-in duration-200">
      <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl w-full max-w-xl max-h-[90dvh] flex flex-col shadow-[0_0_50px_rgba(245,158,11,0.2)] overflow-y-auto touch-pan-y font-pixel">
        {/* Banner */}
        <div className="px-5 py-4 border-b border-amber-600/40 bg-gradient-to-r from-amber-950/80 via-slate-950 to-amber-950/80 text-center">
          <div className="flex items-center justify-center gap-2 text-amber-400 mb-1">
            <Trophy className="w-5 h-5 animate-bounce" />
            <span className="text-xs tracking-widest uppercase">¡PISO {floorNumber} SUPERADO!</span>
          </div>
          <h2 className="text-base text-slate-100 uppercase tracking-wider">
            ELIGE TU MEJORA ABISAL
          </h2>
          <p className="text-[9px] text-amber-300/80 font-sans mt-0.5">
            La dificultad aumenta: enemigos más feroces y veloces te esperan abajo.
          </p>
        </div>

        {/* Perks Selection Cards */}
        <div className="p-4 space-y-3">
          <div className="text-[9px] text-slate-400 uppercase tracking-wider mb-1">
            Selecciona 1 artefacto de poder:
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {perks.map((perk) => {
              const border =
                perk.rarity === 'legendary'
                  ? 'border-purple-500 bg-purple-950/30 hover:border-purple-400'
                  : perk.rarity === 'rare'
                  ? 'border-amber-500 bg-amber-950/30 hover:border-amber-400'
                  : 'border-slate-700 bg-slate-950/60 hover:border-sky-400';

              return (
                <button
                  key={perk.id}
                  onClick={() => handlePickPerk(perk)}
                  className={`p-3.5 rounded-xl border-2 ${border} text-left flex items-center justify-between group transition-all duration-150 active:scale-[0.99] cursor-pointer shadow-md`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 group-hover:scale-110 transition-transform">
                      {getPerkIcon(perk.icon)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-[11px] text-slate-100 uppercase font-bold group-hover:text-amber-300">
                          {perk.name}
                        </h4>
                        <span
                          className={`text-[7px] uppercase px-1.5 py-0.5 rounded ${
                            perk.rarity === 'legendary'
                              ? 'bg-purple-900/60 text-purple-300 border border-purple-500/50'
                              : perk.rarity === 'rare'
                              ? 'bg-amber-900/60 text-amber-300 border border-amber-500/50'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {perk.rarity}
                        </span>
                      </div>
                      <p className="text-[9px] text-slate-300 font-sans mt-1 leading-snug">
                        {perk.description}
                      </p>
                    </div>
                  </div>

                  <span className="text-[9px] text-amber-400 uppercase font-pixel tracking-wider opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                    Elegir &gt;
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
