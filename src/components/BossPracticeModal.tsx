import React from 'react';
import { X, Crown, Skull, Swords, Shield, Heart, Zap } from 'lucide-react';
import { BossArenaTarget, CharacterSkin, SaveData, WeaponDef } from '../types/game';
import { BOSS_ARENA_TARGETS } from '../game/dungeonGenerator';
import { DIFFICULTY_CONFIGS } from '../game/constants';
import { BossPreviewCanvas } from './PixelPreview';
import { soundManager } from '../audio/soundManager';

interface BossPracticeModalProps {
  saveData: SaveData;
  activeSkinObj: CharacterSkin;
  activeWeaponObj: WeaponDef;
  onSelectBoss: (target: BossArenaTarget) => void;
  onClose: () => void;
}

export const BossPracticeModal: React.FC<BossPracticeModalProps> = ({
  saveData,
  activeSkinObj,
  activeWeaponObj,
  onSelectBoss,
  onClose,
}) => {
  const difficulty = saveData.difficulty || 'normal';
  const diffCfg = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.normal;
  const up = saveData.upgrades;
  const currentMaxHp = 100 + diffCfg.playerMaxHpBonus + up.maxHpLevel * 20;
  const totalUpgradeLevels =
    up.maxHpLevel +
    up.speedLevel +
    up.meleeDamageLevel +
    up.meleeRangeLevel +
    up.gunDamageLevel +
    up.reloadSpeedLevel +
    up.ammoCapLevel +
    up.magnetRangeLevel;

  const finalBosses = BOSS_ARENA_TARGETS.filter((b) => b.category === 'final_boss');
  const labyrinthBosses = BOSS_ARENA_TARGETS.filter((b) => b.category === 'labyrinth_boss');

  const renderBossCard = (target: BossArenaTarget) => {
    const isFinal = target.category === 'final_boss';
    return (
      <button
        key={target.id}
        type="button"
        onClick={() => {
          soundManager.playBossRoar();
          onSelectBoss(target);
        }}
        className={`group text-left rounded-2xl border p-3.5 flex items-center gap-3.5 transition-all cursor-pointer active:scale-[0.98] shadow-lg ${
          isFinal
            ? 'bg-gradient-to-br from-[#160916]/95 via-[#0d0814]/95 to-[#0b0e17]/95 border-purple-500/45 hover:border-amber-400/80 hover:shadow-[0_0_24px_rgba(192,132,252,0.22)]'
            : 'bg-[#0c111b]/95 border-slate-700/80 hover:border-rose-400/75 hover:bg-[#131927]'
        }`}
      >
        <div
          className="w-[76px] h-[76px] rounded-xl bg-[#05070c] border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden shadow-inner"
          style={{ borderColor: `${target.color}44` }}
        >
          <BossPreviewCanvas target={target} size={72} />
        </div>

        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[10px] font-sans font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md border"
              style={{
                color: target.color,
                borderColor: `${target.color}55`,
                backgroundColor: `${target.color}16`,
              }}
            >
              {target.subtitle}
            </span>
            <span className="font-pixel text-[8px] uppercase text-amber-300 group-hover:text-amber-200 flex items-center gap-1 shrink-0">
              <Swords className="w-3 h-3" />
              Pelear
            </span>
          </div>

          <h4 className="font-pixel text-[10px] sm:text-[11px] text-slate-100 leading-snug truncate">
            {target.name}
          </h4>

          <p className="text-[11px] font-sans text-slate-400 leading-snug line-clamp-2">
            {target.description}
          </p>
        </div>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-in fade-in duration-150">
      <div className="bg-[#090d16] border-2 border-rose-500/50 rounded-2xl w-full max-w-4xl max-h-[92dvh] flex flex-col shadow-[0_24px_80px_rgba(0,0,0,0.92)] overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 bg-[#0d111c] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-rose-950/80 border border-rose-500/60 text-rose-300 shrink-0">
              <Skull className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-pixel text-xs sm:text-sm text-amber-200 uppercase tracking-wider truncate">
                Arena de Jefes
              </h2>
              <p className="text-xs font-sans text-slate-400 mt-0.5">
                Enfréntate al instante a cualquier jefe con tus cualidades actuales. Al vencerlo volverás al menú principal.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[38px] min-h-[38px] rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition-colors"
            aria-label="Cerrar selector de jefes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Build Summary Bar */}
        <div className="px-4 sm:px-6 py-2.5 bg-[#060910] border-b border-slate-800/90 flex flex-wrap items-center justify-between gap-2 text-xs font-sans shrink-0">
          <div className="flex flex-wrap items-center gap-3 text-slate-300">
            <span className="flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5 text-rose-400" />
              HP: <strong className="font-mono text-slate-100">{currentMaxHp}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-sky-400" />
              Arma: <strong className="text-sky-300">{activeWeaponObj.name}</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Mejoras: <strong className="font-mono text-amber-300">Nv. {totalUpgradeLevels}</strong>
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              Aspecto: <strong className="text-slate-100">{activeSkinObj.name}</strong>
            </span>
          </div>

          <span className="text-[11px] font-sans text-slate-400">
            Dificultad: <strong className="text-amber-300">{diffCfg.label}</strong>
          </span>
        </div>

        {/* Scrollable Boss List */}
        <div className="flex-1 min-h-0 overflow-y-auto touch-pan-y p-4 sm:p-6 space-y-6">
          {/* Final Bosses */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <h3 className="font-pixel text-[10px] sm:text-xs text-amber-200 uppercase tracking-wider">
                Guardianes Finales (Sanctum con Pilares)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {finalBosses.map(renderBossCard)}
            </div>
          </section>

          {/* Labyrinth Key Bosses */}
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <h3 className="font-pixel text-[10px] sm:text-xs text-rose-200 uppercase tracking-wider">
                Guardianes de Llave y Minijefes
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {labyrinthBosses.map(renderBossCard)}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
