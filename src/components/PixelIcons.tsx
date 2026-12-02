import React from 'react';

interface IconProps {
  className?: string;
}

export const PixelShieldCheckIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="8" height="2" fill="#10b981" />
    <rect x="2" y="3" width="8" height="4" fill="#059669" />
    <rect x="3" y="7" width="6" height="2" fill="#047857" />
    <rect x="4" y="9" width="4" height="1" fill="#065f46" />
    <rect x="5" y="10" width="2" height="1" fill="#064e3b" />
    <rect x="3" y="2" width="6" height="1" fill="#6ee7b7" />
    <rect x="4" y="5" width="1" height="1" fill="#ecfdf5" />
    <rect x="5" y="6" width="1" height="1" fill="#ecfdf5" />
    <rect x="6" y="5" width="1" height="1" fill="#ecfdf5" />
    <rect x="7" y="4" width="1" height="1" fill="#ecfdf5" />
  </svg>
);

export const PixelTrophyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="6" height="5" fill="#f59e0b" />
    <rect x="4" y="2" width="2" height="3" fill="#fef08a" />
    <rect x="1" y="2" width="2" height="2" fill="#d97706" />
    <rect x="9" y="2" width="2" height="2" fill="#d97706" />
    <rect x="4" y="6" width="4" height="1" fill="#b45309" />
    <rect x="5" y="7" width="2" height="2" fill="#d97706" />
    <rect x="3" y="9" width="6" height="2" fill="#92400e" />
    <rect x="4" y="9" width="4" height="1" fill="#fbbf24" />
  </svg>
);

export const PixelSwordsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    {/* Left-to-right blade */}
    <rect x="1" y="1" width="2" height="2" fill="#f8fafc" />
    <rect x="3" y="3" width="2" height="2" fill="#cbd5e1" />
    <rect x="5" y="5" width="2" height="2" fill="#94a3b8" />
    {/* Right-to-left blade */}
    <rect x="9" y="1" width="2" height="2" fill="#f8fafc" />
    <rect x="7" y="3" width="2" height="2" fill="#cbd5e1" />
    {/* Crossguards & grips */}
    <rect x="2" y="7" width="3" height="1" fill="#fbbf24" />
    <rect x="3" y="8" width="1" height="2" fill="#78350f" />
    <rect x="1" y="9" width="2" height="2" fill="#d97706" />
    <rect x="7" y="7" width="3" height="1" fill="#fbbf24" />
    <rect x="8" y="8" width="1" height="2" fill="#78350f" />
    <rect x="9" y="9" width="2" height="2" fill="#d97706" />
  </svg>
);

export const PixelCoinIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="6" height="10" fill="#d97706" />
    <rect x="2" y="2" width="8" height="8" fill="#f59e0b" />
    <rect x="3" y="2" width="6" height="8" fill="#fbbf24" />
    <rect x="5" y="3" width="2" height="6" fill="#fef08a" />
    <rect x="3" y="3" width="1" height="4" fill="#fef9c3" />
    <rect x="7" y="8" width="2" height="1" fill="#b45309" />
  </svg>
);

export const PixelSoundIcon: React.FC<{ enabled: boolean; className?: string }> = ({
  enabled,
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="4" width="2" height="4" fill={enabled ? '#cbd5e1' : '#94a3b8'} />
    <rect x="3" y="3" width="2" height="6" fill={enabled ? '#e2e8f0' : '#64748b'} />
    <rect x="5" y="2" width="2" height="8" fill={enabled ? '#f8fafc' : '#64748b'} />
    {enabled ? (
      <>
        <rect x="8" y="4" width="1" height="4" fill="#34d399" />
        <rect x="10" y="3" width="1" height="6" fill="#10b981" />
      </>
    ) : (
      <>
        <rect x="8" y="4" width="1" height="1" fill="#ef4444" />
        <rect x="10" y="4" width="1" height="1" fill="#ef4444" />
        <rect x="9" y="5" width="1" height="2" fill="#ef4444" />
        <rect x="8" y="7" width="1" height="1" fill="#ef4444" />
        <rect x="10" y="7" width="1" height="1" fill="#ef4444" />
      </>
    )}
  </svg>
);

export const PixelDoorExitIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="6" height="10" fill="#78350f" />
    <rect x="3" y="2" width="4" height="8" fill="#451a03" />
    <rect x="6" y="5" width="1" height="2" fill="#fbbf24" />
    <rect x="8" y="5" width="3" height="2" fill="#f87171" />
    <rect x="10" y="4" width="1" height="4" fill="#ef4444" />
  </svg>
);

export const PixelFlameIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="5" y="1" width="2" height="2" fill="#fef08a" />
    <rect x="4" y="3" width="4" height="2" fill="#fbbf24" />
    <rect x="3" y="5" width="6" height="4" fill="#f97316" />
    <rect x="4" y="6" width="4" height="3" fill="#fbbf24" />
    <rect x="5" y="7" width="2" height="2" fill="#fef9c3" />
    <rect x="4" y="9" width="4" height="2" fill="#dc2626" />
  </svg>
);

export const PixelPencilIcon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="8" y="1" width="3" height="3" fill="#f59e0b" />
    <rect x="6" y="3" width="3" height="3" fill="#fbbf24" />
    <rect x="4" y="5" width="3" height="3" fill="#d97706" />
    <rect x="2" y="7" width="3" height="3" fill="#e2e8f0" />
    <rect x="1" y="9" width="2" height="2" fill="#475569" />
  </svg>
);

export const PixelCheckIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="6" width="2" height="2" fill="#ffffff" />
    <rect x="4" y="8" width="2" height="2" fill="#ffffff" />
    <rect x="6" y="6" width="2" height="2" fill="#ffffff" />
    <rect x="8" y="4" width="2" height="2" fill="#ffffff" />
    <rect x="9" y="2" width="2" height="2" fill="#ffffff" />
  </svg>
);

export const PixelKeyIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="3" width="4" height="4" fill="#d97706" />
    <rect x="3" y="4" width="2" height="2" fill="#090c14" />
    <rect x="2" y="3" width="3" height="1" fill="#fef08a" />
    <rect x="6" y="4" width="5" height="2" fill="#fbbf24" />
    <rect x="8" y="6" width="1" height="2" fill="#f59e0b" />
    <rect x="10" y="6" width="1" height="2" fill="#f59e0b" />
  </svg>
);

export const PixelShieldIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="2" y="1" width="8" height="2" fill="#38bdf8" />
    <rect x="2" y="3" width="8" height="4" fill="#0284c7" />
    <rect x="3" y="7" width="6" height="2" fill="#0369a1" />
    <rect x="4" y="9" width="4" height="1" fill="#075985" />
    <rect x="5" y="10" width="2" height="1" fill="#0c4a6e" />
    <rect x="3" y="2" width="3" height="4" fill="#bae6fd" />
  </svg>
);

export const PixelSkullIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="1" width="6" height="2" fill="#e2e8f0" />
    <rect x="2" y="3" width="8" height="5" fill="#cbd5e1" />
    <rect x="3" y="2" width="3" height="2" fill="#f8fafc" />
    <rect x="3" y="4" width="2" height="2" fill="#0f172a" />
    <rect x="7" y="4" width="2" height="2" fill="#0f172a" />
    <rect x="4" y="5" width="1" height="1" fill="#ef4444" />
    <rect x="7" y="5" width="1" height="1" fill="#ef4444" />
    <rect x="5" y="7" width="2" height="1" fill="#334155" />
    <rect x="3" y="8" width="6" height="3" fill="#94a3b8" />
    <rect x="4" y="9" width="1" height="2" fill="#1e293b" />
    <rect x="6" y="9" width="1" height="2" fill="#1e293b" />
  </svg>
);

export const PixelChestIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="10" height="3" fill="#b45309" />
    <rect x="2" y="2" width="8" height="1" fill="#d97706" />
    <rect x="1" y="6" width="10" height="5" fill="#78350f" />
    <rect x="2" y="4" width="8" height="1" fill="#f59e0b" />
    <rect x="1" y="5" width="10" height="1" fill="#1e293b" />
    <rect x="5" y="4" width="2" height="4" fill="#fbbf24" />
    <rect x="5" y="5" width="2" height="1" fill="#fef08a" />
  </svg>
);

export const PixelPlayIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="3" y="2" width="2" height="8" fill="#ffffff" />
    <rect x="5" y="3" width="2" height="6" fill="#ffffff" />
    <rect x="7" y="4" width="2" height="4" fill="#ffffff" />
    <rect x="9" y="5" width="1" height="2" fill="#ffffff" />
  </svg>
);

export const PixelGamepadIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 12 12" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    <rect x="1" y="3" width="10" height="6" fill="#1e293b" />
    <rect x="2" y="4" width="8" height="4" fill="#334155" />
    {/* D-pad */}
    <rect x="3" y="4" width="1" height="4" fill="#38bdf8" />
    <rect x="2" y="5" width="3" height="2" fill="#38bdf8" />
    {/* Action buttons */}
    <rect x="7" y="6" width="1" height="1" fill="#f59e0b" />
    <rect x="9" y="5" width="1" height="1" fill="#ef4444" />
  </svg>
);

/* Wall-mounted flickering dungeon pixel torch matching in-game dungeon decoration */
export const PixelWallTorch: React.FC<{ className?: string }> = ({ className = 'w-6 h-11' }) => (
  <svg viewBox="0 0 12 22" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    {/* Animated pixel flame */}
    <g className="animate-torch-flicker">
      <rect x="5" y="0" width="2" height="2" fill="#fef9c3" />
      <rect x="4" y="2" width="4" height="2" fill="#fef08a" />
      <rect x="3" y="4" width="6" height="4" fill="#f97316" />
      <rect x="4" y="5" width="4" height="3" fill="#fbbf24" />
      <rect x="4" y="8" width="4" height="1" fill="#dc2626" />
    </g>
    {/* Iron sconce bowl & timber handle */}
    <rect x="3" y="9" width="6" height="2" fill="#64748b" />
    <rect x="4" y="11" width="4" height="2" fill="#475569" />
    <rect x="5" y="13" width="2" height="6" fill="#78350f" />
    <rect x="4" y="15" width="4" height="2" fill="#334155" />
    <rect x="5" y="19" width="2" height="3" fill="#1e293b" />
  </svg>
);

/* Abyssal Crypt Pixel Emblem Crest for the Main Menu Title */
export const PixelCryptCrest: React.FC<IconProps> = ({ className = 'w-14 h-14' }) => (
  <svg viewBox="0 0 24 24" className={`pixel-art shrink-0 ${className}`} shapeRendering="crispEdges" aria-hidden="true">
    {/* Dark stone escutcheon outline */}
    <rect x="5" y="2" width="14" height="14" fill="#090c12" />
    <rect x="7" y="16" width="10" height="4" fill="#090c12" />
    <rect x="9" y="20" width="6" height="2" fill="#090c12" />
    {/* Granite shield body */}
    <rect x="6" y="3" width="12" height="12" fill="#1e293b" />
    <rect x="8" y="15" width="8" height="4" fill="#1e293b" />
    <rect x="10" y="19" width="4" height="2" fill="#0f172a" />
    {/* Gold bevel trim */}
    <rect x="6" y="3" width="12" height="1" fill="#f59e0b" />
    <rect x="6" y="3" width="1" height="11" fill="#d97706" />
    <rect x="17" y="3" width="1" height="11" fill="#b45309" />
    {/* Crossed pixel blades behind skull */}
    <rect x="3" y="1" width="2" height="2" fill="#f8fafc" />
    <rect x="5" y="3" width="2" height="2" fill="#cbd5e1" />
    <rect x="19" y="1" width="2" height="2" fill="#f8fafc" />
    <rect x="17" y="3" width="2" height="2" fill="#cbd5e1" />
    <rect x="2" y="19" width="3" height="3" fill="#d97706" />
    <rect x="19" y="19" width="3" height="3" fill="#d97706" />
    {/* Central horned skull & glowing ruby eyes */}
    <rect x="8" y="6" width="8" height="2" fill="#e2e8f0" />
    <rect x="7" y="8" width="10" height="5" fill="#cbd5e1" />
    <rect x="9" y="7" width="3" height="2" fill="#f8fafc" />
    <rect x="8" y="9" width="3" height="3" fill="#090c12" />
    <rect x="13" y="9" width="3" height="3" fill="#090c12" />
    <rect x="9" y="10" width="2" height="1" fill="#ef4444" />
    <rect x="13" y="10" width="2" height="1" fill="#ef4444" />
    <rect x="11" y="12" width="2" height="1" fill="#334155" />
    <rect x="9" y="13" width="6" height="3" fill="#94a3b8" />
    <rect x="10" y="14" width="1" height="2" fill="#090c12" />
    <rect x="12" y="14" width="1" height="2" fill="#090c12" />
    <rect x="14" y="14" width="1" height="2" fill="#090c12" />
  </svg>
);
