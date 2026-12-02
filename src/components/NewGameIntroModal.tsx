import React, { useEffect, useRef } from 'react';
import { CharacterSkin, DifficultyMode, Enemy } from '../types/game';
import { drawEnemy, drawPlayer } from '../game/pixelSprites';
import {
  pxCircleFill,
  pxCircleOutline,
  pxEllipseFill,
  pxLightHalo,
  pxSlashArc,
} from '../game/pixelPrimitives';
import { soundManager } from '../audio/soundManager';

interface NewGameIntroModalProps {
  heroName: string;
  skin: CharacterSkin;
  difficulty?: DifficultyMode;
  onBeginAdventure: () => void;
}

const drawPixelKey = (ctx: CanvasRenderingContext2D, x: number, y: number, scale: number = 2) => {
  const s = scale;
  ctx.fillStyle = '#78350f';
  ctx.fillRect(x - 5 * s, y - 3 * s, 5 * s, 6 * s);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(x - 4 * s, y - 2 * s, 3 * s, 4 * s);
  ctx.fillStyle = '#090c12';
  ctx.fillRect(x - 3 * s, y - 1 * s, 1 * s, 2 * s);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x - 4 * s, y - 2 * s, 2 * s, 1 * s);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x, y - 1 * s, 6 * s, 2 * s);
  ctx.fillRect(x + 2 * s, y + 1 * s, 1 * s, 2 * s);
  ctx.fillRect(x + 4 * s, y + 1 * s, 1 * s, 2 * s);
};

export const NewGameIntroModal: React.FC<NewGameIntroModalProps> = ({
  skin,
  onBeginAdventure,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onBeginAdventure();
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

    const duration = 4.7;
    const startTime = performance.now();
    let frameId = 0;
    let gateSoundPlayed = false;
    let bossSoundPlayed = false;
    let slashSoundPlayed = false;

    const stars = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 97 + 31) % 880,
      y: 72 + ((i * 53) % 130),
      size: i % 3 === 0 ? 3 : 2,
      phase: i * 0.8,
    }));

    const embers = Array.from({ length: 26 }, (_, i) => ({
      x: (i * 83 + 17) % 880,
      y: 150 + ((i * 61) % 290),
      speed: 18 + (i % 5) * 7,
      size: 2 + (i % 3),
      phase: i * 0.65,
    }));

    const guardianDummy: Enemy = {
      id: 901,
      type: 'final_boss_archdemon',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 1000,
      maxHp: 1000,
      speed: 75,
      radius: 38,
      color: '#ef4444',
      damage: 20,
      attackCooldown: 1,
      stateTimer: 0,
      facing: 'left',
      isBoss: true,
      isFinalBoss: true,
      bossName: 'Guardián',
      bossVariant: 0,
      walkPhase: 0,
    };

    const render = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      const W = canvas.width;
      const H = canvas.height;

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);

      // ACT 1 (0.0s - 1.75s): Moonlit Crypt Gate & Descent Staircase
      if (elapsed < 1.75) {
        const localT = elapsed / 1.75;

        // Night sky
        ctx.fillStyle = '#05070e';
        ctx.fillRect(0, 0, W, H);

        // Pixel crescent moon & twinkling stars
        for (const st of stars) {
          ctx.fillStyle = Math.sin(elapsed * 4 + st.phase) > 0 ? '#e2e8f0' : '#64748b';
          ctx.fillRect(st.x, st.y, st.size, st.size);
        }
        pxLightHalo(ctx, 168, 128, 66, 4, '#94a3b8', 3, 0.1);
        pxCircleFill(ctx, 168, 128, 22, 3, '#e2e8f0');
        pxCircleFill(ctx, 178, 122, 18, 3, '#05070e');

        // Distant jagged pixel crypt hills / ruins silhouette
        ctx.fillStyle = '#0b101a';
        ctx.fillRect(0, 210, W, 170);
        for (let bx = 0; bx < W; bx += 44) {
          const bh = 22 + ((bx * 3) % 48);
          ctx.fillRect(bx, 210 - bh, 38, bh);
        }

        // Massive Stone Crypt Entrance Structure on right
        const gateX = 630;
        ctx.fillStyle = '#161b26';
        ctx.fillRect(gateX - 130, 125, 260, 245);
        for (let row = 0; row < 7; row++) {
          const y = 132 + row * 34;
          const offset = (row % 2) * 28;
          for (let x = gateX - 122 + offset; x < gateX + 110; x += 56) {
            ctx.fillStyle = '#222a3a';
            ctx.fillRect(x, y, 50, 28);
            ctx.fillStyle = '#2d374c';
            ctx.fillRect(x, y, 50, 3);
          }
        }

        // Cobblestone ground
        ctx.fillStyle = '#151a24';
        ctx.fillRect(0, 368, W, 130);
        ctx.fillStyle = '#2c364a';
        ctx.fillRect(0, 368, W, 6);
        for (let x = 0; x < W; x += 44) {
          ctx.fillStyle = '#0d111a';
          ctx.fillRect(x, 374, 3, 120);
        }

        // Gate doorway abyss & iron portcullis rising
        const gateOpenProgress =
          elapsed < 0.65 ? 0 : Math.min(1, (elapsed - 0.65) / 0.55);
        if (elapsed >= 0.65 && !gateSoundPlayed) {
          gateSoundPlayed = true;
          soundManager.playLevelClear();
        }
        const shakeY =
          gateOpenProgress > 0 && gateOpenProgress < 1
            ? Math.round(Math.sin(elapsed * 55) * 2)
            : 0;

        ctx.save();
        ctx.translate(0, shakeY);

        // Dark interior stairs inside the doorway
        ctx.fillStyle = '#030408';
        ctx.fillRect(gateX - 58, 198, 116, 170);
        for (let s = 0; s < 5; s++) {
          ctx.fillStyle = s % 2 === 0 ? '#1b2230' : '#131823';
          ctx.fillRect(gateX - 52 + s * 6, 354 - s * 14, 104 - s * 12, 14);
        }

        // Faint crimson-amber glow rising from deep inside the crypt
        pxLightHalo(ctx, gateX, 305, 86, 4, '#dc2626', 4, 0.18 * (0.3 + gateOpenProgress * 0.7));

        // Stone Arch Frame
        ctx.fillStyle = '#334155';
        ctx.fillRect(gateX - 68, 184, 136, 16);
        ctx.fillRect(gateX - 68, 184, 14, 184);
        ctx.fillRect(gateX + 54, 184, 14, 184);

        // Iron Portcullis Bars lifting upward
        const liftPx = Math.round(gateOpenProgress * 125);
        const barBottom = Math.max(204, 368 - liftPx);
        ctx.fillStyle = '#475569';
        for (let bx = gateX - 46; bx <= gateX + 46; bx += 18) {
          ctx.fillRect(bx, 198, 5, barBottom - 198);
        }
        ctx.fillStyle = '#64748b';
        if (barBottom > 224) {
          ctx.fillRect(gateX - 54, barBottom - 16, 108, 6);
        }

        // Flanking Fire Braziers outside the crypt gate
        [gateX - 98, gateX + 98].forEach((tx, idx) => {
          const flk = Math.sin(elapsed * 16 + idx * 1.7) * 4;
          pxLightHalo(ctx, tx, 270, 88 + flk, 4, '#f97316', 4, 0.24);
          ctx.fillStyle = '#334155';
          ctx.fillRect(tx - 10, 290, 20, 78);
          ctx.fillStyle = '#475569';
          ctx.fillRect(tx - 14, 282, 28, 10);
          ctx.fillStyle = '#dc2626';
          ctx.fillRect(tx - 10, 268, 20, 14);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(tx - 8, 258 - flk * 0.3, 16, 16);
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(tx - 4, 262 - flk * 0.2, 8, 10);
        });

        ctx.restore();

        // Hero walking from left cobblestones into the open crypt stairway
        const heroWalkT = Math.min(1, elapsed / 1.62);
        const heroX = 120 + (gateX - 120) * heroWalkT;
        const heroStepLift = heroWalkT > 0.72 ? (heroWalkT - 0.72) * 85 : 0;
        const heroY = 342 - heroStepLift;
        const heroAlpha = heroWalkT > 0.8 ? Math.max(0, 1 - (heroWalkT - 0.8) / 0.2) : 1;

        ctx.save();
        ctx.globalAlpha = heroAlpha * 0.65;
        pxEllipseFill(ctx, heroX, heroY + 26, 20, 7, 3, '#000000');
        ctx.restore();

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
          elapsed * 9.5,
          false,
          0,
          0,
          false,
          'sword',
          false,
          undefined,
          0,
          0,
          true,
          { x: 1, y: 0 }
        );
        ctx.restore();

        // Cross-cut darkness wipe at end of Act 1
        if (localT > 0.86) {
          const fadeOut = (localT - 0.86) / 0.14;
          ctx.fillStyle = `rgba(4, 6, 11, ${fadeOut})`;
          ctx.fillRect(0, 0, W, H);
        }
      } else {
        // ACT 2 & 3 (1.75s - 4.7s): Subterranean Sealed Portal + 5 Key Guardians + Hero Drawing Blade
        const subElapsed = elapsed - 1.75;
        const isAct3 = elapsed >= 3.5;

        // Deep subterranean granite hall
        ctx.fillStyle = '#070910';
        ctx.fillRect(0, 0, W, H);

        // Granite brick wall
        ctx.fillStyle = '#11151d';
        ctx.fillRect(0, 108, W, 250);
        for (let row = 0; row < 6; row++) {
          const y = 114 + row * 40;
          const offset = (row % 2) * 32;
          for (let x = -32 + offset; x < W; x += 64) {
            ctx.fillStyle = (x + row) % 3 === 0 ? '#242c3d' : '#1b2230';
            ctx.fillRect(x, y, 58, 34);
            ctx.fillStyle = '#2d374c';
            ctx.fillRect(x, y, 58, 3);
          }
        }

        // Flagstone floor
        ctx.fillStyle = '#161b26';
        ctx.fillRect(0, 356, W, 142);
        ctx.fillStyle = '#3b465c';
        ctx.fillRect(0, 356, W, 6);
        for (let x = 0; x < W; x += 48) {
          ctx.fillStyle = '#0c1018';
          ctx.fillRect(x, 362, 3, 134);
        }

        // Wall Torches
        [150, 410, 560].forEach((tx, idx) => {
          const flk = Math.sin(elapsed * 15 + idx * 2.2) * 4;
          pxLightHalo(ctx, tx, 224, 92 + flk, 4, '#f97316', 4, 0.22);
          ctx.fillStyle = '#334155';
          ctx.fillRect(tx - 4, 236, 8, 22);
          ctx.fillStyle = '#f97316';
          ctx.fillRect(tx - 6, 220 - flk * 0.25, 12, 16);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(tx - 3, 223 - flk * 0.2, 6, 10);
        });

        // Sealed Abyssal Portal on the Right with 5 Keyhole Runes
        const portalX = 710;
        const portalY = 266;
        pxLightHalo(ctx, portalX, portalY, 165, 6, '#38bdf8', 4, 0.14);
        ctx.fillStyle = '#1e2536';
        ctx.fillRect(portalX - 72, 152, 144, 204);
        ctx.fillStyle = '#334155';
        ctx.fillRect(portalX - 62, 162, 124, 194);
        ctx.fillStyle = '#070b14';
        ctx.fillRect(portalX - 46, 178, 92, 178);

        // Sealed barrier runes inside portal
        pxCircleOutline(ctx, portalX, portalY, 34, 3, '#0284c7', 1, 6);
        pxCircleOutline(ctx, portalX, portalY, 20, 3, '#38bdf8', 1);

        // 5 Key sockets along the portal crown pulsing gold
        for (let k = 0; k < 5; k++) {
          const kx = portalX - 44 + k * 22;
          const ky = 166;
          const pulse = (Math.floor(elapsed * 5) + k) % 5 === 0;
          ctx.fillStyle = '#05070c';
          ctx.fillRect(kx - 5, ky - 5, 10, 10);
          ctx.fillStyle = pulse ? '#fef08a' : '#d97706';
          ctx.fillRect(kx - 3, ky - 3, 6, 6);
        }

        // ACT 2 Guardian apparition & 5 orbiting golden keys (1.75s - 3.55s)
        if (elapsed < 3.65) {
          if (!bossSoundPlayed) {
            bossSoundPlayed = true;
            soundManager.playBossRoar();
          }
          const bossPhaseT = Math.min(1, subElapsed / 1.75);
          const bossAlpha =
            bossPhaseT < 0.2
              ? bossPhaseT / 0.2
              : bossPhaseT > 0.78
              ? Math.max(0, 1 - (bossPhaseT - 0.78) / 0.22)
              : 1;

          const bossX = 480;
          const bossY = 278 + Math.sin(elapsed * 4.5) * 6;
          pxLightHalo(ctx, bossX, bossY, 120, 4, '#ef4444', 4, 0.22 * bossAlpha);

          ctx.save();
          ctx.globalAlpha = bossAlpha;
          ctx.translate(bossX, bossY);
          ctx.scale(1.65, 1.65);
          guardianDummy.walkPhase = elapsed * 5;
          drawEnemy(ctx, guardianDummy);
          ctx.restore();

          // 5 Orbiting Golden Keys around the Guardian
          for (let k = 0; k < 5; k++) {
            const ang = elapsed * 2.4 + (k * Math.PI * 2) / 5;
            const kx = Math.round(bossX + Math.cos(ang) * 98);
            const ky = Math.round(bossY - 12 + Math.sin(ang) * 44);
            ctx.save();
            ctx.globalAlpha = bossAlpha;
            drawPixelKey(ctx, kx, ky, 2);
            ctx.restore();
          }
        }

        // ACT 3 (3.5s - 4.7s): Hero Steps In, Slashes Blade & Marches Forward
        if (isAct3 || elapsed > 2.35) {
          const heroEnterT = Math.min(1, Math.max(0, (elapsed - 2.35) / 1.15));
          const dashForwardT = isAct3 ? Math.min(1, (elapsed - 3.95) / 0.75) : 0;
          const heroX = 110 + heroEnterT * 175 + Math.max(0, dashForwardT) * 280;
          const heroY = 330;

          const slashingNow = elapsed >= 3.52 && elapsed <= 3.82;
          if (slashingNow && !slashSoundPlayed) {
            slashSoundPlayed = true;
            soundManager.playSwordSlash();
          }

          ctx.save();
          ctx.globalAlpha = 0.65;
          pxEllipseFill(ctx, heroX, heroY + 26, 20, 7, 3, '#000000');
          ctx.restore();

          ctx.save();
          ctx.translate(heroX, heroY);
          ctx.scale(2.15, 2.15);
          drawPlayer(
            ctx,
            0,
            0,
            skin,
            'right',
            elapsed * 10,
            slashingNow,
            slashingNow ? (elapsed - 3.52) / 0.3 : 0,
            0,
            false,
            'sword',
            false,
            undefined,
            0,
            0,
            true,
            { x: 1, y: 0 }
          );
          ctx.restore();

          if (slashingNow) {
            pxSlashArc(ctx, heroX + 26, heroY, 64, -0.95, 0.95, 4, '#38bdf8', '#ffffff');
          }
        }

        // Fade-in cut right after Act 1 wipe
        if (subElapsed < 0.25) {
          ctx.fillStyle = `rgba(4, 6, 11, ${1 - subElapsed / 0.25})`;
          ctx.fillRect(0, 0, W, H);
        }
      }

      // Floating Dungeon Embers across all scenes
      for (const m of embers) {
        const mx = (m.x + elapsed * m.speed * 0.45) % W;
        const my = m.y - ((elapsed * m.speed + m.phase * 14) % 110);
        ctx.fillStyle = mx > 560 ? '#38bdf8' : '#fbbf24';
        ctx.globalAlpha = 0.4 + Math.sin(elapsed * 4 + m.phase) * 0.2;
        ctx.fillRect(mx, my, m.size, m.size);
      }
      ctx.globalAlpha = 1;

      // Cinema Letterbox Bars
      ctx.fillStyle = '#020307';
      ctx.fillRect(0, 0, W, 62);
      ctx.fillRect(0, H - 62, W, 62);

      // Start & End Veil Fades
      let veilAlpha = 0;
      if (elapsed < 0.3) {
        veilAlpha = 1 - elapsed / 0.3;
      } else if (elapsed > duration - 0.4) {
        veilAlpha = Math.min(1, (elapsed - (duration - 0.4)) / 0.4);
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
  }, [skin]);

  return (
    <div
      onClick={finishIntro}
      className="fixed inset-0 z-50 bg-[#04060b] flex items-center justify-center p-2 cursor-pointer select-none"
    >
      <canvas
        ref={canvasRef}
        width={880}
        height={560}
        className="pixel-art max-w-full max-h-full aspect-[880/560] object-contain"
      />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          soundManager.playSwordSlash();
          finishIntro();
        }}
        className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] px-3.5 py-2 bg-[#131823]/95 hover:bg-[#1e2638] text-amber-200 font-pixel text-[9px] uppercase tracking-wider border-2 border-[#4b5973] border-b-[4px] border-b-[#07090e] active:translate-y-[2px] active:border-b-2 cursor-pointer shadow-lg"
      >
        Saltar &gt;&gt;
      </button>
    </div>
  );
};
