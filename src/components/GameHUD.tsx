import React from 'react';
import {
  Heart,
  Coins,
  Volume2,
  VolumeX,
  Pause,
  Skull,
  Backpack,
  DoorOpen,
  Sparkles,
  Move,
  ShieldAlert,
  KeyRound,
  Shield,
  FlaskConical,
  Crown,
  Flame,
} from 'lucide-react';
import { DifficultyMode, Enemy, Room, WeaponType } from '../types/game';
import { DIFFICULTY_CONFIGS, WEAPON_DEFS } from '../game/constants';
import { FloorLayout } from '../game/dungeonGenerator';
import { InventoryBar } from './InventoryBar';

interface GameHUDProps {
  hp: number;
  maxHp: number;
  currentClip: number;
  reserveAmmo: number;
  coins: number;
  keysCollected?: number;
  keysRequired?: number;
  floor: FloorLayout;
  currentRoom: Room;
  bossEnemy: Enemy | null;
  activeWeapon: WeaponType;
  unlockedWeapons: WeaponType[];
  difficulty?: DifficultyMode;
  isReloading: boolean;
  reloadProgress: number;
  soundEnabled: boolean;
  ccCharge?: number;
  potions?: number;
  damageReductionTimer?: number;
  onCrowdControl?: () => void;
  isEditLayoutMode?: boolean;
  onToggleEditLayout?: () => void;
  onToggleSound: () => void;
  onPause: () => void;
  autoAttackEnabled?: boolean;
  onToggleAutoAttack?: () => void;
  onSelectWeapon: (weapon: WeaponType) => void;
  onOpenInventory: () => void;
  outOfAmmoAlert?: boolean;
  isBossPractice?: boolean;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hp,
  maxHp,
  currentClip,
  reserveAmmo,
  coins,
  keysCollected = 0,
  keysRequired = 5,
  floor,
  currentRoom,
  bossEnemy,
  activeWeapon,
  unlockedWeapons,
  difficulty = 'normal',
  isReloading,
  reloadProgress,
  soundEnabled,
  ccCharge = 0,
  potions = 0,
  damageReductionTimer = 0,
  onCrowdControl,
  isEditLayoutMode = false,
  onToggleEditLayout,
  onToggleSound,
  onPause,
  autoAttackEnabled = true,
  onToggleAutoAttack,
  onSelectWeapon,
  onOpenInventory,
  outOfAmmoAlert = false,
  isBossPractice = false,
}) => {
  const weapon = WEAPON_DEFS[activeWeapon];
  const totalHearts = Math.ceil(maxHp / 25);
  const currentHeartValue = hp / 25;

  // Minimap rendering: discovered rooms (visited + directly connected neighbors)
  const discoveredByDoor = new Map<number, { isBoss?: boolean; isExit?: boolean }>();
  for (const r of floor.rooms) {
    if (!r.visited) continue;
    for (const d of r.doors) {
      const neighbor = floor.rooms.find((nr) => nr.index === d.targetRoomIndex);
      if (neighbor && !neighbor.visited) {
        const prev = discoveredByDoor.get(neighbor.index) || {};
        discoveredByDoor.set(neighbor.index, {
          isBoss: prev.isBoss || d.isBossDoor,
          isExit: prev.isExit || d.isExitDoor,
        });
      }
    }
  }

  const mapRooms = floor.rooms.filter((r) => r.type !== 'final_boss');
  const safeMapRooms = mapRooms.length > 0 ? mapRooms : floor.rooms;
  const minX = Math.min(...safeMapRooms.map((r) => r.gridX));
  const maxX = Math.max(...safeMapRooms.map((r) => r.gridX));
  const minY = Math.min(...safeMapRooms.map((r) => r.gridY));
  const maxY = Math.max(...safeMapRooms.map((r) => r.gridY));
  const gridW = maxX - minX + 1;
  const gridH = maxY - minY + 1;

  return (
    <header className="shrink-0 w-full z-20 bg-[#090c14]/95 border-b border-slate-800/90 px-2 py-1.5 sm:px-3 sm:py-2 select-none flex flex-col gap-1.5 shadow-xl">
      {/* Row 1: Vital Stats, Boss/Floor Banner, System Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
        {/* Left: Hearts, Ammo, Coins, 5 Keys & CC Gauge */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Hearts */}
          <div className="flex items-center gap-1 bg-slate-950/90 px-2 py-1 rounded-lg border border-slate-800">
            <div className="flex items-center gap-0.5">
              {Array.from({ length: Math.min(6, totalHearts) }).map((_, i) => {
                const fill = Math.max(0, Math.min(1, currentHeartValue - i));
                return (
                  <Heart
                    key={i}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                      fill > 0.5
                        ? 'fill-red-500 text-red-600'
                        : fill > 0
                        ? 'fill-red-500/60 text-red-500'
                        : 'fill-transparent text-slate-600'
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[9px] text-red-400 font-pixel ml-0.5">
              {hp}/{maxHp}
            </span>
          </div>

          {/* Active Weapon Ammo */}
          <div
            className={`px-2 py-1 rounded-lg border flex items-center gap-1.5 transition-colors ${
              activeWeapon !== 'sword' && (outOfAmmoAlert || (currentClip === 0 && reserveAmmo === 0))
                ? 'bg-red-950/90 border-red-500 shadow-[0_0_12px_rgba(239,68,68,0.45)]'
                : 'bg-slate-950/90 border-slate-800'
            }`}
          >
            <span className="text-[7px] sm:text-[8px] text-sky-400 uppercase font-pixel hidden sm:inline">
              {weapon.name}:
            </span>
            <span
              className={`text-[10px] font-pixel ${
                activeWeapon !== 'sword' && currentClip === 0 ? 'text-red-400 animate-pulse' : 'text-sky-300'
              }`}
            >
              {activeWeapon === 'sword' ? '∞' : currentClip}
            </span>
            {activeWeapon !== 'sword' && (
              <span className="text-[8px] text-slate-400 font-pixel">
                /{weapon.clipSize}{' '}
                <span className={reserveAmmo === 0 ? 'text-red-400' : 'text-amber-300'}>({reserveAmmo})</span>
              </span>
            )}
            {activeWeapon !== 'sword' && (outOfAmmoAlert || (currentClip === 0 && reserveAmmo === 0)) && !isReloading && (
              <span className="text-[7px] font-pixel text-red-300 uppercase tracking-tight">
                SIN BALAS
              </span>
            )}
            {isReloading && (
              <div className="w-10 h-1.5 bg-slate-800 rounded-full overflow-hidden border border-amber-600/40">
                <div className="h-full bg-amber-400" style={{ width: `${reloadProgress * 100}%` }} />
              </div>
            )}
          </div>

          {/* Coins */}
          <div className="bg-slate-950/90 px-2 py-1 rounded-lg border border-slate-800 flex items-center gap-1">
            <Coins className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[9px] text-amber-300 font-pixel">{coins}</span>
          </div>

          {/* 5 Boss Keys Progress (hidden in Boss Duel mode) */}
          {!isBossPractice && (
            <div
              className={`px-2 py-1 rounded-lg border flex items-center gap-1 ${
                keysCollected >= keysRequired
                  ? 'bg-cyan-950/90 border-cyan-400 text-cyan-200 animate-pulse'
                  : 'bg-slate-950/90 border-amber-700/60 text-amber-300'
              }`}
              title={`Llaves del Laberinto: ${keysCollected}/${keysRequired}`}
            >
              <div className="flex items-center gap-0.5">
                {Array.from({ length: keysRequired }).map((_, idx) => (
                  <KeyRound
                    key={idx}
                    className={`w-3 h-3 ${
                      idx < keysCollected
                        ? keysCollected >= keysRequired
                          ? 'text-cyan-300'
                          : 'text-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[8px] font-pixel">
                {keysCollected >= keysRequired ? '¡SALIDA!' : `${keysCollected}/${keysRequired}`}
              </span>
            </div>
          )}

          {/* CC Vortex Gauge */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onCrowdControl?.();
            }}
            style={{ touchAction: 'none' }}
            className={`px-2 py-1 rounded-lg border flex items-center gap-1.5 cursor-pointer touch-none ${
              ccCharge >= 0.98
                ? 'bg-purple-950/90 border-fuchsia-400 text-fuchsia-300 animate-pulse'
                : 'bg-slate-950/90 border-slate-800 text-slate-400'
            }`}
            title="Habilidad CC: Vórtice del Abismo (F)"
          >
            <Sparkles className={`w-3 h-3 ${ccCharge >= 0.98 ? 'text-fuchsia-300 animate-spin' : 'text-purple-400'}`} />
            <span className="text-[7px] uppercase font-pixel">
              {ccCharge >= 0.98 ? 'CC LISTO!' : `CC ${Math.round(ccCharge * 100)}%`}
            </span>
          </button>

          {/* Collected Rare Potions Quick Trigger -> Opens Inventory */}
          {potions > 0 && (
            <button
              onClick={onOpenInventory}
              className="bg-emerald-950/90 hover:bg-emerald-900 px-2 py-1 rounded-lg border border-emerald-500/70 flex items-center gap-1 cursor-pointer active:scale-95"
              title="Tienes pociones disponibles (Pulsa para abrir Inventario y consumir)"
            >
              <FlaskConical className="w-3.5 h-3.5 text-emerald-300" />
              <span className="text-[8px] text-emerald-200 font-pixel">{potions}</span>
            </button>
          )}

          {/* Active -30% Damage Shield Buff Countdown */}
          {damageReductionTimer > 0 && (
            <div className="bg-emerald-950/95 px-2 py-1 rounded-lg border border-emerald-400 flex items-center gap-1 animate-pulse">
              <Shield className="w-3.5 h-3.5 text-emerald-300" />
              <span className="text-[7px] text-emerald-200 font-pixel">
                -30% DAÑO · {Math.ceil(damageReductionTimer)}s
              </span>
            </div>
          )}
        </div>

        {/* Center: Boss Health Bar (Regular/Miniboss) OR Current Floor Status */}
        <div className="flex items-center justify-center flex-1 min-w-[200px]">
          {bossEnemy && !bossEnemy.isFinalBoss ? (
            <div
              className={`flex flex-col items-center px-3 py-1 rounded-xl border w-full max-w-md ${
                bossEnemy.hp <= bossEnemy.maxHp * 0.25
                  ? 'bg-red-950/95 border-red-400 shadow-[0_0_14px_rgba(239,68,68,0.45)]'
                  : bossEnemy.isMiniboss
                  ? 'bg-amber-950/90 border-amber-600'
                  : 'bg-red-950/90 border-red-600'
              }`}
            >
              <div className="flex items-center justify-between w-full gap-2 text-[8px] font-pixel mb-1">
                <span className="flex items-center gap-1.5 truncate text-red-300 font-bold">
                  {bossEnemy.isMiniboss ? (
                    <ShieldAlert className="w-3 h-3 text-amber-400 shrink-0" />
                  ) : (
                    <Skull className="w-3 h-3 text-red-400 shrink-0" />
                  )}
                  <span className="truncate">{bossEnemy.bossName || 'JEFE DEL LABERINTO'}</span>
                  {bossEnemy.hp <= bossEnemy.maxHp * 0.25 ? (
                    <span className="px-1 py-0.5 rounded bg-red-600/45 border border-red-400 text-red-100 text-[6px] animate-pulse shrink-0">
                      FASE III
                    </span>
                  ) : bossEnemy.hp <= bossEnemy.maxHp * 0.5 ? (
                    <span className="px-1 py-0.5 rounded bg-amber-600/40 border border-amber-400 text-amber-200 text-[6px] shrink-0">
                      FASE II
                    </span>
                  ) : null}
                </span>
                <span className="text-slate-200 shrink-0">
                  {bossEnemy.hp}/{bossEnemy.maxHp}
                </span>
              </div>
              <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-500 transition-all duration-150"
                  style={{ width: `${Math.max(0, (bossEnemy.hp / bossEnemy.maxHp) * 100)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-slate-950/90 px-2.5 py-1 rounded-lg border border-slate-800 text-[8px] font-pixel">
              <span className="text-purple-400 uppercase">PISO {floor.floorNumber}</span>
              <span
                className={`text-[7px] uppercase ${
                  difficulty === 'hard'
                    ? 'text-red-400'
                    : difficulty === 'easy'
                    ? 'text-emerald-400'
                    : 'text-amber-300'
                }`}
              >
                · {DIFFICULTY_CONFIGS[difficulty]?.label || 'Medio'}
              </span>
              {currentRoom.wavesTotal > 0 && !currentRoom.cleared && (
                <span className="text-rose-400 animate-pulse">
                  • OLEADA {currentRoom.currentWave}/{currentRoom.wavesTotal}
                </span>
              )}
              {currentRoom.cleared && (
                <span className="text-emerald-400 flex items-center gap-1">
                  <DoorOpen className="w-3 h-3" />
                  {currentRoom.type === 'final_boss'
                    ? '¡ENTRA AL PORTAL DE DESCENSO!'
                    : currentRoom.type === 'exit'
                    ? keysCollected >= keysRequired
                      ? '¡ENTRA AL PORTAL!'
                      : `FALTAN LLAVES (${keysCollected}/${keysRequired})`
                    : 'PUERTAS ABIERTAS'}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Right: System Controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={onToggleEditLayout}
            className={`p-1.5 rounded-lg border flex items-center gap-1 cursor-pointer active:scale-95 ${
              isEditLayoutMode
                ? 'bg-amber-500 text-slate-950 border-amber-300 animate-pulse'
                : 'bg-slate-900 border-slate-700 text-amber-400 hover:text-amber-300'
            }`}
            title="Personalizar Tamaño, Opacidad y Posición de Controles"
          >
            <Move className="w-3.5 h-3.5" />
            <span className="text-[7px] font-pixel hidden md:inline">CONTROLES</span>
          </button>

          <button
            onClick={onOpenInventory}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sky-400 hover:text-sky-300 active:scale-95 flex items-center gap-1 cursor-pointer"
            title="Inventario de Armas"
          >
            <Backpack className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={onToggleSound}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 cursor-pointer"
            title="Sonido y Música"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-red-400" />}
          </button>

          <button
            onClick={onPause}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:text-white active:scale-95 cursor-pointer"
            title="Pausar"
          >
            <Pause className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Row 2: Minecraft Hotbar (Left/Center) + Compact Labyrinth Minimap (Right) — Zero Overlap! */}
      <div className="flex items-center justify-between gap-2 w-full">
        <InventoryBar
          unlockedWeapons={unlockedWeapons}
          activeWeapon={activeWeapon}
          currentClip={currentClip}
          reserveAmmo={reserveAmmo}
          autoAttackEnabled={autoAttackEnabled}
          onToggleAutoAttack={onToggleAutoAttack}
          onSelectWeapon={onSelectWeapon}
          onOpenInventory={onOpenInventory}
        />

        {/* Compact Labyrinth Minimap */}
        <div
          className={`px-2 py-1 rounded-lg border flex items-center gap-2 shrink-0 ${
            currentRoom.type === 'final_boss'
              ? 'bg-rose-950/85 border-rose-500/80 shadow-[0_0_12px_rgba(244,63,94,0.35)]'
              : 'bg-slate-950/90 border-slate-800'
          }`}
        >
          {isBossPractice ? (
            <div className="flex items-center gap-1.5 py-0.5 px-1">
              <Skull className="w-3 h-3 text-fuchsia-400 animate-pulse" />
              <span className="text-[7px] text-fuchsia-200 font-pixel tracking-wider uppercase">
                ARENA DE JEFES
              </span>
            </div>
          ) : currentRoom.type === 'final_boss' ? (
            <div className="flex items-center gap-1.5 py-0.5 px-1">
              <Skull className="w-3 h-3 text-rose-400 animate-pulse" />
              <span className="text-[7px] text-rose-200 font-pixel tracking-wider uppercase">
                SANCTUM FINAL
              </span>
            </div>
          ) : (
            <>
              <span className="text-[6px] text-slate-400 font-pixel uppercase hidden sm:inline">MAPA</span>
              <div
                className="grid gap-0.5"
                style={{
                  gridTemplateColumns: `repeat(${gridW}, 10px)`,
                  gridTemplateRows: `repeat(${gridH}, 10px)`,
                }}
              >
                {Array.from({ length: gridH }).map((_, gy) =>
                  Array.from({ length: gridW }).map((_, gx) => {
                    const targetX = gx + minX;
                    const targetY = gy + minY;
                    const room = safeMapRooms.find((r) => r.gridX === targetX && r.gridY === targetY);
                    if (!room) {
                      return <div key={`${gx}-${gy}`} className="w-2.5 h-2.5" />;
                    }

                    const adjacentHint = discoveredByDoor.get(room.index);
                    if (!room.visited && !adjacentHint) {
                      return <div key={`${gx}-${gy}`} className="w-2.5 h-2.5" />;
                    }

                    if (!room.visited && adjacentHint) {
                      let hintStyle = 'bg-slate-900/70 border-slate-700 border-dashed text-slate-500';
                      if (adjacentHint.isBoss) hintStyle = 'bg-red-950/50 border-red-600/70 border-dashed text-red-400';
                      else if (adjacentHint.isExit) hintStyle = 'bg-cyan-950/50 border-cyan-500/70 border-dashed text-cyan-300';
                      return (
                        <div
                          key={`${gx}-${gy}`}
                          className={`w-2.5 h-2.5 border rounded-[1px] flex items-center justify-center text-[5px] font-pixel ${hintStyle}`}
                        >
                          ?
                        </div>
                      );
                    }

                    const isCurrent = room.index === currentRoom.index;
                    let bg = 'bg-slate-700 border-slate-500';
                    if (room.type === 'boss') {
                      bg = room.cleared ? 'bg-slate-800 border-emerald-500/80' : 'bg-red-950 border-red-500';
                    } else if (room.type === 'exit') {
                      bg = keysCollected >= keysRequired ? 'bg-cyan-900 border-cyan-300' : 'bg-amber-950 border-amber-400';
                    } else if (room.type === 'shop') {
                      bg = 'bg-amber-950 border-amber-500';
                    } else if (room.type === 'treasure') {
                      bg = 'bg-yellow-900 border-yellow-400';
                    } else if (room.type === 'spawn') {
                      bg = 'bg-indigo-950 border-indigo-400';
                    }
                    if (isCurrent) bg = 'bg-sky-500 border-white ring-1 ring-sky-300';

                    return <div key={`${gx}-${gy}`} className={`w-2.5 h-2.5 border rounded-[1px] ${bg}`} />;
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export const FinalBossHealthBar: React.FC<{ boss: Enemy; floorNumber: number }> = ({ boss, floorNumber }) => {
  const hpRatio = Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp)));
  const isPhase3 = hpRatio <= 0.25;
  const isPhase2 = hpRatio <= 0.5;

  const frameBorder = isPhase3
    ? 'border-red-500 shadow-[0_0_32px_rgba(239,68,68,0.55)]'
    : isPhase2
    ? 'border-fuchsia-400/90 shadow-[0_0_26px_rgba(192,132,252,0.42)]'
    : 'border-amber-400/85 shadow-[0_0_24px_rgba(245,158,11,0.38)]';

  const gemColor = isPhase3
    ? 'bg-red-400 border-red-200 shadow-[0_0_8px_#ef4444]'
    : isPhase2
    ? 'bg-fuchsia-400 border-fuchsia-200 shadow-[0_0_8px_#e879f9]'
    : 'bg-amber-400 border-amber-100 shadow-[0_0_8px_#fbbf24]';

  const barFill = isPhase3
    ? 'from-red-800 via-red-500 to-amber-400'
    : isPhase2
    ? 'from-rose-700 via-fuchsia-500 to-amber-400'
    : 'from-rose-800 via-red-600 to-amber-500';

  const hasShield = (boss.shieldHp ?? 0) > 0 && (boss.shieldTimer ?? 0) > 0;
  const shieldRatio = hasShield
    ? Math.max(0, Math.min(1, (boss.shieldHp ?? 0) / Math.max(1, boss.maxShieldHp ?? boss.shieldHp ?? 1)))
    : 0;

  return (
    <div className="pointer-events-none select-none absolute top-2 sm:top-3 left-1/2 -translate-x-1/2 z-20 w-[min(94%,680px)]">
      {/* Outer Ornate Gothic Frame */}
      <div
        className={`relative rounded-2xl border-2 bg-gradient-to-b from-[#160711]/95 via-[#0b040a]/95 to-[#14060d]/95 p-1.5 sm:p-2 backdrop-blur-sm transition-colors duration-300 ${frameBorder}`}
      >
        {/* 4 Corner Ornate Diamond Filigree Studs */}
        <span className={`absolute -top-1.5 -left-1.5 w-3 h-3 rotate-45 border ${gemColor}`} />
        <span className={`absolute -top-1.5 -right-1.5 w-3 h-3 rotate-45 border ${gemColor}`} />
        <span className={`absolute -bottom-1.5 -left-1.5 w-3 h-3 rotate-45 border ${gemColor}`} />
        <span className={`absolute -bottom-1.5 -right-1.5 w-3 h-3 rotate-45 border ${gemColor}`} />

        {/* Top Center Sovereign Crest Medallion */}
        <div
          className={`absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full border bg-[#0e040c] flex items-center gap-1.5 ${
            isPhase3
              ? 'border-red-400 text-red-200'
              : isPhase2
              ? 'border-fuchsia-400 text-fuchsia-200'
              : 'border-amber-400 text-amber-200'
          }`}
        >
          <Crown className="w-3 h-3 shrink-0" />
          <span className="font-pixel text-[6px] sm:text-[7px] uppercase tracking-widest whitespace-nowrap">
            GUARDIÁN DEL SANCTUM · PISO {floorNumber}
          </span>
        </div>

        {/* Inner Double Filigree Rim */}
        <div className="rounded-xl border border-amber-200/20 bg-black/45 px-3 py-2 pt-2.5">
          {/* Boss Title, Phase Badge & HP Readout */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`p-1 rounded-lg border shrink-0 ${
                  isPhase3
                    ? 'bg-red-950/90 border-red-400 text-red-300 animate-pulse'
                    : isPhase2
                    ? 'bg-fuchsia-950/90 border-fuchsia-400 text-fuchsia-300'
                    : 'bg-amber-950/80 border-amber-500/70 text-amber-300'
                }`}
              >
                {isPhase3 ? <Flame className="w-4 h-4" /> : <Skull className="w-4 h-4" />}
              </div>
              <span className="font-pixel text-[9px] sm:text-[11px] text-amber-100 tracking-wide truncate drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
                {boss.bossName || 'SEÑOR DEL SANCTUM FINAL'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {hasShield && (
                <span className="px-1.5 py-0.5 rounded border border-cyan-400/80 bg-cyan-950/75 font-pixel text-[6px] sm:text-[7px] text-cyan-200 flex items-center gap-1 animate-pulse">
                  <Shield className="w-2.5 h-2.5 text-cyan-300" />
                  ESCUDO {(boss.shieldTimer ?? 0).toFixed(1)}s
                </span>
              )}
              <span
                className={`px-1.5 py-0.5 rounded border font-pixel text-[6px] sm:text-[7px] uppercase tracking-wider ${
                  isPhase3
                    ? 'bg-red-600/40 border-red-400 text-red-100 animate-pulse'
                    : isPhase2
                    ? 'bg-fuchsia-600/35 border-fuchsia-400 text-fuchsia-100'
                    : 'bg-amber-600/25 border-amber-400/60 text-amber-200'
                }`}
              >
                {isPhase3 ? 'FASE III · APOCALIPSIS' : isPhase2 ? 'FASE II · IRA ABISAL' : 'FASE I'}
              </span>
              <span className="font-mono text-[11px] sm:text-xs font-bold text-slate-100 tabular-nums">
                {boss.hp} <span className="text-slate-400">/ {boss.maxHp}</span>
              </span>
            </div>
          </div>

          {/* Wide Ornate Segmented Health Gauge with 25% and 50% Phase Notches */}
          <div className="relative w-full h-3.5 sm:h-4 rounded-lg bg-[#09040a] border-2 border-[#47252f] overflow-hidden shadow-inner">
            {/* Active HP Fill */}
            <div
              className={`relative h-full bg-gradient-to-r transition-all duration-150 ${barFill}`}
              style={{ width: `${hpRatio * 100}%` }}
            >
              {/* Glossy Top Specular Strip */}
              <div className="absolute inset-x-0 top-0 h-1 bg-white/30" />
              {/* Bright Leading Edge Tip */}
              <div className="absolute right-0 inset-y-0 w-1 bg-amber-100/80 shadow-[0_0_8px_#ffffff]" />
            </div>

            {/* Phase Threshold Divider Markers (25% Phase III & 50% Phase II) */}
            <div
              className="absolute inset-y-0 left-[25%] w-[2px] bg-red-300/65 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              title="Umbral Fase III (25%)"
            />
            <div
              className="absolute inset-y-0 left-[50%] w-[2px] bg-amber-200/55 shadow-[0_0_4px_rgba(0,0,0,0.9)]"
              title="Umbral Fase II (50%)"
            />
            <div className="absolute inset-y-0 left-[75%] w-[1px] bg-white/20" />
          </div>

          {/* Active Void Shield Sub-Gauge */}
          {hasShield && (
            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative flex-1 h-2 rounded-full bg-[#060914] border border-cyan-500/60 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 via-sky-300 to-fuchsia-400 transition-all duration-100"
                  style={{ width: `${shieldRatio * 100}%` }}
                />
              </div>
              <span className="font-mono text-[10px] font-bold text-cyan-200 tabular-nums shrink-0">
                {boss.shieldHp} ESC
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
