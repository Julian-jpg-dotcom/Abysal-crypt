import React, { useMemo, useState } from 'react';
import { RotateCcw, Home, Coins, Trophy, Swords, ScrollText, RefreshCw, BookmarkCheck } from 'lucide-react';
import { soundManager } from '../audio/soundManager';

export interface RespawnAltarInfo {
  floor: number;
  roomNumber: number;
  remainingCoins: number;
  remainingAmmo: number;
}

interface GameOverModalProps {
  floorNumber: number;
  kills: number;
  score: number;
  coinsEarned: number;
  isNewRecord: boolean;
  heroName?: string;
  respawnAltar?: RespawnAltarInfo | null;
  bossPracticeName?: string | null;
  onRestart: () => void;
  onReturnToMenu: () => void;
}

interface ChronicleEntry {
  sealCode: string;
  title: string;
  body: string;
  proverb: string;
}

const ASH_MOTES: { left: string; ax: string; ay: string; delay: string }[] = [
  { left: '26%', ax: '-14px', ay: '-44px', delay: '0s' },
  { left: '42%', ax: '10px', ay: '-52px', delay: '0.6s' },
  { left: '58%', ax: '-8px', ay: '-40px', delay: '1.1s' },
  { left: '72%', ax: '16px', ay: '-48px', delay: '1.7s' },
];

export const GameOverModal: React.FC<GameOverModalProps> = ({
  floorNumber,
  kills,
  score,
  coinsEarned,
  isNewRecord,
  heroName = 'Aventurero',
  respawnAltar = null,
  bossPracticeName = null,
  onRestart,
  onReturnToMenu,
}) => {
  const safeHero = (heroName || 'Aventurero').trim() || 'Aventurero';

  const chronicles = useMemo<ChronicleEntry[]>(() => {
    const floorText = floorNumber === 1 ? 'el primer umbral' : `el Piso ${floorNumber}`;
    return [
      {
        sealCode: `TABLILLA I · PISO ${floorNumber}`,
        title: 'El Escriba de Ceniza',
        body: `Aquí yace el rastro de ${safeHero}, quien descendió hasta ${floorText} y abatió a ${kills} guardianes antes de que la piedra reclamara su acero.`,
        proverb: '«El hierro que toca la losa siempre recuerda qué mano lo alzó.»',
      },
      {
        sealCode: `TABLILLA II · ${kills} CAÍDOS`,
        title: 'Nota del Farolero',
        body: `El viento del subsuelo apagó tu farol en ${floorText}. Quedaron ${coinsEarned} monedas rodando entre las grietas mientras la guardia nocturna cerraba la reja.`,
        proverb: '«No temas a la penumbra: solo es piedra esperando una chispa nueva.»',
      },
      {
        sealCode: `TABLILLA III · ${score} PTS`,
        title: 'Inventario de Mordecai',
        body: `Si preguntas abajo, ${safeHero}, diré que diste buena pelea contra ${kills} bestias. La próxima vez trae botas más rápidas o una hoja más hambrienta.`,
        proverb: '«Cada moneda salvada del polvo paga la revancha de mañana.»',
      },
      {
        sealCode: `TABLILLA IV · REGISTRO DE CRIPTA`,
        title: 'Crónica del Péndulo',
        body: `Las campanas de hierro sonaron en ${floorText}. Tu espada quedó clavada en el basalto como marca de hasta dónde puede llegar alguien sin rendirse.`,
        proverb: '«Quien marca la piedra deja un mapa para su siguiente intento.»',
      },
      {
        sealCode: `TABLILLA V · SELLO ABISAL`,
        title: 'Eco de las Columnas',
        body: `${kills === 0 ? 'Ni un rasguño bastó para frenar tu caída temprana' : `Tras tumbar a ${kills} enemigos`}, las sombras de ${floorText} cerraron el cerco alrededor de ${safeHero}.`,
        proverb: '«Hasta el acero mejor templado aprende humildad frente a un paso en falso.»',
      },
      {
        sealCode: `TABLILLA VI · ARCHIVO OCULTO`,
        title: 'Advertencia del Sepulturero',
        body: `Anotado queda: ${safeHero} alcanzó ${floorText} con ${coinsEarned} piezas de oro en la bolsa. Las losas de granito guardarán tu lugar hasta que vuelvas.`,
        proverb: '«La cripta nunca olvida un nombre tallado a golpes de espada.»',
      },
    ];
  }, [safeHero, floorNumber, kills, coinsEarned, score]);

  const [chronicleIdx, setChronicleIdx] = useState<number>(() => {
    const seed = floorNumber * 7 + kills * 3 + Math.floor(Math.random() * 6);
    return Math.abs(seed) % 6;
  });

  const activeChronicle = chronicles[chronicleIdx % chronicles.length];

  const handleCycleChronicle = () => {
    soundManager.playPickup('key');
    setChronicleIdx((prev) => (prev + 1) % chronicles.length);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050609]/92 backdrop-blur-md p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] animate-in fade-in duration-200 font-pixel">
      {/* Subtle 2.5D stone-crypt vignette */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 24%, rgba(245,158,11,0.1) 0%, rgba(15,23,42,0.55) 45%, rgba(3,4,7,0.98) 100%)',
        }}
      />

      {/* Carved Granite & Forged Iron Stone Plaque */}
      <div
        className="relative z-10 w-full max-w-lg max-h-[92dvh] overflow-y-auto touch-pan-y bg-[#141821] border-2 border-slate-500/80 border-b-[6px] border-b-slate-900 rounded-xl shadow-[0_28px_70px_rgba(0,0,0,0.92),inset_0_1px_0_rgba(255,255,255,0.1)] p-5 sm:p-6 flex flex-col items-center gap-4"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 0%, rgba(245,158,11,0.09), transparent 55%), repeating-linear-gradient(90deg, rgba(148,163,184,0.03) 0px, rgba(148,163,184,0.03) 1px, transparent 1px, transparent 32px)',
        }}
      >
        {/* Corner Forged Brass Rivets */}
        <span className="pointer-events-none absolute top-2.5 left-2.5 w-2 h-2 rounded-full bg-amber-600/80 border border-slate-950" />
        <span className="pointer-events-none absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-600/80 border border-slate-950" />
        <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-2 h-2 rounded-full bg-amber-600/80 border border-slate-950" />
        <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-600/80 border border-slate-950" />

        {/* 1. Creative Pixel Vignette: Hero Blade Driven into Cracked Stone Plinth + Dying Crypt Lantern */}
        <div className="relative w-36 h-24 flex items-center justify-center shrink-0">
          {ASH_MOTES.map((mote, i) => (
            <span
              key={i}
              className="pointer-events-none absolute bottom-5 w-1.5 h-1.5 bg-amber-300/75 animate-ash-float"
              style={
                {
                  left: mote.left,
                  '--ax': mote.ax,
                  '--ay': mote.ay,
                  animationDelay: mote.delay,
                } as React.CSSProperties
              }
            />
          ))}

          <svg
            viewBox="0 0 36 24"
            className="w-32 h-22 animate-blade-drop drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
            shapeRendering="crispEdges"
          >
            {/* 2.5D Ground Shadow */}
            <rect x="6" y="20" width="24" height="2" fill="rgba(0,0,0,0.6)" />

            {/* Stepped Granite Pedestal Base */}
            <rect x="8" y="17" width="20" height="3" fill="#1e293b" />
            <rect x="10" y="14" width="16" height="3" fill="#334155" />
            <rect x="11" y="14" width="14" height="1" fill="#64748b" />
            {/* Pedestal Crack */}
            <rect x="17" y="14" width="1" height="2" fill="#090d16" />
            <rect x="18" y="16" width="1" height="2" fill="#090d16" />

            {/* Tilted Steel Sword Driven Into Stone */}
            <g transform="rotate(-8 18 14)">
              {/* Pommel & Grip */}
              <rect x="16" y="1" width="4" height="2" fill="#d97706" />
              <rect x="17" y="3" width="2" height="3" fill="#78350f" />
              {/* Iron Crossguard */}
              <rect x="13" y="6" width="10" height="2" fill="#94a3b8" />
              <rect x="17" y="6" width="2" height="2" fill="#38bdf8" />
              {/* Forged Blade */}
              <rect x="16" y="8" width="4" height="7" fill="#cbd5e1" />
              <rect x="17" y="8" width="1" height="6" fill="#f8fafc" />
            </g>

            {/* Extinguished / Smoldering Crypt Lantern beside Blade */}
            <rect x="23" y="10" width="5" height="1" fill="#475569" />
            <rect x="23" y="11" width="5" height="4" fill="#1e293b" />
            <rect x="24" y="12" width="3" height="2" fill="#f59e0b" />
            <rect x="25" y="12" width="1" height="1" fill="#fef08a" />
            <rect x="22" y="15" width="7" height="1" fill="#64748b" />
          </svg>
        </div>

        {/* 2. Chiseled Title Header */}
        <div className="text-center space-y-1">
          <h2
            className="text-xl sm:text-2xl text-slate-100 tracking-[0.14em] uppercase"
            style={{ textShadow: '2px 2px 0px #090d16, 0 0 18px rgba(245,158,11,0.22)' }}
          >
            La Hoja Ha Caído
          </h2>
          <p className="text-[11px] font-sans text-slate-400">
            Registro tallado en la cámara de piedra · {safeHero}
          </p>
        </div>

        {/* 3. Original Engraved Chronicle Dialogue Plaque (with cyclable entries!) */}
        <div className="w-full bg-[#0d1017] border-2 border-slate-700 border-b-4 border-b-slate-950 rounded-lg p-4 shadow-inner space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <ScrollText className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-[8px] text-amber-300 uppercase tracking-wider truncate">
                {activeChronicle.title}
              </span>
              <span className="text-[9px] font-mono text-slate-400 hidden sm:inline">
                · {activeChronicle.sealCode}
              </span>
            </div>

            <button
              type="button"
              onClick={handleCycleChronicle}
              className="px-2 py-1 rounded bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-slate-300 hover:text-amber-300 text-[8px] uppercase flex items-center gap-1 cursor-pointer active:translate-y-[1px] shrink-0"
              title="Leer otro epitafio de la cripta"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Otra crónica</span>
            </button>
          </div>

          <p className="text-xs sm:text-[13px] font-sans text-slate-200 leading-relaxed">
            {activeChronicle.body}
          </p>

          <p className="text-[11px] sm:text-xs font-sans italic text-amber-300/95 pt-1 border-t border-slate-800/70">
            {activeChronicle.proverb}
          </p>
        </div>

        {/* 4. New Record Banner */}
        {isNewRecord && (
          <div className="w-full bg-amber-950/35 border border-amber-500/60 rounded-lg px-3 py-2 flex items-center justify-center gap-2 text-amber-300 text-[9px] sm:text-[10px] uppercase tracking-wider">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span>¡Nuevo récord de profundidad guardado!</span>
          </div>
        )}

        {/* 5. Physical Stone Counter Metrics Strip */}
        <div className="w-full bg-[#0b0e14] border border-slate-700/80 rounded-lg p-3 grid grid-cols-4 gap-2 text-center">
          <div className="flex flex-col items-center justify-center py-0.5 border-r border-slate-800">
            <span className="text-[7px] text-slate-400 uppercase">Piso</span>
            <span className="font-mono text-sm text-sky-400 font-bold mt-1">{floorNumber}</span>
          </div>

          <div className="flex flex-col items-center justify-center py-0.5 border-r border-slate-800">
            <span className="text-[7px] text-slate-400 uppercase">Bajas</span>
            <div className="flex items-center gap-1 font-mono text-sm text-rose-400 font-bold mt-1">
              <Swords className="w-3 h-3" />
              <span>{kills}</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-0.5 border-r border-slate-800">
            <span className="text-[7px] text-slate-400 uppercase">Oro</span>
            <div className="flex items-center gap-1 font-mono text-sm text-amber-300 font-bold mt-1">
              <Coins className="w-3 h-3" />
              <span>{coinsEarned}</span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center py-0.5">
            <span className="text-[7px] text-slate-400 uppercase">Puntos</span>
            <span className="font-mono text-sm text-purple-300 font-bold mt-1">{score}</span>
          </div>
        </div>

        {/* 5b. Last Save Pillar Respawn Notice OR Boss Duel Notice */}
        {bossPracticeName ? (
          <div className="w-full bg-purple-950/35 border border-fuchsia-500/50 rounded-lg px-3 py-2 text-center text-[10px] font-sans text-fuchsia-100">
            Duelo en Arena contra <strong className="text-amber-300">{bossPracticeName}</strong>. Tu partida guardada en el laberinto permanece intacta.
          </div>
        ) : respawnAltar ? (
          <div className="w-full bg-emerald-950/35 border border-emerald-500/50 rounded-lg px-3 py-2 flex items-center gap-2.5 text-left">
            <BookmarkCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="text-[10px] font-sans text-emerald-100 leading-snug">
              <div className="font-pixel text-[8px] text-emerald-300 uppercase tracking-wider">
                Pilar de Guardado · Piso {respawnAltar.floor} · Sala {respawnAltar.roomNumber}
              </div>
              <div className="text-slate-300 mt-0.5">
                Al reintentar volverás a este pilar conservando todo tu <strong className="text-amber-300">oro ({respawnAltar.remainingCoins})</strong> y tus <strong className="text-sky-300">balas ({respawnAltar.remainingAmmo})</strong>.
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full bg-slate-900/70 border border-slate-700/70 rounded-lg px-3 py-2 text-center text-[10px] font-sans text-slate-300">
            No activaste ningún pilar en este descenso. Reintentar te devolverá al <strong className="text-slate-100">Piso 1</strong> conservando todo tu <strong className="text-amber-300">oro ({coinsEarned})</strong>.
          </div>
        )}

        {/* 6. Preserved Action Buttons (Tactile Forged Plaques, Zero Hearts) */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <button
            onClick={() => {
              soundManager.playSwordSlash();
              onRestart();
            }}
            className="w-full min-h-[48px] py-3 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold border border-amber-400 border-b-4 border-b-amber-900 text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg active:translate-y-[2px] cursor-pointer whitespace-nowrap transition-colors"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span>{bossPracticeName ? 'Reintentar Jefe' : 'Reintentar Descenso'}</span>
          </button>

          <button
            onClick={() => {
              soundManager.playPickup('coin');
              onReturnToMenu();
            }}
            className="w-full min-h-[48px] py-3 px-4 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 border-b-4 border-b-slate-950 text-[10px] uppercase tracking-wider flex items-center justify-center gap-2 shadow-md active:translate-y-[2px] cursor-pointer whitespace-nowrap transition-colors"
          >
            <Home className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Menú Principal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
