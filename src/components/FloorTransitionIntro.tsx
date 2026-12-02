import React, { useEffect, useRef } from 'react';
import { CharacterSkin, WeaponType } from '../types/game';
import { drawPlayer } from '../game/pixelSprites';
import { pxCircleFill, pxEllipseFill, pxLightHalo } from '../game/pixelPrimitives';
import { soundManager } from '../audio/soundManager';

interface FloorTransitionIntroProps {
  skin: CharacterSkin;
  activeWeapon: WeaponType;
  floorNumber: number;
  onComplete: () => void;
}

const FLOOR_THEMES = [
  { portalCore: '#22d3ee', portalGlow: '#0284c7', stoneTint: '#161b26' },
  { portalCore: '#fb7185', portalGlow: '#be123c', stoneTint: '#1b1319' },
  { portalCore: '#c084fc', portalGlow: '#7e22ce', stoneTint: '#171224' },
  { portalCore: '#fbbf24', portalGlow: '#b45309', stoneTint: '#1c1810' },
];

export const FloorTransitionIntro: React.FC<FloorTransitionIntroProps> = ({
  skin,
  activeWeapon,
  floorNumber,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      const quickTimer = window.setTimeout(finishIntro, 450);
      return () => window.clearTimeout(quickTimer);
    }

    const duration = 2.4; // seconds total wordless entrance cutscene
    const startTime = performance.now();
    let frameId = 0;
    let lastFootstep = -1;

    const theme = FLOOR_THEMES[(Math.max(1, floorNumber) - 1) % FLOOR_THEMES.length];

    // Pre-seeded ambient dust motes
    const motes = Array.from({ length: 24 }, (_, i) => ({
      x: (i * 73) % 880,
      y: 130 + ((i * 47) % 280),
      speed: 14 + (i % 5) * 6,
      size: 2 + (i % 2),
      phase: i * 0.7,
    }));

    const render = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const t = Math.min(1, elapsed / duration);

      const W = canvas.width;
      const H = canvas.height;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);

      // 1. Deep Crypt Backdrop
      ctx.fillStyle = '#05070c';
      ctx.fillRect(0, 0, W, H);

      // Stepped pixel atmospheric light toward archway
      pxLightHalo(ctx, 690, 290, 440, 8, theme.portalGlow, 5, 0.16);

      // 2. Stone Wall & Corridor Floor
      ctx.fillStyle = '#0d1018';
      ctx.fillRect(0, 120, W, 240);

      // Stone wall brick seams
      ctx.fillStyle = '#181e2c';
      for (let row = 0; row < 6; row++) {
        const y = 128 + row * 38;
        const offset = (row % 2) * 32;
        for (let x = -32 + offset; x < W; x += 64) {
          ctx.fillRect(x, y, 60, 32);
          ctx.fillStyle = '#111622';
          ctx.fillRect(x + 2, y + 2, 56, 28);
          ctx.fillStyle = '#181e2c';
        }
      }

      // Corridor floor slab + descending step lines near portal
      ctx.fillStyle = '#151924';
      ctx.fillRect(0, 355, W, 125);
      ctx.fillStyle = '#242b3d';
      ctx.fillRect(0, 355, W, 6);
      for (let x = 0; x < W; x += 48) {
        ctx.fillStyle = '#0d111a';
        ctx.fillRect(x, 362, 3, 118);
      }

      // 3. Wall Torches with Pixelated Warm Glow
      const torchPositions = [220, 440, 585];
      torchPositions.forEach((tx, idx) => {
        const flicker = Math.sin(elapsed * 14 + idx * 2.1) * 4;
        pxLightHalo(ctx, tx, 232, 95 + flicker, 4, '#f97316', 4, 0.22);

        // Iron sconce & flame
        ctx.fillStyle = '#334155';
        ctx.fillRect(tx - 4, 242, 8, 22);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(tx - 6, 226 - flicker * 0.25, 12, 16);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(tx - 3, 229 - flicker * 0.2, 6, 10);
      });

      // 4. Ornate Glowing Descent Archway / Portal on the Right
      const portalX = 700;
      const portalY = 288;

      // Stone descent steps leading up into archway
      ctx.fillStyle = '#1e2536';
      ctx.fillRect(portalX - 96, 358, 152, 12);
      ctx.fillStyle = '#293247';
      ctx.fillRect(portalX - 78, 346, 134, 12);

      // Outer stone arch frame
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(portalX - 66, 154, 132, 200);
      ctx.fillStyle = '#334155';
      ctx.fillRect(portalX - 58, 162, 116, 188);

      // Glowing pixel-stepped portal interior
      const portalPulse = 0.85 + Math.sin(elapsed * 6) * 0.15;
      ctx.save();
      ctx.globalAlpha = portalPulse;
      ctx.fillStyle = theme.portalGlow;
      ctx.fillRect(portalX - 42, 180, 84, 166);
      ctx.fillStyle = theme.portalCore;
      ctx.fillRect(portalX - 30, 194, 60, 142);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(portalX - 16, 212, 32, 108);
      ctx.restore();

      // Swirling vertical energy streaks inside portal
      for (let i = 0; i < 6; i++) {
        const sy = 188 + ((elapsed * 95 + i * 28) % 148);
        const sx = portalX - 28 + ((i * 19) % 52);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(sx, sy, 3, 12);
      }
      ctx.globalAlpha = 1;

      // 5. Hero Walking Smoothly Across Corridor into the Next Level Portal
      const walkEndT = 0.84;
      const walkProgress = Math.min(1, elapsed / (duration * walkEndT));
      const heroX = 130 + (portalX - 10 - 130) * walkProgress;
      const stepLift = walkProgress > 0.88 ? (walkProgress - 0.88) * 65 : 0;
      const heroY = 330 - stepLift;
      const walkPhase = elapsed * 10.5;

      // Subtle footsteps sound ticks
      const footstepIdx = Math.floor(elapsed * 4.2);
      if (walkProgress < 0.94 && footstepIdx > lastFootstep) {
        lastFootstep = footstepIdx;
        if (footstepIdx === 0) {
          soundManager.playLevelClear();
        }
      }

      // Hero fade into portal light at the end
      const enterProgress = elapsed > duration * 0.7 ? Math.min(1, (elapsed - duration * 0.7) / (duration * 0.22)) : 0;
      const heroAlpha = Math.max(0, 1 - enterProgress * 0.92);

      // Pixel shadow beneath hero
      ctx.save();
      ctx.globalAlpha = heroAlpha * 0.6;
      pxEllipseFill(ctx, heroX, heroY + 26, 20, 7, 3, '#000000');
      ctx.restore();

      // Draw actual player sprite scaled cleanly
      ctx.save();
      ctx.globalAlpha = heroAlpha;
      ctx.translate(heroX, heroY);
      ctx.scale(2.1, 2.1);
      drawPlayer(
        ctx,
        0,
        0,
        skin,
        'right',
        walkPhase,
        false,
        0,
        0,
        false,
        activeWeapon,
        false,
        undefined,
        0,
        0,
        true,
        { x: 1, y: 0 }
      );
      ctx.restore();

      // Pixelated portal rim flash when hero enters
      if (enterProgress > 0) {
        ctx.save();
        ctx.globalAlpha = Math.sin(enterProgress * Math.PI) * 0.55;
        pxCircleFill(ctx, portalX, portalY - 12, 22 + enterProgress * 75, 4, theme.portalCore);
        ctx.restore();
      }

      // 6. Floating Ambient Dust & Portal Embers
      for (const m of motes) {
        const mx = (m.x + elapsed * m.speed * 0.4) % W;
        const my = m.y - ((elapsed * m.speed + m.phase * 12) % 90);
        ctx.fillStyle = mx > 560 ? theme.portalCore : '#fbbf24';
        ctx.globalAlpha = 0.35 + Math.sin(elapsed * 4 + m.phase) * 0.2;
        ctx.fillRect(mx, my, m.size, m.size);
      }
      ctx.globalAlpha = 1;

      // 7. Letterbox Cinema Bars + Smooth Fade In / Fade Out
      ctx.fillStyle = '#020307';
      ctx.fillRect(0, 0, W, 62);
      ctx.fillRect(0, H - 62, W, 62);

      let veilAlpha = 0;
      if (elapsed < 0.28) {
        veilAlpha = 1 - elapsed / 0.28;
      } else if (t > 0.82) {
        veilAlpha = Math.min(1, (t - 0.82) / 0.18);
      }
      if (veilAlpha > 0) {
        ctx.fillStyle = `rgba(4, 6, 11, ${veilAlpha})`;
        ctx.fillRect(0, 0, W, H);
      }

      if (elapsed >= duration) {
        finishIntro();
        return;
      }
      frameId = requestAnimationFrame(render);
    };

    frameId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameId);
  }, [skin, activeWeapon, floorNumber]);

  return (
    <div
      onClick={finishIntro}
      className="fixed inset-0 z-50 bg-[#04060b] flex items-center justify-center p-2 cursor-pointer select-none"
    >
      <canvas
        ref={canvasRef}
        width={880}
        height={560}
        className="pixel-art max-w-full max-h-full aspect-[880/560] object-contain rounded-xl"
      />
    </div>
  );
};
