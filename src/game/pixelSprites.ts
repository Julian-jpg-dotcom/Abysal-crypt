import {
  BonePhylactery,
  BoneTombstone,
  BossBomb,
  CharacterSkin,
  DashShockwave,
  Enemy,
  HazardZone,
  LootItem,
  PlagueSporePod,
  Projectile,
  Room,
  RoomDoor,
  RoomPillar,
  ShockwaveEffect,
  TentacleLashLane,
  WeaponType,
} from '../types/game';
import { drawPixelEnemy } from './pixelEnemies';
import {
  pxCircleFill,
  pxCircleOutline,
  pxEllipseFill,
  pxEllipseOutline,
  pxLightHalo,
  pxLine,
  pxPolygonFill,
  pxRect,
  pxRectOutline,
  pxRingArc,
  pxSlashArc,
} from './pixelPrimitives';

/**
 * High-Density Pure Pixel Art Renderer (Zero smooth vector strokes, arcs, or curves)
 */

export function drawPixel(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), size, size);
}

/**
 * Render Expanding Pixel-Art Shockwave Ring for Big Attacks (Vortex CC, Explosions, Boss Slams)
 */
export function drawShockwave(ctx: CanvasRenderingContext2D, fx: ShockwaveEffect) {
  const progress = 1 - Math.max(0, fx.life / Math.max(0.01, fx.maxLife));
  const currentRadius = Math.max(6, fx.maxRadius * (0.18 + progress * 0.82));
  const alpha = Math.max(0, (fx.life / Math.max(0.01, fx.maxLife)) * 0.9);
  const thick = Math.max(1, Math.round(((fx.lineWidth ?? 6) * (1 - progress * 0.5)) / 3));

  ctx.save();
  ctx.translate(Math.round(fx.x), Math.round(fx.y));
  ctx.globalAlpha = alpha;
  pxCircleOutline(ctx, 0, 0, currentRadius, 3, fx.color, thick);
  pxCircleOutline(ctx, 0, 0, Math.max(4, currentRadius * 0.78), 2, '#ffffff', 1, 16);
  ctx.restore();
}

/**
 * Render Detailed Player Character with Walk Cycle, Dodge Roll Somersault, Recoil, Muzzle Flash & Slash Stances
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  skin: CharacterSkin,
  facing: 'left' | 'right',
  walkCycle: number,
  isSlashing: boolean,
  slashProgress: number,
  aimAngle: number,
  isDashing: boolean,
  activeWeapon: WeaponType,
  isReloading: boolean,
  heroName?: string,
  dashProgress: number = 0,
  shootRecoil: number = 0,
  isMoving: boolean = false,
  dashDir: { x: number; y: number } = { x: 1, y: 0 },
  damageReductionTimer: number = 0
) {
  ctx.save();
  ctx.translate(x, y);

  // Active Iron-Skin Potion Shield Aura (-30% Damage for 10s)
  if (damageReductionTimer > 0) {
    ctx.save();
    const pulse = 0.6 + Math.sin(Date.now() / 130) * 0.2;
    ctx.globalAlpha = pulse * 0.22;
    pxCircleFill(ctx, 0, 1, 22, 2, '#10b981');
    ctx.globalAlpha = pulse;
    pxCircleOutline(ctx, 0, 1, 24, 2, '#34d399', 1, 12);

    const orbitT = Date.now() / 360;
    for (let i = 0; i < 3; i++) {
      const a = orbitT + (Math.PI * 2 * i) / 3;
      pxRect(ctx, Math.cos(a) * 24 - 2, Math.sin(a) * 24 - 2, 4, 4, '#a7f3d0', 2);
    }
    ctx.restore();
  }

  // Dodge Roll Pixel Afterimage & Ground Dust Skid!
  if (isDashing) {
    ctx.save();
    for (let g = 1; g <= 2; g++) {
      ctx.globalAlpha = 0.28 / g;
      pxEllipseFill(
        ctx,
        -dashDir.x * g * 13,
        -dashDir.y * g * 13,
        13 - g * 2,
        10 - g * 2,
        2,
        skin.colors.aura || skin.colors.eyes
      );
    }
    ctx.globalAlpha = 0.85;
    const spinStart = dashProgress * Math.PI * 4;
    pxRingArc(ctx, 0, 2, 20, spinStart, spinStart + Math.PI * 1.15, 2, skin.colors.trim, 2);
    ctx.restore();
  }

  // Pixel Aura Ring if skin has aura
  if (skin.colors.aura && !isDashing) {
    ctx.save();
    ctx.globalAlpha = 0.55 + Math.sin(Date.now() / 160) * 0.25;
    pxCircleOutline(ctx, 0, 3, 21, 2, skin.colors.aura, 1, 10);
    ctx.restore();
  }

  const flip = facing === 'left' ? -1 : 1;

  // Pixelated Shadow under character (elongated during roll)
  ctx.save();
  ctx.globalAlpha = 0.56;
  pxEllipseFill(ctx, 0, 17, isDashing ? 18 : 15, isDashing ? 5 : 6, 2, '#000000');
  ctx.restore();

  ctx.save();
  ctx.scale(flip, 1);

  if (isDashing) {
    // DODGE ROLL SOMERSAULT ANIMATION (360-degree tucked spin!)
    const rollAngle = dashProgress * Math.PI * 2;
    const tuckBounce = -Math.sin(dashProgress * Math.PI) * 5;
    ctx.translate(0, tuckBounce);
    ctx.rotate(rollAngle);
    ctx.scale(1.06, 0.84);

    // Tucked rolling silhouette (cape wrapped around knight ball)
    ctx.fillStyle = '#090b12';
    ctx.fillRect(-13, -13, 26, 26);
    ctx.fillStyle = skin.colors.cloak;
    ctx.fillRect(-11, -11, 22, 22);
    ctx.fillStyle = skin.colors.body;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = skin.colors.trim;
    ctx.fillRect(-12, -3, 24, 5);
    ctx.fillRect(-3, -12, 5, 24);
    ctx.fillStyle = skin.colors.eyes;
    ctx.shadowColor = skin.colors.eyes;
    ctx.shadowBlur = 8;
    ctx.fillRect(3, -5, 4, 4);
    ctx.shadowBlur = 0;

    ctx.restore(); // restore flip + roll transform

    // Keep hero nameplate anchored right above character during roll
    if (heroName) {
      ctx.save();
      ctx.font = 'bold 9px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(2, 6, 23, 0.75)';
      const textW = Math.min(130, ctx.measureText(heroName).width + 10);
      ctx.fillRect(-textW / 2, -32, textW, 13);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(heroName, 0, -22);
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // Walking stride, idle breathing & shoot recoil kick
  const idleBreathe = Math.sin(Date.now() / 280) * 0.9;
  const strideBounce = isMoving ? Math.abs(Math.sin(walkCycle)) * -3.0 : 0;
  const bounce = strideBounce + idleBreathe;
  const recoilLean = shootRecoil > 0 ? -shootRecoil * 0.14 : isSlashing ? 0.12 : isMoving ? 0.06 : 0;
  ctx.rotate(recoilLean);

  // Skin-specific ambient flair (embers, soul wisps, golden sparkles)
  if (skin.id === 'crypt_god') {
    const tOrbit = Date.now() / 420;
    for (let i = 0; i < 3; i++) {
      const wa = tOrbit + (Math.PI * 2 * i) / 3;
      const wx = Math.cos(wa) * 20;
      const wy = Math.sin(wa) * 11 - 4;
      ctx.fillStyle = '#22d3ee';
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 7;
      ctx.fillRect(wx - 1.5, wy - 1.5, 3, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(wx - 0.5, wy - 0.5, 1.2, 1.2);
    }
    ctx.shadowBlur = 0;
  } else if (skin.id === 'crimson_knight') {
    const sparkT = (Date.now() / 180) % 10;
    ctx.fillStyle = 'rgba(248, 113, 113, 0.75)';
    ctx.fillRect(-14 + sparkT * 0.4, -10 - sparkT * 1.4, 2, 2);
    ctx.fillRect(11 - sparkT * 0.3, -6 - sparkT * 1.1, 2, 2);
  } else if (skin.id === 'academy_ace') {
    const sparkT = (Date.now() / 220) % 10;
    ctx.fillStyle = 'rgba(45, 212, 191, 0.75)';
    ctx.fillRect(-13 + sparkT * 0.35, -8 - sparkT * 1.2, 2, 2);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.75)';
    ctx.fillRect(11 - sparkT * 0.25, -11 - sparkT * 0.9, 1.8, 1.8);
  }

  // Character Sprite with High Pixel Density (p = 1.9 for fine expressive detail)
  const p = 1.9;
  const startX = -14;
  const startY = -21 + bounce;
  const scarfWave = Math.sin(Date.now() / 110 + walkCycle * 0.8) * (isMoving ? 3.8 : 2.0);
  const wingFlap = Math.sin(Date.now() / 190 + walkCycle) * (isMoving ? 2.4 : 1.1);

  // 1. BACK GEAR / CLOAKS / WINGS (Distinct Silhouette per Skin!)
  if (skin.id === 'celestial_slayer') {
    // Radiant Golden Angelic Wings behind shoulders
    ctx.fillStyle = '#b45309';
    ctx.fillRect(startX - 3.6 * p, startY + 2.2 * p - wingFlap * 0.4, 6.2 * p, 6.5 * p);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(startX - 4.6 * p, startY + 1.4 * p - wingFlap * 0.6, 5.5 * p, 2.2 * p);
    ctx.fillRect(startX - 3.8 * p, startY + 3.7 * p - wingFlap * 0.4, 4.8 * p, 2.0 * p);
    ctx.fillRect(startX - 2.6 * p, startY + 5.8 * p - wingFlap * 0.2, 3.8 * p, 2.0 * p);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(startX - 4.2 * p, startY + 1.7 * p - wingFlap * 0.6, 2.8 * p, 1.1 * p);
    ctx.fillRect(startX - 3.3 * p, startY + 4.0 * p - wingFlap * 0.4, 2.3 * p, 0.9 * p);
  } else if (skin.id === 'shadow_stalker') {
    // Split 3-Ribbon Tattered Smoke Cloak
    ctx.fillStyle = '#1e0536';
    ctx.fillRect(startX - 1.4 * p, startY + 5.6 * p + scarfWave * 0.35, 5.6 * p, 8.8 * p);
    ctx.fillStyle = skin.colors.cloak;
    ctx.fillRect(startX - 0.5 * p, startY + 5.2 * p + scarfWave * 0.25, 5.8 * p, 7.2 * p);
    // 3 floating phantom ribbon tails
    ctx.fillRect(startX - 4.8 * p, startY + 6.0 * p + scarfWave, 4.4 * p, 1.8 * p);
    ctx.fillRect(startX - 5.6 * p, startY + 9.2 * p - scarfWave * 0.7, 5.0 * p, 1.7 * p);
    ctx.fillRect(startX - 3.6 * p, startY + 12.0 * p + scarfWave * 0.6, 4.0 * p, 1.6 * p);
    ctx.fillStyle = skin.colors.trim;
    ctx.fillRect(startX - 5.2 * p, startY + 6.3 * p + scarfWave, 1.6 * p, 1.0 * p);
    ctx.fillRect(startX - 5.8 * p, startY + 9.4 * p - scarfWave * 0.7, 1.8 * p, 1.0 * p);
  } else if (skin.id === 'crypt_god') {
    // Starlit Midnight Abyssal Mantle with Spiked Collar & Twinkling Star Pixels
    ctx.fillStyle = '#040914';
    ctx.fillRect(startX - 2.2 * p, startY + 5.2 * p + scarfWave * 0.3, 6.8 * p, 9.8 * p);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(startX - 1.2 * p, startY + 5.6 * p + scarfWave * 0.25, 6.2 * p, 8.8 * p);
    // Starry cyan constellation pixels on mantle
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(startX - 0.4 * p, startY + 7.2 * p + scarfWave * 0.2, 1.1 * p, 1.1 * p);
    ctx.fillRect(startX + 1.5 * p, startY + 10.1 * p + scarfWave * 0.2, 1.0 * p, 1.0 * p);
    ctx.fillRect(startX - 0.8 * p, startY + 12.1 * p + scarfWave * 0.2, 1.2 * p, 1.2 * p);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX + 0.2 * p, startY + 13.6 * p + scarfWave * 0.2, 5.8 * p, 1.2 * p);
  } else if (skin.id === 'crimson_knight') {
    // Heavy Fur-Trimmed War Mantle
    ctx.fillStyle = '#450a0a';
    ctx.fillRect(startX - 1.6 * p, startY + 5.6 * p + scarfWave * 0.3, 6.2 * p, 9.2 * p);
    ctx.fillStyle = skin.colors.cloak;
    ctx.fillRect(startX - 0.8 * p, startY + 5.8 * p + scarfWave * 0.25, 5.8 * p, 8.2 * p);
    // Fur collar shoulders
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(startX + 1.6 * p, startY + 4.3 * p, 9.4 * p, 1.5 * p);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(startX + 2.2 * p, startY + 4.7 * p, 8.2 * p, 0.9 * p);
  } else if (skin.id === 'academy_ace') {
    // Open Navy Varsity Jacket Back Hem & Ribbed Collar Trim
    ctx.fillStyle = '#0b1326';
    ctx.fillRect(startX + 1.8 * p, startY + 5.2 * p + scarfWave * 0.12, 3.6 * p, 6.9 * p);
    ctx.fillStyle = '#14213d';
    ctx.fillRect(startX + 2.3 * p, startY + 5.4 * p + scarfWave * 0.1, 3.2 * p, 6.2 * p);
    // Varsity yellow & sky-blue striped bottom ribbing
    ctx.fillStyle = '#fde047';
    ctx.fillRect(startX + 2.2 * p, startY + 11.1 * p + scarfWave * 0.1, 3.2 * p, 0.6 * p);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(startX + 2.2 * p, startY + 11.7 * p + scarfWave * 0.1, 3.2 * p, 0.5 * p);
  } else {
    // Novice: Notched Weathered Traveler Cloak & Fluttering Scarf
    ctx.fillStyle = '#090b12';
    ctx.fillRect(startX - 1.4 * p, startY + 6 * p + scarfWave * 0.4, 5.4 * p, 9.0 * p);
    ctx.fillStyle = skin.colors.cloak;
    ctx.fillRect(startX - 0.5 * p, startY + 5.4 * p + scarfWave * 0.3, 5.6 * p, 8.2 * p);
    ctx.fillStyle = '#475569';
    ctx.fillRect(startX - 3.8 * p, startY + 5.5 * p + scarfWave, 4.2 * p, 2.0 * p);
    // Tattered notched hem
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(startX + 0.3 * p, startY + 13.2 * p, 1.4 * p, 1.2 * p);
    ctx.fillRect(startX + 3.0 * p, startY + 13.2 * p, 1.4 * p, 1.2 * p);
  }

  // 2. BODY / TORSO ARMOR (Unique chest motifs per skin)
  ctx.fillStyle = skin.colors.body;
  const torsoW = skin.id === 'crimson_knight' ? 7.6 * p : 6.8 * p;
  const torsoX = skin.id === 'crimson_knight' ? startX + 4.1 * p : startX + 4.5 * p;
  ctx.fillRect(torsoX, startY + 5.2 * p, torsoW, 7.2 * p);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(torsoX + 0.3 * p, startY + 5.4 * p, 2.5 * p, 5.2 * p);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(torsoX + torsoW - 1.9 * p, startY + 5.4 * p, 1.8 * p, 6.8 * p);

  if (skin.id === 'novice') {
    // Diagonal brown leather adventurer strap + brass buckle
    ctx.fillStyle = '#78350f';
    ctx.fillRect(startX + 4.6 * p, startY + 5.4 * p, 1.6 * p, 2.2 * p);
    ctx.fillRect(startX + 6.0 * p, startY + 6.9 * p, 1.8 * p, 2.0 * p);
    ctx.fillRect(startX + 7.6 * p, startY + 8.3 * p, 2.2 * p, 1.6 * p);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(startX + 6.3 * p, startY + 7.3 * p, 1.1 * p, 1.1 * p);
  } else if (skin.id === 'celestial_slayer') {
    // White & Gold Tabard with Blazing Sun-Cross
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 5.6 * p, startY + 5.5 * p, 4.6 * p, 6.8 * p);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(startX + 7.4 * p, startY + 6.0 * p, 1.2 * p, 4.6 * p);
    ctx.fillRect(startX + 6.1 * p, startY + 7.4 * p, 3.8 * p, 1.1 * p);
  } else if (skin.id === 'crypt_god') {
    // Bone Ribcage Plate Etching + Cyan Soul Core
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(startX + 5.4 * p, startY + 6.2 * p, 4.8 * p, 0.9 * p);
    ctx.fillRect(startX + 5.7 * p, startY + 7.7 * p, 4.2 * p, 0.9 * p);
    ctx.fillStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 9;
    ctx.fillRect(startX + 7.1 * p, startY + 6.7 * p, 1.7 * p, 2.2 * p);
    ctx.shadowBlur = 0;
  } else if (skin.id === 'academy_ace') {
    // Bright Teal T-Shirt with Yellow-White Print & White Chest Badge + Open Navy Varsity Jacket
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(startX + 5.6 * p, startY + 5.4 * p, 4.4 * p, 6.2 * p);
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(startX + 8.6 * p, startY + 5.4 * p, 1.5 * p, 6.2 * p);
    // Yellow & white lettering accents on teal tee
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(startX + 6.4 * p, startY + 8.8 * p, 1.8 * p, 0.8 * p);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 6.7 * p, startY + 9.8 * p, 2.1 * p, 0.8 * p);
    // Small white rectangular chest badge on teal shirt
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 7.7 * p, startY + 6.8 * p, 1.8 * p, 1.5 * p);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(startX + 7.7 * p, startY + 8.1 * p, 1.8 * p, 0.3 * p);

    // Open Dark Navy Varsity Jacket Front Flaps
    ctx.fillStyle = '#14213d';
    ctx.fillRect(startX + 4.0 * p, startY + 5.2 * p, 2.2 * p, 7.0 * p);
    ctx.fillRect(startX + 9.5 * p, startY + 5.2 * p, 2.1 * p, 7.0 * p);
    ctx.fillStyle = '#1e315c';
    ctx.fillRect(startX + 5.7 * p, startY + 5.4 * p, 0.5 * p, 6.5 * p);
    ctx.fillRect(startX + 9.5 * p, startY + 5.4 * p, 0.5 * p, 6.5 * p);
    // Metallic Silver Snap Buttons
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(startX + 5.6 * p, startY + 6.5 * p, 0.7 * p, 0.7 * p);
    ctx.fillRect(startX + 5.6 * p, startY + 8.9 * p, 0.7 * p, 0.7 * p);
    ctx.fillRect(startX + 9.6 * p, startY + 6.5 * p, 0.7 * p, 0.7 * p);
    ctx.fillRect(startX + 9.6 * p, startY + 8.9 * p, 0.7 * p, 0.7 * p);
    // Colorful Circular Chest Emblem on Navy Jacket
    ctx.fillStyle = '#fde047';
    ctx.fillRect(startX + 9.8 * p, startY + 5.6 * p, 1.1 * p, 0.5 * p);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX + 10.4 * p, startY + 6.0 * p, 0.6 * p, 0.6 * p);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(startX + 9.8 * p, startY + 6.3 * p, 0.7 * p, 0.5 * p);
  } else {
    // Glowing Core Rune Emblem on chestplate (Crimson Knight / Shadow Stalker)
    ctx.fillStyle = skin.colors.eyes;
    ctx.shadowColor = skin.colors.eyes;
    ctx.shadowBlur = shootRecoil > 0 ? 12 : 7;
    ctx.fillRect(startX + 7.2 * p, startY + 7 * p, 2.2 * p, 2.2 * p);
    ctx.shadowBlur = 0;
  }

  // 3. LAYERED SHOULDER PAULDRONS
  const pauldronShift = isSlashing ? 1.5 : isMoving ? Math.sin(walkCycle) * 0.9 : 0;
  if (skin.id === 'crimson_knight') {
    // Heavy Spiked Berserker Pauldrons
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(startX + 2.6 * p, startY + 3.9 * p - pauldronShift, 3.8 * p, 3.6 * p);
    ctx.fillRect(startX + 9.4 * p, startY + 4.3 * p + pauldronShift, 2.9 * p, 3.0 * p);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(startX + 3.1 * p, startY + 2.5 * p - pauldronShift, 1.1 * p, 1.6 * p);
    ctx.fillRect(startX + 10.6 * p, startY + 2.9 * p + pauldronShift, 1.0 * p, 1.5 * p);
  } else if (skin.id === 'crypt_god') {
    // Jagged Ice/Bone Shoulder Spikes
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(startX + 2.8 * p, startY + 4.0 * p - pauldronShift, 3.5 * p, 3.2 * p);
    ctx.fillRect(startX + 9.5 * p, startY + 4.4 * p + pauldronShift, 2.7 * p, 2.7 * p);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(startX + 2.3 * p, startY + 2.7 * p - pauldronShift, 1.3 * p, 1.6 * p);
    ctx.fillRect(startX + 10.8 * p, startY + 3.1 * p + pauldronShift, 1.2 * p, 1.5 * p);
  } else if (skin.id === 'academy_ace') {
    // Navy Varsity Jacket Sleeves + Yellow & Light-Blue Striped Collar Trim
    ctx.fillStyle = '#14213d';
    ctx.fillRect(startX + 3.0 * p, startY + 4.5 * p - pauldronShift, 2.8 * p, 3.8 * p);
    ctx.fillRect(startX + 9.7 * p, startY + 4.8 * p + pauldronShift, 2.4 * p, 3.4 * p);
    ctx.fillStyle = '#1e315c';
    ctx.fillRect(startX + 3.3 * p, startY + 4.7 * p - pauldronShift, 1.1 * p, 2.4 * p);
    // Yellow & Light-Blue Striped Varsity Collar
    ctx.fillStyle = '#14213d';
    ctx.fillRect(startX + 4.5 * p, startY + 4.4 * p, 6.8 * p, 1.2 * p);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(startX + 4.8 * p, startY + 4.6 * p, 6.2 * p, 0.45 * p);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(startX + 4.9 * p, startY + 5.0 * p, 6.0 * p, 0.45 * p);
  } else {
    ctx.fillStyle = skin.colors.trim;
    ctx.fillRect(startX + 3.2 * p, startY + 4.2 * p - pauldronShift, 3.2 * p, 3.2 * p);
    ctx.fillRect(startX + 9.5 * p, startY + 4.6 * p + pauldronShift, 2.4 * p, 2.5 * p);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 3.6 * p, startY + 4.5 * p - pauldronShift, 1.3 * p, 1.1 * p);
  }

  // Armor Belt, Potion Pouch & Buckle
  if (skin.id === 'academy_ace') {
    // Clean Dark Slate Trousers Waistband + Silver Buckle
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(startX + 4.4 * p, startY + 11.4 * p, 7.0 * p, 1.4 * p);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(startX + 7.2 * p, startY + 11.6 * p, 1.4 * p, 0.9 * p);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(startX + 4.5 * p, startY + 9.6 * p, 6.8 * p, 1.8 * p);
    ctx.fillStyle = skin.id === 'shadow_stalker' ? '#c084fc' : '#fbbf24';
    ctx.fillRect(startX + 7.2 * p, startY + 9.8 * p, 2 * p, 1.4 * p);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(startX + 4.6 * p, startY + 9.8 * p, 1.6 * p, 2.1 * p);
  }

  // 4. DISTINCT HEADGEAR, MASKS & EYES PER SKIN
  const aimLookX = Math.cos(aimAngle) * flip * 0.8;
  const aimLookY = Math.sin(aimAngle) * 0.7;
  const eyeH = shootRecoil > 0 || isSlashing ? 1.0 * p : 1.5 * p;

  if (skin.id === 'crimson_knight') {
    // Horned Steel & Crimson Greathelm with Vertical T-Visor
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(startX + 3.6 * p, startY + 0.1 * p, 8.6 * p, 5.4 * p);
    ctx.fillRect(startX + 4.6 * p, startY - 0.9 * p, 6.6 * p, 1.4 * p);
    // Sweeping Curved Silver-Gold Horns!
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(startX + 2.0 * p, startY - 0.6 * p, 2.0 * p, 1.8 * p);
    ctx.fillRect(startX + 1.2 * p, startY - 2.3 * p, 1.6 * p, 2.0 * p);
    ctx.fillRect(startX + 11.4 * p, startY - 0.5 * p, 1.9 * p, 1.7 * p);
    ctx.fillRect(startX + 12.1 * p, startY - 2.2 * p, 1.5 * p, 1.9 * p);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(startX + 4.2 * p, startY + 4.4 * p, 7.6 * p, 1.1 * p);
    // Dark Visor T-Slit + Fierce Glowing Red Eyes
    ctx.fillStyle = '#05070c';
    ctx.fillRect(startX + 5.8 * p, startY + 1.6 * p, 5.8 * p, 2.2 * p);
    ctx.fillRect(startX + 8.0 * p, startY + 2.8 * p, 1.6 * p, 2.2 * p);
    ctx.fillStyle = shootRecoil > 0 ? '#fef08a' : skin.colors.eyes;
    ctx.shadowColor = skin.colors.eyes;
    ctx.shadowBlur = 9;
    ctx.fillRect(startX + 6.4 * p + aimLookX, startY + 2.2 * p + aimLookY, 2.0 * p, 1.1 * p);
    ctx.fillRect(startX + 9.4 * p + aimLookX, startY + 2.2 * p + aimLookY, 2.0 * p, 1.1 * p);
    ctx.shadowBlur = 0;
  } else if (skin.id === 'shadow_stalker') {
    // Twin-Pointed Wraith Hood + High Shadow Collar + 3-Eyed Phantom Mask
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(startX + 3.4 * p, startY + 0.3 * p, 8.6 * p, 5.4 * p);
    ctx.fillStyle = '#581c87';
    ctx.fillRect(startX + 3.2 * p, startY - 1.5 * p, 2.4 * p, 2.2 * p); // left cowl horn
    ctx.fillRect(startX + 9.1 * p, startY - 1.3 * p, 2.3 * p, 2.0 * p); // right cowl horn
    // High upturned collar around jaw
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(startX + 4.0 * p, startY + 4.0 * p, 7.8 * p, 1.8 * p);
    ctx.fillStyle = '#05070c';
    ctx.fillRect(startX + 5.8 * p, startY + 1.5 * p, 5.6 * p, 2.8 * p);
    // 3 Glowing Magenta Phantom Eyes
    ctx.fillStyle = shootRecoil > 0 ? '#fef08a' : skin.colors.eyes;
    ctx.shadowColor = skin.colors.eyes;
    ctx.shadowBlur = 10;
    ctx.fillRect(startX + 6.5 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.7 * p, 1.2 * p);
    ctx.fillRect(startX + 9.5 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.7 * p, 1.2 * p);
    ctx.fillRect(startX + 8.1 * p + aimLookX, startY + 1.6 * p + aimLookY, 1.4 * p, 1.1 * p);
    ctx.shadowBlur = 0;
  } else if (skin.id === 'celestial_slayer') {
    // Floating Golden Sun Halo + Crowned Crusader Helm + White Plume
    const haloBob = Math.sin(Date.now() / 240) * 0.8;
    ctx.fillStyle = '#fde047';
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 10;
    ctx.fillRect(startX + 4.0 * p, startY - 3.6 * p + haloBob, 7.6 * p, 1.1 * p);
    ctx.fillRect(startX + 3.2 * p, startY - 2.7 * p + haloBob, 1.3 * p, 0.9 * p);
    ctx.fillRect(startX + 11.1 * p, startY - 2.7 * p + haloBob, 1.3 * p, 0.9 * p);
    ctx.shadowBlur = 0;
    // White crest plume
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 5.0 * p, startY - 1.8 * p, 4.4 * p, 1.8 * p);
    // Gold & Bronze Helm
    ctx.fillStyle = '#b45309';
    ctx.fillRect(startX + 3.6 * p, startY + 0.1 * p, 8.4 * p, 5.5 * p);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(startX + 3.8 * p, startY + 0.0 * p, 8.0 * p, 1.3 * p);
    ctx.fillRect(startX + 4.2 * p, startY + 4.5 * p, 7.2 * p, 1.2 * p);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(startX + 6.0 * p, startY + 1.8 * p, 5.4 * p, 2.8 * p);
    // Radiant Sun-Gold Eyes
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 9;
    ctx.fillRect(startX + 6.9 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.8 * p, eyeH);
    ctx.fillRect(startX + 9.6 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.8 * p, eyeH);
    ctx.shadowBlur = 0;
  } else if (skin.id === 'crypt_god') {
    // Floating 3-Pronged Abyssal Crown + Bone Skull-Mask Cowl
    const crownBob = Math.sin(Date.now() / 220) * 1.1;
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.fillRect(startX + 4.2 * p, startY - 2.4 * p + crownBob, 7.2 * p, 1.1 * p);
    ctx.fillRect(startX + 4.2 * p, startY - 4.1 * p + crownBob, 1.4 * p, 1.8 * p);
    ctx.fillRect(startX + 7.1 * p, startY - 4.7 * p + crownBob, 1.5 * p, 2.4 * p);
    ctx.fillRect(startX + 10.0 * p, startY - 4.1 * p + crownBob, 1.4 * p, 1.8 * p);
    ctx.shadowBlur = 0;
    // Obsidian Hood + Pale Skull Visage
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(startX + 3.4 * p, startY + 0.1 * p, 8.6 * p, 5.5 * p);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(startX + 5.7 * p, startY + 1.4 * p, 5.8 * p, 3.8 * p);
    // Skull teeth notches along jaw
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(startX + 6.3 * p, startY + 4.4 * p, 0.9 * p, 0.9 * p);
    ctx.fillRect(startX + 8.0 * p, startY + 4.4 * p, 0.9 * p, 0.9 * p);
    ctx.fillRect(startX + 9.7 * p, startY + 4.4 * p, 0.9 * p, 0.9 * p);
    // Eye sockets & blazing cyan irises
    ctx.fillRect(startX + 6.4 * p, startY + 2.2 * p, 2.1 * p, 1.8 * p);
    ctx.fillRect(startX + 9.2 * p, startY + 2.2 * p, 2.1 * p, 1.8 * p);
    ctx.fillStyle = '#22d3ee';
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 10;
    ctx.fillRect(startX + 6.9 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.3 * p, 1.2 * p);
    ctx.fillRect(startX + 9.7 * p + aimLookX, startY + 2.6 * p + aimLookY, 1.3 * p, 1.2 * p);
    ctx.shadowBlur = 0;
  } else if (skin.id === 'academy_ace') {
    // Voluminous Tousled Curly Dark Hair + Warm Tan Face + Lip Beauty Mark
    // Neck (warm tan)
    ctx.fillStyle = '#c18d69';
    ctx.fillRect(startX + 6.5 * p, startY + 4.3 * p, 2.6 * p, 1.2 * p);
    // Shaggy Back Hair Flowing behind Ears & Neck
    ctx.fillStyle = '#171311';
    ctx.fillRect(startX + 2.4 * p, startY + 0.5 * p, 2.8 * p, 4.7 * p);
    ctx.fillRect(startX + 1.9 * p, startY + 1.8 * p, 1.4 * p, 2.8 * p);
    ctx.fillStyle = '#29211d';
    ctx.fillRect(startX + 2.8 * p, startY + 1.0 * p, 1.6 * p, 2.6 * p);

    // Warm Tan Face
    ctx.fillStyle = '#d4a37f';
    ctx.fillRect(startX + 4.6 * p, startY + 0.8 * p, 6.9 * p, 4.1 * p);
    ctx.fillStyle = '#be8964';
    ctx.fillRect(startX + 4.6 * p, startY + 4.1 * p, 6.5 * p, 0.8 * p);
    ctx.fillStyle = '#e3b593';
    ctx.fillRect(startX + 7.6 * p, startY + 2.3 * p, 1.3 * p, 1.1 * p);

    // Dark Expressive Eyes + Subtle Eyebrows
    ctx.fillStyle = '#181412';
    ctx.fillRect(startX + 6.4 * p, startY + 1.9 * p, 1.7 * p, 0.5 * p);
    ctx.fillRect(startX + 9.2 * p, startY + 1.9 * p, 1.7 * p, 0.5 * p);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 6.5 * p + aimLookX * 0.6, startY + 2.4 * p + aimLookY * 0.5, 1.5 * p, 1.0 * p);
    ctx.fillRect(startX + 9.3 * p + aimLookX * 0.6, startY + 2.4 * p + aimLookY * 0.5, 1.5 * p, 1.0 * p);
    ctx.fillStyle = '#161210';
    ctx.fillRect(startX + 6.9 * p + aimLookX, startY + 2.4 * p + aimLookY, 1.0 * p, 1.0 * p);
    ctx.fillRect(startX + 9.7 * p + aimLookX, startY + 2.4 * p + aimLookY, 1.0 * p, 1.0 * p);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(startX + 7.0 * p + aimLookX, startY + 2.4 * p + aimLookY, 0.45 * p, 0.45 * p);
    ctx.fillRect(startX + 9.8 * p + aimLookX, startY + 2.4 * p + aimLookY, 0.45 * p, 0.45 * p);

    // Natural Lips & Signature Tiny Mole above upper-left lip
    ctx.fillStyle = '#9f5a55';
    ctx.fillRect(startX + 7.5 * p, startY + 3.9 * p, 2.1 * p, 0.65 * p);
    ctx.fillStyle = '#3b2217';
    ctx.fillRect(startX + 7.0 * p, startY + 3.4 * p, 0.6 * p, 0.55 * p);

    // Voluminous Messy Curly Dark Hair Crown & Shaggy Bangs
    ctx.fillStyle = '#181412';
    ctx.fillRect(startX + 3.2 * p, startY - 1.3 * p, 8.8 * p, 2.5 * p);
    ctx.fillRect(startX + 4.2 * p, startY - 2.0 * p, 6.8 * p, 1.2 * p);
    // Tousled curls & uneven bangs framing forehead and sideburn
    ctx.fillStyle = '#29211d';
    ctx.fillRect(startX + 3.8 * p, startY - 1.6 * p, 2.2 * p, 1.8 * p);
    ctx.fillRect(startX + 6.4 * p, startY - 1.8 * p, 2.8 * p, 1.9 * p);
    ctx.fillRect(startX + 9.5 * p, startY - 1.2 * p, 2.4 * p, 1.9 * p);
    // Shaggy front bangs hanging onto forehead
    ctx.fillStyle = '#181412';
    ctx.fillRect(startX + 4.3 * p, startY + 0.6 * p, 1.5 * p, 2.7 * p);
    ctx.fillRect(startX + 5.7 * p, startY + 0.4 * p, 1.6 * p, 1.5 * p);
    ctx.fillRect(startX + 7.7 * p, startY + 0.5 * p, 1.7 * p, 1.4 * p);
    ctx.fillRect(startX + 9.8 * p, startY + 0.4 * p, 1.6 * p, 1.7 * p);
    // Curly crown highlights catching light
    ctx.fillStyle = '#3f342d';
    ctx.fillRect(startX + 4.8 * p, startY - 1.7 * p, 1.4 * p, 0.8 * p);
    ctx.fillRect(startX + 7.1 * p, startY - 1.5 * p, 1.6 * p, 0.8 * p);
    ctx.fillRect(startX + 9.2 * p, startY - 0.8 * p, 1.2 * p, 0.7 * p);
  } else {
    // Novice: Tattered Traveler Hood + Forehead Adventure Goggles
    ctx.fillStyle = skin.colors.cloak;
    ctx.fillRect(startX + 3.5 * p, startY + 0.2 * p, 8.6 * p, 5.5 * p);
    ctx.fillRect(startX + 4.5 * p, startY - 0.8 * p, 6.4 * p, 1.5 * p);
    // Trailing pointed hood tip at back
    ctx.fillRect(startX + 1.8 * p, startY + 0.7 * p, 2.2 * p, 2.0 * p);
    // Forehead Brass Explorer Goggles
    ctx.fillStyle = '#78350f';
    ctx.fillRect(startX + 4.2 * p, startY + 0.4 * p, 7.5 * p, 1.1 * p);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(startX + 6.9 * p, startY + 0.2 * p, 1.8 * p, 1.4 * p);
    ctx.fillRect(startX + 9.5 * p, startY + 0.2 * p, 1.8 * p, 1.4 * p);
    // Face shadow inside cowl
    ctx.fillStyle = '#05070c';
    ctx.fillRect(startX + 6 * p, startY + 1.8 * p, 5.4 * p, 3.4 * p);
    ctx.fillStyle = shootRecoil > 0 ? '#fef08a' : skin.colors.eyes;
    ctx.shadowColor = skin.colors.eyes;
    ctx.shadowBlur = 9;
    ctx.fillRect(startX + 6.9 * p + aimLookX, startY + 2.8 * p + aimLookY, 1.9 * p, eyeH);
    ctx.fillRect(startX + 9.6 * p + aimLookX, startY + 2.8 * p + aimLookY, 1.9 * p, eyeH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(startX + 7.1 * p + aimLookX, startY + 2.8 * p + aimLookY, 0.8 * p, 0.7 * p);
    ctx.fillRect(startX + 9.8 * p + aimLookX, startY + 2.8 * p + aimLookY, 0.8 * p, 0.7 * p);
    ctx.shadowBlur = 0;
  }

  // Boots / Greaves with 4-Phase Stride & Knee Lift Animation
  const legLiftA = isMoving ? Math.max(0, Math.sin(walkCycle)) * 4.5 : 0;
  const legLiftB = isMoving ? Math.max(0, -Math.sin(walkCycle)) * 4.5 : 0;
  const legSwingA = isMoving ? Math.cos(walkCycle) * 3.0 : 0;
  const legSwingB = isMoving ? -Math.cos(walkCycle) * 3.0 : 0;

  ctx.fillStyle = skin.id === 'academy_ace' ? '#14213d' : '#0f172a';
  ctx.fillRect(startX + 4.4 * p + legSwingA, startY + 12.2 * p - legLiftA, 2.7 * p, 3.6 * p);
  ctx.fillRect(startX + 8.3 * p + legSwingB, startY + 12.2 * p - legLiftB, 2.7 * p, 3.6 * p);
  if (skin.id === 'academy_ace') {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(startX + 4.6 * p + legSwingA, startY + 14.9 * p - legLiftA, 2.8 * p, 0.9 * p);
    ctx.fillRect(startX + 8.5 * p + legSwingB, startY + 14.9 * p - legLiftB, 2.8 * p, 0.9 * p);
    ctx.fillStyle = '#14b8a6';
    ctx.fillRect(startX + 5.0 * p + legSwingA, startY + 13.8 * p - legLiftA, 1.2 * p, 0.7 * p);
    ctx.fillRect(startX + 8.9 * p + legSwingB, startY + 13.8 * p - legLiftB, 1.2 * p, 0.7 * p);
  } else {
    ctx.fillStyle = skin.colors.trim;
    ctx.fillRect(startX + 4.6 * p + legSwingA, startY + 14.8 * p - legLiftA, 2.7 * p, 1 * p);
    ctx.fillRect(startX + 8.5 * p + legSwingB, startY + 14.8 * p - legLiftB, 2.7 * p, 1 * p);
  }

  ctx.restore(); // restore flip + tilt (now back at player origin (x, y)!)

  // Hero Nameplate anchored cleanly above character
  if (heroName) {
    ctx.save();
    ctx.font = 'bold 9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    const textW = Math.min(130, ctx.measureText(heroName).width + 10);
    ctx.fillRect(-textW / 2, -39, textW, 13);
    ctx.fillStyle = '#fef08a';
    ctx.fillText(heroName, 0, -29);
    ctx.restore();
  }

  // Draw Skin-Unique Sword / Scythe or Gun in Hand (anchored at player origin (0, 0)!)
  ctx.save();

  if (isSlashing) {
    const swingStart = aimAngle - Math.PI * 0.44;
    const currentAngle = swingStart + (Math.PI * 0.88) * slashProgress;

    ctx.save();
    ctx.rotate(currentAngle);
    drawSkinMeleeBlade(ctx, skin, 1.08);
    ctx.restore();

    ctx.save();
    pxSlashArc(ctx, 0, 0, 53, swingStart, currentAngle, 2.5, skin.swordColor, '#ffffff');
    ctx.restore();
  } else if (activeWeapon === 'sword') {
    ctx.save();
    const idleSwordBob = isMoving ? Math.sin(walkCycle) * 0.08 : Math.sin(Date.now() / 320) * 0.04;
    ctx.rotate(aimAngle + idleSwordBob);
    ctx.translate(4, 2);
    drawSkinMeleeBlade(ctx, skin, 0.94);
    ctx.restore();
  } else {
    // Sheathed unique blade/scythe on back
    ctx.save();
    const idleAngle = facing === 'right' ? Math.PI * 0.28 : -Math.PI * 0.28;
    ctx.rotate(idleAngle);
    ctx.translate(facing === 'right' ? 6 : -14, 2);
    ctx.scale(0.68, 0.68);
    drawSkinMeleeBlade(ctx, skin, 0.9);
    ctx.restore();
  }

  if (!isSlashing && activeWeapon !== 'sword') {
    ctx.save();
    ctx.rotate(aimAngle);
    drawGunSprite(ctx, activeWeapon, isReloading, shootRecoil);
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * Draw Distinct Melee Blade or Scythe matching each Skin's Identity
 */
function drawSkinMeleeBlade(
  ctx: CanvasRenderingContext2D,
  skin: CharacterSkin,
  scaleMult: number = 1
) {
  ctx.save();
  ctx.scale(scaleMult, scaleMult);
  ctx.shadowColor = skin.swordColor;
  ctx.shadowBlur = 13;

  if (skin.id === 'crypt_god') {
    // Guadaña de la Muerte: Pixel-Art Obsidian Reaper Shaft + Stepped Cyan Crescent Scythe Blade
    pxRect(ctx, 0, -2, 38, 5, '#090d16', 1);
    pxRect(ctx, 1, -1, 35, 3, '#334155', 1);
    pxRect(ctx, 30, -4, 6, 8, '#e2e8f0', 1);
    pxRect(ctx, 32, -2, 2, 2, '#090d16', 1);
    pxPolygonFill(
      ctx,
      [
        { x: 32, y: -3 },
        { x: 44, y: -12 },
        { x: 35, y: -22 },
        { x: 29, y: -3 },
      ],
      2,
      '#0284c7'
    );
    pxPolygonFill(
      ctx,
      [
        { x: 34, y: -4 },
        { x: 42, y: -12 },
        { x: 35, y: -20 },
        { x: 31, y: -4 },
      ],
      2,
      '#22d3ee'
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(36, -16, 3, 7);
  } else if (skin.id === 'shadow_stalker') {
    // Filo del Vacío: Stepped Pixel Void Katana / Scimitar
    ctx.fillStyle = '#090d16';
    ctx.fillRect(2, -2, 6, 4);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(7, -5, 3, 10);
    pxPolygonFill(
      ctx,
      [
        { x: 9, y: -3 },
        { x: 26, y: -5 },
        { x: 42, y: -1 },
        { x: 26, y: 2 },
        { x: 9, y: 3 },
      ],
      2,
      '#581c87'
    );
    pxPolygonFill(
      ctx,
      [
        { x: 10, y: -2 },
        { x: 26, y: -4 },
        { x: 40, y: -1 },
        { x: 26, y: 1 },
        { x: 10, y: 1 },
      ],
      2,
      '#e879f9'
    );
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(14, -2, 18, 2);
  } else if (skin.id === 'crimson_knight') {
    // Mandoble Sangriento: Heavy Pixel Serrated Greatsword
    ctx.fillStyle = '#090d16';
    ctx.fillRect(8, -6, 34, 12);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(9, -4, 30, 8);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(13, -6, 3, 2);
    ctx.fillRect(20, -6, 3, 2);
    ctx.fillRect(27, -6, 3, 2);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(39, -3, 4, 6);
    ctx.fillRect(43, -1.5, 3, 3);
    ctx.fillStyle = '#fecaca';
    ctx.fillRect(12, -1, 24, 2);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(7, -10, 4, 20);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(8, -2, 3, 4);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(2, -2, 6, 4);
    ctx.fillStyle = '#f87171';
    ctx.fillRect(-1, -3, 4, 6);
  } else if (skin.id === 'celestial_slayer') {
    // Excalibur Divina: Radiant Pixel Broadsword
    ctx.fillStyle = '#090d16';
    ctx.fillRect(9, -5, 33, 10);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(10, -4, 30, 8);
    ctx.fillRect(40, -3, 4, 6);
    ctx.fillRect(44, -1.5, 2, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(12, -1.5, 28, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(7, -9, 4, 18);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(5, -11, 3, 4);
    ctx.fillRect(5, 7, 3, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, -1.5, 2.5, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, -2, 6, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-1, -2.5, 4, 5);
  } else if (skin.id === 'academy_ace') {
    // Filo Turquesa: Sleek Pixel Teal Edge
    ctx.fillStyle = '#090d16';
    ctx.fillRect(9, -4, 34, 8);
    ctx.fillStyle = '#0d9488';
    ctx.fillRect(10, -3, 30, 6);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(10, -3, 30, 3);
    ctx.fillRect(40, -2, 4, 4);
    ctx.fillRect(44, -1, 2, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, -1.5, 25, 1.5);
    ctx.fillStyle = '#14213d';
    ctx.fillRect(7, -8, 4, 16);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(7.5, -7.5, 1.5, 15);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(9, -7.5, 1.5, 15);
    ctx.fillStyle = '#14213d';
    ctx.fillRect(2, -2, 5, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, -2.5, 3, 5);
  } else {
    // Novice: Notched Pixel Steel Broadsword
    ctx.fillStyle = '#090d16';
    ctx.fillRect(9, -4, 31, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(10, -3, 28, 6);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(17, -3, 3, 2);
    ctx.fillRect(28, 1, 3, 2);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(23, -3, 2, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(38, -2, 3, 4);
    ctx.fillRect(41, -1, 2, 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(12, -1, 24, 2);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(8, -7, 4, 14);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(2, -2, 6, 4);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(0, -2.5, 3, 5);
  }

  ctx.restore();
}

/**
 * Draw Pixel-Art Crescent Energy Wave Projectile emitted by sword swing
 */
export function drawSlashWave(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  color: string,
  progress: number
) {
  void progress;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(angle);
  pxSlashArc(ctx, 0, 0, 22, -Math.PI * 0.38, Math.PI * 0.38, 2.5, color, '#ffffff');
  ctx.restore();
}

/**
 * Draw Pixel-Art Crowd Control (CC) Gravity Vortex / Singularity
 */
export function drawGravityVortex(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, lifeRatio: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  const t = Date.now() / 70;
  pxCircleOutline(ctx, 0, 0, radius * (1 - lifeRatio * 0.18), 3, '#c084fc', 2, 16);

  for (let a = 0; a < 5; a++) {
    const angleOffset = (Math.PI * 2 * a) / 5 + t * 0.45;
    pxRingArc(ctx, 0, 0, radius * 0.68, angleOffset, angleOffset + Math.PI * 0.55, 3, a % 2 === 0 ? '#e879f9' : '#38bdf8', 1);
  }

  pxCircleFill(ctx, 0, 0, 24, 3, '#090514');
  pxCircleOutline(ctx, 0, 0, 14 + Math.round(Math.sin(t * 0.7)) * 3, 2, '#38bdf8', 1);

  ctx.restore();
}

/**
 * Draw Detailed Pixel-Art Gun Sprite angled towards aim with Recoil Kick & Muzzle Flash!
 */
function drawGunSprite(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponType,
  isReloading: boolean,
  shootRecoil: number = 0
) {
  ctx.save();
  const kickX = shootRecoil > 0 ? -shootRecoil * 6.5 : 0;
  ctx.translate(15 + kickX, 4);

  if (isReloading) {
    ctx.rotate(Math.sin(Date.now() / 65) * 0.55);
  }

  if (weapon === 'revolver') {
    // Cañón de Mano: Heavy steel frame, walnut grip, brass trigger & hammer, fluted cylinder, cyan rune rib
    // Dark outline silhouette
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-4, -1, 6, 8);
    ctx.fillRect(-2, -5.5, 18, 6.5);
    // Walnut grip + brass pommel
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-3.5, 0, 4.5, 6);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-2.5, 0.5, 2.5, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-4, 5.2, 5, 1.8);
    // Trigger guard & cocked brass hammer
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(1, 0.5, 4, 2.2);
    ctx.fillRect(-2.5, -5.2, 2.5, 2);
    // Fluted 6-shot cylinder
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, -4.5, 6, 5);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(1, -3.5, 4, 1.3);
    ctx.fillRect(1, -1, 4, 1);
    // Heavy octagonal barrel + ventilated rib + cyan rune
    ctx.fillStyle = '#64748b';
    ctx.fillRect(6, -4.5, 10, 4);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(6.5, -4.2, 9, 1.2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(7.5, -2.5, 6.5, 1.2);
    // Brass front sight
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(14, -5.8, 1.8, 1.5);
  } else if (weapon === 'shotgun') {
    // Trabuco de Hueso: Mahogany stock, bone inlay, twin iron barrels, spiked pump forend & flared bell muzzle
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-8, -1, 9, 7);
    ctx.fillRect(-1, -5.5, 21, 7.5);
    // Carved mahogany stock & bone skull plate
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-7, 0, 7, 5);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-8, 0, 1.6, 5);
    // Receiver & bone side plate
    ctx.fillStyle = '#334155';
    ctx.fillRect(-1, -4.5, 8, 5.5);
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(1, -3.2, 4, 2.5);
    // Twin iron barrels
    ctx.fillStyle = '#475569';
    ctx.fillRect(7, -4.8, 11, 4.5);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(7, -4.5, 11, 1.5);
    // Pump forend grip & bone teeth
    ctx.fillStyle = '#92400e';
    ctx.fillRect(8, -0.5, 7, 2.8);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(9.5, 1.5, 1.5, 1.5);
    ctx.fillRect(12.5, 1.5, 1.5, 1.5);
    // Brass band & flared blunderbuss bell muzzle
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(15.5, -5, 2, 5.2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(17.5, -5.5, 2.5, 6.2);
  } else if (weapon === 'plasma') {
    // Vara Arcana del Vacío: Obsidian void carbine, silver rune prongs, levitating arcane crystal core
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-4, -5, 22, 8);
    // Handle & violet obsidian chassis
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(-3, -3.5, 12, 5.5);
    ctx.fillRect(-3.5, 0, 3.8, 5);
    ctx.fillStyle = '#7e22ce';
    ctx.fillRect(-1, -4, 9, 2);
    // Silver upper & lower containment prongs
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(9, -4.8, 9, 1.8);
    ctx.fillRect(9, 0.2, 9, 1.8);
    // Pulsing levitating crystal orb between prongs
    const pulse = 0.8 + Math.sin(Date.now() / 120) * 0.2;
    pxLightHalo(ctx, 13, -1, 10, 2, '#e879f9', 2, 0.24);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(11, -3, Math.max(2, Math.round(5 * pulse)), 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12, -2, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, -2, 1, 1);
  } else if (weapon === 'launcher') {
    // Lanzabombas de Sangre: Riveted crimson siege mortar with hazard stripes & visible warhead inside bore
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-4, -6.5, 23, 12.5);
    // Main crimson cannon body
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-3, -5.5, 19, 10.5);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-2, -4.5, 17, 4);
    // Rear grip + aiming scope
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-2, 3, 4, 4.5);
    ctx.fillRect(3, -7.2, 6, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(7.5, -7, 1.5, 1.5);
    // Hazard yellow stripes & riveted steel bands
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(1, -2, 3, 3.5);
    ctx.fillRect(6, -2, 3, 3.5);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(11, -6, 2.5, 11.5);
    // Heavy mortar muzzle ring & glowing warhead nose inside bore
    ctx.fillStyle = '#334155';
    ctx.fillRect(14.5, -6, 4.5, 11.5);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(16, -4.2, 3.2, 8);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(16.8, -2.5, 2.8, 4.5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(18, -1.5, 1.6, 2.5);
  }

  // Stepped Pixel Muzzle Flash Starburst when firing!
  if (shootRecoil > 0.2) {
    const barrelX = weapon === 'shotgun' || weapon === 'launcher' ? 20 : weapon === 'plasma' ? 18 : 16;
    const flashColor = weapon === 'plasma' ? '#e879f9' : '#fef08a';
    pxLightHalo(ctx, barrelX + 4, 0, 11, 2, flashColor, 2, 0.28);
    pxPolygonFill(
      ctx,
      [
        { x: barrelX, y: -5 },
        { x: barrelX + 11, y: 0 },
        { x: barrelX, y: 5 },
        { x: barrelX + 3, y: 0 },
      ],
      1,
      flashColor
    );
    pxRect(ctx, barrelX, -2, 4, 4, '#ffffff', 1);
  }

  ctx.restore();
}

/**
 * Draw standalone pixel-art weapon icon preview for Shop & Arsenal cards
 */
export function drawWeaponIconPreview(
  ctx: CanvasRenderingContext2D,
  weapon: WeaponType,
  width: number,
  height: number,
  swordColor: string = '#38bdf8',
  skinId: string = 'novice'
) {
  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(width / 2, height / 2);

  if (weapon === 'sword') {
    if (skinId === 'crypt_god') {
      ctx.scale(1.55, 1.55);
      ctx.rotate(-0.18);
      ctx.translate(-22, 6);
      drawSkinMeleeBlade(
        ctx,
        {
          id: 'crypt_god',
          name: '',
          description: '',
          unlockFloor: 5,
          price: 1000,
          colors: { body: '#0f172a', cloak: '#0284c7', trim: '#38bdf8', eyes: '#22d3ee' },
          swordName: '',
          swordColor,
        },
        1
      );
    } else {
      ctx.scale(1.65, 1.65);
      ctx.rotate(-0.42);
      ctx.translate(-20, 0);
      drawSkinMeleeBlade(
        ctx,
        {
          id: skinId,
          name: '',
          description: '',
          unlockFloor: 1,
          price: 0,
          colors: { body: '#334155', cloak: '#1e293b', trim: '#cbd5e1', eyes: '#38bdf8' },
          swordName: '',
          swordColor,
        },
        1
      );
    }
  } else {
    ctx.scale(2.05, 2.05);
    ctx.translate(-21.5, -4);
    drawGunSprite(ctx, weapon, false, 0);
  }

  ctx.restore();
}

/**
 * Render Rich Stylized Projectiles for Every Weapon & Enemy Archetype
 */
export function drawProjectile(ctx: CanvasRenderingContext2D, proj: Projectile) {
  if (proj.isSlashWave) {
    drawSlashWave(ctx, proj.x, proj.y, proj.angle || 0, proj.color, 1 - proj.life / Math.max(0.01, proj.maxLife));
    return;
  }

  const angle = Math.atan2(proj.vy, proj.vx);
  const r = proj.radius;
  const t = Date.now() / 60;

  ctx.save();
  ctx.translate(Math.round(proj.x), Math.round(proj.y));

  if (proj.fromPlayer) {
    if (proj.reflected) {
      // Reflected Parry Orb: Spinning cyan-gold pixel star blade
      ctx.rotate(t * 0.35);
      pxLightHalo(ctx, 0, 0, r * 1.8, 2, '#38bdf8', 2, 0.2);
      pxRect(ctx, -r * 1.15, -r * 0.45, r * 2.3, r * 0.9, '#fef08a', 2);
      pxRect(ctx, -r * 0.45, -r * 1.15, r * 0.9, r * 2.3, '#fef08a', 2);
      pxCircleFill(ctx, 0, 0, r * 0.7, 2, '#38bdf8');
      pxRect(ctx, -2, -2, 4, 4, '#ffffff', 2);
    } else if (proj.weaponType === 'revolver') {
      // Cañón de Mano: Heavy high-caliber cyan-gold armored pixel slug + plasma wake
      ctx.rotate(angle);
      pxPolygonFill(
        ctx,
        [
          { x: -r * 3.1, y: 0 },
          { x: -r * 0.4, y: -r * 0.85 },
          { x: r * 1.3, y: 0 },
          { x: -r * 0.4, y: r * 0.85 },
        ],
        2,
        'rgba(56, 189, 248, 0.45)'
      );
      pxEllipseFill(ctx, r * 0.15, 0, r * 1.05, r * 0.68, 2, '#38bdf8');
      pxEllipseFill(ctx, r * 0.3, 0, r * 0.7, r * 0.4, 2, '#ffffff');
      pxRect(ctx, r * 0.5, -1, 3, 2, '#fef08a', 1);
    } else if (proj.weaponType === 'shotgun') {
      // Trabuco de Hueso: Flaming jagged pixel buckshot shard
      ctx.rotate(angle);
      pxPolygonFill(
        ctx,
        [
          { x: -r * 2.7, y: 0 },
          { x: 0, y: -r * 0.9 },
          { x: r * 1.3, y: 0 },
          { x: 0, y: r * 0.9 },
        ],
        2,
        'rgba(239, 68, 68, 0.8)'
      );
      pxRect(ctx, -r * 0.7, -r * 0.6, r * 1.5, r * 1.2, '#fb923c', 2);
      pxRect(ctx, 0, -r * 0.35, r * 0.8, r * 0.7, '#fef08a', 1);
    } else if (proj.weaponType === 'plasma') {
      // Vara Arcana del Vacío: Spinning violet-cyan pixel crystal with pixel ring
      pxCircleOutline(ctx, 0, 0, r * 1.35, 2, 'rgba(56, 189, 248, 0.78)', 1);
      ctx.rotate(t * 0.4 + proj.id);
      pxPolygonFill(
        ctx,
        [
          { x: 0, y: -r * 1.35 },
          { x: r * 1.15, y: 0 },
          { x: 0, y: r * 1.35 },
          { x: -r * 1.15, y: 0 },
        ],
        2,
        '#e879f9'
      );
      pxRect(ctx, -r * 0.45, -r * 0.45, r * 0.9, r * 0.9, '#ffffff', 1);
    } else if (proj.weaponType === 'launcher') {
      // Lanzabombas de Sangre: Armed pixel rocket shell with fins & stepped exhaust flame
      ctx.rotate(angle);
      const flicker = Math.round(Math.sin(t * 2 + proj.id) * 2);
      pxPolygonFill(
        ctx,
        [
          { x: -r * 1.1, y: -r * 0.6 },
          { x: -r * 2.8 - flicker, y: 0 },
          { x: -r * 1.1, y: r * 0.6 },
        ],
        2,
        '#f97316'
      );
      pxRect(ctx, -r * 1.8, -r * 0.3, r * 0.9, r * 0.6, '#fef08a', 1);
      pxRect(ctx, -r * 1.0, -r * 1.0, r * 0.7, r * 2.0, '#94a3b8', 2);
      pxEllipseFill(ctx, 0, 0, r * 1.15, r * 0.78, 2, '#dc2626');
      pxRect(ctx, r * 0.4, -r * 0.3, r * 0.55, r * 0.6, Math.floor(t) % 2 === 0 ? '#fef08a' : '#ffffff', 1);
    } else {
      ctx.rotate(angle);
      pxRect(ctx, -r * 1.4, -r * 0.6, r * 2.8, r * 1.2, proj.color, 2);
      pxRect(ctx, 0, -r * 0.3, r * 0.9, r * 0.6, '#ffffff', 1);
    }
  } else if (proj.isScytheBoomerang) {
    // OSTEÓN'S GIANT SPINNING PIXEL SOUL SCYTHE BOOMERANG
    const spinAngle = (Date.now() / 36) * (proj.id % 2 === 0 ? 1 : -1);
    const hoverPulse = proj.boomerangPhase === 'hover' ? 1.16 : 1.0;
    ctx.scale(hoverPulse, hoverPulse);
    ctx.rotate(spinAngle);

    pxCircleOutline(ctx, 0, 0, r * 1.05, 2, proj.color, 2, 12);
    pxRect(ctx, -r * 1.15, -3, r * 2.3, 6, '#cbd5e1', 2);
    pxRect(ctx, -r * 1.15, -1, r * 2.3, 2, '#64748b', 2);

    // Twin pixel reaper blades
    pxPolygonFill(
      ctx,
      [
        { x: r * 0.65, y: -2 },
        { x: r * 1.25, y: -r * 0.82 },
        { x: -r * 0.35, y: -r * 1.15 },
        { x: r * 0.35, y: -r * 0.45 },
        { x: r * 0.35, y: -2 },
      ],
      2,
      proj.color
    );
    pxPolygonFill(
      ctx,
      [
        { x: -r * 0.65, y: 2 },
        { x: -r * 1.25, y: r * 0.82 },
        { x: r * 0.35, y: r * 1.15 },
        { x: -r * 0.35, y: r * 0.45 },
        { x: -r * 0.35, y: 2 },
      ],
      2,
      proj.color
    );
    pxRect(ctx, -4, -4, 8, 8, '#ffffff', 2);
  } else if (proj.isCrescentWave) {
    // REAPER PIXEL CRESCENT SCYTHE WAVE
    ctx.rotate(angle);
    pxLightHalo(ctx, 0, 0, r * 1.5, 3, proj.color, 2, 0.18);
    pxSlashArc(ctx, 0, 0, r * 0.95, -Math.PI * 0.45, Math.PI * 0.45, 2, proj.color, '#f8fafc');
    pxPolygonFill(
      ctx,
      [
        { x: r * 1.2, y: 0 },
        { x: 0, y: -r * 1.1 },
        { x: r * 0.3, y: 0 },
        { x: 0, y: r * 1.1 },
      ],
      2,
      proj.color
    );
    pxPolygonFill(
      ctx,
      [
        { x: r * 1.0, y: 0 },
        { x: r * 0.2, y: -r * 0.7 },
        { x: r * 0.45, y: 0 },
        { x: r * 0.2, y: r * 0.7 },
      ],
      2,
      '#f8fafc'
    );
  } else {
    // HOSTILE PIXEL-ART ENEMY PROJECTILES: High-contrast dark pixel rim + crisp pixel silhouettes
    const col = proj.color.toLowerCase();
    pxCircleFill(ctx, 0, 0, r + 2, 2, '#090d16');

    if (proj.isBioSplitOrb) {
      // Vexor's Phase II/III Splitting Bio-Core Orb (blinks gold-lime before bursting into radial darts)
      const nearSplit = proj.life <= 0.38;
      const pulse = 1 + Math.sin(t * (nearSplit ? 2.2 : 0.9) + proj.id) * 0.14;
      const orbR = r * pulse;
      pxLightHalo(ctx, 0, 0, orbR * 1.45, 3, nearSplit ? '#fde047' : '#bef264', 2, 0.2);
      pxCircleFill(ctx, 0, 0, orbR, 2, '#14532d');
      pxCircleFill(ctx, 0, 0, orbR * 0.72, 2, nearSplit ? '#fde047' : '#84cc16');
      pxRect(ctx, -4, -4, 8, 8, '#ecfccb', 2);
      // Four crisp directional split notch hints showing it's about to fragment
      const notch = orbR + 4;
      pxRect(ctx, -2, -notch - 3, 4, 5, nearSplit ? '#fde047' : '#bef264', 2);
      pxRect(ctx, -2, notch - 2, 4, 5, nearSplit ? '#fde047' : '#bef264', 2);
      pxRect(ctx, -notch - 3, -2, 5, 4, nearSplit ? '#fde047' : '#bef264', 2);
      pxRect(ctx, notch - 2, -2, 5, 4, nearSplit ? '#fde047' : '#bef264', 2);
    } else if (proj.isToxicTide) {
      // Vexor's Sweeping Corrosive Tide Surge Wave (bubbling pixel crest)
      ctx.rotate(angle);
      const bob = Math.round(Math.sin(t * 0.9 + proj.id) * 2);
      pxEllipseFill(ctx, -r * 0.15, bob, r * 1.25, r * 1.1, 2, '#14532d');
      pxEllipseFill(ctx, r * 0.15, bob, r * 1.0, r * 0.85, 2, '#22c55e');
      pxCircleFill(ctx, r * 0.45, bob - 2, Math.max(3, r * 0.48), 2, '#bef264');
      pxRect(ctx, -r * 0.9, -r * 0.7 + bob, 4, 4, '#4ade80', 2);
      pxRect(ctx, -r * 0.7, r * 0.35 + bob, 4, 4, '#ecfccb', 2);
    } else if (proj.spawnAcidOnExpire) {
      // Vexor's Viscous Corrosive Bile Glob
      ctx.rotate(angle);
      const wobble = Math.round(Math.sin(t * 1.3 + proj.id) * 2);
      pxCircleFill(ctx, -r * 0.5, 0, Math.max(3, r * 0.65), 2, '#166534');
      pxEllipseFill(ctx, 0, 0, r * 1.15, r * 0.92, 2, '#4ade80');
      pxRect(ctx, -2, wobble - 2, Math.max(3, r * 0.55), Math.max(3, r * 0.55), '#ecfccb', 2);
    } else if (col === '#c084fc') {
      // Warlock / Void Boss Arcane Hex Bolt
      ctx.rotate(t * 0.25 + proj.id);
      pxPolygonFill(
        ctx,
        [
          { x: 0, y: -r * 1.25 },
          { x: r * 1.1, y: 0 },
          { x: 0, y: r * 1.25 },
          { x: -r * 1.1, y: 0 },
        ],
        2,
        '#a855f7'
      );
      pxRect(ctx, -r * 0.4, -r * 0.4, r * 0.8, r * 0.8, '#f5d0fe', 2);
    } else if (col === '#f59e0b' || col === '#f97316') {
      // Charger Rock-Shard / Bloat Molten Glob / Seraph Golden Bolt
      ctx.rotate(angle);
      pxPolygonFill(
        ctx,
        [
          { x: -r * 1.15, y: -r * 0.7 },
          { x: r * 1.25, y: 0 },
          { x: -r * 1.15, y: r * 0.7 },
          { x: -r * 0.55, y: 0 },
        ],
        2,
        proj.color
      );
      pxCircleFill(ctx, 0, 0, Math.max(2, r * 0.42), 2, '#fef08a');
    } else {
      // Crimson Abyssal Thorn Tear / Boss Blood Orb
      ctx.rotate(angle);
      pxPolygonFill(
        ctx,
        [
          { x: -r * 0.4, y: -r * 0.72 },
          { x: -r * 1.6, y: 0 },
          { x: -r * 0.4, y: r * 0.72 },
        ],
        2,
        proj.color
      );
      pxCircleFill(ctx, 0, 0, r, 2, proj.color);
      pxCircleFill(ctx, r * 0.18, 0, Math.max(2, r * 0.45), 2, '#ffe4e6');
    }
  }

  ctx.restore();
}

/**
 * Render Non-Circular Enemy Types & Bosses with Multi-Frame Walk, Hover & Attack Animations
 */
export function drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy) {
  drawPixelEnemy(ctx, enemy);
}

/**
 * Render Creative Enemy Floor Hazards (Toxic Acid Pools, Delayed Arcane Sigils, Blood Spikes)
 */
export function drawHazardZone(ctx: CanvasRenderingContext2D, hazard: HazardZone) {
  ctx.save();
  ctx.translate(Math.round(hazard.x), Math.round(hazard.y));

  const progress = 1 - Math.max(0, hazard.timer / Math.max(0.01, hazard.maxTimer));

  if (hazard.type === 'acid_pool') {
    const pulse = 1 + Math.sin(Date.now() / 160 + hazard.id) * 0.06;
    pxCircleFill(ctx, 0, 0, hazard.radius * pulse, 3, 'rgba(34, 197, 94, 0.26)');
    pxCircleOutline(ctx, 0, 0, hazard.radius * 0.82 * pulse, 3, 'rgba(74, 222, 128, 0.7)', 1);

    const bAngle = Date.now() / 350 + hazard.id;
    pxRect(ctx, Math.cos(bAngle) * hazard.radius * 0.4, Math.sin(bAngle) * hazard.radius * 0.4, 4, 4, '#86efac', 2);
    pxRect(ctx, Math.sin(bAngle * 1.3) * hazard.radius * 0.3, Math.cos(bAngle) * hazard.radius * 0.5, 4, 4, '#86efac', 2);
  } else if (hazard.type === 'arcane_sigil') {
    pxCircleOutline(ctx, 0, 0, hazard.radius, 3, '#c084fc', 1);
    pxCircleFill(ctx, 0, 0, hazard.radius * Math.max(0.18, progress), 3, `rgba(168, 85, 247, ${(0.16 + progress * 0.36).toFixed(2)})`);
    pxLine(ctx, -hazard.radius * 0.6, 0, hazard.radius * 0.6, 0, 2, '#e879f9', 1);
    pxLine(ctx, 0, -hazard.radius * 0.6, 0, hazard.radius * 0.6, 2, '#e879f9', 1);
  } else if (hazard.type === 'blood_spike') {
    pxCircleOutline(ctx, 0, 0, hazard.radius, 3, '#ef4444', 1);
    pxCircleFill(ctx, 0, 0, hazard.radius * Math.max(0.2, progress), 3, `rgba(220, 38, 38, ${(0.22 + progress * 0.42).toFixed(2)})`);
    pxRect(ctx, -2, -hazard.radius * 0.4, 4, hazard.radius * 0.8, '#fca5a5', 2);
  } else if (hazard.type === 'void_poison') {
    const fade = Math.min(1, Math.max(0, hazard.timer / 0.8));
    const pulse = 1 + Math.sin(Date.now() / 150 + hazard.id) * 0.05;
    ctx.globalAlpha = fade;

    pxCircleFill(ctx, 0, 0, hazard.radius * pulse, 3, 'rgba(22, 163, 74, 0.3)');
    pxCircleFill(ctx, 0, 0, hazard.radius * 0.68 * pulse, 3, 'rgba(225, 29, 72, 0.26)');
    pxCircleOutline(ctx, 0, 0, hazard.radius * 0.94 * pulse, 3, 'rgba(74, 222, 128, 0.85)', 1);
    pxCircleOutline(ctx, 0, 0, hazard.radius * 0.6 * pulse, 3, 'rgba(244, 63, 94, 0.78)', 1, 14);

    const bAngle = Date.now() / 280 + hazard.id;
    pxRect(ctx, Math.cos(bAngle) * hazard.radius * 0.46 - 2, Math.sin(bAngle) * hazard.radius * 0.46 - 2, 4, 4, '#4ade80', 2);
    pxRect(ctx, Math.cos(bAngle + 2.2) * hazard.radius * 0.34 - 2, Math.sin(bAngle + 2.2) * hazard.radius * 0.34 - 2, 4, 4, '#4ade80', 2);
    pxRect(ctx, Math.sin(bAngle * 1.4) * hazard.radius * 0.28 - 2, Math.cos(bAngle * 1.4) * hazard.radius * 0.38 - 2, 4, 4, '#fb7185', 2);
  } else if (hazard.type === 'ossuary_ground') {
    const fade = Math.min(1, Math.max(0, hazard.timer / 0.8));
    const pulse = 1 + Math.sin(Date.now() / 190 + hazard.id) * 0.04;
    ctx.globalAlpha = fade;

    pxCircleFill(ctx, 0, 0, hazard.radius * pulse, 3, 'rgba(14, 116, 144, 0.24)');
    pxCircleOutline(ctx, 0, 0, hazard.radius * 0.94 * pulse, 3, 'rgba(56, 189, 248, 0.7)', 1, 14);

    for (let k = 0; k < 5; k++) {
      const ba = (Math.PI * 2 * k) / 5 + hazard.id * 0.7;
      const br = hazard.radius * (0.38 + (k % 2) * 0.22);
      pxRect(ctx, Math.cos(ba) * br - 3, Math.sin(ba) * br - 5, 6, 9, '#cbd5e1', 2);
    }
    pxRect(ctx, -4, -4, 8, 8, '#38bdf8', 2);
  }

  ctx.restore();
}

/**
 * Render Interactive Bone Tombstone (Shooting/slashing it awakens Skeletons!)
 */
export function drawBoneTombstone(ctx: CanvasRenderingContext2D, tomb: BoneTombstone) {
  ctx.save();
  ctx.translate(Math.round(tomb.x), Math.round(tomb.y));

  const fade = Math.min(1, Math.max(0.25, tomb.ttl / 1.0));
  ctx.globalAlpha = fade;

  // Pixel Grave earth mound & shadow
  pxEllipseFill(ctx, 0, 14, tomb.radius + 4, 9, 2, 'rgba(0, 0, 0, 0.55)');
  pxEllipseFill(ctx, 0, 11, tomb.radius + 1, 7, 2, '#1e293b');

  const flash = tomb.hitFlash > 0;
  // Carved Stone Headstone Slab (2.5D upright)
  pxRect(ctx, -15, -26, 30, 36, flash ? '#ffffff' : '#334155', 2);
  pxRect(ctx, -11, -32, 22, 8, flash ? '#ffffff' : '#334155', 2);
  pxRect(ctx, -13, -24, 24, 30, flash ? '#ffffff' : '#475569', 2);
  pxRectOutline(ctx, -15, -26, 30, 36, 2, '#0f172a', 1);

  // Glowing Skull Emblem & Cyan Necromantic Seal
  const glow = 0.65 + 0.35 * Math.sin(Date.now() / 160 + tomb.id);
  const emblemCol = flash ? '#ef4444' : `rgba(56, 189, 248, ${glow.toFixed(2)})`;
  pxLightHalo(ctx, 0, -14, 16, 2, '#38bdf8', 2, 0.16);
  pxRect(ctx, -6, -21, 12, 10, emblemCol, 2);
  pxRect(ctx, -4, -18, 3, 3, '#0f172a', 1);
  pxRect(ctx, 1, -18, 3, 3, '#0f172a', 1);
  pxRect(ctx, -1, -8, 2, 12, '#38bdf8', 1);
  pxRect(ctx, -6, -4, 12, 2, '#38bdf8', 1);

  ctx.restore();
}

/**
 * Render Osteón's Phase III Soul Phylactery Altar + Tether Beam
 */
export function drawBonePhylactery(
  ctx: CanvasRenderingContext2D,
  phylactery: BonePhylactery,
  bossX?: number,
  bossY?: number
) {
  ctx.save();

  // Pixelated Soul Tether linking Phylactery to Osteón
  if (bossX !== undefined && bossY !== undefined) {
    const pulse = 0.55 + 0.35 * Math.sin(Date.now() / 80);
    const dashPhase = Math.floor(Date.now() / 60);
    pxLine(ctx, phylactery.x, phylactery.y - 8, bossX, bossY - 6, 3, `rgba(239, 68, 68, ${pulse.toFixed(2)})`, 2, 3, dashPhase);
    pxLine(ctx, phylactery.x, phylactery.y - 8, bossX, bossY - 6, 2, 'rgba(56, 189, 248, 0.78)', 1);
  }

  ctx.translate(Math.round(phylactery.x), Math.round(phylactery.y));
  const bob = Math.round(Math.sin(Date.now() / 160) * 4);
  const flash = phylactery.hitFlash > 0;
  const timeRatio = Math.max(0, phylactery.ttl / Math.max(0.01, phylactery.maxTtl));

  // Stepped Countdown Harvest Ring on ground
  pxRingArc(ctx, 0, 8, phylactery.radius + 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * timeRatio, 2, 'rgba(239, 68, 68, 0.9)', 2);

  // Bone Pedestal Shadow & Base
  pxEllipseFill(ctx, 0, 14, phylactery.radius + 4, 9, 2, 'rgba(0, 0, 0, 0.55)');
  pxRect(ctx, -16, 2, 32, 12, '#1e293b', 2);
  pxRect(ctx, -14, 0, 28, 5, '#cbd5e1', 2);

  // Floating Phylactery Soul Crystal
  pxLightHalo(ctx, 0, -14 + bob, 24, 3, flash ? '#ffffff' : '#ef4444', 3, 0.22);
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -36 + bob },
      { x: 15, y: -14 + bob },
      { x: 0, y: 6 + bob },
      { x: -15, y: -14 + bob },
    ],
    2,
    flash ? '#ffffff' : '#0f172a'
  );
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -31 + bob },
      { x: 11, y: -14 + bob },
      { x: 0, y: 1 + bob },
      { x: -11, y: -14 + bob },
    ],
    2,
    flash ? '#ffffff' : '#ef4444'
  );
  pxRect(ctx, -4, -19 + bob, 8, 10, '#fef08a', 2);

  // Crisp HP Bar above Phylactery
  const hpRatio = Math.max(0, phylactery.hp / Math.max(1, phylactery.maxHp));
  ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
  ctx.fillRect(-24, -48, 48, 7);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-23, -47, Math.round(46 * hpRatio), 5);
  pxRectOutline(ctx, -24, -48, 48, 7, 1, '#fbbf24', 1);

  ctx.restore();
}

/**
 * Render Expanding Pixel-Art Ground Shockwave Ring (Dash-only avoidable boss mechanic!)
 */
export function drawDashShockwave(ctx: CanvasRenderingContext2D, wave: DashShockwave) {
  ctx.save();
  ctx.translate(Math.round(wave.x), Math.round(wave.y));

  if (wave.delayTimer > 0) {
    const prog = 1 - Math.max(0, wave.delayTimer / Math.max(0.01, wave.maxDelay));
    const warnR = 54 + prog * 28;
    pxCircleOutline(ctx, 0, 0, warnR, 3, wave.color, 1, 16);
    ctx.save();
    ctx.globalAlpha = 0.14 + prog * 0.2;
    pxCircleFill(ctx, 0, 0, Math.max(4, warnR * prog), 3, wave.color);
    ctx.restore();

    ctx.globalAlpha = 0.95;
    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('¡ONDA — USA DASH!', 0, Math.round(-warnR - 10));
  } else {
    const fade = Math.max(0.18, 1 - wave.currentRadius / Math.max(1, wave.maxRadius));
    ctx.globalAlpha = fade;
    const thickCells = Math.max(2, Math.round(wave.ringThickness / 3));
    pxCircleOutline(ctx, 0, 0, wave.currentRadius, 3, wave.color, thickCells);
    pxCircleOutline(ctx, 0, 0, wave.currentRadius, 3, '#ffffff', Math.max(1, Math.floor(thickCells * 0.45)));
  }

  ctx.restore();
}

/**
 * Render Vexor's Interactive Plague Spore Pod (Shoot/slash early to detonate against Vexor!)
 */
export function drawPlagueSporePod(ctx: CanvasRenderingContext2D, pod: PlagueSporePod) {
  ctx.save();
  ctx.translate(Math.round(pod.x), Math.round(pod.y));

  const progress = 1 - Math.max(0, pod.fuse / Math.max(0.01, pod.maxFuse));
  const throb = 1 + Math.sin(Date.now() / (150 - progress * 85) + pod.id) * (0.06 + progress * 0.08);
  const flash = pod.hitFlash > 0;
  const r = pod.radius * throb;

  // Countdown ring + helpful blast range ring hint
  pxCircleOutline(ctx, 0, 6, pod.radius + 10, 2, pod.isMutant ? 'rgba(253, 224, 71, 0.35)' : 'rgba(74, 222, 128, 0.28)', 1, 12);
  pxRingArc(
    ctx,
    0,
    6,
    pod.radius + 10,
    -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * (1 - progress),
    2,
    pod.isMutant ? '#fde047' : '#bef264',
    2
  );

  // Mire root base & shadow
  pxEllipseFill(ctx, 0, 12, r + 5, 8, 2, 'rgba(0, 0, 0, 0.55)');
  pxEllipseFill(ctx, 0, 9, r + 2, 6, 2, '#064e3b');

  // Swelling Organic Spore Bulb
  const outerCol = flash ? '#ffffff' : '#090d16';
  const bodyCol = flash ? '#ffffff' : pod.isMutant ? '#3f6212' : '#14532d';
  const veinCol = flash ? '#ffffff' : pod.isMutant ? '#fde047' : '#4ade80';
  const coreCol = flash ? '#ffffff' : pod.isMutant ? '#fef08a' : '#bef264';

  pxCircleFill(ctx, 0, -4, r + 2, 2, outerCol);
  pxCircleFill(ctx, 0, -4, r, 2, bodyCol);
  pxEllipseFill(ctx, -r * 0.28, -7, r * 0.42, r * 0.56, 2, veinCol);
  pxEllipseFill(ctx, r * 0.28, -5, r * 0.36, r * 0.48, 2, veinCol);
  pxRect(ctx, -4, -10, 8, 8, coreCol, 2);

  // Crown pustule spikes (glowing target cue)
  pxRect(ctx, -2, -r - 8, 4, 6, coreCol, 2);
  if (pod.isMutant) {
    pxRect(ctx, -r * 0.7, -r * 0.85, 5, 5, '#fde047', 2);
    pxRect(ctx, r * 0.45, -r * 0.85, 5, 5, '#fde047', 2);
  }

  // Mini HP bar if damaged or mutant
  if (pod.hp < pod.maxHp || pod.isMutant) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(-16, -r - 17, 32, 5);
    ctx.fillStyle = pod.isMutant ? '#fde047' : '#4ade80';
    ctx.fillRect(-15, -r - 16, Math.max(1, Math.round(30 * (pod.hp / Math.max(1, pod.maxHp)))), 3);
  }

  ctx.restore();
}

/**
 * Render Vexor's Tentacle Lash Corridor (Dotted warning line -> Barbed Kraken Tentacle Slam)
 */
export function drawTentacleLash(ctx: CanvasRenderingContext2D, lane: TentacleLashLane) {
  ctx.save();
  const dx = lane.x2 - lane.x1;
  const dy = lane.y2 - lane.y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const halfW = lane.width * 0.5;
  const pixTick = Math.floor(Date.now() / 55);

  if (lane.telegraphTimer > 0) {
    const prog = 1 - Math.max(0, lane.telegraphTimer / Math.max(0.01, lane.maxTelegraph));
    // Translucent danger corridor polygon
    pxPolygonFill(
      ctx,
      [
        { x: lane.x1 + nx * halfW, y: lane.y1 + ny * halfW },
        { x: lane.x2 + nx * halfW, y: lane.y2 + ny * halfW },
        { x: lane.x2 - nx * halfW, y: lane.y2 - ny * halfW },
        { x: lane.x1 - nx * halfW, y: lane.y1 - ny * halfW },
      ],
      3,
      `rgba(74, 222, 128, ${(0.09 + prog * 0.16).toFixed(2)})`
    );
    pxLine(ctx, lane.x1 + nx * halfW, lane.y1 + ny * halfW, lane.x2 + nx * halfW, lane.y2 + ny * halfW, 3, 'rgba(190, 242, 100, 0.72)', 1, 3, pixTick);
    pxLine(ctx, lane.x1 - nx * halfW, lane.y1 - ny * halfW, lane.x2 - nx * halfW, lane.y2 - ny * halfW, 3, 'rgba(190, 242, 100, 0.72)', 1, 3, pixTick);
    pxLine(ctx, lane.x1, lane.y1, lane.x2, lane.y2, 3, prog > 0.65 ? '#fde047' : '#4ade80', 1, 4, pixTick);
  } else if (lane.activeTimer > 0) {
    // Active Whipping Barbed Kraken Tentacle Slam!
    const fade = Math.min(1, lane.activeTimer / 0.14);
    ctx.globalAlpha = fade;
    pxLine(ctx, lane.x1, lane.y1, lane.x2, lane.y2, 4, '#090d16', 5);
    pxLine(ctx, lane.x1, lane.y1, lane.x2, lane.y2, 4, '#15803d', 3);
    pxLine(ctx, lane.x1, lane.y1, lane.x2, lane.y2, 3, '#86efac', 1);

    // Barbed suckers & toxic spines along the tentacle shaft
    const steps = Math.max(4, Math.floor(len / 34));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = lane.x1 + dx * t;
      const sy = lane.y1 + dy * t;
      const side = i % 2 === 0 ? 1 : -1;
      pxRect(ctx, sx + nx * side * 9 - 3, sy + ny * side * 9 - 3, 6, 6, '#bef264', 2);
      pxRect(ctx, sx - 3, sy - 3, 6, 6, '#4ade80', 2);
    }
  }
  ctx.restore();
}

/**
 * Render Vexor's Submerged Mire Wake & Breach Ambush Warning Circle
 */
export function drawSubmergeMireTelegraph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  isEmerging: boolean
) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  const maxR = isEmerging ? 96 : 48;
  pxEllipseFill(ctx, 0, 6, maxR, maxR * 0.56, 3, isEmerging ? 'rgba(34, 197, 94, 0.25)' : 'rgba(6, 78, 59, 0.35)');
  pxCircleOutline(ctx, 0, 0, maxR, 3, isEmerging ? '#fde047' : '#4ade80', 1, 14);
  if (isEmerging) {
    pxCircleFill(ctx, 0, 0, Math.max(8, maxR * progress), 3, `rgba(132, 204, 22, ${(0.18 + progress * 0.34).toFixed(2)})`);
    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('¡EMBOSCADA!', 0, -maxR - 8);
  }
  ctx.restore();
}

/**
 * Render Volatile Pixel Boss Bomb with Arcing Flight, Blast Radius Preview & Fuse Timer
 */
export function drawBossBomb(ctx: CanvasRenderingContext2D, bomb: BossBomb) {
  ctx.save();

  const travelRatio = bomb.travelDuration > 0 ? Math.max(0, Math.min(1, 1 - bomb.travelTimer / bomb.travelDuration)) : 1;
  const curX = bomb.startX + (bomb.x - bomb.startX) * travelRatio;
  const curY = bomb.startY + (bomb.y - bomb.startY) * travelRatio;
  const arcHeight = travelRatio < 1 ? Math.sin(travelRatio * Math.PI) * 75 : 0;

  const fuseProgress = 1 - Math.max(0, bomb.timer / Math.max(0.01, bomb.maxTimer));
  const blink = fuseProgress > 0.65 && Math.floor(Date.now() / 70) % 2 === 0;

  ctx.save();
  ctx.translate(Math.round(bomb.x), Math.round(bomb.y));
  pxCircleOutline(ctx, 0, 0, bomb.blastRadius, 3, blink ? '#fef08a' : bomb.color, 1, 14);
  pxCircleFill(
    ctx,
    0,
    0,
    Math.max(4, bomb.blastRadius * Math.max(0.15, fuseProgress)),
    3,
    blink ? 'rgba(250, 204, 21, 0.25)' : 'rgba(239, 68, 68, 0.16)'
  );
  ctx.restore();

  pxEllipseFill(ctx, curX, curY + 8, 12, 5, 2, 'rgba(0, 0, 0, 0.5)');

  const bx = Math.round(curX);
  const by = Math.round(curY - arcHeight);
  ctx.translate(bx, by);
  const pulse = 1 + (fuseProgress > 0.5 ? Math.sin(Date.now() / 45) * 0.14 : 0);
  ctx.scale(pulse, pulse);

  pxRect(ctx, -11, -11, 22, 22, '#0f172a', 2);
  pxRect(ctx, -9, -9, 18, 18, blink ? '#ef4444' : '#334155', 2);
  pxRect(ctx, -4, -4, 8, 8, bomb.color, 2);
  pxRect(ctx, -2, -16, 4, 6, '#d97706', 2);
  pxRect(ctx, -3, -19, 6, 4, '#fef08a', 1);

  ctx.restore();
}

/**
 * Render Towering 2.5D Solid Arena Pillar (Blocks Movement & Projectiles!)
 */
export function drawSolidArenaPillar(ctx: CanvasRenderingContext2D, pillar: RoomPillar, bossVariant: number = 0) {
  if (pillar.isBoneWall) {
    // OSTEÓN'S RAISED BONE BARRICADE WALL (Destructible / Temporary Territory Modification)
    const w = pillar.halfW * 2;
    const h = pillar.halfH * 2;
    const fade = pillar.ttl !== undefined ? Math.min(1, Math.max(0.25, pillar.ttl / 0.9)) : 1;
    const flash = Boolean(pillar.hitFlash && pillar.hitFlash > 0);
    ctx.save();
    ctx.translate(pillar.x, pillar.y);
    ctx.globalAlpha = fade;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(-pillar.halfW + 4, -pillar.halfH + 8, w, h + 6);

    ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
    ctx.fillRect(-pillar.halfW, -pillar.halfH, w, h);

    // Jagged Bone Rib Pillars rising upward
    const ribCount = Math.max(3, Math.floor(w / 14));
    for (let i = 0; i < ribCount; i++) {
      const rx = -pillar.halfW + 4 + (i * (w - 14)) / Math.max(1, ribCount - 1);
      ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
      ctx.fillRect(rx, -pillar.halfH - 22, 8, h + 18);
      ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
      ctx.fillRect(rx + 1, -pillar.halfH - 26, 6, 8);
    }

    // Glowing Necromantic Cyan Binding Crest
    pxLightHalo(ctx, 0, -pillar.halfH - 8, 14, 2, '#38bdf8', 2, 0.22);
    pxRect(ctx, -6, -pillar.halfH - 12, 12, 8, '#38bdf8', 2);

    // Damage crack indicator if player is breaking the bone wall
    if (pillar.hp !== undefined && pillar.maxHp && pillar.hp < pillar.maxHp) {
      const hpRatio = Math.max(0, pillar.hp / pillar.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-18, -pillar.halfH - 34, 36, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-18, -pillar.halfH - 34, Math.round(36 * hpRatio), 4);
    }

    ctx.restore();
    return;
  }

  const runeColors = ['#f97316', '#c084fc', '#38bdf8', '#4ade80'];
  const runeColor = runeColors[bossVariant % runeColors.length];
  const w = pillar.halfW * 2;
  const h = pillar.halfH * 2;

  ctx.save();
  ctx.translate(Math.round(pillar.x), Math.round(pillar.y));

  // Stepped Pixel Cast Shadow
  pxPolygonFill(
    ctx,
    [
      { x: -pillar.halfW, y: pillar.halfH },
      { x: pillar.halfW + 4, y: pillar.halfH },
      { x: pillar.halfW + 22, y: pillar.halfH + 20 },
      { x: -pillar.halfW + 14, y: pillar.halfH + 20 },
    ],
    2,
    'rgba(0, 0, 0, 0.62)'
  );

  // Heavy Stone Plinth Base (matches hitbox footprint!)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-pillar.halfW, -pillar.halfH, w, h);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-pillar.halfW + 3, -pillar.halfH + 3, w - 6, h - 6);
  pxRectOutline(ctx, -pillar.halfW, -pillar.halfH, w, h, 2, '#334155', 1);

  // Towering 2.5D Monolith Shaft
  ctx.fillStyle = '#334155';
  ctx.fillRect(-pillar.halfW + 4, -pillar.halfH - 36, Math.floor((w - 8) / 2), h + 28);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, -pillar.halfH - 36, Math.floor((w - 8) / 2), h + 28);

  // Glowing Ancient Rune Channel
  pxLightHalo(ctx, 0, -pillar.halfH - 6, 16, 2, runeColor, 2, 0.18);
  ctx.fillStyle = runeColor;
  ctx.fillRect(-4, -pillar.halfH - 18, 8, h + 4);

  // Capital Crown + Flickering Pixel Brazier Fire on Top
  ctx.fillStyle = '#475569';
  ctx.fillRect(-pillar.halfW + 1, -pillar.halfH - 44, w - 2, 10);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-pillar.halfW + 3, -pillar.halfH - 44, w - 6, 4);

  const flick = Math.round(Math.sin(Date.now() / 110 + pillar.x) * 2);
  pxLightHalo(ctx, 0, -pillar.halfH - 49, 18, 2, runeColor, 2, 0.2);
  ctx.fillStyle = runeColor;
  ctx.fillRect(-5, -pillar.halfH - 53 + flick, 10, 9);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(-2, -pillar.halfH - 51 + flick, 4, 5);

  ctx.restore();
}

/**
 * Render Crisp Pixel-Art Loot items (Ammo crate, Hearts, Coins, Keys, Potions)
 */
export function drawLoot(ctx: CanvasRenderingContext2D, item: LootItem) {
  ctx.save();
  ctx.translate(Math.round(item.x), Math.round(item.y));

  const bob = Math.round(Math.sin(Date.now() / 170 + item.id) * 3);
  pxEllipseFill(ctx, 0, 11, 8, 3, 2, 'rgba(0, 0, 0, 0.45)');
  ctx.translate(0, bob);

  if (item.type === 'ammo' || item.type === 'super_ammo') {
    pxRect(ctx, -9, -8, 18, 16, '#090d16', 1);
    ctx.fillStyle = item.type === 'super_ammo' ? '#ca8a04' : '#1e3a8a';
    ctx.fillRect(-8, -7, 16, 14);
    ctx.fillStyle = item.type === 'super_ammo' ? '#fde047' : '#60a5fa';
    ctx.fillRect(-6, -5, 12, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-4, -2, 2, 5);
    ctx.fillRect(2, -2, 2, 5);
  } else if (item.type === 'heart') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-8, -8, 16, 14);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-7, -7, 6, 6);
    ctx.fillRect(1, -7, 6, 6);
    ctx.fillRect(-8, -4, 16, 6);
    ctx.fillRect(-6, 2, 12, 4);
    ctx.fillRect(-3, 6, 6, 3);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(-5, -5, 3, 3);
  } else if (item.type === 'coin') {
    const spinWidth = Math.max(3, Math.round(Math.abs(Math.sin(Date.now() / 190 + item.id)) * 7 + 2));
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-spinWidth - 1, -9, spinWidth * 2 + 2, 18);
    ctx.fillStyle = '#ca8a04';
    ctx.fillRect(-spinWidth, -8, spinWidth * 2, 16);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-spinWidth + 1, -6, Math.max(2, (spinWidth - 1) * 2), 12);
  } else if (item.type === 'key') {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-5, -9, 10, 10);
    ctx.fillRect(-2, 0, 5, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-4, -8, 8, 8);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-2, -6, 4, 4);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-2, 0, 3, 11);
    ctx.fillRect(1, 4, 4, 3);
    ctx.fillRect(1, 8, 4, 3);
  } else if (item.type === 'potion') {
    pxLightHalo(ctx, 0, 0, 14, 2, '#34d399', 2, 0.22);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-3, -11, 6, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4, -8, 8, 3);
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(-8, -5, 16, 13);
    ctx.fillRect(-6, 8, 12, 2);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(-6, -3, 12, 9);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(-5, -1, 10, 6);
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(-4, -2, 2, 5);
    ctx.fillStyle = '#a7f3d0';
    ctx.fillRect(1, 0, 3, 3);
  }

  ctx.restore();
}

/**
 * Draw Golden Pixel-Art Treasure Chest in center of room after clearing waves
 */
export function drawTreasureChest(ctx: CanvasRenderingContext2D, x: number, y: number, opened: boolean) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  pxEllipseFill(ctx, 3, 14, 21, 8, 2, 'rgba(0, 0, 0, 0.55)');
  if (!opened) {
    pxLightHalo(ctx, 0, 0, 28, 3, '#fbbf24', 2, 0.18);
  }

  ctx.fillStyle = '#5c280b';
  ctx.fillRect(-16, -4, 32, 18);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-14, -4, 28, 12);

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-16, -5, 4, 19);
  ctx.fillRect(12, -5, 4, 19);
  ctx.fillRect(-16, 10, 32, 4);

  if (opened) {
    ctx.fillStyle = '#1c1008';
    ctx.fillRect(-14, -6, 28, 6);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-18, -20, 36, 13);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-16, -18, 32, 8);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-18, -20, 4, 13);
    ctx.fillRect(14, -20, 4, 13);
  } else {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-18, -16, 36, 8);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-18, -10, 36, 6);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-15, -15, 30, 2);
    ctx.fillRect(-4, -9, 8, 9);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-1, -6, 2, 4);
  }

  ctx.restore();
}

/**
 * Draw Interactive Pixel-Art Save Shrine (Altar de Guardado)
 */
export function drawSaveShrine(ctx: CanvasRenderingContext2D, x: number, y: number, saved: boolean) {
  const t = Date.now() / 240;
  const floatY = Math.round(Math.sin(t) * 3);
  const crystalMain = saved ? '#34d399' : '#38bdf8';
  const crystalGlow = saved ? '#10b981' : '#0ea5e9';

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  pxCircleOutline(ctx, 0, 4, 28, 2, saved ? 'rgba(52, 211, 153, 0.5)' : 'rgba(56, 189, 248, 0.5)', 1);
  pxEllipseFill(ctx, 0, 14, 18, 7, 2, 'rgba(0, 0, 0, 0.55)');

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-14, -2, 28, 16);
  ctx.fillStyle = '#334155';
  ctx.fillRect(-16, 10, 32, 6);
  ctx.fillStyle = '#475569';
  ctx.fillRect(-12, -4, 24, 4);
  ctx.fillStyle = crystalMain;
  ctx.fillRect(-6, 3, 12, 3);

  pxLightHalo(ctx, 0, -14 + floatY, 22, 3, crystalGlow, 3, 0.2);
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -28 + floatY },
      { x: 9, y: -14 + floatY },
      { x: 0, y: -3 + floatY },
      { x: -9, y: -14 + floatY },
    ],
    2,
    crystalMain
  );
  pxPolygonFill(
    ctx,
    [
      { x: -2, y: -23 + floatY },
      { x: 3, y: -15 + floatY },
      { x: -1, y: -9 + floatY },
      { x: -4, y: -15 + floatY },
    ],
    1,
    '#ffffff'
  );

  ctx.font = "7px 'Press Start 2P', monospace";
  ctx.textAlign = 'center';
  ctx.fillStyle = saved ? '#6ee7b7' : '#bae6fd';
  ctx.fillText(saved ? 'GUARDADO' : 'ALTAR', 0, 29);

  ctx.restore();
}

/**
 * Draw Dungeon Labyrinth Pixel-Art Exit Portal (Requires 5 Boss Keys to Unlock!)
 */
export function drawTrapdoor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  keysCollected: number = 5,
  keysRequired: number = 5
) {
  const isUnlocked = keysCollected >= keysRequired;
  const t = Date.now() / 220;

  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));

  pxCircleOutline(ctx, 0, 0, 50, 3, isUnlocked ? '#22d3ee' : '#f59e0b', 1);

  for (let i = 0; i < keysRequired; i++) {
    const ang = (Math.PI * 2 * i) / keysRequired - Math.PI / 2;
    const kx = Math.round(Math.cos(ang) * 50);
    const ky = Math.round(Math.sin(ang) * 50);
    const hasKey = i < keysCollected;

    if (hasKey) {
      pxLightHalo(ctx, kx, ky, 14, 2, '#fbbf24', 2, 0.25);
    }
    pxCircleFill(ctx, kx, ky, 7, 2, hasKey ? '#fbbf24' : '#1e293b');
    pxCircleOutline(ctx, kx, ky, 7, 2, hasKey ? '#fef08a' : '#475569', 1);
  }

  pxLightHalo(ctx, 0, 0, isUnlocked ? 44 : 26, 3, isUnlocked ? '#38bdf8' : '#b45309', 3, 0.2);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-30, -30, 60, 60);
  pxRectOutline(ctx, -30, -30, 60, 60, 2, isUnlocked ? '#38bdf8' : '#f59e0b', 2);

  ctx.fillStyle = '#020617';
  ctx.fillRect(-24, -24, 48, 48);

  if (isUnlocked) {
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(-20, -18, 40, 9);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(-16, -9, 32, 9);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(-12, 0, 24, 9);
    pxCircleFill(ctx, Math.cos(t) * 10, Math.sin(t) * 10, 5, 2, '#fef08a');
  } else {
    pxLine(ctx, -24, -24, 24, 24, 3, '#64748b', 2);
    pxLine(ctx, 24, -24, -24, 24, 3, '#64748b', 2);

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-9, -4, 18, 14);
    pxRingArc(ctx, 0, -5, 6, Math.PI, 0, 2, '#fde047', 1);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2, 0, 4, 6);
  }

  ctx.font = "9px 'Press Start 2P', monospace";
  ctx.textAlign = 'center';
  ctx.fillStyle = isUnlocked ? '#38bdf8' : '#fbbf24';
  ctx.fillText(isUnlocked ? '¡SALIDA ABIERTA!' : `LLAVES: ${keysCollected}/${keysRequired}`, 0, 68);

  ctx.restore();
}

/**
 * Draw Dungeon Room Floor, Walls, Biome Architecture, Shopkeeper Stall & Boss Chambers
 */
export function drawDungeonRoom(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  decorations: {
    x: number;
    y: number;
    type: 'skull' | 'torch' | 'rubble' | 'stain' | 'bones' | 'pillar_broken' | 'chains' | 'moss' | 'crate';
  }[],
  isCleared: boolean,
  doors: RoomDoor[],
  roomType: Room['type'] = 'combat',
  floorNumber: number = 1,
  bossVariant: number = 0
) {
  const wallThickness = 42;

  // Richer stone-gray & biome-tinted architectural palettes per Floor Number
  const biomeIdx = (floorNumber - 1) % 4;
  const palettes = [
    {
      // Piso 1: Catacumbas de Granito Gris & Azul Acero
      tileA: '#212734',
      tileB: '#1b202b',
      tileC: '#272e3d',
      crack: '#3b465c',
      wall: '#11151d',
      brick: '#262e3d',
      brickLit: '#374256',
      trim: '#4b5973',
      torch: '#f97316',
    },
    {
      // Piso 2: Cripta Basalto Gris & Carmesí
      tileA: '#271e24',
      tileB: '#1e161b',
      tileC: '#2f232b',
      crack: '#4a313f',
      wall: '#130c10',
      brick: '#31212a',
      brickLit: '#462e3b',
      trim: '#693c4f',
      torch: '#ef4444',
    },
    {
      // Piso 3: Sanctum Pizarra Gris & Violeta Arcano
      tileA: '#222136',
      tileB: '#1a192b',
      tileC: '#2a2842',
      crack: '#413e66',
      wall: '#100f1c',
      brick: '#2a2845',
      brickLit: '#3d3a63',
      trim: '#5b518c',
      torch: '#a855f7',
    },
    {
      // Piso 4+: Forja Ceniza Gris & Ámbar Infernal
      tileA: '#272320',
      tileB: '#1e1b18',
      tileC: '#302b26',
      crack: '#524436',
      wall: '#14100d',
      brick: '#332b24',
      brickLit: '#4a3d32',
      trim: '#6e523a',
      torch: '#f59e0b',
    },
  ];
  const pal =
    roomType === 'final_boss'
      ? [
          {
            // Archdemon Magma Obsidian Sanctum
            tileA: '#1a1114',
            tileB: '#120b0d',
            tileC: '#241418',
            crack: '#7f1d1d',
            wall: '#090506',
            brick: '#291418',
            brickLit: '#451a1e',
            trim: '#991b1b',
            torch: '#f97316',
          },
          {
            // Void Weaver Astral Abyss Sanctum
            tileA: '#131124',
            tileB: '#0c0b18',
            tileC: '#1b1733',
            crack: '#581c87',
            wall: '#06050d',
            brick: '#1e1938',
            brickLit: '#312659',
            trim: '#7e22ce',
            torch: '#c084fc',
          },
          {
            // Bone Sovereign Frozen Ossuary Sanctum
            tileA: '#111824',
            tileB: '#0b1019',
            tileC: '#182233',
            crack: '#1e40af',
            wall: '#05080d',
            brick: '#1b2638',
            brickLit: '#2c3d59',
            trim: '#0284c7',
            torch: '#38bdf8',
          },
          {
            // Plague Leviathan Blighted Trench Sanctum
            tileA: '#0f1c16',
            tileB: '#09120e',
            tileC: '#14261d',
            crack: '#166534',
            wall: '#050a08',
            brick: '#152b20',
            brickLit: '#224534',
            trim: '#15803d',
            torch: '#4ade80',
          },
        ][bossVariant % 4]
      : palettes[biomeIdx];

  // Floor Base
  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, width, height);

  // Multi-tone Stone Flagstone Grid with Chipped Bevels & Weathering Cracks
  const tileSize = 44;
  for (let x = wallThickness; x < width - wallThickness; x += tileSize) {
    for (let y = wallThickness; y < height - wallThickness; y += tileSize) {
      const gx = Math.floor(x / tileSize);
      const gy = Math.floor(y / tileSize);
      const hash = (gx * 73 + gy * 137) % 13;
      ctx.fillStyle = hash < 4 ? pal.tileC : (gx + gy) % 2 === 0 ? pal.tileA : pal.tileB;
      ctx.fillRect(x, y, tileSize, tileSize);

      // Subtle bevelled top-left stone catchlight & bottom-right shadow
      ctx.fillStyle = 'rgba(226, 232, 240, 0.045)';
      ctx.fillRect(x + 2, y + 2, tileSize - 5, 2);
      ctx.fillRect(x + 2, y + 2, 2, tileSize - 5);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(x + 3, y + tileSize - 3, tileSize - 4, 2);

      // Stepped Pixel Mortar grid
      ctx.fillStyle = 'rgba(9, 12, 18, 0.55)';
      ctx.fillRect(x, y, tileSize, 1);
      ctx.fillRect(x, y, 1, tileSize);

      // Occasional stone slab inner division or stepped pixel weathering crack
      if (hash === 2 || hash === 9) {
        pxLine(ctx, x + 8, y + 9, x + 20, y + 23, 2, pal.crack, 1);
        pxLine(ctx, x + 20, y + 23, x + 31, y + 17, 2, pal.crack, 1);
      } else if (hash === 5) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.06)';
        ctx.fillRect(x + 10, y + 10, 12, 8);
      }
    }
  }

  // 4-Way Stepped Pixel Perimeter Wall Shadows (Ambient Occlusion without smooth gradients)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(wallThickness, wallThickness, width - wallThickness * 2, 10);
  ctx.fillRect(wallThickness, wallThickness, 8, height - wallThickness * 2);
  ctx.fillRect(width - wallThickness - 8, wallThickness, 8, height - wallThickness * 2);
  ctx.fillRect(wallThickness, height - wallThickness - 6, width - wallThickness * 2, 6);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
  ctx.fillRect(wallThickness, wallThickness + 10, width - wallThickness * 2, 14);
  ctx.fillRect(wallThickness + 8, wallThickness, 8, height - wallThickness * 2);
  ctx.fillRect(width - wallThickness - 16, wallThickness, 8, height - wallThickness * 2);
  ctx.fillRect(wallThickness, height - wallThickness - 12, width - wallThickness * 2, 6);

  // Room-Specific Architectural Centerpiece & Carpets
  if (roomType === 'spawn') {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(-103, -72, 210, 150);
    ctx.fillStyle = 'rgba(30, 58, 138, 0.32)';
    ctx.fillRect(-105, -75, 210, 150);
    pxRectOutline(ctx, -105, -75, 210, 150, 2, 'rgba(56, 189, 248, 0.5)', 1);
    pxCircleOutline(ctx, 0, 0, 48, 3, 'rgba(251, 191, 36, 0.4)', 1);
    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.62)';
    ctx.fillText(`ENTRADA DEL PISO ${floorNumber}`, 0, 62);
    ctx.restore();
  } else if (roomType === 'shop') {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));

    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(-128, -82, 260, 170);
    ctx.fillStyle = 'rgba(88, 28, 135, 0.48)';
    ctx.fillRect(-130, -85, 260, 170);
    pxRectOutline(ctx, -126, -81, 252, 162, 2, '#fbbf24', 1);

    [-108, 80].forEach((cx) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cx + 3, -44, 28, 14);
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(cx, -50, 28, 16);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(cx, -64, 28, 14);
      pxRectOutline(ctx, cx, -64, 28, 30, 2, '#451a03', 1);
    });

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-100, -72, 5, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-90, -71, 5, 7);

    const nod = Math.round(Math.sin(Date.now() / 320) * 1.4);
    ctx.fillStyle = '#3b0764';
    ctx.fillRect(-6, -60 + nod, 12, 4);
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(-10, -56 + nod, 20, 6);
    ctx.fillStyle = '#6d28d9';
    ctx.fillRect(-12, -52 + nod, 24, 5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-2, -54 + nod, 4, 2);
    ctx.fillStyle = '#090514';
    ctx.fillRect(-9, -48 + nod, 18, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-6, -45 + nod, 3, 3);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(1, -46 + nod, 6, 5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(2, -45 + nod, 4, 3);
    ctx.fillStyle = '#9a3412';
    ctx.fillRect(-11, -38 + nod, 22, 4);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(-14, -34 + nod, 28, 14);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-9, -33 + nod, 18, 12);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-9, -34 + nod, 2, 12);
    ctx.fillRect(7, -34 + nod, 2, 12);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(-13, -24, 5, 4);
    ctx.fillRect(8, -24, 5, 4);

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(-58, 2, 122, 10);
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-60, -14, 120, 18);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-56, -12, 112, 12);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-62, -23, 124, 10);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(-60, -23, 120, 3);

    pxLightHalo(ctx, 46, -24, 28, 3, '#fbbf24', 3, 0.22);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(43, -29, 6, 8);

    ctx.font = "8px 'Press Start 2P', monospace";
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText('Bazar del Buhonero', 0, 62);
    ctx.restore();
  } else if (roomType === 'treasure') {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));
    ctx.fillStyle = 'rgba(153, 27, 27, 0.45)';
    ctx.fillRect(-150, -34, 300, 68);
    ctx.fillRect(-44, -100, 88, 200);
    pxRectOutline(ctx, -150, -34, 300, 68, 2, '#fbbf24', 1);
    ctx.restore();
  } else if (roomType === 'exit') {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));
    pxCircleOutline(ctx, 0, 0, 92, 3, 'rgba(34, 211, 238, 0.34)', 1);
    pxCircleOutline(ctx, 0, 0, 72, 3, 'rgba(251, 191, 36, 0.32)', 1);
    ctx.restore();
  } else if (roomType === 'final_boss') {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));
    const bossColors = ['#f97316', '#c084fc', '#38bdf8', '#4ade80'];
    const ritualColor = isCleared ? 'rgba(56, 189, 248, 0.35)' : bossColors[bossVariant % bossColors.length];
    const pulse = 0.65 + Math.sin(Date.now() / 280) * 0.25;

    ctx.globalAlpha = isCleared ? 0.3 : 0.45 * pulse;
    pxCircleOutline(ctx, 0, 0, 175, 4, ritualColor, 1);
    pxCircleOutline(ctx, 0, 0, 130, 3, ritualColor, 1);

    for (let s = 0; s < 8; s++) {
      const ang = (Math.PI * 2 * s) / 8;
      const angNext = (Math.PI * 2 * (s + 3)) / 8;
      pxLine(ctx, Math.cos(ang) * 130, Math.sin(ang) * 130, Math.cos(angNext) * 130, Math.sin(angNext) * 130, 3, ritualColor, 1);
    }

    ctx.globalAlpha = 0.5;
    for (let cIdx = 0; cIdx < 6; cIdx++) {
      const ang = (Math.PI * 2 * cIdx) / 6 + 0.3;
      const x1 = Math.cos(ang) * 135;
      const y1 = Math.sin(ang) * 135;
      const x2 = Math.cos(ang + 0.08) * 240;
      const y2 = Math.sin(ang + 0.08) * 240;
      const x3 = Math.cos(ang - 0.05) * 320;
      const y3 = Math.sin(ang - 0.05) * 320;
      pxLine(ctx, x1, y1, x2, y2, 3, pal.crack, 1);
      pxLine(ctx, x2, y2, x3, y3, 3, pal.crack, 1);
    }
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(Math.round(width / 2), Math.round(height / 2));
    const bossColors = ['#ef4444', '#fb7185', '#c084fc', '#f97316', '#fbbf24'];
    const ritualColor =
      roomType === 'boss'
        ? bossColors[bossVariant % bossColors.length]
        : isCleared
        ? 'rgba(56, 189, 248, 0.2)'
        : 'rgba(239, 68, 68, 0.34)';
    pxCircleOutline(ctx, 0, 0, roomType === 'boss' ? 78 : 54, 3, ritualColor, 1);
    pxCircleOutline(ctx, 0, 0, roomType === 'boss' ? 54 : 38, 3, ritualColor, 1);

    const starR = roomType === 'boss' ? 54 : 38;
    for (let s = 0; s < 5; s++) {
      const ang = (Math.PI * 2 * s) / 5 - Math.PI / 2;
      const angNext = (Math.PI * 2 * (s + 2)) / 5 - Math.PI / 2;
      pxLine(ctx, Math.cos(ang) * starR, Math.sin(ang) * starR, Math.cos(angNext) * starR, Math.sin(angNext) * starR, 2, ritualColor, 1);
    }
    ctx.restore();
  }

  // Pixel-Art Floor Decorations
  decorations.forEach((dec) => {
    const dx = Math.round(Math.max(wallThickness + 24, Math.min(width - wallThickness - 24, dec.x)));
    const dy = Math.round(Math.max(wallThickness + 24, Math.min(height - wallThickness - 24, dec.y)));
    if (dec.type === 'stain') {
      pxEllipseFill(
        ctx,
        dx,
        dy,
        16,
        11,
        2,
        roomType === 'treasure' ? 'rgba(245, 158, 11, 0.25)' : 'rgba(127, 29, 29, 0.42)'
      );
      pxCircleFill(ctx, dx + 5, dy + 3, 6, 2, 'rgba(69, 10, 10, 0.45)');
    } else if (dec.type === 'skull') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(dx - 5, dy + 2, 10, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(dx - 5, dy - 5, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(dx - 4, dy + 2, 8, 2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(dx - 3, dy - 2, 2, 2);
      ctx.fillRect(dx + 1, dy - 2, 2, 2);
      ctx.fillRect(dx - 2, dy + 2, 4, 2);
    } else if (dec.type === 'bones') {
      pxLine(ctx, dx - 7, dy - 3, dx + 7, dy + 3, 2, '#cbd5e1', 1);
      pxLine(ctx, dx - 6, dy + 3, dx + 6, dy - 3, 2, '#94a3b8', 1);
      pxRect(ctx, dx - 8, dy - 4, 3, 3, '#e2e8f0', 1);
      pxRect(ctx, dx + 6, dy + 2, 3, 3, '#e2e8f0', 1);
    } else if (dec.type === 'rubble') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(dx - 9, dy - 4, 16, 9);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(dx - 6, dy - 7, 9, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(dx - 5, dy - 7, 5, 2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx + 4, dy - 2, 6, 5);
    } else if (dec.type === 'pillar_broken') {
      pxEllipseFill(ctx, dx + 4, dy + 8, 13, 6, 2, 'rgba(0,0,0,0.48)');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(dx - 11, dy + 2, 22, 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(dx - 9, dy - 6, 18, 10);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(dx - 9, dy - 10, 9, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx, dy - 8, 9, 4);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(dx - 8, dy - 10, 5, 2);
    } else if (dec.type === 'chains') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(dx - 10, dy - 1, 18, 5);
      pxRectOutline(ctx, dx - 9, dy - 4, 6, 4, 1, '#64748b', 1);
      pxRectOutline(ctx, dx - 4, dy - 2, 6, 4, 1, '#64748b', 1);
      pxRectOutline(ctx, dx + 1, dy - 4, 6, 4, 1, '#94a3b8', 1);
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx - 11, dy - 5, 3, 6);
    } else if (dec.type === 'moss') {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(dx - 8, dy - 2, 15, 7);
      ctx.fillStyle = '#3f6212';
      ctx.fillRect(dx - 9, dy - 5, 11, 7);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(dx - 6, dy - 4, 7, 4);
      ctx.fillStyle = '#475569';
      ctx.fillRect(dx + 2, dy - 2, 6, 5);
    } else if (dec.type === 'crate') {
      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(dx - 5, dy + 4, 18, 7);
      ctx.fillStyle = '#5c280b';
      ctx.fillRect(dx - 8, dy - 1, 16, 8);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(dx - 8, dy - 10, 16, 9);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(dx - 6, dy - 8, 12, 5);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(dx - 8, dy - 10, 16, 2);
      ctx.fillRect(dx - 8, dy - 1, 16, 2);
      pxLine(ctx, dx - 6, dy - 8, dx + 6, dy - 2, 2, '#451a03', 1);
    } else if (dec.type === 'torch') {
      pxEllipseFill(ctx, dx + 2, dy + 5, 7, 4, 2, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = '#334155';
      ctx.fillRect(dx - 5, dy - 3, 10, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(dx - 4, dy - 5, 8, 3);
      const flick = Math.round(Math.sin(Date.now() / 110 + dx));
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(dx - 2, dy - 9 + flick, 5, 5);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(dx - 1, dy - 8 + flick, 2, 3);
    }
  });

  // Four True 2.5D Pixel Gothic Stone Columns
  const pillarOffsetX = Math.round(width * 0.17);
  const pillarOffsetY = Math.round(height * 0.22);
  const pillars =
    roomType === 'final_boss'
      ? []
      : [
          { x: wallThickness + pillarOffsetX, y: wallThickness + pillarOffsetY },
          { x: width - wallThickness - pillarOffsetX, y: wallThickness + pillarOffsetY },
          { x: wallThickness + pillarOffsetX, y: height - wallThickness - pillarOffsetY },
          { x: width - wallThickness - pillarOffsetX, y: height - wallThickness - pillarOffsetY },
        ];

  const runeInlayColor =
    roomType === 'boss'
      ? '#ef4444'
      : roomType === 'exit'
      ? '#22d3ee'
      : roomType === 'treasure'
      ? '#fbbf24'
      : roomType === 'shop'
      ? '#c084fc'
      : '#64748b';

  pillars.forEach((p) => {
    pxPolygonFill(
      ctx,
      [
        { x: p.x - 14, y: p.y + 12 },
        { x: p.x + 15, y: p.y + 12 },
        { x: p.x + 26, y: p.y + 24 },
        { x: p.x - 4, y: p.y + 24 },
      ],
      2,
      'rgba(0, 0, 0, 0.52)'
    );

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(p.x - 15, p.y + 8, 30, 8);
    ctx.fillStyle = '#475569';
    ctx.fillRect(p.x - 15, p.y + 6, 30, 3);

    ctx.fillStyle = pal.brickLit;
    ctx.fillRect(p.x - 11, p.y - 11, 11, 18);
    ctx.fillStyle = pal.brick;
    ctx.fillRect(p.x, p.y - 11, 11, 18);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(p.x - 6, p.y - 10, 2, 16);
    ctx.fillRect(p.x + 4, p.y - 10, 2, 16);

    ctx.fillStyle = runeInlayColor;
    ctx.fillRect(p.x - 6, p.y - 2, 12, 4);

    ctx.fillStyle = '#64748b';
    ctx.fillRect(p.x - 15, p.y - 20, 30, 7);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(p.x - 14, p.y - 20, 28, 3);
    ctx.fillStyle = '#334155';
    ctx.fillRect(p.x - 15, p.y - 13, 30, 4);
  });

  // Outer 2.5D Masonry Walls
  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, width, wallThickness);
  ctx.fillRect(0, height - wallThickness, width, wallThickness);
  ctx.fillRect(0, 0, wallThickness, height);
  ctx.fillRect(width - wallThickness, 0, wallThickness, height);

  for (let bx = 0; bx < width; bx += 36) {
    ctx.fillStyle = (bx / 36) % 2 === 0 ? pal.brickLit : pal.brick;
    ctx.fillRect(bx + 2, 3, 32, 13);
    ctx.fillStyle = pal.brick;
    ctx.fillRect((bx + 18) % width, 20, 32, 18);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(bx + 2, 17, 32, 2);

    ctx.fillStyle = (bx / 36) % 2 === 0 ? pal.brickLit : pal.brick;
    ctx.fillRect(bx + 2, height - wallThickness + 4, 32, 15);
    ctx.fillStyle = (bx / 36) % 2 === 0 ? pal.brick : pal.brickLit;
    ctx.fillRect((bx + 18) % width, height - wallThickness + 22, 32, 15);
  }
  for (let by = wallThickness; by < height - wallThickness; by += 32) {
    ctx.fillStyle = Math.floor(by / 32) % 2 === 0 ? pal.brick : pal.brickLit;
    ctx.fillRect(4, by + 2, 16, 28);
    ctx.fillRect(width - wallThickness + 4, by + 2, 16, 28);
    ctx.fillStyle = Math.floor(by / 32) % 2 === 0 ? pal.brickLit : pal.brick;
    ctx.fillRect(22, by + 10, 16, 20);
    ctx.fillRect(width - wallThickness + 22, by + 10, 16, 20);
  }

  ctx.fillStyle = pal.trim;
  ctx.fillRect(wallThickness, wallThickness - 3, width - wallThickness * 2, 3);
  pxRectOutline(ctx, wallThickness, wallThickness, width - wallThickness * 2, height - wallThickness * 2, 2, pal.trim, 2);

  // Ambient Drifting Pixel Dust Motes
  const dustT = Date.now() / 1000;
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const mx = Math.round(wallThickness + 30 + ((i * 197 + Math.floor(dustT * 14 * ((i % 2) + 1))) % (width - wallThickness * 2 - 60)));
    const my = Math.round(wallThickness + 24 + ((i * 113 + Math.sin(dustT + i) * 18 + height) % (height - wallThickness * 2 - 48)));
    ctx.fillStyle = i % 4 === 0 ? pal.torch : 'rgba(203, 213, 225, 0.35)';
    ctx.globalAlpha = 0.25 + Math.sin(dustT * 2 + i) * 0.12;
    ctx.fillRect(mx, my, 2, 2);
  }
  ctx.restore();

  // Doors Rendering
  const doorWidth = 72;

  doors.forEach((door) => {
    let dx = 0;
    let dy = 0;
    let dw = doorWidth;
    let dh = wallThickness;
    let isVertical = false;

    if (door.side === 'top') {
      dx = width / 2 - doorWidth / 2;
      dy = 0;
    } else if (door.side === 'bottom') {
      dx = width / 2 - doorWidth / 2;
      dy = height - wallThickness;
    } else if (door.side === 'left') {
      dx = 0;
      dy = height / 2 - doorWidth / 2;
      dw = wallThickness;
      dh = doorWidth;
      isVertical = true;
    } else if (door.side === 'right') {
      dx = width - wallThickness;
      dy = height / 2 - doorWidth / 2;
      dw = wallThickness;
      dh = doorWidth;
      isVertical = true;
    }

    let doorBorder = isCleared ? '#0284c7' : '#991b1b';
    let doorGlow = isCleared ? '#38bdf8' : '#ef4444';

    if (door.isBossDoor) {
      doorBorder = '#dc2626';
      doorGlow = '#ef4444';
    } else if (door.isMinibossDoor) {
      doorBorder = '#9333ea';
      doorGlow = '#c084fc';
    } else if (door.isExitDoor) {
      doorBorder = '#d97706';
      doorGlow = '#fbbf24';
    }

    ctx.save();
    if (isCleared) {
      ctx.fillStyle = door.isBossDoor
        ? 'rgba(239, 68, 68, 0.14)'
        : door.isExitDoor
        ? 'rgba(251, 191, 36, 0.15)'
        : 'rgba(56, 189, 248, 0.12)';
      if (door.side === 'top') ctx.fillRect(dx + 6, wallThickness, dw - 12, 22);
      else if (door.side === 'bottom') ctx.fillRect(dx + 6, height - wallThickness - 22, dw - 12, 22);
      else if (door.side === 'left') ctx.fillRect(wallThickness, dy + 6, 22, dh - 12);
      else if (door.side === 'right') ctx.fillRect(width - wallThickness - 22, dy + 6, 22, dh - 12);
    }

    ctx.fillStyle = '#090b10';
    ctx.fillRect(dx - 3, dy - 3, dw + 6, dh + 6);
    ctx.fillStyle = isCleared ? '#05070c' : '#1e1b4b';
    ctx.fillRect(dx, dy, dw, dh);
    pxRectOutline(ctx, dx, dy, dw, dh, 2, doorGlow, door.isBossDoor || door.isExitDoor ? 2 : 1);

    if (door.isBossDoor || door.isMinibossDoor) {
      const cx = Math.round(dx + dw / 2);
      const cy = Math.round(dy + dh / 2);
      pxLightHalo(ctx, cx, cy, 20, 2, doorGlow, 2, 0.24);
      pxCircleFill(ctx, cx, cy, 10, 2, door.isBossDoor ? '#ef4444' : '#c084fc');
      pxPolygonFill(
        ctx,
        [
          { x: cx - 8, y: cy - 4 },
          { x: cx - 16, y: cy - 14 },
          { x: cx - 4, y: cy - 8 },
        ],
        2,
        '#fbbf24'
      );
      pxPolygonFill(
        ctx,
        [
          { x: cx + 8, y: cy - 4 },
          { x: cx + 16, y: cy - 14 },
          { x: cx + 4, y: cy - 8 },
        ],
        2,
        '#fbbf24'
      );
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 4, cy - 2, 2, 2);
      ctx.fillRect(cx + 2, cy - 2, 2, 2);
    } else if (door.isExitDoor) {
      const cx = Math.round(dx + dw / 2);
      const cy = Math.round(dy + dh / 2);
      pxLightHalo(ctx, cx, cy, 20, 2, '#fbbf24', 2, 0.24);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(cx - 7, cy - 7, 14, 14);
      pxCircleFill(ctx, cx, cy - 1, 3, 1, '#0f172a');
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - 1, cy, 3, 5);
    }

    if (isCleared) {
      pxLightHalo(ctx, dx + dw / 2, dy + dh / 2, 12, 2, doorGlow, 2, 0.2);
      ctx.fillStyle = doorGlow;
      ctx.fillRect(Math.round(dx + dw / 2 - 4), Math.round(dy + dh / 2 - 4), 8, 8);
    } else {
      if (isVertical) {
        pxLine(ctx, dx, dy + 18, dx + dw, dy + 18, 2, doorBorder, 1);
        pxLine(ctx, dx, dy + 36, dx + dw, dy + 36, 2, doorBorder, 1);
        pxLine(ctx, dx, dy + 54, dx + dw, dy + 54, 2, doorBorder, 1);
      } else {
        pxLine(ctx, dx + 18, dy, dx + 18, dy + dh, 2, doorBorder, 1);
        pxLine(ctx, dx + 36, dy, dx + 36, dy + dh, 2, doorBorder, 1);
        pxLine(ctx, dx + 54, dy, dx + 54, dy + dh, 2, doorBorder, 1);
      }
    }
    ctx.restore();
  });

  // Corner & Wall Torches with Stepped Pixel Flame Halos
  const t = Date.now() / 120;
  const torchPositions =
    roomType === 'final_boss'
      ? [
          { x: wallThickness * 2.5, y: wallThickness / 2 },
          { x: width / 2 - 220, y: wallThickness / 2 },
          { x: width / 2 + 220, y: wallThickness / 2 },
          { x: width - wallThickness * 2.5, y: wallThickness / 2 },
          { x: wallThickness * 2.5, y: height - wallThickness / 2 },
          { x: width / 2 - 220, y: height - wallThickness / 2 },
          { x: width / 2 + 220, y: height - wallThickness / 2 },
          { x: width - wallThickness * 2.5, y: height - wallThickness / 2 },
        ]
      : [
          { x: wallThickness * 2.2, y: wallThickness / 2 },
          { x: width - wallThickness * 2.2, y: wallThickness / 2 },
          { x: wallThickness * 2.2, y: height - wallThickness / 2 },
          { x: width - wallThickness * 2.2, y: height - wallThickness / 2 },
        ];

  torchPositions.forEach((pos) => {
    pxLightHalo(
      ctx,
      pos.x,
      pos.y,
      roomType === 'final_boss' ? 128 : 96,
      4,
      pal.torch,
      4,
      roomType === 'final_boss' ? 0.24 : 0.18
    );

    ctx.fillStyle = '#64748b';
    ctx.fillRect(Math.round(pos.x - 3), Math.round(pos.y - 2), 6, 8);

    const flameSize = Math.round(5 + Math.sin(t + pos.x) * 1.5);
    ctx.fillStyle = pal.torch;
    ctx.fillRect(Math.round(pos.x - flameSize / 2), Math.round(pos.y - 8), flameSize, flameSize + 3);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(Math.round(pos.x - 1), Math.round(pos.y - 7), 3, 3);
  });
}
