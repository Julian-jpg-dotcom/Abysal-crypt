import React, { useEffect, useRef } from 'react';
import { BossArenaTarget, CharacterSkin, Enemy, WeaponType } from '../types/game';
import { drawEnemy, drawPlayer, drawWeaponIconPreview } from '../game/pixelSprites';
import { pxCircleOutline, pxLightHalo } from '../game/pixelPrimitives';

interface HeroPreviewCanvasProps {
  skin: CharacterSkin;
  weapon: WeaponType;
  size?: number;
  animateWalk?: boolean;
  className?: string;
}

export const HeroPreviewCanvas: React.FC<HeroPreviewCanvasProps> = ({
  skin,
  weapon,
  size = 96,
  animateWalk = true,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;
    let walkPhase = 0;
    let last = performance.now();

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (animateWalk && !prefersReduced) {
        walkPhase += dt * 5.2;
      }

      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Stepped pixel pedestal light underneath hero
      const cx = canvas.width / 2;
      const cy = canvas.height * 0.6;
      pxLightHalo(ctx, cx, cy + 8, canvas.width * 0.44, 3, skin.swordColor, 4, 0.22);

      ctx.save();
      const scale = canvas.width / 64;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      drawPlayer(
        ctx,
        0,
        0,
        skin,
        'right',
        walkPhase,
        false,
        0,
        -0.18,
        false,
        weapon,
        false,
        undefined,
        0,
        0,
        animateWalk && !prefersReduced,
        { x: 1, y: 0 }
      );
      ctx.restore();

      if (!prefersReduced) {
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    frameId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(frameId);
  }, [skin, weapon, animateWalk]);

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      className={`pixel-art block shrink-0 ${className}`}
    />
  );
};

interface WeaponPreviewCanvasProps {
  weapon: WeaponType;
  swordColor?: string;
  skinId?: string;
  width?: number;
  height?: number;
  className?: string;
}

export const WeaponPreviewCanvas: React.FC<WeaponPreviewCanvasProps> = ({
  weapon,
  swordColor = '#38bdf8',
  skinId = 'novice',
  width = 84,
  height = 44,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawWeaponIconPreview(ctx, weapon, canvas.width, canvas.height, swordColor, skinId);
    ctx.restore();
  }, [weapon, swordColor, skinId]);

  return (
    <canvas
      ref={canvasRef}
      width={width * 2}
      height={height * 2}
      style={{ width, height }}
      className={`pixel-art block shrink-0 ${className}`}
    />
  );
};

interface BossPreviewCanvasProps {
  target: BossArenaTarget;
  size?: number;
  className?: string;
}

export const BossPreviewCanvas: React.FC<BossPreviewCanvasProps> = ({
  target,
  size = 76,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dummyEnemy: Enemy = {
      id: target.bossVariant + 1,
      type: target.enemyType,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      hp: 1000,
      maxHp: 1000,
      speed: 80,
      radius: target.category === 'final_boss' ? 42 : target.enemyType === 'miniboss_butcher' ? 28 : 35,
      color: target.color,
      damage: 20,
      attackCooldown: 1,
      stateTimer: 0,
      facing: 'left',
      isBoss: true,
      isFinalBoss: target.category === 'final_boss',
      bossName: target.name,
      bossVariant: target.bossVariant,
      walkPhase: 0,
    };

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let frameId = 0;

    const renderFrame = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const cx = canvas.width / 2;
      const cy = canvas.height * 0.56;
      pxLightHalo(ctx, cx, cy, canvas.width * 0.46, 3, target.color, 4, 0.24);

      ctx.save();
      const scale = canvas.width / (target.category === 'final_boss' ? 182 : 132);
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      drawEnemy(ctx, dummyEnemy);
      ctx.restore();

      if (!prefersReduced) {
        frameId = requestAnimationFrame(renderFrame);
      }
    };

    frameId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(frameId);
  }, [target]);

  return (
    <canvas
      ref={canvasRef}
      width={size * 2}
      height={size * 2}
      style={{ width: size, height: size }}
      className={`pixel-art block shrink-0 ${className}`}
    />
  );
};

export const DungeonMenuBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const W = canvas.width; // 320
    const H = canvas.height; // 180
    const wallTop = 26;
    const wallSide = 20;
    const wallBottom = 14;
    const tileSize = 18;

    const embers = [
      { x: 46, y: 152, speed: 9, phase: 0.2, color: '#fbbf24' },
      { x: 92, y: 164, speed: 7, phase: 1.4, color: '#f97316' },
      { x: 156, y: 158, speed: 8, phase: 2.8, color: '#ef4444' },
      { x: 224, y: 162, speed: 10, phase: 0.9, color: '#f59e0b' },
      { x: 274, y: 148, speed: 8, phase: 2.1, color: '#fef08a' },
      { x: 120, y: 144, speed: 6, phase: 3.5, color: '#f97316' },
    ];

    const renderScene = (tick: number) => {
      ctx.imageSmoothingEnabled = false;

      // Outer dungeon void & granite wall base
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, W, H);

      // Flagstone dungeon floor (Floor 1 Granite & Slate palette)
      for (let x = wallSide; x < W - wallSide; x += tileSize) {
        for (let y = wallTop; y < H - wallBottom; y += tileSize) {
          const gx = Math.floor(x / tileSize);
          const gy = Math.floor(y / tileSize);
          const hash = (gx * 73 + gy * 137) % 13;
          ctx.fillStyle =
            hash < 4 ? '#1d2330' : (gx + gy) % 2 === 0 ? '#161b25' : '#12161f';
          ctx.fillRect(x, y, tileSize, tileSize);

          // Top-left stone bevel & dark mortar grid
          ctx.fillStyle = 'rgba(226, 232, 240, 0.04)';
          ctx.fillRect(x + 1, y + 1, tileSize - 2, 1);
          ctx.fillRect(x + 1, y + 1, 1, tileSize - 2);
          ctx.fillStyle = '#0a0d14';
          ctx.fillRect(x, y, tileSize, 1);
          ctx.fillRect(x, y, 1, tileSize);

          // Occasional chipped crack
          if (hash === 2 || hash === 9) {
            ctx.fillStyle = '#2a3345';
            ctx.fillRect(x + 4, y + 5, 3, 1);
            ctx.fillRect(x + 7, y + 6, 3, 1);
            ctx.fillRect(x + 9, y + 7, 2, 1);
          }
        }
      }

      // Faint sealed abyssal sigil etched into center dungeon floor
      const cx = Math.floor(W / 2);
      const cy = Math.floor(H / 2) + 8;
      ctx.save();
      ctx.globalAlpha = 0.24;
      pxCircleOutline(ctx, cx, cy, 42, 1, '#7f1d1d', 1, 6);
      pxCircleOutline(ctx, cx, cy, 28, 1, '#b45309', 1);
      ctx.restore();

      // Top Brick Dungeon Wall
      ctx.fillStyle = '#11151d';
      ctx.fillRect(0, 0, W, wallTop);
      for (let row = 0; row < 3; row++) {
        const by = row * 8;
        const offset = (row % 2) * 10;
        for (let bx = -offset; bx < W; bx += 20) {
          ctx.fillStyle = (bx + row) % 3 === 0 ? '#273042' : '#1f2634';
          ctx.fillRect(bx + 1, by + 1, 18, 6);
          ctx.fillStyle = '#333e54';
          ctx.fillRect(bx + 1, by + 1, 18, 1);
        }
      }
      // Wall bevel trim along top wall edge
      ctx.fillStyle = '#3b465c';
      ctx.fillRect(wallSide - 2, wallTop - 2, W - (wallSide - 2) * 2, 2);

      // Left & Right Stone Brick Walls
      for (let by = wallTop; by < H; by += 10) {
        ctx.fillStyle = '#1c2230';
        ctx.fillRect(2, by + 1, wallSide - 4, 8);
        ctx.fillRect(W - wallSide + 2, by + 1, wallSide - 4, 8);
        ctx.fillStyle = '#2d374b';
        ctx.fillRect(2, by + 1, wallSide - 4, 1);
        ctx.fillRect(W - wallSide + 2, by + 1, wallSide - 4, 1);
      }
      ctx.fillStyle = '#3b465c';
      ctx.fillRect(wallSide - 2, wallTop, 2, H - wallTop - wallBottom);
      ctx.fillRect(W - wallSide, wallTop, 2, H - wallTop - wallBottom);

      // Bottom stone ledge trim
      ctx.fillStyle = '#151a24';
      ctx.fillRect(0, H - wallBottom, W, wallBottom);
      ctx.fillStyle = '#333e54';
      ctx.fillRect(wallSide - 2, H - wallBottom, W - (wallSide - 2) * 2, 2);

      // Four Corner Stone Pillars
      const pillars = [
        { x: wallSide + 6, y: wallTop + 4 },
        { x: W - wallSide - 18, y: wallTop + 4 },
        { x: wallSide + 6, y: H - wallBottom - 18 },
        { x: W - wallSide - 18, y: H - wallBottom - 18 },
      ];
      for (const pl of pillars) {
        ctx.fillStyle = '#090c12';
        ctx.fillRect(pl.x, pl.y + 10, 12, 5);
        ctx.fillStyle = '#262e3d';
        ctx.fillRect(pl.x, pl.y, 12, 12);
        ctx.fillStyle = '#3b465c';
        ctx.fillRect(pl.x + 1, pl.y + 1, 10, 3);
        ctx.fillStyle = '#4b5973';
        ctx.fillRect(pl.x + 1, pl.y + 1, 10, 1);
      }

      // Four Flickering Wall Torches with stepped pixel light halos
      const torches = [
        { x: 56, y: wallTop - 4 },
        { x: W - 56, y: wallTop - 4 },
        { x: 56, y: H - wallBottom - 6 },
        { x: W - 56, y: H - wallBottom - 6 },
      ];
      const flamePhase = tick % 4;
      torches.forEach((t, idx) => {
        const f = (flamePhase + idx) % 4;
        const haloRadius = f % 2 === 0 ? 34 : 30;
        pxLightHalo(ctx, t.x, t.y + 2, haloRadius, 2, '#f97316', 3, 0.14);

        // Sconce iron bracket
        ctx.fillStyle = '#475569';
        ctx.fillRect(t.x - 2, t.y + 2, 4, 2);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(t.x - 1, t.y + 4, 2, 3);

        // Stepped pixel flame
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(t.x - 2, t.y, 4, 2);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(t.x - 2, t.y - 2, 4, 3);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(t.x - 1, t.y - 3 - (f % 2), 2, 3);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(t.x - (f === 1 ? 1 : 0), t.y - 3, 1, 1);
      });

      // Floating square pixel embers
      if (!prefersReduced) {
        const sec = tick * 0.12;
        for (const em of embers) {
          const travel = ((sec * em.speed + em.phase * 25) % 110);
          const ey = Math.floor(em.y - travel);
          const ex = Math.floor(em.x + Math.sin(sec * 2 + em.phase) * 4);
          if (ey > wallTop && ey < H - wallBottom) {
            ctx.fillStyle = em.color;
            ctx.fillRect(ex, ey, 2, 2);
          }
        }
      }
    };

    renderScene(0);
    if (prefersReduced) return;

    let tick = 0;
    const timer = window.setInterval(() => {
      tick++;
      renderScene(tick);
    }, 120);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={180}
      aria-hidden="true"
      className="pixel-art pointer-events-none absolute inset-0 w-full h-full object-cover opacity-80"
    />
  );
};


