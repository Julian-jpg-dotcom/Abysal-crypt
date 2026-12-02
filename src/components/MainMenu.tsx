import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { CharacterSkin, DifficultyMode, SaveData, WeaponDef } from '../types/game';
import { DIFFICULTY_CONFIGS } from '../game/constants';
import { DungeonMenuBackdrop, HeroPreviewCanvas, WeaponPreviewCanvas } from './PixelPreview';
import {
  PixelCheckIcon,
  PixelChestIcon,
  PixelCoinIcon,
  PixelCryptCrest,
  PixelDoorExitIcon,
  PixelFlameIcon,
  PixelGamepadIcon,
  PixelKeyIcon,
  PixelPencilIcon,
  PixelPlayIcon,
  PixelShieldCheckIcon,
  PixelShieldIcon,
  PixelSkullIcon,
  PixelSoundIcon,
  PixelSwordsIcon,
  PixelTrophyIcon,
  PixelWallTorch,
} from './PixelIcons';

interface MainMenuProps {
  currentUser: User;
  saveData: SaveData;
  activeSkinObj: CharacterSkin;
  activeWeaponObj: WeaponDef;
  soundEnabled: boolean;
  onSignOut: () => void;
  onToggleSound: () => void;
  onSaveHeroName: (cleanName: string) => void;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onContinueRun: () => void;
  onStartNewGame: () => void;
  onOpenBossPractice: () => void;
  onOpenControlsEditor: () => void;
  onRedeemCode: (code: string) => { ok: boolean; message: string };
}

export const MainMenu: React.FC<MainMenuProps> = ({
  currentUser,
  saveData,
  activeSkinObj,
  activeWeaponObj,
  soundEnabled,
  onSignOut,
  onToggleSound,
  onSaveHeroName,
  onSelectDifficulty,
  onContinueRun,
  onStartNewGame,
  onOpenBossPractice,
  onOpenControlsEditor,
  onRedeemCode,
}) => {
  const [isEditingHeroName, setIsEditingHeroName] = useState(false);
  const [heroNameDraft, setHeroNameDraft] = useState(saveData.heroName || 'Aventurero');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [codeFeedback, setCodeFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const selectedDifficulty: DifficultyMode = saveData.difficulty || 'normal';
  const activeDifficultyCfg = DIFFICULTY_CONFIGS[selectedDifficulty] || DIFFICULTY_CONFIGS.normal;

  const commitHeroName = () => {
    const clean = (heroNameDraft.trim() || 'Aventurero').slice(0, 20);
    setHeroNameDraft(clean);
    onSaveHeroName(clean);
    setIsEditingHeroName(false);
  };

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onRedeemCode(promoCodeInput);
    setCodeFeedback(res);
    if (res.ok) {
      setPromoCodeInput('');
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden bg-[#090c12]">
      {/* Authentic Pixel-Art Dungeon Crypt Backdrop Canvas (walls, flagstones, pillars, torches, embers) */}
      <DungeonMenuBackdrop />

      {/* Measured Dark Scrim for High-Contrast Pixel UI Readability */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(7, 10, 16, 0.32) 0%, rgba(5, 7, 12, 0.78) 100%)',
        }}
      />

      {/* Top Navigation Bar (Strict 3-Zone Contract, Pixel Stone Lintel Style matching GameHUD) */}
      <header className="relative z-20 shrink-0 w-full bg-[#0d111a]/95 border-b-[4px] border-[#3b465c] shadow-[inset_0_-2px_0_#06080d,0_8px_20px_rgba(0,0,0,0.65)]">
        <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Account Identity */}
          <div className="flex items-center gap-2 min-w-0">
            <PixelShieldCheckIcon className="w-4 h-4" />
            <span
              className="text-[11px] sm:text-xs text-slate-200 font-mono truncate max-w-[140px] sm:max-w-[230px]"
              title={currentUser.email || ''}
            >
              {currentUser.email}
            </span>
          </div>

          {/* Zone 2: Unboxed Lifetime Metrics (Zero Pills) */}
          <div className="hidden md:flex items-center gap-3 text-[10px] font-pixel text-slate-300 whitespace-nowrap shrink-0">
            <span className="flex items-center gap-1.5">
              <PixelTrophyIcon className="w-4 h-4" />
              <span className="text-slate-400">Récord:</span>
              <span className="text-amber-300 tabular-nums">Piso {saveData.highestFloor}</span>
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="flex items-center gap-1.5">
              <PixelSwordsIcon className="w-4 h-4" />
              <span className="text-slate-400">Bajas:</span>
              <span className="text-rose-300 tabular-nums">{saveData.totalKills}</span>
            </span>
          </div>

          {/* Zone 3: Gold Purse, Audio & Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="pixel-inset-well flex items-center gap-1.5 bg-[#120d08] border-2 border-[#8c6443] px-2.5 py-1.5">
              <PixelCoinIcon className="w-4 h-4" />
              <span className="font-pixel text-[10px] sm:text-[11px] text-amber-300 tabular-nums">
                {saveData.coins}
              </span>
            </div>

            <button
              type="button"
              onClick={onToggleSound}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-[#181f2e] hover:bg-[#232d42] border-2 border-[#4b5973] border-b-[4px] border-b-[#090c12] active:translate-y-[2px] active:border-b-2 cursor-pointer transition-transform focus-visible:outline-2 focus-visible:outline-amber-400"
              title={soundEnabled ? 'Silenciar música y efectos' : 'Activar música y efectos'}
              aria-label="Alternar audio"
            >
              <PixelSoundIcon enabled={soundEnabled} className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[40px] px-3 py-1.5 bg-[#1a1620] hover:bg-[#3a161e] border-2 border-[#4b5973] hover:border-red-500 border-b-[4px] border-b-[#090c12] text-[9px] font-pixel text-slate-200 hover:text-red-200 flex items-center gap-2 cursor-pointer active:translate-y-[2px] active:border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Cerrar sesión de Google"
            >
              <PixelDoorExitIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex-1 min-h-0 w-full overflow-y-auto touch-pan-y">
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 min-h-full flex flex-col justify-center gap-5">
          {/* Pixel-Art Title Hero Banner */}
          <div className="flex flex-col lg:flex-row items-center lg:items-end justify-between gap-4">
            <div className="flex flex-col sm:flex-row items-center gap-3.5 text-center sm:text-left">
              {/* Pixel Dungeon Crest Badge */}
              <div className="pixel-stone-panel bg-[#141924] p-2 shrink-0">
                <PixelCryptCrest className="w-12 h-12 sm:w-14 sm:h-14" />
              </div>

              <div>
                <div className="flex items-center justify-center sm:justify-start gap-2 text-amber-400 mb-1.5">
                  <PixelFlameIcon className="w-4 h-4" />
                  <span className="font-pixel text-[8px] sm:text-[9px] tracking-widest uppercase">
                    Roguelike de Laberintos y Jefes
                  </span>
                </div>

                <h1
                  className="font-pixel text-2xl sm:text-3xl lg:text-[38px] leading-tight text-amber-100 uppercase tracking-wider"
                  style={{
                    textShadow:
                      '0 3px 0 #b91c1c, 0 6px 0 #05070c, 3px 3px 0 #05070c',
                  }}
                >
                  ABYSSAL CRYPT
                </h1>

                <p className="text-xs sm:text-[13px] text-slate-300 font-mono mt-2 max-w-2xl leading-relaxed">
                  Explora laberintos generados al azar, derrota a los 5 guardianes para reunir sus llaves y cruza el portal sellado hacia pisos cada vez más letales.
                </p>
              </div>
            </div>
          </div>

          {/* 2-Column Dungeon Masonry Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* LEFT COLUMN: Pixel Dungeon Hero Sanctuary Shrine */}
            <section className="relative lg:col-span-5 pixel-stone-panel bg-[#131823]/95 p-4 sm:p-5 flex flex-col justify-between">
              {/* Forged Iron Corner Rivets */}
              <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />

              <div className="flex items-stretch gap-3.5 sm:gap-4">
                {/* Miniature Pixel-Art Dungeon Chamber with Torchlight & Live Hero */}
                <div
                  className="pixel-inset-well relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex flex-col items-center justify-center overflow-hidden bg-[#10141e]"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(0deg, rgba(0,0,0,0.3) 0px, rgba(0,0,0,0.3) 2px, transparent 2px, transparent 16px), repeating-linear-gradient(90deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 2px, transparent 2px, transparent 28px)',
                  }}
                >
                  {/* Tiny Flanking Dungeon Torches */}
                  <PixelWallTorch className="w-3.5 h-6 absolute top-1.5 left-1.5 opacity-90" />
                  <PixelWallTorch className="w-3.5 h-6 absolute top-1.5 right-1.5 opacity-90" />

                  {/* Stepped Stone Flagstone Floor Strip */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-7 bg-[#1d2433] border-t-2 border-[#3b465c]"
                    style={{
                      backgroundImage:
                        'repeating-linear-gradient(90deg, #161c28 0px, #161c28 14px, #21293b 14px, #21293b 28px)',
                    }}
                  />

                  <div className="relative z-10 mt-1">
                    <HeroPreviewCanvas
                      skin={activeSkinObj}
                      weapon={saveData.activeWeaponId}
                      size={104}
                      animateWalk={true}
                    />
                  </div>
                </div>

                {/* Editable Hero Name & Pixel Loadout Summary */}
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <span className="text-[8px] font-pixel uppercase tracking-wider text-amber-400 block">
                      Tu Campeón
                    </span>

                    {isEditingHeroName ? (
                      <div className="flex items-center gap-1.5 w-full mt-1.5">
                        <input
                          type="text"
                          value={heroNameDraft}
                          maxLength={20}
                          autoFocus
                          onChange={(e) => setHeroNameDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') commitHeroName();
                            if (e.key === 'Escape') {
                              setHeroNameDraft(saveData.heroName || 'Aventurero');
                              setIsEditingHeroName(false);
                            }
                          }}
                          placeholder="Nombre..."
                          className="pixel-inset-well flex-1 min-w-0 bg-[#07090f] border-2 border-amber-500 px-2 py-1.5 text-xs font-mono font-semibold text-white outline-none"
                        />
                        <button
                          type="button"
                          onClick={commitHeroName}
                          className="min-w-[36px] min-h-[36px] bg-emerald-600 hover:bg-emerald-500 border-2 border-emerald-400 border-b-[4px] border-b-emerald-950 text-white flex items-center justify-center cursor-pointer active:translate-y-[1px] shrink-0"
                          title="Guardar nombre"
                        >
                          <PixelCheckIcon className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 mt-1">
                        <h2 className="font-pixel text-[11px] sm:text-xs text-amber-200 truncate">
                          {saveData.heroName || 'Aventurero'}
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setHeroNameDraft(saveData.heroName || 'Aventurero');
                            setIsEditingHeroName(true);
                          }}
                          className="p-1.5 bg-[#1c2333] hover:bg-[#2a344b] border-2 border-[#4b5973] border-b-[3px] border-b-[#090c12] cursor-pointer active:translate-y-[1px] shrink-0 transition-colors"
                          title="Editar nombre del personaje"
                          aria-label="Editar nombre"
                        >
                          <PixelPencilIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Equipped Skin, Weapon Sprite & Blade */}
                  <div className="mt-2.5 space-y-1 text-[11px] font-mono text-slate-300">
                    <div className="truncate">
                      <span className="text-slate-400">Atuendo:</span>{' '}
                      <strong className="text-slate-100">{activeSkinObj.name}</strong>
                    </div>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-slate-400 shrink-0">Arma:</span>
                      <strong className="text-sky-300 truncate">{activeWeaponObj.name}</strong>
                      <WeaponPreviewCanvas
                        weapon={saveData.activeWeaponId}
                        swordColor={activeSkinObj.swordColor}
                        skinId={activeSkinObj.id}
                        width={28}
                        height={16}
                        className="ml-auto hidden sm:block opacity-95"
                      />
                    </div>
                    <div className="truncate">
                      <span className="text-slate-400">Hoja:</span>{' '}
                      <strong className="text-purple-300">{activeSkinObj.swordName}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Divider & Expedition Rules + Mobile Lifetime Stats + Promo Code Chest */}
              <div className="mt-4 pt-3.5 border-t-2 border-[#273042] space-y-3">
                <div className="flex md:hidden items-center justify-between text-[10px] font-pixel text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <PixelTrophyIcon className="w-3.5 h-3.5" />
                    <span className="text-amber-300 tabular-nums">Piso {saveData.highestFloor}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <PixelSwordsIcon className="w-3.5 h-3.5" />
                    <span className="text-rose-300 tabular-nums">{saveData.totalKills} bajas</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10px] font-mono text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <PixelSwordsIcon className="w-3.5 h-3.5" />
                    <span className="leading-tight">3 oleadas por sala</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <PixelKeyIcon className="w-3.5 h-3.5" />
                    <span className="leading-tight">5 jefes con llave</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <PixelShieldIcon className="w-3.5 h-3.5" />
                    <span className="leading-tight">Vórtice y rol</span>
                  </div>
                </div>

                {/* Promo Code Redemption Bar */}
                <form
                  onSubmit={handleCodeSubmit}
                  className="pt-3 border-t-2 border-[#273042] space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <div className="pixel-inset-well flex-1 min-w-0 flex items-center gap-2 bg-[#07090f] border-2 border-[#333d52] focus-within:border-amber-400 px-2.5 py-1.5 transition-colors">
                      <PixelChestIcon className="w-4 h-4" />
                      <input
                        type="text"
                        value={promoCodeInput}
                        maxLength={24}
                        onChange={(e) => {
                          setPromoCodeInput(e.target.value);
                          if (codeFeedback) setCodeFeedback(null);
                        }}
                        placeholder="Ingresar código..."
                        aria-label="Ingresar código de recompensa"
                        className="w-full min-w-0 bg-transparent text-xs font-mono text-slate-100 placeholder:text-slate-500 outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      className="min-h-[38px] px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-pixel text-[8px] sm:text-[9px] uppercase font-bold tracking-wider border-2 border-amber-200 border-b-[4px] border-b-amber-800 cursor-pointer active:translate-y-[2px] active:border-b-2 transition-colors shrink-0 whitespace-nowrap"
                    >
                      Canjear
                    </button>
                  </div>
                  {codeFeedback && (
                    <p
                      className={`text-[11px] font-mono font-semibold ${
                        codeFeedback.ok ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {codeFeedback.message}
                    </p>
                  )}
                </form>
              </div>
            </section>

            {/* RIGHT COLUMN: Difficulty Selection & Pixel Expedition Actions */}
            <section className="relative lg:col-span-7 pixel-stone-panel bg-[#131823]/95 p-4 sm:p-5 flex flex-col justify-between gap-4">
              {/* Forged Iron Corner Rivets */}
              <span aria-hidden="true" className="pointer-events-none absolute top-1.5 left-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute top-1.5 right-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 left-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />
              <span aria-hidden="true" className="pointer-events-none absolute bottom-1.5 right-1.5 w-1.5 h-1.5 bg-[#64748b] border border-[#05070c]" />

              {/* Difficulty Selector */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="font-pixel text-[9px] sm:text-[10px] text-amber-200 uppercase tracking-wider">
                    Dificultad de la Incursión
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Modo: <strong className="text-slate-100">{activeDifficultyCfg.subtitle}</strong>
                  </span>
                </div>

                <div className="pixel-inset-well grid grid-cols-3 gap-1.5 p-1.5 bg-[#080b11]">
                  {(['easy', 'normal', 'hard'] as DifficultyMode[]).map((mode) => {
                    const cfg = DIFFICULTY_CONFIGS[mode];
                    const isSelected = selectedDifficulty === mode;
                    const activeTone =
                      mode === 'easy'
                        ? 'bg-emerald-600 text-white border-2 border-emerald-300 border-b-[4px] border-b-emerald-950'
                        : mode === 'hard'
                        ? 'bg-red-600 text-white border-2 border-rose-300 border-b-[4px] border-b-red-950'
                        : 'bg-amber-500 text-slate-950 font-bold border-2 border-amber-200 border-b-[4px] border-b-amber-800';

                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onSelectDifficulty(mode)}
                        className={`min-h-[44px] py-2 px-2.5 font-pixel text-[9px] sm:text-[10px] uppercase flex items-center justify-center gap-1.5 transition-transform cursor-pointer whitespace-nowrap active:translate-y-[1px] ${
                          isSelected
                            ? activeTone
                            : 'bg-[#131824] text-slate-400 hover:text-slate-100 hover:bg-[#1b2233] border-2 border-[#273042] border-b-[4px] border-b-[#07090e]'
                        }`}
                      >
                        {mode === 'easy' && <PixelShieldIcon className="w-3.5 h-3.5" />}
                        {mode === 'normal' && <PixelSwordsIcon className="w-3.5 h-3.5" />}
                        {mode === 'hard' && <PixelSkullIcon className="w-3.5 h-3.5" />}
                        <span>{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>

                <p
                  className={`mt-2 text-xs font-mono ${
                    selectedDifficulty === 'hard'
                      ? 'text-rose-300'
                      : selectedDifficulty === 'easy'
                      ? 'text-emerald-300'
                      : 'text-slate-300'
                  }`}
                >
                  {activeDifficultyCfg.summary}
                </p>
              </div>

              {/* Primary Launch Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onStartNewGame}
                  className="min-h-[58px] py-3 px-4 bg-gradient-to-b from-red-600 via-rose-700 to-red-800 hover:from-red-500 hover:to-red-700 text-white font-pixel text-[10px] sm:text-xs uppercase font-bold tracking-wider flex flex-col items-center justify-center gap-1.5 border-2 border-rose-400 border-b-[5px] border-b-[#2c050a] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(127,29,29,0.45)] active:translate-y-[2px] active:border-b-[3px] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2 whitespace-nowrap">
                    <PixelSwordsIcon className="w-4 h-4" />
                    <span>Nueva Partida</span>
                  </div>
                  <span className="text-[11px] text-rose-100 font-mono font-normal">
                    Piso 1 · Dificultad {activeDifficultyCfg.label}
                  </span>
                </button>

                {saveData.savedRun ? (
                  <button
                    type="button"
                    onClick={onContinueRun}
                    className="min-h-[58px] py-3 px-4 bg-gradient-to-b from-emerald-600 to-teal-800 hover:from-emerald-500 hover:to-teal-700 text-white font-pixel text-[10px] sm:text-xs uppercase font-bold tracking-wider flex flex-col items-center justify-center gap-1.5 border-2 border-emerald-400 border-b-[5px] border-b-[#03261c] shadow-[inset_0_2px_0_rgba(255,255,255,0.22),0_8px_20px_rgba(6,95,70,0.4)] active:translate-y-[2px] active:border-b-[3px] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <PixelPlayIcon className="w-4 h-4" />
                      <span>Continuar</span>
                    </div>
                    <span className="text-[11px] font-mono text-emerald-100 font-normal">
                      Piso {saveData.savedRun.floorNumber}
                      {saveData.savedRun.floorLayout ? ` · Sala #${saveData.savedRun.floorLayout.currentRoomIndex + 1}` : ''} · {saveData.savedRun.hp}/{saveData.savedRun.maxHp} HP · {saveData.savedRun.keysCollected ?? 0}/5 llaves
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="min-h-[58px] py-3 px-4 bg-[#10141d] border-2 border-[#273042] border-b-[5px] border-b-[#07090e] text-slate-500 font-pixel text-[10px] uppercase flex flex-col items-center justify-center gap-1.5 opacity-65 cursor-not-allowed"
                  >
                    <div className="flex items-center gap-2 whitespace-nowrap">
                      <PixelPlayIcon className="w-4 h-4 opacity-40" />
                      <span>Continuar</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 font-normal">
                      Sin incursión guardada
                    </span>
                  </button>
                )}
              </div>

              {/* Boss Arena, Controls & Dungeon Shop Note Row */}
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenBossPractice}
                    className="w-full min-h-[46px] py-2.5 px-4 bg-gradient-to-b from-[#33132b] to-[#1d0b1a] hover:from-[#471a3c] hover:to-[#2b1026] border-2 border-fuchsia-500/80 border-b-[4px] border-b-[#0d040c] text-fuchsia-100 font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.12)] active:translate-y-[2px] active:border-b-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <PixelSkullIcon className="w-4 h-4" />
                    <span>Arena de Jefes</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenControlsEditor}
                    className="w-full min-h-[46px] py-2.5 px-4 bg-gradient-to-b from-[#162238] to-[#0f1726] hover:from-[#1f304f] hover:to-[#152036] border-2 border-sky-500/75 border-b-[4px] border-b-[#070b14] text-sky-200 font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 shadow-[inset_0_2px_0_rgba(255,255,255,0.12)] active:translate-y-[2px] active:border-b-2 cursor-pointer transition-colors whitespace-nowrap"
                  >
                    <PixelGamepadIcon className="w-4 h-4" />
                    <span>Ajustar Controles</span>
                  </button>
                </div>

                <div className="pixel-inset-well bg-[#0d111a] px-3 py-2 flex items-center justify-center gap-2 text-center">
                  <PixelCoinIcon className="w-3.5 h-3.5 hidden sm:block" />
                  <p className="text-[11px] font-mono text-amber-200/85">
                    Encuentra la sala del <strong className="text-amber-300">Buhonero</strong> en cada nivel para acceder a la tienda.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
