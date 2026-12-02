import React, { useState } from 'react';
import { X, Sword, Crosshair, Flame, Sparkles, Bomb, Check, Lock, Zap, Target, Coins, Trophy, Swords, Shield, FlaskConical } from 'lucide-react';
import { SaveData, WeaponType } from '../types/game';
import { CHARACTER_SKINS, WEAPON_DEFS } from '../game/constants';
import { soundManager } from '../audio/soundManager';

interface InventoryModalProps {
  saveData: SaveData;
  activeWeapon: WeaponType;
  currentClip: number;
  reserveAmmo: number;
  potions?: number;
  damageReductionTimer?: number;
  onUsePotion?: () => void;
  autoAttackEnabled?: boolean;
  onToggleAutoAttack?: () => void;
  onSelectWeapon: (weapon: WeaponType) => void;
  onClose: () => void;
}

export const InventoryModal: React.FC<InventoryModalProps> = ({
  saveData,
  activeWeapon,
  currentClip,
  reserveAmmo,
  potions = 0,
  damageReductionTimer = 0,
  onUsePotion,
  autoAttackEnabled = false,
  onToggleAutoAttack,
  onSelectWeapon,
  onClose,
}) => {
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponType>(activeWeapon);
  const activeSkin = CHARACTER_SKINS.find((s) => s.id === saveData.activeSkinId) || CHARACTER_SKINS[0];

  const getWeaponIcon = (id: WeaponType) => {
    switch (id) {
      case 'sword': return <Sword className="w-6 h-6 text-cyan-300 transform -rotate-45 drop-shadow" />;
      case 'revolver': return <Crosshair className="w-6 h-6 text-sky-400 drop-shadow" />;
      case 'shotgun': return <Flame className="w-6 h-6 text-amber-400 drop-shadow" />;
      case 'plasma': return <Sparkles className="w-6 h-6 text-purple-400 drop-shadow" />;
      case 'launcher': return <Bomb className="w-6 h-6 text-red-500 drop-shadow" />;
    }
  };

  const weaponList: WeaponType[] = ['sword', 'revolver', 'shotgun', 'plasma', 'launcher'];

  const handleSlotSelect = (wId: WeaponType) => {
    if (!saveData.unlockedWeapons.includes(wId)) {
      setSelectedWeaponId(wId);
      return;
    }
    if (wId === 'sword') {
      soundManager.playSwordSlash();
    } else {
      soundManager.playReload();
    }
    onSelectWeapon(wId);
    setSelectedWeaponId(wId);
  };

  const selectedDef = WEAPON_DEFS[selectedWeaponId];
  const isSelectedUnlocked = saveData.unlockedWeapons.includes(selectedWeaponId);
  const isSelectedEquipped = activeWeapon === selectedWeaponId;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-in fade-in duration-200 select-none">
      {/* Minecraft Style GUI Container */}
      <div className="bg-[#c6c6c6] border-4 border-t-[#ffffff] border-l-[#ffffff] border-b-[#555555] border-r-[#555555] shadow-[0_0_50px_rgba(0,0,0,0.9)] rounded-[2px] w-full max-w-xl max-h-[90dvh] flex flex-col overflow-hidden font-pixel text-[#3f3f3f]">
        
        {/* Minecraft GUI Header */}
        <div className="flex justify-between items-center px-4 py-2.5 border-b-2 border-[#555555] bg-[#c6c6c6]">
          <h2 className="text-xs uppercase tracking-wider font-bold drop-shadow-[1px_1px_0px_#ffffff]">
            INVENTARIO DEL JUGADOR
          </h2>
          <button
            onClick={onClose}
            className="w-7 h-7 bg-[#ff5555] hover:bg-[#ff3333] border-2 border-t-[#ffaaaa] border-l-[#ffaaaa] border-b-[#aa0000] border-r-[#aa0000] text-white flex items-center justify-center active:scale-95 cursor-pointer shadow"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* GUI Content */}
        <div className="p-4 overflow-y-auto space-y-4">
          
          {/* Top Row: Character Showcase & Mode Settings */}
          <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-[#8b8b8b]/30 p-3 border-2 border-t-[#373737] border-l-[#373737] border-b-[#ffffff] border-r-[#ffffff]">
            
            {/* Player Preview Box */}
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 bg-[#181818] border-2 border-t-[#373737] border-l-[#373737] border-b-[#ffffff] border-r-[#ffffff] flex items-center justify-center relative shadow-inner">
                {/* Character preview */}
                <div className="flex flex-col items-center">
                  <div className="w-5 h-3 rounded-t-xs" style={{ backgroundColor: activeSkin.colors.cloak }} />
                  <div className="w-4 h-2 bg-slate-950 flex justify-around items-center px-0.5">
                    <div className="w-1 h-1" style={{ backgroundColor: activeSkin.colors.eyes }} />
                    <div className="w-1 h-1" style={{ backgroundColor: activeSkin.colors.eyes }} />
                  </div>
                  <div className="w-6 h-3 rounded-b-xs" style={{ backgroundColor: activeSkin.colors.body }} />
                </div>
              </div>
              <div>
                <span className="text-[8px] text-[#555555] uppercase block">PERSONAJE:</span>
                <span className="text-[10px] font-bold text-[#1a1a1a] uppercase">{activeSkin.name}</span>
                <span className="text-[8px] text-[#0000aa] block mt-0.5">Arma en Mano: {WEAPON_DEFS[activeWeapon].name}</span>
              </div>
            </div>

            {/* Auto-Attack / Manual Mode Toggle */}
            <div className="flex flex-col items-end gap-1 w-full sm:w-auto">
              <span className="text-[8px] text-[#333333] uppercase font-bold">MODO DE ATAQUE:</span>
              {onToggleAutoAttack && (
                <button
                  onClick={onToggleAutoAttack}
                  className={`px-3 py-1.5 border-2 rounded-[2px] text-[8px] uppercase font-pixel font-bold flex items-center gap-1.5 active:scale-95 cursor-pointer shadow ${
                    autoAttackEnabled
                      ? 'bg-[#55ff55]/30 border-t-[#aaffaa] border-l-[#aaffaa] border-b-[#00aa00] border-r-[#00aa00] text-[#006600]'
                      : 'bg-[#5555ff]/30 border-t-[#aaaaff] border-l-[#aaaaff] border-b-[#0000aa] border-r-[#0000aa] text-[#000088]'
                  }`}
                >
                  {autoAttackEnabled ? (
                    <>
                      <Zap className="w-3.5 h-3.5 text-[#00aa00] fill-[#00aa00]" />
                      <span>AUTOMÁTICO</span>
                    </>
                  ) : (
                    <>
                      <Target className="w-3.5 h-3.5 text-[#0000aa]" />
                      <span>MANUAL</span>
                    </>
                  )}
                </button>
              )}
              <span className="text-[7px] text-[#555555] font-sans">
                {autoAttackEnabled ? 'Ataca automáticamente al apuntar' : 'Requiere pulsar botón de disparo'}
              </span>
            </div>
          </div>

          {/* Consumables / Rare Shield Potion Slot */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#8b8b8b]/30 p-3 border-2 border-t-[#373737] border-l-[#373737] border-b-[#ffffff] border-r-[#ffffff]">
            <div className="flex items-center gap-3">
              <div
                className={`w-12 h-12 flex items-center justify-center relative border-2 ${
                  potions > 0
                    ? 'bg-[#064e3b] border-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                    : 'bg-[#2a2a2a] border-[#555555]'
                }`}
              >
                <FlaskConical className={`w-6 h-6 ${potions > 0 ? 'text-emerald-300' : 'text-slate-500'}`} />
                <span className="absolute bottom-0.5 right-1 text-[8px] font-pixel text-white drop-shadow-[1px_1px_0px_#000000]">
                  {potions}
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[9px] font-bold text-[#1a1a1a] uppercase">
                    Poción Piel Férrea
                  </span>
                  {damageReductionTimer > 0 && (
                    <span className="text-[7px] px-1.5 py-0.5 bg-[#064e3b] text-emerald-300 border border-emerald-400 flex items-center gap-1">
                      <Shield className="w-2.5 h-2.5" />
                      -30% DAÑO · {Math.ceil(damageReductionTimer)}s
                    </span>
                  )}
                </div>
                <span className="text-[10px] text-[#333333] font-sans block mt-0.5">
                  Reduce el daño recibido en un 30% durante 10 segundos.
                </span>
              </div>
            </div>

            {potions > 0 ? (
              <button
                onClick={() => onUsePotion?.()}
                className="w-full sm:w-auto px-3.5 py-2 bg-[#22c55e] hover:bg-[#16a34a] border-2 border-t-[#86efac] border-l-[#86efac] border-b-[#15803d] border-r-[#15803d] text-[#052e16] text-[8px] uppercase font-bold active:scale-95 cursor-pointer shadow whitespace-nowrap flex items-center justify-center gap-1.5"
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Consumir Poción</span>
              </button>
            ) : (
              <span className="text-[9px] text-[#555555] font-sans italic">
                Sin pociones (botín raro de enemigos)
              </span>
            )}
          </div>

          {/* Minecraft Slots Section: Pulsa el arma para cambiar */}
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-[9px] text-[#3f3f3f] uppercase font-bold">
                ARSENAL (PULSA PARA EQUIPAR EN MANO):
              </span>
              <span className="text-[8px] text-[#555555]">
                Munición Reserva: <strong className="text-[#0000aa]">{reserveAmmo}</strong>
              </span>
            </div>

            {/* 5-Slot Minecraft Hotbar Row */}
            <div className="grid grid-cols-5 gap-2 p-2 bg-[#8b8b8b]/40 border-2 border-t-[#373737] border-l-[#373737] border-b-[#ffffff] border-r-[#ffffff]">
              {weaponList.map((wId, idx) => {
                const isUnlocked = saveData.unlockedWeapons.includes(wId);
                const isEquipped = activeWeapon === wId;
                const isSelected = selectedWeaponId === wId;
                const def = WEAPON_DEFS[wId];

                return (
                  <button
                    key={wId}
                    onClick={() => handleSlotSelect(wId)}
                    className={`h-16 relative flex flex-col items-center justify-center transition-all cursor-pointer ${
                      isEquipped
                        ? 'border-4 border-white shadow-[0_0_12px_rgba(255,255,255,0.9)] bg-[#555555] scale-105 z-10'
                        : isSelected
                        ? 'border-2 border-yellow-400 bg-[#666666]'
                        : isUnlocked
                        ? 'border-2 border-t-[#373737] border-l-[#373737] border-b-[#ffffff] border-r-[#ffffff] bg-[#8b8b8b] hover:bg-[#999999]'
                        : 'border-2 border-[#555555] bg-[#444444] opacity-50 cursor-not-allowed'
                    }`}
                  >
                    {/* Hotkey number */}
                    <span className="absolute top-1 left-1.5 text-[7px] text-[#333333] font-pixel leading-none">
                      {idx + 1}
                    </span>

                    {/* Icon */}
                    <div className="my-auto">{getWeaponIcon(wId)}</div>

                    {/* Lock */}
                    {!isUnlocked && (
                      <Lock className="w-4 h-4 text-amber-500 absolute" />
                    )}

                    {/* Stack count */}
                    {isUnlocked && (
                      <span className="absolute bottom-1 right-1.5 text-[8px] font-pixel text-white drop-shadow-[1px_1px_0px_#000000] leading-none">
                        {wId === 'sword' ? '∞' : isEquipped ? currentClip : def.clipSize}
                      </span>
                    )}

                    {/* Equipped Badge */}
                    {isEquipped && (
                      <span className="absolute -bottom-2 bg-yellow-400 text-[#1a1a1a] text-[6px] font-pixel px-1 rounded shadow">
                        EN MANO
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minecraft Tooltip Box: Detalle del arma seleccionada */}
          <div className="bg-[#100010] border-2 border-[#28005b] p-3 text-white rounded-[2px] shadow-2xl relative font-pixel">
            <div className="flex items-center justify-between border-b border-[#28005b] pb-2 mb-2">
              <div className="flex items-center gap-2">
                {getWeaponIcon(selectedWeaponId)}
                <div>
                  <h4 className="text-[11px] text-cyan-300 font-bold uppercase drop-shadow">
                    {selectedDef.name}
                  </h4>
                  <span className="text-[7px] text-purple-300">
                    {selectedDef.isMelee ? 'Arma Cuerpo a Cuerpo' : 'Arma de Fuego a Distancia'}
                  </span>
                </div>
              </div>

              {isSelectedEquipped ? (
                <span className="text-[7px] bg-emerald-950 text-emerald-400 border border-emerald-500 px-2 py-1 flex items-center gap-1">
                  <Check className="w-3 h-3" /> EQUIPADA
                </span>
              ) : isSelectedUnlocked ? (
                <button
                  onClick={() => handleSlotSelect(selectedWeaponId)}
                  className="px-3 py-1 bg-[#55ff55] hover:bg-[#33dd33] border-2 border-t-[#aaffaa] border-l-[#aaffaa] border-b-[#00aa00] border-r-[#00aa00] text-[#004400] text-[8px] uppercase font-bold active:scale-95 cursor-pointer shadow"
                >
                  EQUIPAR
                </button>
              ) : (
                <span className="text-[7px] text-amber-400 bg-amber-950/60 border border-amber-600/50 px-2 py-0.5">
                  BLOQUEADA
                </span>
              )}
            </div>

            <p className="text-[9px] text-slate-300 font-sans leading-relaxed">
              {selectedDef.description}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 pt-2 border-t border-[#28005b] text-[8px]">
              <div>
                <span className="text-[#aaaaaa] block text-[7px]">DAÑO:</span>
                <span className="text-[#ff5555] font-bold">
                  {selectedDef.isMelee ? selectedDef.damage : selectedDef.damage * selectedDef.pellets}
                </span>
              </div>
              <div>
                <span className="text-[#aaaaaa] block text-[7px]">CARGADOR:</span>
                <span className="text-[#55ffff] font-bold">
                  {selectedDef.isMelee ? 'Infinito (∞)' : `${selectedDef.clipSize} balas`}
                </span>
              </div>
              <div>
                <span className="text-[#aaaaaa] block text-[7px]">CADENCIA:</span>
                <span className="text-[#ffff55] font-bold">
                  {selectedDef.fireRate}/s
                </span>
              </div>
              <div>
                <span className="text-[#aaaaaa] block text-[7px]">RECARGA:</span>
                <span className="text-[#ffaa00] font-bold">
                  {selectedDef.isMelee ? 'Instantánea' : `${selectedDef.reloadTime}s`}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Stats Footer */}
          <div className="flex justify-between items-center text-[8px] text-[#3f3f3f] pt-1">
            <span className="flex items-center gap-1 font-bold">
              <Trophy className="w-3.5 h-3.5 text-amber-600" /> Récord: Piso {saveData.highestFloor}
            </span>
            <span className="flex items-center gap-1 font-bold">
              <Coins className="w-3.5 h-3.5 text-amber-600" /> Monedas: {saveData.coins}
            </span>
            <span className="flex items-center gap-1 font-bold">
              <Swords className="w-3.5 h-3.5 text-red-600" /> Bajas: {saveData.totalKills}
            </span>
          </div>

        </div>
      </div>
    </div>
  );
};
