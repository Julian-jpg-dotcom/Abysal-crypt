import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Sword,
  RefreshCw,
  Zap,
  Repeat,
  Crosshair,
  Sparkles,
  Move,
  Check,
  RotateCcw,
  Maximize2,
  Eye,
  Minus,
  Plus,
} from 'lucide-react';
import { ControlPositions, WeaponType } from '../types/game';
import { soundManager } from '../audio/soundManager';

interface VirtualControlsProps {
  onMove: (x: number, y: number) => void;
  onAim: (x: number, y: number, active: boolean) => void;
  onSlash: () => void;
  onShoot: (isHolding: boolean) => void;
  onReload: () => void;
  onDash: () => void;
  onSwitchWeapon: () => void;
  onCrowdControl: () => void;
  ccCharge: number; // 0 to 1
  dashCooldownRatio?: number; // 0 = ready, 0..1 = cooling down
  currentWeapon: WeaponType;
  isReloading: boolean;
  reloadProgress: number;
  currentClip: number;
  autoAttackEnabled?: boolean;
  onToggleAutoAttack?: () => void;
  savedPositions?: ControlPositions;
  onSavePositions?: (positions: ControlPositions) => void;
  isEditLayoutMode?: boolean;
  onToggleEditLayout?: () => void;
  canInteractShrine?: boolean;
  onInteractShrine?: () => void;
  canOpenShop?: boolean;
  onOpenShop?: () => void;
  outOfAmmoAlert?: boolean;
}

const DEFAULT_SCALE = 0.95;
const DEFAULT_OPACITY = 0.85;

type PointKey = 'moveJoy' | 'aimJoy' | 'shootBtn' | 'dashBtn' | 'ccBtn' | 'reloadBtn' | 'switchBtn';

const CONTROL_ITEMS: { key: PointKey; label: string; shortLabel: string }[] = [
  { key: 'moveJoy', label: 'Joystick Mover', shortLabel: 'Mover' },
  { key: 'aimJoy', label: 'Joystick Apuntar', shortLabel: 'Apuntar' },
  { key: 'shootBtn', label: 'Atacar / Tajo', shortLabel: 'Atacar' },
  { key: 'reloadBtn', label: 'Recargar', shortLabel: 'Rec' },
  { key: 'dashBtn', label: 'Dash / Rodar', shortLabel: 'Dash' },
  { key: 'ccBtn', label: 'Vórtice CC', shortLabel: 'CC' },
  { key: 'switchBtn', label: 'Cambiar Arma', shortLabel: 'Arma' },
];

const clampScaleVal = (val: unknown, fallback: number = DEFAULT_SCALE) =>
  typeof val === 'number' && Number.isFinite(val) ? Math.round(Math.max(0.6, Math.min(1.45, val)) * 100) / 100 : fallback;

const clampOpacityVal = (val: unknown, fallback: number = DEFAULT_OPACITY) =>
  typeof val === 'number' && Number.isFinite(val) ? Math.round(Math.max(0.15, Math.min(1.0, val)) * 100) / 100 : fallback;

function getViewportMetrics() {
  if (typeof window === 'undefined') {
    return { w: 1024, h: 768 };
  }
  const vv = window.visualViewport;
  return {
    w: Math.round(vv?.width || window.innerWidth),
    h: Math.round(vv?.height || window.innerHeight),
  };
}

export const getDefaultControlPositions = (): ControlPositions => {
  const { w, h } = getViewportMetrics();
  const isCompact = w < 640;
  const bottomSafeMargin = w >= 740 ? 22 : 10; // Extra clearance above iPad Home Indicator bar

  return {
    moveJoy: { x: isCompact ? 12 : 28, y: Math.max(120, h - (138 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    aimJoy: { x: Math.max(200, w - (isCompact ? 118 : 144)), y: Math.max(120, h - (138 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    shootBtn: { x: Math.max(160, w - (isCompact ? 76 : 96)), y: Math.max(115, h - (218 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    reloadBtn: { x: Math.max(110, w - (isCompact ? 134 : 162)), y: Math.max(115, h - (208 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    ccBtn: { x: isCompact ? 16 : 34, y: Math.max(115, h - (214 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    switchBtn: { x: Math.max(118, Math.round(w / 2 - 58)), y: Math.max(120, h - (74 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    dashBtn: { x: Math.max(174, Math.round(w / 2 + 10)), y: Math.max(120, h - (80 + bottomSafeMargin)), scale: DEFAULT_SCALE, opacity: DEFAULT_OPACITY },
    scale: DEFAULT_SCALE,
    opacity: DEFAULT_OPACITY,
  };
};

function clampControlPositions(pos: ControlPositions): ControlPositions {
  const { w, h } = getViewportMetrics();
  const bottomMinOffset = w >= 740 ? 78 : 66;
  const globalScale = clampScaleVal(pos.scale, DEFAULT_SCALE);
  const globalOpacity = clampOpacityVal(pos.opacity, DEFAULT_OPACITY);

  const clampPt = (pt: { x: number; y: number; scale?: number; opacity?: number }, maxWOffset: number) => ({
    x: Math.max(8, Math.min(Math.max(8, w - maxWOffset), pt.x)),
    y: Math.max(68, Math.min(Math.max(68, h - bottomMinOffset), pt.y)),
    scale: clampScaleVal(pt.scale, globalScale),
    opacity: clampOpacityVal(pt.opacity, globalOpacity),
  });

  return {
    moveJoy: clampPt(pos.moveJoy, 110),
    aimJoy: clampPt(pos.aimJoy, 110),
    shootBtn: clampPt(pos.shootBtn, 64),
    dashBtn: clampPt(pos.dashBtn, 56),
    ccBtn: clampPt(pos.ccBtn, 56),
    reloadBtn: clampPt(pos.reloadBtn, 48),
    switchBtn: clampPt(pos.switchBtn, 48),
    ...(pos.slashBtn ? { slashBtn: clampPt(pos.slashBtn, 56) } : {}),
    scale: globalScale,
    opacity: globalOpacity,
  };
}

export const DEFAULT_CONTROL_POSITIONS: ControlPositions = getDefaultControlPositions();

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  onMove,
  onAim,
  onSlash,
  onShoot,
  onReload,
  onDash,
  onSwitchWeapon,
  onCrowdControl,
  ccCharge,
  dashCooldownRatio = 0,
  currentWeapon,
  isReloading,
  reloadProgress,
  currentClip,
  savedPositions,
  onSavePositions,
  isEditLayoutMode = false,
  onToggleEditLayout,
  canInteractShrine = false,
  onInteractShrine,
  canOpenShop = false,
  onOpenShop,
  outOfAmmoAlert = false,
}) => {
  const [positions, setPositions] = useState<ControlPositions>(() =>
    clampControlPositions(savedPositions || getDefaultControlPositions())
  );

  useEffect(() => {
    if (savedPositions) {
      setPositions(clampControlPositions(savedPositions));
    }
  }, [savedPositions]);

  useEffect(() => {
    const onResize = () => {
      setPositions((prev) => clampControlPositions(prev));
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
    };
  }, []);

  const getControlScale = useCallback(
    (key: PointKey) => clampScaleVal(positions[key]?.scale, positions.scale ?? DEFAULT_SCALE),
    [positions]
  );

  const getControlOpacity = useCallback(
    (key: PointKey) => clampOpacityVal(positions[key]?.opacity, positions.opacity ?? DEFAULT_OPACITY),
    [positions]
  );

  // Selected button & dragging in edit mode (Pointer-based so it works smoothly on both mouse and touch)
  const [selectedControl, setSelectedControl] = useState<PointKey>('shootBtn');
  const [draggingKey, setDraggingKey] = useState<PointKey | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const selectedScale = getControlScale(selectedControl);
  const selectedOpacity = getControlOpacity(selectedControl);
  const selectedControlMeta = CONTROL_ITEMS.find((item) => item.key === selectedControl) || CONTROL_ITEMS[2];

  const handleEditDragStart = (key: PointKey, e: React.PointerEvent<HTMLElement>) => {
    if (!isEditLayoutMode) return;
    e.preventDefault();
    e.stopPropagation();
    setSelectedControl(key);
    const pos = positions[key];
    if (!pos) return;
    dragPointerIdRef.current = e.pointerId;
    setDraggingKey(key);
    dragOffsetRef.current = {
      x: e.clientX - pos.x,
      y: e.clientY - pos.y,
    };
  };

  const handleEditDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isEditLayoutMode || !draggingKey || dragPointerIdRef.current !== e.pointerId) return;
    const { w, h } = getViewportMetrics();
    const nx = Math.max(8, Math.min(w - 64, e.clientX - dragOffsetRef.current.x));
    const ny = Math.max(68, Math.min(h - 74, e.clientY - dragOffsetRef.current.y));
    setPositions((prev) => ({
      ...prev,
      [draggingKey]: { ...prev[draggingKey], x: nx, y: ny },
    }));
  };

  const handleEditDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current === e.pointerId) {
      dragPointerIdRef.current = null;
      setDraggingKey(null);
    }
  };

  // Multi-touch Pointer-based Joysticks (independent pointerIds + pointer capture!)
  const leftBaseRef = useRef<HTMLDivElement>(null);
  const leftPointerIdRef = useRef<number | null>(null);
  const [leftThumbPos, setLeftThumbPos] = useState({ x: 0, y: 0 });

  const rightBaseRef = useRef<HTMLDivElement>(null);
  const rightPointerIdRef = useRef<number | null>(null);
  const [rightThumbPos, setRightThumbPos] = useState({ x: 0, y: 0 });

  const shootPointerIdRef = useRef<number | null>(null);
  const maxVisualRadius = 42;

  const updateLeftJoystick = useCallback(
    (clientX: number, clientY: number) => {
      if (!leftBaseRef.current) return;
      const moveJoyScale = getControlScale('moveJoy');
      const rect = leftBaseRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const scaledMaxRadius = maxVisualRadius * moveJoyScale;

      const dx = clientX - centerX;
      const dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist <= scaledMaxRadius) {
        setLeftThumbPos({ x: dx / moveJoyScale, y: dy / moveJoyScale });
        onMove(dx / scaledMaxRadius, dy / scaledMaxRadius);
      } else {
        const angle = Math.atan2(dy, dx);
        setLeftThumbPos({
          x: Math.cos(angle) * maxVisualRadius,
          y: Math.sin(angle) * maxVisualRadius,
        });
        onMove(Math.cos(angle), Math.sin(angle));
      }
    },
    [getControlScale, onMove]
  );

  const updateRightJoystick = useCallback(
    (clientX: number, clientY: number) => {
      if (!rightBaseRef.current) return;
      const aimJoyScale = getControlScale('aimJoy');
      const rect = rightBaseRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const scaledMaxRadius = maxVisualRadius * aimJoyScale;

      const dx = clientX - centerX;
      const dy = clientY - centerY;
      const dist = Math.hypot(dx, dy);

      if (dist <= scaledMaxRadius) {
        setRightThumbPos({ x: dx / aimJoyScale, y: dy / aimJoyScale });
        if (dist > 6 * aimJoyScale) {
          onAim(dx / scaledMaxRadius, dy / scaledMaxRadius, true);
        }
      } else {
        const angle = Math.atan2(dy, dx);
        setRightThumbPos({
          x: Math.cos(angle) * maxVisualRadius,
          y: Math.sin(angle) * maxVisualRadius,
        });
        onAim(Math.cos(angle), Math.sin(angle), true);
      }
    },
    [getControlScale, onAim]
  );

  const handleLeftPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditLayoutMode) return;
    soundManager.unlockAudio();
    e.preventDefault();
    e.stopPropagation();
    if (leftPointerIdRef.current !== null) return;
    leftPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if unsupported
    }
    updateLeftJoystick(e.clientX, e.clientY);
  };

  const handleLeftPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditLayoutMode || leftPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateLeftJoystick(e.clientX, e.clientY);
  };

  const handleLeftPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (leftPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    leftPointerIdRef.current = null;
    setLeftThumbPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleRightPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditLayoutMode) return;
    soundManager.unlockAudio();
    e.preventDefault();
    e.stopPropagation();
    if (rightPointerIdRef.current !== null) return;
    rightPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    updateRightJoystick(e.clientX, e.clientY);
  };

  const handleRightPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isEditLayoutMode || rightPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    updateRightJoystick(e.clientX, e.clientY);
  };

  const handleRightPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rightPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    e.stopPropagation();
    rightPointerIdRef.current = null;
    setRightThumbPos({ x: 0, y: 0 });
    onAim(0, 0, false);
  };

  // Keyboard controls listener
  useEffect(() => {
    const keysPressed = new Set<string>();

    const updateFromKeys = () => {
      let mx = 0;
      let my = 0;
      if (keysPressed.has('KeyW') || keysPressed.has('ArrowUp')) my -= 1;
      if (keysPressed.has('KeyS') || keysPressed.has('ArrowDown')) my += 1;
      if (keysPressed.has('KeyA') || keysPressed.has('ArrowLeft')) mx -= 1;
      if (keysPressed.has('KeyD') || keysPressed.has('ArrowRight')) mx += 1;

      if (mx !== 0 && my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
      }
      onMove(mx, my);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      keysPressed.add(e.code);
      if (e.code === 'Space') {
        e.preventDefault();
        onDash();
      } else if (e.code === 'KeyR') {
        onReload();
      } else if (e.code === 'KeyQ') {
        onSwitchWeapon();
      } else if (e.code === 'KeyE') {
        if (canOpenShop && onOpenShop) {
          onOpenShop();
        } else if (canInteractShrine && onInteractShrine) {
          onInteractShrine();
        } else {
          onSlash();
        }
      } else if (e.code === 'KeyF') {
        onCrowdControl();
      }
      updateFromKeys();
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.code);
      updateFromKeys();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [onMove, onDash, onReload, onSwitchWeapon, onSlash, onCrowdControl, canInteractShrine, onInteractShrine, canOpenShop, onOpenShop]);

  const setSelectedScale = (nextVal: number) => {
    const clamped = clampScaleVal(nextVal);
    setPositions((prev) => ({
      ...prev,
      [selectedControl]: {
        ...prev[selectedControl],
        scale: clamped,
      },
    }));
  };

  const setSelectedOpacity = (nextVal: number) => {
    const clamped = clampOpacityVal(nextVal);
    setPositions((prev) => ({
      ...prev,
      [selectedControl]: {
        ...prev[selectedControl],
        opacity: clamped,
      },
    }));
  };

  const getEditRingClass = (key: PointKey, radiusClass: string) => {
    if (!isEditLayoutMode) return '';
    return selectedControl === key
      ? `cursor-move ring-2 ring-cyan-400 ${radiusClass} p-1 bg-cyan-950/35 shadow-[0_0_20px_rgba(34,211,238,0.5)]`
      : `cursor-move ring-2 ring-amber-400/75 ring-dashed ${radiusClass} p-1 bg-amber-950/20`;
  };

  return (
    <div
      onPointerMove={(e) => isEditLayoutMode && handleEditDragMove(e)}
      onPointerUp={(e) => isEditLayoutMode && handleEditDragEnd(e)}
      onPointerCancel={(e) => isEditLayoutMode && handleEditDragEnd(e)}
      style={{ touchAction: 'none' }}
      className="fixed inset-0 pointer-events-none select-none z-30 overflow-hidden touch-none"
    >
      {/* Top Customizer Banner when in Edit Layout Mode (Per-Control Position, Size & Opacity!) */}
      {isEditLayoutMode && (
        <div className="absolute top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 bg-slate-900/95 border-2 border-amber-500 rounded-2xl p-2.5 sm:p-3 shadow-2xl z-50 pointer-events-auto flex flex-col gap-2 backdrop-blur-md w-[95vw] max-w-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-400 text-[9px] sm:text-[10px] font-pixel min-w-0">
              <Move className="w-4 h-4 animate-bounce shrink-0" />
              <span className="truncate">
                EDITANDO: <span className="text-cyan-300">{selectedControlMeta.label}</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  const saved = clampControlPositions(positions);
                  if (onSavePositions) onSavePositions(saved);
                  if (onToggleEditLayout) onToggleEditLayout();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[9px] uppercase font-pixel flex items-center gap-1 active:scale-95 shadow cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Guardar
              </button>

              <button
                onClick={() => {
                  const def = getDefaultControlPositions();
                  setPositions(def);
                  if (onSavePositions) onSavePositions(def);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[9px] uppercase font-pixel flex items-center gap-1 active:scale-95 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>

              <button
                onClick={() => {
                  if (onToggleEditLayout) onToggleEditLayout();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900 border border-red-700/60 text-red-200 text-[9px] uppercase font-pixel active:scale-95 cursor-pointer"
              >
                Volver
              </button>
            </div>
          </div>

          {/* Individual Control Selector Strip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
            <span className="text-[7px] text-slate-400 uppercase font-pixel mr-0.5">Botón:</span>
            {CONTROL_ITEMS.map((item) => {
              const isSelected = selectedControl === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setSelectedControl(item.key)}
                  className={`px-2 py-1 rounded-lg text-[8px] font-pixel uppercase transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.3)]'
                      : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                >
                  {item.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Per-Button Size (Scale) & Opacity Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-slate-800">
            {/* Selected Control Size Slider */}
            <div className="flex items-center gap-2 bg-slate-950/80 px-2.5 py-1.5 rounded-xl border border-slate-800">
              <Maximize2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="text-[8px] text-sky-300 font-pixel shrink-0">TAMAÑO:</span>
              <button
                onClick={() => setSelectedScale(selectedScale - 0.05)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Reducir tamaño de este botón"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={0.6}
                max={1.45}
                step={0.05}
                value={selectedScale}
                onChange={(e) => setSelectedScale(Number(e.target.value))}
                className="flex-1 accent-sky-400 cursor-pointer"
              />
              <button
                onClick={() => setSelectedScale(selectedScale + 0.05)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Aumentar tamaño de este botón"
              >
                <Plus className="w-3 h-3" />
              </button>
              <span className="text-[8px] text-slate-200 font-pixel w-9 text-right">
                {Math.round(selectedScale * 100)}%
              </span>
            </div>

            {/* Selected Control Opacity Slider */}
            <div className="flex items-center gap-2 bg-slate-950/80 px-2.5 py-1.5 rounded-xl border border-slate-800">
              <Eye className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-[8px] text-amber-300 font-pixel shrink-0">OPACIDAD:</span>
              <button
                onClick={() => setSelectedOpacity(selectedOpacity - 0.05)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Reducir opacidad de este botón"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={0.15}
                max={1.0}
                step={0.05}
                value={selectedOpacity}
                onChange={(e) => setSelectedOpacity(Number(e.target.value))}
                className="flex-1 accent-amber-400 cursor-pointer"
              />
              <button
                onClick={() => setSelectedOpacity(selectedOpacity + 0.05)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Aumentar opacidad de este botón"
              >
                <Plus className="w-3 h-3" />
              </button>
              <span className="text-[8px] text-slate-200 font-pixel w-9 text-right">
                {Math.round(selectedOpacity * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 1. Left Virtual Joystick (Movement) */}
      <div
        style={{
          left: `${positions.moveJoy.x}px`,
          top: `${positions.moveJoy.y}px`,
          transform: `scale(${getControlScale('moveJoy')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('moveJoy'),
          touchAction: 'none',
        }}
        className={`absolute flex flex-col items-center pointer-events-auto touch-none ${getEditRingClass('moveJoy', 'rounded-full')}`}
        onPointerDown={(e) => handleEditDragStart('moveJoy', e)}
      >
        <div
          ref={leftBaseRef}
          onPointerDown={handleLeftPointerDown}
          onPointerMove={handleLeftPointerMove}
          onPointerUp={handleLeftPointerEnd}
          onPointerCancel={handleLeftPointerEnd}
          style={{ touchAction: 'none' }}
          className="w-24 h-24 sm:w-26 sm:h-26 rounded-full bg-slate-950/65 border-2 border-slate-700/80 backdrop-blur-xs relative flex items-center justify-center shadow-xl active:border-sky-500/80 touch-none"
        >
          <div className="w-9 h-9 rounded-full border border-dashed border-slate-600/40 absolute pointer-events-none" />
          <div
            style={{
              transform: `translate(${leftThumbPos.x}px, ${leftThumbPos.y}px)`,
            }}
            className="w-11 h-11 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border border-sky-200 shadow-md flex items-center justify-center pointer-events-none"
          >
            <div className="w-3.5 h-3.5 rounded-full bg-white/40" />
          </div>
        </div>
        <span className="text-[8px] text-slate-400 mt-1 uppercase tracking-wider font-pixel pointer-events-none">Mover</span>
      </div>

      {/* 2. Right Virtual Joystick (Aim & Auto-Continuous Fire) */}
      <div
        style={{
          left: `${positions.aimJoy.x}px`,
          top: `${positions.aimJoy.y}px`,
          transform: `scale(${getControlScale('aimJoy')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('aimJoy'),
          touchAction: 'none',
        }}
        className={`absolute flex flex-col items-center pointer-events-auto touch-none ${getEditRingClass('aimJoy', 'rounded-full')}`}
        onPointerDown={(e) => handleEditDragStart('aimJoy', e)}
      >
        <div
          ref={rightBaseRef}
          onPointerDown={handleRightPointerDown}
          onPointerMove={handleRightPointerMove}
          onPointerUp={handleRightPointerEnd}
          onPointerCancel={handleRightPointerEnd}
          style={{ touchAction: 'none' }}
          className="w-24 h-24 sm:w-26 sm:h-26 rounded-full bg-slate-950/65 border-2 border-rose-800/80 backdrop-blur-xs relative flex items-center justify-center shadow-xl active:border-rose-500 touch-none"
        >
          <div className="w-9 h-9 rounded-full border border-dashed border-rose-600/40 absolute pointer-events-none" />
          <div
            style={{
              transform: `translate(${rightThumbPos.x}px, ${rightThumbPos.y}px)`,
            }}
            className="w-11 h-11 rounded-full bg-gradient-to-br from-rose-500 to-red-700 border border-rose-200 shadow-md flex items-center justify-center pointer-events-none"
          >
            <div className="w-3.5 h-3.5 rounded-full bg-white/40" />
          </div>
        </div>
        <span className="text-[8px] text-rose-400 mt-1 uppercase tracking-wider font-pixel pointer-events-none">
          Apuntar
        </span>
      </div>

      {/* 3. Primary Weapon Attack Button (Holdable with independent pointer capture) */}
      <div
        style={{
          left: `${positions.shootBtn.x}px`,
          top: `${positions.shootBtn.y}px`,
          transform: `scale(${getControlScale('shootBtn')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('shootBtn'),
          touchAction: 'none',
        }}
        className={`absolute pointer-events-auto touch-none ${getEditRingClass('shootBtn', 'rounded-2xl')}`}
        onPointerDown={(e) => handleEditDragStart('shootBtn', e)}
      >
        <button
          onPointerDown={(e) => {
            if (isEditLayoutMode) return;
            soundManager.unlockAudio();
            e.preventDefault();
            e.stopPropagation();
            shootPointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            onShoot(true);
          }}
          onPointerUp={(e) => {
            if (isEditLayoutMode || shootPointerIdRef.current !== e.pointerId) return;
            e.preventDefault();
            e.stopPropagation();
            shootPointerIdRef.current = null;
            onShoot(false);
          }}
          onPointerCancel={(e) => {
            if (shootPointerIdRef.current === e.pointerId) {
              shootPointerIdRef.current = null;
              onShoot(false);
            }
          }}
          style={{ touchAction: 'none' }}
          className={`w-14 h-14 sm:w-15 sm:h-15 rounded-2xl border-2 text-white flex flex-col items-center justify-center shadow-lg active:scale-95 cursor-pointer touch-none relative ${
            currentWeapon === 'sword'
              ? 'bg-gradient-to-tr from-cyan-700 to-sky-500 border-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.4)] active:from-cyan-800'
              : outOfAmmoAlert
              ? 'bg-gradient-to-tr from-red-800 to-rose-600 border-red-300 shadow-[0_0_18px_rgba(239,68,68,0.65)] animate-pulse'
              : 'bg-gradient-to-tr from-sky-700 to-blue-500 border-sky-300 shadow-[0_0_15px_rgba(56,189,248,0.4)] active:from-sky-800'
          }`}
          title={currentWeapon === 'sword' ? 'Tajo con Espada' : 'Disparar Arma'}
        >
          {currentWeapon === 'sword' ? (
            <Sword className="w-6 h-6 text-white transform -rotate-45 pointer-events-none" />
          ) : (
            <Crosshair className="w-6 h-6 text-white pointer-events-none" />
          )}
          <span className="text-[7px] uppercase font-pixel tracking-tighter mt-0.5 pointer-events-none">
            {currentWeapon === 'sword' ? 'Tajo' : outOfAmmoAlert ? 'Vacío' : 'Disparar'}
          </span>
        </button>
      </div>

      {/* 4. CROWD CONTROL (CC) ULTIMATE ABILITY BUTTON (Instant multi-touch pointer trigger) */}
      <div
        style={{
          left: `${positions.ccBtn.x}px`,
          top: `${positions.ccBtn.y}px`,
          transform: `scale(${getControlScale('ccBtn')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('ccBtn'),
          touchAction: 'none',
        }}
        className={`absolute pointer-events-auto touch-none ${getEditRingClass('ccBtn', 'rounded-2xl')}`}
        onPointerDown={(e) => handleEditDragStart('ccBtn', e)}
      >
        <button
          onPointerDown={(e) => {
            if (isEditLayoutMode || ccCharge < 0.98) return;
            e.preventDefault();
            e.stopPropagation();
            onCrowdControl();
          }}
          disabled={ccCharge < 0.98}
          style={{ touchAction: 'none' }}
          className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center shadow-lg transition-all active:scale-95 cursor-pointer relative overflow-hidden touch-none ${
            ccCharge >= 0.98
              ? 'bg-gradient-to-tr from-purple-700 to-fuchsia-500 border-fuchsia-300 text-white shadow-[0_0_20px_rgba(192,132,252,0.6)] animate-pulse'
              : 'bg-purple-950/60 border-purple-900/60 text-purple-400 opacity-60 cursor-not-allowed'
          }`}
          title="Habilidad CC: Vórtice Gravitatorio (F)"
        >
          <div
            className="absolute bottom-0 left-0 right-0 bg-purple-600/30 transition-all duration-150 pointer-events-none"
            style={{ height: `${ccCharge * 100}%` }}
          />
          <Sparkles className="w-4 h-4 relative z-10 pointer-events-none" />
          <span className="text-[7px] uppercase font-pixel tracking-tighter relative z-10 mt-0.5 pointer-events-none">
            {ccCharge >= 0.98 ? 'LISTO' : `${Math.round(ccCharge * 100)}%`}
          </span>
        </button>
      </div>

      {/* 5. RELOAD BUTTON (Instant multi-touch pointer trigger) */}
      <div
        style={{
          left: `${positions.reloadBtn.x}px`,
          top: `${positions.reloadBtn.y}px`,
          transform: `scale(${getControlScale('reloadBtn')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('reloadBtn'),
          touchAction: 'none',
        }}
        className={`absolute pointer-events-auto touch-none ${getEditRingClass('reloadBtn', 'rounded-xl')}`}
        onPointerDown={(e) => handleEditDragStart('reloadBtn', e)}
      >
        <button
          onPointerDown={(e) => {
            if (isEditLayoutMode || isReloading) return;
            e.preventDefault();
            e.stopPropagation();
            onReload();
          }}
          disabled={isReloading}
          style={{ touchAction: 'none' }}
          className={`w-12 h-12 rounded-xl border-2 flex flex-col items-center justify-center shadow-md active:scale-95 cursor-pointer touch-none ${
            isReloading
              ? 'bg-amber-950/80 border-amber-500 text-amber-300'
              : currentWeapon !== 'sword' && (currentClip === 0 || outOfAmmoAlert)
              ? 'bg-red-950/85 border-red-500 text-red-300 animate-pulse'
              : 'bg-slate-900/80 border-slate-700 text-slate-300'
          }`}
          title="Recargar (R)"
        >
          <RefreshCw className={`w-4 h-4 pointer-events-none ${isReloading ? 'animate-spin' : ''}`} />
          <span className="text-[7px] uppercase font-pixel mt-0.5 pointer-events-none">
            {isReloading ? `${Math.round(reloadProgress * 100)}%` : outOfAmmoAlert && currentWeapon !== 'sword' ? 'Sin' : 'Rec'}
          </span>
        </button>
      </div>

      {/* 6. DASH / ROLL BUTTON (Instant multi-touch pointer trigger even while walking & shooting!) */}
      <div
        style={{
          left: `${positions.dashBtn.x}px`,
          top: `${positions.dashBtn.y}px`,
          transform: `scale(${getControlScale('dashBtn')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('dashBtn'),
          touchAction: 'none',
        }}
        className={`absolute pointer-events-auto touch-none ${getEditRingClass('dashBtn', 'rounded-2xl')}`}
        onPointerDown={(e) => handleEditDragStart('dashBtn', e)}
      >
        <button
          onPointerDown={(e) => {
            if (isEditLayoutMode || dashCooldownRatio > 0.02) return;
            e.preventDefault();
            e.stopPropagation();
            onDash();
          }}
          style={{ touchAction: 'none' }}
          className={`w-13 h-13 rounded-2xl border-2 flex flex-col items-center justify-center relative overflow-hidden touch-none transition-colors ${
            dashCooldownRatio > 0.02
              ? 'bg-slate-900/90 border-slate-600 text-slate-400 cursor-not-allowed'
              : 'bg-cyan-900/85 border-cyan-400 text-cyan-200 active:scale-95 shadow-[0_0_15px_rgba(34,211,238,0.3)] active:bg-cyan-700 cursor-pointer'
          }`}
          title="Evasión / Dash (Espacio)"
        >
          {dashCooldownRatio > 0.02 && (
            <div
              className="absolute bottom-0 left-0 right-0 bg-cyan-500/25 pointer-events-none"
              style={{ height: `${Math.round((1 - dashCooldownRatio) * 100)}%` }}
            />
          )}
          <Zap
            className={`w-5 h-5 pointer-events-none relative z-10 ${
              dashCooldownRatio > 0.02 ? 'text-slate-500' : 'fill-cyan-400'
            }`}
          />
          <span className="text-[7px] uppercase font-pixel tracking-tighter pointer-events-none relative z-10">
            {dashCooldownRatio > 0.02 ? `${Math.round((1 - dashCooldownRatio) * 100)}%` : 'Dash'}
          </span>
        </button>
      </div>

      {/* 7. SWITCH WEAPON BUTTON (Instant multi-touch pointer trigger) */}
      <div
        style={{
          left: `${positions.switchBtn.x}px`,
          top: `${positions.switchBtn.y}px`,
          transform: `scale(${getControlScale('switchBtn')})`,
          transformOrigin: 'center center',
          opacity: getControlOpacity('switchBtn'),
          touchAction: 'none',
        }}
        className={`absolute pointer-events-auto touch-none ${getEditRingClass('switchBtn', 'rounded-xl')}`}
        onPointerDown={(e) => handleEditDragStart('switchBtn', e)}
      >
        <button
          onPointerDown={(e) => {
            if (isEditLayoutMode) return;
            e.preventDefault();
            e.stopPropagation();
            onSwitchWeapon();
          }}
          style={{ touchAction: 'none' }}
          className="w-12 h-12 rounded-xl bg-slate-900/85 border-2 border-slate-700 text-amber-400 flex flex-col items-center justify-center active:scale-95 shadow cursor-pointer active:border-amber-400 touch-none"
          title="Cambiar Arma (Q)"
        >
          <Repeat className="w-4 h-4 pointer-events-none" />
          <span className="text-[7px] text-slate-300 uppercase mt-0.5 font-pixel pointer-events-none">
            {currentWeapon.slice(0, 4)}
          </span>
        </button>
      </div>
    </div>
  );
};
