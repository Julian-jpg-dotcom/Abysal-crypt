import React from 'react';
import { Sword, Crosshair, Flame, Sparkles, Bomb, Backpack, Lock, Zap, Target } from 'lucide-react';
import { WeaponType } from '../types/game';
import { WEAPON_DEFS } from '../game/constants';
import { soundManager } from '../audio/soundManager';

interface InventoryBarProps {
  unlockedWeapons: WeaponType[];
  activeWeapon: WeaponType;
  currentClip: number;
  reserveAmmo: number;
  autoAttackEnabled?: boolean;
  onToggleAutoAttack?: () => void;
  onSelectWeapon: (weapon: WeaponType) => void;
  onOpenInventory: () => void;
}

export const InventoryBar: React.FC<InventoryBarProps> = ({
  unlockedWeapons,
  activeWeapon,
  currentClip,
  autoAttackEnabled = false,
  onToggleAutoAttack,
  onSelectWeapon,
  onOpenInventory,
}) => {
  const getIcon = (id: WeaponType) => {
    switch (id) {
      case 'sword':
        return <Sword className="w-4 h-4 text-cyan-300 transform -rotate-45 drop-shadow-[0_0_4px_rgba(34,211,238,0.7)] pointer-events-none" />;
      case 'revolver':
        return <Crosshair className="w-4 h-4 text-sky-400 drop-shadow-[0_0_4px_rgba(56,189,248,0.7)] pointer-events-none" />;
      case 'shotgun':
        return <Flame className="w-4 h-4 text-amber-400 drop-shadow-[0_0_4px_rgba(251,146,60,0.7)] pointer-events-none" />;
      case 'plasma':
        return <Sparkles className="w-4 h-4 text-purple-400 drop-shadow-[0_0_4px_rgba(192,132,252,0.7)] pointer-events-none" />;
      case 'launcher':
        return <Bomb className="w-4 h-4 text-rose-500 drop-shadow-[0_0_4px_rgba(244,63,94,0.7)] pointer-events-none" />;
    }
  };

  const weaponList: WeaponType[] = ['sword', 'revolver', 'shotgun', 'plasma', 'launcher'];

  const handleSlotActivate = (wId: WeaponType) => {
    if (!unlockedWeapons.includes(wId)) return;
    if (wId === 'sword') {
      soundManager.playSwordSlash();
    } else {
      soundManager.playReload();
    }
    onSelectWeapon(wId);
  };

  return (
    <div className="flex items-center gap-1.5 select-none pointer-events-auto flex-wrap touch-none">
      {/* Minecraft-Style Hotbar Container */}
      <div className="flex items-center p-0.5 bg-[#181818]/95 border-2 border-t-[#8f8f8f] border-l-[#8f8f8f] border-b-[#373737] border-r-[#373737] shadow-[0_4px_12px_rgba(0,0,0,0.8)] rounded-[3px]">
        {weaponList.map((wId, idx) => {
          const isUnlocked = unlockedWeapons.includes(wId);
          const isActive = activeWeapon === wId;
          const def = WEAPON_DEFS[wId];

          let durabilityPercent = 1;
          let durabilityColor = 'bg-[#55ff55]';
          if (wId !== 'sword') {
            durabilityPercent = isActive ? Math.max(0, currentClip / def.clipSize) : 1;
            if (durabilityPercent <= 0.25) {
              durabilityColor = 'bg-[#ff5555]';
            } else if (durabilityPercent <= 0.5) {
              durabilityColor = 'bg-[#ffaa00]';
            }
          }

          return (
            <button
              key={wId}
              disabled={!isUnlocked}
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSlotActivate(wId);
              }}
              style={{ touchAction: 'none' }}
              className={`w-9 h-9 sm:w-10 sm:h-10 relative flex items-center justify-center transition-transform cursor-pointer touch-none ${
                isActive
                  ? 'border-3 border-white shadow-[0_0_10px_rgba(255,255,255,0.85)] z-10 scale-105 bg-[#3c3c3c]'
                  : isUnlocked
                  ? 'border-2 border-t-[#373737] border-l-[#373737] border-b-[#8f8f8f] border-r-[#8f8f8f] bg-[#8b8b8b]/15 hover:bg-[#8b8b8b]/30 active:scale-95'
                  : 'border-2 border-[#2b2b2b] bg-[#141414]/80 opacity-40 cursor-not-allowed'
              }`}
              title={`${def.name} [Tecla ${idx + 1}]`}
            >
              <span className="absolute top-0.5 left-1 text-[6px] text-[#aaaaaa] font-pixel leading-none drop-shadow pointer-events-none">
                {idx + 1}
              </span>

              <div className="flex items-center justify-center pointer-events-none">{getIcon(wId)}</div>

              {!isUnlocked && <Lock className="w-3 h-3 text-amber-500 absolute pointer-events-none" />}

              {isUnlocked && (
                <span className="absolute bottom-0.5 right-0.5 text-[7px] font-pixel text-white drop-shadow-[1px_1px_0px_#000000] leading-none pointer-events-none">
                  {wId === 'sword' ? '∞' : isActive ? currentClip : def.clipSize}
                </span>
              )}

              {isUnlocked && wId !== 'sword' && (
                <div className="absolute bottom-0 left-0.5 right-0.5 h-[2px] bg-[#000000]/80 pointer-events-none">
                  <div
                    className={`h-full ${durabilityColor} transition-all duration-100`}
                    style={{ width: `${durabilityPercent * 100}%` }}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Auto-Attack / Manual Mode Quick Toggle Button */}
      {onToggleAutoAttack && (
        <button
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleAutoAttack();
          }}
          style={{ touchAction: 'none' }}
          className={`h-9 sm:h-10 px-2 rounded-[3px] border-2 flex flex-col items-center justify-center transition-all active:scale-95 cursor-pointer shadow-md touch-none ${
            autoAttackEnabled
              ? 'bg-emerald-950/90 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.45)]'
              : 'bg-slate-900/90 border-sky-500/80 text-sky-300'
          }`}
          title="Alternar Disparo Automático vs Manual"
        >
          {autoAttackEnabled ? (
            <>
              <Zap className="w-3.5 h-3.5 text-emerald-300 fill-emerald-300 pointer-events-none" />
              <span className="text-[6px] font-pixel uppercase font-bold mt-0.5 pointer-events-none">AUTO</span>
            </>
          ) : (
            <>
              <Target className="w-3.5 h-3.5 text-sky-400 pointer-events-none" />
              <span className="text-[6px] font-pixel uppercase font-bold mt-0.5 pointer-events-none">MANUAL</span>
            </>
          )}
        </button>
      )}

      {/* Minecraft Chest Style Inventory Button */}
      <button
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          onOpenInventory();
        }}
        style={{ touchAction: 'none' }}
        className="h-9 sm:h-10 w-9 sm:w-10 rounded-[3px] bg-[#181818] border-2 border-t-[#8f8f8f] border-l-[#8f8f8f] border-b-[#373737] border-r-[#373737] text-amber-400 hover:text-amber-300 flex flex-col items-center justify-center active:scale-95 shadow-md cursor-pointer hover:bg-[#252525] touch-none"
        title="Abrir Mochila & Inventario Completo (Tecla I o Tab)"
      >
        <Backpack className="w-3.5 h-3.5 text-amber-400 pointer-events-none" />
        <span className="text-[6px] font-pixel uppercase mt-0.5 text-amber-300 pointer-events-none">INV</span>
      </button>
    </div>
  );
};
