import { Enemy } from '../types/game';
import {
  pxCircleFill,
  pxCircleOutline,
  pxEllipseFill,
  pxLine,
  pxPolygonFill,
  pxRect,
  pxRectOutline,
  pxRingArc,
  pxSlashArc,
  pxSprite,
  snap,
} from './pixelPrimitives';

/**
 * Pure Pixel-Art Enemy & Boss Renderer
 * - 100% discrete pixel grid (zero smooth vector strokes, arcs, or curves)
 * - Articulated multi-part walk cycles driven by enemy.isMoving + enemy.walkPhase
 * - Multi-stage attack poses (telegraph windup -> strike + pixel smear -> recovery)
 */

interface AnimState {
  p: number;
  flash: boolean;
  c: (hex: string) => string;
  isMoving: boolean;
  walkPhase: number;
  walkCycle4: number; // 0..3 discrete stride frame when moving
  strideA: number; // -1..1
  strideB: number; // -1..1
  liftA: number; // 0..1
  liftB: number; // 0..1
  idleTick: number;
  breatheP: number;
  isWindup: boolean;
  isCharging: boolean;
  atkProg: number; // -1 when idle, 0..1 during attackAnimTimer
  swingPose: number; // -1 (windup) -> 0 (ready) -> 1..2 (strike/follow)
  isPhase2: boolean;
  isPhase3: boolean;
}

function getAnimState(enemy: Enemy): AnimState {
  const flash = Boolean(enemy.hitFlashTimer && enemy.hitFlashTimer > 0);
  const c = (hex: string) => (flash ? '#ffffff' : hex);
  const isMoving = Boolean(enemy.isMoving);
  const wp = enemy.walkPhase ?? 0;
  const strideA = isMoving ? Math.sin(wp) : 0;
  const strideB = -strideA;
  const liftA = isMoving ? Math.max(0, Math.cos(wp)) : 0;
  const liftB = isMoving ? Math.max(0, -Math.cos(wp)) : 0;
  const walkCycle4 = isMoving ? Math.floor(((wp / (Math.PI * 0.5)) % 4 + 4) % 4) : 0;
  const idleTick = Math.floor(Date.now() / 180) + enemy.id;
  const breatheP = Math.round(Math.sin(Date.now() / 260 + enemy.id * 0.6));

  let atkProg = -1;
  if (enemy.attackAnimTimer && enemy.attackAnimTimer > 0) {
    const maxA = enemy.attackMaxAnim && enemy.attackMaxAnim > 0 ? enemy.attackMaxAnim : 0.34;
    atkProg = Math.max(0, Math.min(1, 1 - enemy.attackAnimTimer / maxA));
  }
  const isWindup = Boolean(enemy.isTelegraphing);
  const isCharging = Boolean(enemy.isCharging);

  // Discrete swing pose: -1 (cocked back), 0 (guard), 1 (mid-slash), 2 (extended follow-through)
  let swingPose = 0;
  if (isWindup) swingPose = -1;
  else if (atkProg >= 0 && atkProg < 0.38) swingPose = 1;
  else if (atkProg >= 0.38 && atkProg < 0.78) swingPose = 2;

  const p = enemy.isFinalBoss ? 3 : enemy.isBoss ? 2.5 : 2;
  const isPhase2 = enemy.hp <= enemy.maxHp * 0.5;
  const isPhase3 = enemy.hp <= enemy.maxHp * 0.25;

  return {
    p,
    flash,
    c,
    isMoving,
    walkPhase: wp,
    walkCycle4,
    strideA,
    strideB,
    liftA,
    liftB,
    idleTick,
    breatheP,
    isWindup,
    isCharging,
    atkProg,
    swingPose,
    isPhase2,
    isPhase3,
  };
}

/**
 * Articulated pixel-art leg helper (thigh + knee + boot/hoof)
 */
function drawPixelLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  p: number,
  stride: number,
  lift: number,
  thighColor: string,
  bootColor: string,
  trimColor: string,
  widthCells: number = 3,
  heightCells: number = 5
) {
  const stepX = snap(stride * p * 2.2, p);
  const liftY = snap(lift * p * 1.8, p);
  const lx = snap(hipX + stepX, p);
  const ly = snap(hipY - liftY, p);
  const w = widthCells * p;
  const h = heightCells * p;

  // Outline
  pxRect(ctx, lx - p, ly - p, w + p * 2, h + p * 2, '#090d16', p);
  // Upper thigh
  pxRect(ctx, lx, ly, w, Math.max(p, Math.floor(h * 0.55)), thighColor, p);
  // Boot / hoof
  const bootY = ly + Math.max(p, Math.floor(h * 0.5));
  pxRect(ctx, lx, bootY, w + p, h - Math.floor(h * 0.5), bootColor, p);
  pxRect(ctx, lx, bootY, w, p, trimColor, p);
}

/**
 * Multi-frame pixel-art bat/demon wing
 */
function drawPixelDemonWing(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  side: -1 | 1,
  p: number,
  flapFrame: number, // 0=up, 1=mid, 2=down, 3=mid
  boneColor: string,
  membraneDark: string,
  membraneLit: string,
  scaleCells: number = 1
) {
  const s = scaleCells;
  const fY = flapFrame === 0 ? -4 : flapFrame === 2 ? 4 : 0;
  const spread = flapFrame === 1 || flapFrame === 3 ? 2 : flapFrame === 0 ? 0 : 1;

  // Wing membrane polygon rasterized cleanly onto pixel grid
  const pts = [
    { x: rootX, y: rootY },
    { x: rootX + side * (11 + spread * 2) * s * p, y: rootY + (-10 + fY) * s * p },
    { x: rootX + side * (14 + spread * 2) * s * p, y: rootY + (-2 + fY * 0.7) * s * p },
    { x: rootX + side * (9 + spread) * s * p, y: rootY + (5 + fY * 0.4) * s * p },
    { x: rootX + side * 4 * s * p, y: rootY + (2 + fY * 0.2) * s * p },
    { x: rootX, y: rootY + 5 * s * p },
  ];
  pxPolygonFill(ctx, pts, p, '#090d16');

  const innerPts = [
    { x: rootX + side * p, y: rootY + p },
    { x: rootX + side * (10 + spread * 2) * s * p, y: rootY + (-8 + fY) * s * p },
    { x: rootX + side * (12 + spread * 2) * s * p, y: rootY + (-2 + fY * 0.7) * s * p },
    { x: rootX + side * (8 + spread) * s * p, y: rootY + (3 + fY * 0.4) * s * p },
    { x: rootX + side * p, y: rootY + 4 * s * p },
  ];
  pxPolygonFill(ctx, innerPts, p, membraneDark);

  // Inner rib highlight
  pxLine(
    ctx,
    rootX + side * p,
    rootY + p,
    rootX + side * (9 + spread * 1.5) * s * p,
    rootY + (-5 + fY * 0.8) * s * p,
    p,
    membraneLit,
    1
  );
  // Top bone spar + wing claw tip
  pxLine(
    ctx,
    rootX,
    rootY,
    rootX + side * (11 + spread * 2) * s * p,
    rootY + (-10 + fY) * s * p,
    p,
    boneColor,
    Math.max(1, Math.round(s))
  );
  pxRect(
    ctx,
    rootX + side * (11 + spread * 2) * s * p - p * 0.5,
    rootY + (-11 + fY) * s * p,
    p * 1.5,
    p * 1.5,
    '#f8fafc',
    p
  );
}

/**
 * Pixel-art rotating melee weapon / scythe / cleaver / greatsword
 */
function drawPixelWeaponRotated(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  angle: number,
  p: number,
  kind: 'greatsword' | 'scythe' | 'cleaver' | 'axe' | 'bone_blade' | 'halberd',
  c: (hex: string) => string,
  accentColor: string,
  scale: number = 1
) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const pt = (lx: number, ly: number) => ({
    x: ox + (lx * cos - ly * sin) * p * scale,
    y: oy + (lx * sin + ly * cos) * p * scale,
  });
  const seg = (x0: number, y0: number, x1: number, y1: number, col: string, thick: number = 1) => {
    const a = pt(x0, y0);
    const b = pt(x1, y1);
    pxLine(ctx, a.x, a.y, b.x, b.y, p, c(col), thick);
  };
  const poly = (pts: [number, number][], col: string) => {
    pxPolygonFill(
      ctx,
      pts.map(([x, y]) => pt(x, y)),
      p,
      c(col)
    );
  };

  if (kind === 'greatsword') {
    // Hilt & crossguard
    seg(0, 3, 0, -2, '#78350f', 2);
    seg(-3, -2, 3, -2, '#fbbf24', 2);
    // Broad jagged magma blade
    poly(
      [
        [-2.2, -2],
        [2.2, -2],
        [2.4, -15],
        [0, -19],
        [-2.4, -15],
      ],
      '#090d16'
    );
    poly(
      [
        [-1.5, -2.5],
        [1.5, -2.5],
        [1.6, -14.5],
        [0, -17.5],
        [-1.6, -14.5],
      ],
      accentColor
    );
    seg(0, -3, 0, -15, '#fef08a', 1);
  } else if (kind === 'scythe') {
    // Obsidian & bone spine shaft
    seg(0, 6, 0, -15, '#090d16', 3);
    seg(0, 6, 0, -15, '#94a3b8', 2);
    // Skull collar
    poly(
      [
        [-1.8, -12],
        [1.8, -12],
        [1.8, -15.5],
        [-1.8, -15.5],
      ],
      '#e2e8f0'
    );
    // Sweeping crescent reaper blade
    poly(
      [
        [0, -15.5],
        [8, -14],
        [13, -9],
        [9, -6],
        [4, -10.5],
        [0, -11.5],
      ],
      '#090d16'
    );
    poly(
      [
        [0.5, -14.8],
        [7.5, -13.2],
        [11.8, -9.2],
        [8.5, -7.2],
        [4.2, -10.8],
        [0.5, -11.8],
      ],
      accentColor
    );
    seg(1, -14.5, 9, -11.5, '#f8fafc', 1);
  } else if (kind === 'cleaver') {
    seg(0, 4, 0, -11, '#475569', 2);
    poly(
      [
        [0, -12],
        [6.5, -12],
        [7, 1],
        [0, 1],
      ],
      '#090d16'
    );
    poly(
      [
        [0.6, -11],
        [5.6, -11],
        [6, 0],
        [0.6, 0],
      ],
      '#cbd5e1'
    );
    seg(5.4, -10, 5.4, -1, '#f8fafc', 1);
    poly(
      [
        [1, -3],
        [5.8, -3],
        [6, 0],
        [1, 0],
      ],
      accentColor
    );
  } else if (kind === 'axe') {
    seg(0, 6, 0, -12, '#090d16', 2);
    seg(0, 6, 0, -12, '#94a3b8', 1);
    poly(
      [
        [-6, -11],
        [6, -11],
        [7, -3],
        [1, -5],
        [-1, -5],
        [-7, -3],
      ],
      '#090d16'
    );
    poly(
      [
        [-5, -10],
        [5, -10],
        [6, -4],
        [1, -6],
        [-1, -6],
        [-6, -4],
      ],
      '#e2e8f0'
    );
    seg(-5.5, -9, -5.5, -5, accentColor, 1);
    seg(5.5, -9, 5.5, -5, accentColor, 1);
  } else if (kind === 'halberd') {
    seg(0, 7, 0, -16, '#78350f', 2);
    poly(
      [
        [-1.2, -14],
        [1.2, -14],
        [0, -20],
      ],
      '#fef08a'
    );
    poly(
      [
        [0.5, -14],
        [6, -12],
        [5, -6],
        [0.5, -9],
      ],
      accentColor
    );
  } else {
    // bone_blade
    poly(
      [
        [-1.5, 1],
        [1.5, 1],
        [2.2, -9],
        [0, -11],
        [-1.2, -9],
      ],
      '#090d16'
    );
    poly(
      [
        [-0.8, 0],
        [0.8, 0],
        [1.5, -8.5],
        [0, -10],
        [-0.8, -8.5],
      ],
      '#e2e8f0'
    );
    seg(0.8, -1, 0.8, -8.5, accentColor, 1);
  }
}

/* ============================================================================
 * SPRITE MATRICES FOR HIGH-DETAIL REGULAR ENEMIES & MINIONS
 * ============================================================================ */

const PAL_CRAWLER = {
  K: '#090d16',
  D: '#18181b',
  M: '#3f3f46',
  L: '#71717a',
  H: '#a1a1aa',
  R: '#ef4444',
  G: '#a3e635',
  W: '#f4f4f5',
};

const SPR_CRAWLER_BODY = [
  '....KKKKKK....',
  '..KKDMMMMDKK..',
  '.KDMHHHHHHMDK.',
  'KDMLLMMMMLLMDK',
  'KDMRRKKKKRRMDK',
  'KDMDDMMMMDDMDK',
  '.KDMMMMMMMMDK.',
  '..KKKKKKKKKK..',
];

const PAL_SPITTER = {
  K: '#090d16',
  D: '#1e293b',
  M: '#475569',
  L: '#94a3b8',
  H: '#e2e8f0',
  R: '#dc2626',
  Y: '#fef08a',
  W: '#ffffff',
};

const SPR_SPITTER_HEAD = [
  '.KK..........KK.',
  'KHK..KKKKKK..KHK',
  '.KHKDMMMMMMDKHK.',
  '..KKMMMMMMMMKK..',
  '..KDMMRRRRMMDK..',
  '.KDMMRRYYWRMMDK.',
  '.KDMDRRRRRRMDMK.',
  '..KDDDDDDDDDDK..',
];

const PAL_WARLOCK = {
  K: '#090d16',
  I: '#1e1b4b',
  P: '#312e81',
  B: '#4f46e5',
  G: '#fbbf24',
  S: '#e2e8f0',
  V: '#c084fc',
  W: '#ffffff',
};

const SPR_WARLOCK_COWL = [
  '.KK..........KK.',
  'KIK..KKKKKK..KIK',
  '.KIKIPPPPPPIKIK.',
  '..KKPBBBBBBPKK..',
  '..KIPKKKKKKPIK..',
  '..KPKKVVKKVVKK..',
  '..KPKKSSSSSSKK..',
  '...KKKSKSKSKK...',
];

const PAL_IMP = {
  K: '#090d16',
  D: '#7c2d12',
  O: '#ea580c',
  L: '#fb923c',
  Y: '#fef08a',
  H: '#fbbf24',
};

const SPR_IMP_BODY = [
  'KK........KK',
  'KHK.KKKK.KHK',
  '.KKDOOOODKK.',
  '..KDOLLLODK.',
  '..KYYOKKYYK.',
  '..KOOOOOOOK.',
  '..KDDYYDDDK.',
  '...KKKKKKK..',
];

const PAL_SENTINEL = {
  K: '#090d16',
  D: '#1e293b',
  S: '#334155',
  B: '#cbd5e1',
  W: '#f8fafc',
  C: '#38bdf8',
  R: '#ef4444',
};

const SPR_SKULL_HEAD = [
  '..KKKKKK..',
  '.KWWWWWWK.',
  'KWWBBBBWWK',
  'KWBKKBKKWK',
  'KWBCCBCCWK',
  '.KWWBBWWK.',
  '..KBKBKBK.',
  '..KKKKKKK.',
];

/* ============================================================================
 * MAIN PIXEL-ART ENEMY & BOSS ENTRYPOINT
 * ============================================================================ */

export function drawPixelEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy) {
  const st = getAnimState(enemy);
  const { p, c } = st;

  ctx.save();
  ctx.translate(Math.round(enemy.x), Math.round(enemy.y));

  const isVexorSubmerged =
    enemy.type === 'final_boss_plague_leviathan' &&
    ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0);

  // 1. Crisp Pixelated Ground Shadow (no smooth ellipse!)
  if (!isVexorSubmerged) {
    pxEllipseFill(
      ctx,
      0,
      enemy.radius * 0.88,
      enemy.radius * 0.96,
      Math.max(4, enemy.radius * 0.36),
      p,
      'rgba(0, 0, 0, 0.5)'
    );
  }

  // 2. Stun Orbiting Pixel Stars
  if (enemy.stunnedTimer && enemy.stunnedTimer > 0) {
    const tStun = Date.now() / 110;
    for (let i = 0; i < 3; i++) {
      const sa = tStun + (Math.PI * 2 * i) / 3;
      const sx = Math.cos(sa) * (enemy.radius * 0.6 + 6);
      const sy = -enemy.radius - 12 + Math.sin(sa) * 4;
      pxRect(ctx, sx - p, sy - p, p * 2, p * 2, '#fde047', p);
      pxRect(ctx, sx, sy, p, p, '#ffffff', p);
    }
  }

  // 3. Telegraph Indicators (pixel dashed aim line or warning ring)
  if (enemy.isTelegraphing && !isVexorSubmerged) {
    if (enemy.type === 'charger' && enemy.telegraphX !== undefined && enemy.telegraphY !== undefined) {
      pxLine(
        ctx,
        0,
        0,
        enemy.telegraphX * 220,
        enemy.telegraphY * 220,
        3,
        'rgba(239, 68, 68, 0.85)',
        1,
        4,
        Math.floor(Date.now() / 50)
      );
    } else {
      const pulseR = enemy.radius + 7 + (Math.floor(Date.now() / 80) % 2) * 3;
      pxCircleOutline(ctx, 0, 0, pulseR, 2, 'rgba(251, 191, 36, 0.92)', 1, 10);
    }
  }

  // 4. Nyxara 5-second Phase Shield (100% Pixel-Art Barrier + Danger Blast Ring)
  if (enemy.shieldTimer && enemy.shieldTimer > 0 && (enemy.shieldHp ?? 0) > 0) {
    const urgent = enemy.shieldTimer <= 1.35;
    const blink = Math.floor(Date.now() / (urgent ? 60 : 140)) % 2 === 0;
    const blastRadius = 185;

    pxCircleOutline(
      ctx,
      0,
      0,
      blastRadius,
      3,
      urgent ? (blink ? 'rgba(244, 63, 94, 0.9)' : 'rgba(251, 113, 133, 0.45)') : 'rgba(217, 70, 239, 0.48)',
      1,
      14
    );
    const domeR = enemy.radius + 14;
    ctx.save();
    ctx.globalAlpha = urgent ? (blink ? 0.25 : 0.14) : 0.16;
    pxCircleFill(ctx, 0, 0, domeR, 3, urgent ? '#f43f5e' : '#38bdf8');
    ctx.restore();
    pxCircleOutline(ctx, 0, 0, domeR, 2, urgent ? '#fb7185' : '#67e8f9', 2);

    const rot = Date.now() / 260;
    for (let i = 0; i < 4; i++) {
      const a = rot + (Math.PI * i) / 2;
      pxRingArc(ctx, 0, 0, domeR + 5, a - 0.35, a + 0.35, 2, urgent ? '#fda4af' : '#e879f9', 2);
    }
  }

  const flip = enemy.facing === 'left' ? -1 : 1;
  ctx.scale(flip, 1);

  if (enemy.type === 'crawler') {
    drawPixelCrawler(ctx, enemy, st);
  } else if (enemy.type === 'spitter') {
    drawPixelSpitter(ctx, enemy, st);
  } else if (enemy.type === 'charger') {
    drawPixelCharger(ctx, enemy, st);
  } else if (enemy.type === 'bloat') {
    drawPixelBloat(ctx, enemy, st);
  } else if (enemy.type === 'warlock') {
    drawPixelWarlock(ctx, enemy, st);
  } else if (enemy.type === 'miniboss_butcher' && !enemy.isBoss) {
    drawPixelButcher(ctx, enemy, st, false);
  } else if (enemy.type === 'minion_ember_imp') {
    drawPixelEmberImp(ctx, enemy, st);
  } else if (enemy.type === 'minion_void_stalker') {
    drawPixelVoidStalker(ctx, enemy, st);
  } else if (enemy.type === 'minion_bone_sentinel') {
    drawPixelBoneSentinel(ctx, enemy, st);
  } else if (enemy.type === 'minion_plague_cyst') {
    drawPixelPlagueCyst(ctx, enemy, st);
  } else if (enemy.isFinalBoss) {
    drawPixelFinalBoss(ctx, enemy, st);
  } else if (enemy.isBoss) {
    drawPixelLabyrinthBoss(ctx, enemy, st);
  }

  // Mini Pixel Health Bar above regular enemies & minibosses
  if (!enemy.isBoss && enemy.hp < enemy.maxHp) {
    ctx.restore();
    ctx.save();
    const bx = Math.round(enemy.x);
    const by = Math.round(enemy.y - enemy.radius - 10);
    pxRect(ctx, bx - 15, by, 30, 6, '#090d16', 1);
    pxRect(ctx, bx - 14, by + 1, Math.max(1, Math.round(28 * (enemy.hp / enemy.maxHp))), 4, enemy.isMiniboss ? '#f59e0b' : c('#ef4444'), 1);
    ctx.restore();
    return;
  }

  ctx.restore();
}

/* ============================================================================
 * REGULAR ENEMIES & MINIONS
 * ============================================================================ */

function drawPixelCrawler(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, walkPhase, isWindup, isCharging, swingPose } = st;
  const gait = isMoving ? Math.sin(walkPhase * 1.4) : 0;
  const bounce = isMoving ? -Math.abs(Math.round(Math.sin(walkPhase * 1.4))) * p : 0;
  const lungeX = isCharging ? p * 3 : isWindup ? -p * 2 : 0;

  // 6 Jointed Pixel Arachnid Legs (alternating tripod gait ONLY while walking!)
  const legPairs = [
    { hx: 4, hy: 2, kx: 10, ky: -10, fx: 15, fy: -4, phase: 1 },
    { hx: 0, hy: 2, kx: 1, ky: -12, fx: 5, fy: -15, phase: -1 },
    { hx: -5, hy: 2, kx: -12, ky: -10, fx: -16, fy: -3, phase: 1 },
  ];
  for (const side of [-1, 1] as const) {
    for (const leg of legPairs) {
      const w = gait * leg.phase * side * p * 2.2;
      const hx = leg.hx * p * 0.5 + lungeX;
      const hy = leg.hy * side * p * 0.5;
      const kx = leg.kx * p * 0.5 + w * 0.45 + lungeX;
      const ky = leg.ky * side * p * 0.5 + w * 0.35;
      const fx = leg.fx * p * 0.5 + w + lungeX;
      const fy = leg.fy * side * p * 0.5 + w * 0.5;
      pxLine(ctx, hx, hy, kx, ky, p, c('#090d16'), 2);
      pxLine(ctx, kx, ky, fx, fy, p, c('#27272a'), 1);
      pxRect(ctx, fx - p * 0.5, fy - p * 0.5, p, p, c('#71717a'), p);
    }
  }

  // Segmented Scorpion Tail (curls back on windup, whips forward on pounce strike!)
  const tailWhipX = swingPose === 1 || isCharging ? p * 4 : isWindup ? -p * 3 : 0;
  const tailWhipY = swingPose === 1 || isCharging ? -p * 2 : isWindup ? -p * 4 : 0;
  pxRect(ctx, -14 + lungeX, -4 + bounce, p * 3, p * 3, c('#27272a'), p);
  pxRect(ctx, -18 + lungeX + tailWhipX * 0.5, -10 + bounce + tailWhipY * 0.5, p * 2.5, p * 3.5, c('#3f3f46'), p);
  // Venomous pixel stinger barb
  pxRect(ctx, -16 + lungeX + tailWhipX, -15 + bounce + tailWhipY, p * 2, p * 2.5, c('#a3e635'), p);
  pxRect(ctx, -12 + lungeX + tailWhipX, -16 + bounce + tailWhipY, p * 2, p, c('#fef08a'), p);

  // Detailed Chitin Carapace Sprite
  pxSprite(ctx, lungeX, bounce, p, SPR_CRAWLER_BODY, PAL_CRAWLER, { centered: true, flashWhite: st.flash });

  // Snapping Pixel Mandibles
  const snapJaw = swingPose === 1 || isCharging ? p : isMoving ? Math.round(Math.sin(walkPhase * 2)) * p * 0.5 : 0;
  pxRect(ctx, 10 + lungeX, -6 + bounce + snapJaw, p * 3, p * 1.5, c('#e4e4e7'), p);
  pxRect(ctx, 10 + lungeX, 3 + bounce - snapJaw, p * 3, p * 1.5, c('#e4e4e7'), p);
}

function drawPixelSpitter(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, walkPhase, swingPose, idleTick } = st;
  const flapSpeed = isMoving ? walkPhase * 1.6 : Date.now() / 160;
  const flapFrame = Math.floor(((flapSpeed / (Math.PI * 0.5)) % 4 + 4) % 4);
  const hoverY = snap(Math.sin(Date.now() / 210) * 3, p);
  const recoilX = swingPose === 1 ? -p : 0;

  ctx.save();
  ctx.translate(recoilX, hoverY);

  // Flapping Pixel Demon Bat Wings (4-frame discrete animation)
  drawPixelDemonWing(ctx, -4, -3, -1, p, flapFrame, c('#94a3b8'), c('#4c0519'), c('#9f1239'), 0.9);
  drawPixelDemonWing(ctx, 4, -3, 1, p, flapFrame, c('#94a3b8'), c('#4c0519'), c('#9f1239'), 0.75);

  // Perched stone claws underneath
  const clawSwing = isMoving ? Math.round(Math.sin(walkPhase)) * p : 0;
  pxRect(ctx, -8, 10 + clawSwing, p * 2, p * 2.5, c('#1e293b'), p);
  pxRect(ctx, 4, 10 - clawSwing, p * 2, p * 2.5, c('#1e293b'), p);

  // Articulated Lower Jaw (drops wide open during spit attack!)
  const jawDrop = swingPose === 1 ? p * 3.5 : swingPose === 2 ? p * 2 : isMoving && idleTick % 4 === 0 ? p * 0.5 : 0;
  if (jawDrop > 0) {
    // Glowing crimson throat ember inside open mouth
    pxRect(ctx, -4, 4, p * 5, p * 2 + jawDrop * 0.5, c('#ef4444'), p);
    pxRect(ctx, -2, 5, p * 3, p + jawDrop * 0.3, c('#fef08a'), p);
  }
  pxRect(ctx, -6, 6 + jawDrop, p * 7, p * 2.5, c('#090d16'), p);
  pxRect(ctx, -5, 6.5 + jawDrop, p * 6, p * 1.5, c('#334155'), p);
  pxRect(ctx, -4, 5 + jawDrop, p, p * 1.5, c('#f8fafc'), p);
  pxRect(ctx, 0, 5 + jawDrop, p, p * 1.5, c('#f8fafc'), p);
  pxRect(ctx, 4, 5 + jawDrop, p, p * 1.5, c('#f8fafc'), p);

  // Horned Gargoyle Skull Sprite
  pxSprite(ctx, 0, -4, p, SPR_SPITTER_HEAD, PAL_SPITTER, { centered: true, flashWhite: st.flash });

  ctx.restore();
}

function drawPixelCharger(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, strideA, strideB, liftA, liftB, isWindup, isCharging, breatheP } = st;
  const crouchY = isWindup ? p * 2 : isCharging ? p : breatheP;
  const leanX = isCharging ? p * 3 : isWindup ? -p * 2 : isMoving ? p : 0;

  // Articulated Stomping Iron Hooves (scrape back when telegraphing!)
  const scrape = isWindup ? Math.sin(Date.now() / 55) * 0.8 : 0;
  drawPixelLeg(ctx, -11, 9, p, isCharging ? 1 : strideA + scrape, liftA, '#1e293b', '#090d16', '#94a3b8', 3, 4);
  drawPixelLeg(ctx, 3, 9, p, isCharging ? -1 : strideB, liftB, '#1e293b', '#090d16', '#94a3b8', 3, 4);

  // Broad Armored Iron Cuirass
  const bodyCol = isCharging ? '#991b1b' : '#334155';
  const trimCol = isCharging ? '#f97316' : '#64748b';
  pxRect(ctx, -14 + leanX * 0.4, -10 + crouchY, 28, 22, c('#090d16'), p);
  pxRect(ctx, -12 + leanX * 0.4, -8 + crouchY, 24, 18, c(bodyCol), p);
  pxRect(ctx, -12 + leanX * 0.4, -8 + crouchY, 24, 4, c(trimCol), p);
  // Riveted furnace vents
  pxRect(ctx, -8 + leanX * 0.4, -1 + crouchY, 16, 4, c(isCharging || isWindup ? '#fef08a' : '#f97316'), p);
  pxRect(ctx, -8 + leanX * 0.4, 5 + crouchY, 16, 3, c('#1e293b'), p);

  // Spiked Shoulder Pauldron
  pxRect(ctx, -16 + leanX * 0.5, -12 + crouchY, 10, 10, c('#475569'), p);
  pxRect(ctx, -18 + leanX * 0.5, -18 + crouchY, 4, 6, c('#cbd5e1'), p);

  // Swinging Iron Gauntlet Arm (pulls back on windup, rams forward on charge!)
  const armSwingX = isCharging ? 8 : isWindup ? -6 : snap(strideB * 5, p);
  const armSwingY = isCharging ? -3 : isWindup ? -4 : 0;
  pxRect(ctx, 7 + armSwingX, -3 + crouchY + armSwingY, 9, 10, c('#090d16'), p);
  pxRect(ctx, 8 + armSwingX, -2 + crouchY + armSwingY, 7, 8, c('#64748b'), p);
  pxRect(ctx, 13 + armSwingX, -1 + crouchY + armSwingY, 3, 3, c('#e2e8f0'), p);

  // Armored Bull Helm + Curved Ivory Horns + Brass Nose Ring
  const headX = leanX + 2;
  const headY = -14 + crouchY + (isCharging ? 3 : 0);
  pxRect(ctx, headX - 8, headY, 20, 16, c('#090d16'), p);
  pxRect(ctx, headX - 6, headY + 2, 16, 12, c('#1e293b'), p);
  // Curved pixel horns
  pxPolygonFill(
    ctx,
    [
      { x: headX - 4, y: headY + 2 },
      { x: headX - 13, y: headY - 9 },
      { x: headX + 1, y: headY + 1 },
    ],
    p,
    c('#fde047')
  );
  pxPolygonFill(
    ctx,
    [
      { x: headX + 6, y: headY + 2 },
      { x: headX + 18, y: headY - 8 },
      { x: headX + 11, y: headY + 3 },
    ],
    p,
    c('#fef08a')
  );
  // Brass pixel nose ring
  pxRectOutline(ctx, headX + 7, headY + 11, 6, 6, p, c('#fbbf24'), 1);
  // Blazing furnace visor slit
  pxRect(ctx, headX, headY + 5, 9, 4, c(isCharging || isWindup ? '#fef08a' : '#f97316'), p);
  pxRect(ctx, headX + 4, headY + 6, 4, 2, c('#ffffff'), p);
}

function drawPixelBloat(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, strideA, strideB, liftA, liftB, swingPose, breatheP } = st;
  const swell = swingPose === 1 ? p * 2 : 0;
  const limp = st.isMoving ? Math.round(strideA * 1.5) * p : 0;

  // Shambling Uneven Undead Legs (limps asymmetrically!)
  drawPixelLeg(ctx, -11, 10, p, strideA * 0.6, liftA * 0.6, '#450a0a', '#1c1917', '#7f1d1d', 3, 4);
  drawPixelLeg(ctx, 3, 10, p, strideB * 1.25, liftB * 1.1, '#450a0a', '#1c1917', '#7f1d1d', 3, 4);

  // Hunched Jagged Hulk Silhouette (layered pixel flesh + dark outline)
  const wBody = 32 + swell * 2;
  const hBody = 28 + swell;
  pxRect(ctx, -wBody / 2, -16 + breatheP + limp * 0.3, wBody, hBody, c('#090d16'), p);
  pxRect(ctx, -wBody / 2 + p, -14 + breatheP + limp * 0.3, wBody - p * 2, hBody - p * 2, c('#7f1d1d'), p);
  pxRect(ctx, -wBody / 2 + p * 2, -14 + breatheP, wBody - p * 5, 8, c('#991b1b'), p);

  // Exposed Ivory Pixel Ribcage & Sternum
  for (let r = 0; r < 3; r++) {
    pxRect(ctx, -8, -1 + r * 4 + breatheP, 16 - r * 2, 2.5, c('#e2e8f0'), p);
  }
  pxRect(ctx, -1, -2 + breatheP, 3, 11, c('#cbd5e1'), p);

  // Pulsing Neon-Green Toxic Pustules
  const pPulse = Math.floor(Date.now() / 190) % 2 === 0 ? p : 0;
  pxRect(ctx, -12, -13 + breatheP, 7 + pPulse, 7 + pPulse, c('#16a34a'), p);
  pxRect(ctx, -10, -11 + breatheP, 4, 4, c('#4ade80'), p);
  pxRect(ctx, 6, -15 + breatheP, 6 + pPulse, 6 + pPulse, c('#4ade80'), p);
  pxRect(ctx, 7, -14 + breatheP, 3, 3, c('#fef08a'), p);

  // Dangling Stitched Zombie Arm swinging heavily as it walks / raises on burst!
  const armY = swingPose === 1 ? -10 : snap(strideB * 5, p);
  pxRect(ctx, 11, -3 + armY + breatheP, 8, 16, c('#090d16'), p);
  pxRect(ctx, 12, -2 + armY + breatheP, 6, 13, c('#365314'), p);
  pxRect(ctx, 13, 10 + armY + breatheP, 4, 4, c('#e2e8f0'), p); // bone claw fingers

  // Asymmetric Cracked Skull Head & Grin
  pxRect(ctx, -5, -13 + breatheP, 15, 11, c('#450a0a'), p);
  pxRect(ctx, -3, -11 + breatheP, 4, 4, c('#fef08a'), p);
  pxRect(ctx, 5, -9 + breatheP, 3, 2.5, c('#fef08a'), p);
  pxRect(ctx, -1, -4 + breatheP, 10, 3, c('#e2e8f0'), p);
}

function drawPixelWarlock(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, walkPhase, swingPose, isWindup } = st;
  const hover = snap(Math.sin(Date.now() / 220) * 3, p);
  const hemWave = Math.floor(((isMoving ? walkPhase * 1.4 : Date.now() / 220) % 2 + 2) % 2);
  const castLift = swingPose === 1 || isWindup ? -p * 3 : 0;

  ctx.save();
  ctx.translate(0, hover);

  // Layered Royal Indigo Robes with Tattered Pixel Hem Ripple
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -18 },
      { x: -16, y: 15 },
      { x: 16, y: 15 },
    ],
    p,
    c('#090d16')
  );
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -16 },
      { x: -14, y: 14 },
      { x: 14, y: 14 },
    ],
    p,
    c('#312e81')
  );
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -12 },
      { x: -6, y: 14 },
      { x: 6, y: 14 },
    ],
    p,
    c('#4f46e5')
  );
  // Gold embroidered tattered hem
  for (let k = -3; k <= 3; k++) {
    const dy = (k + hemWave) % 2 === 0 ? p : 0;
    pxRect(ctx, k * 4 - 2, 13 + dy, 4, 3, c('#fbbf24'), p);
  }

  // Spiked Bone Shoulder Mantle
  pxRect(ctx, -14, -6, 7, 5, c('#cbd5e1'), p);
  pxRect(ctx, -13, -9, 3, 4, c('#f8fafc'), p);
  pxRect(ctx, 7, -6, 7, 5, c('#cbd5e1'), p);
  pxRect(ctx, 10, -9, 3, 4, c('#f8fafc'), p);

  // Horned Hood & Skeletal Face Sprite
  pxSprite(ctx, 0, -13, p, SPR_WARLOCK_COWL, PAL_WARLOCK, { centered: true, flashWhite: st.flash });

  // Left Casting Hand (flares arcane rune when shooting/casting)
  pxRect(ctx, -15, -3 + castLift, 5, 4, c('#e2e8f0'), p);
  if (swingPose === 1 || isWindup) {
    pxCircleOutline(ctx, -14, -7 + castLift, 7, 2, c('#e879f9'), 1, 4);
  }

  // Right Hand Gnarled Skull Staff (lifts high when casting!)
  pxRect(ctx, 11, -11 + castLift, 3, 25, c('#78350f'), p);
  pxRect(ctx, 9, -16 + castLift, 7, 6, c('#e2e8f0'), p);
  pxRect(ctx, 10, -14 + castLift, 5, 3, c(swingPose === 1 ? '#fef08a' : '#e879f9'), p);

  // Dual Orbiting Pixel Diamond Grimoire Shards
  const orbT = Date.now() / 320;
  for (let o = 0; o < 2; o++) {
    const ang = orbT + o * Math.PI;
    const ox = Math.cos(ang) * 21;
    const oy = Math.sin(ang) * 12 - 4;
    pxRect(ctx, ox - 3, oy - 3, 6, 6, c('#e879f9'), p);
    pxRect(ctx, ox - 1, oy - 1, 2, 2, c('#ffffff'), p);
  }

  ctx.restore();
}

function drawPixelEmberImp(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, walkPhase, swingPose } = st;
  const flapSpeed = isMoving ? walkPhase * 1.9 : Date.now() / 130;
  const flapFrame = Math.floor(((flapSpeed / (Math.PI * 0.5)) % 4 + 4) % 4);
  const hover = snap(Math.sin(Date.now() / 160) * 3, p);

  ctx.save();
  ctx.translate(0, hover);
  drawPixelDemonWing(ctx, -3, -2, -1, p, flapFrame, c('#fbbf24'), c('#7c2d12'), c('#ea580c'), 0.72);
  // Flaming whip tail
  pxRect(ctx, -13, 2, 7, 3, c('#c2410c'), p);
  pxRect(ctx, -16, -1 + (flapFrame % 2) * p, 4, 4, c('#fef08a'), p);
  pxSprite(ctx, 0, 0, p, SPR_IMP_BODY, PAL_IMP, { centered: true, flashWhite: st.flash });
  // Lunging claw swipe
  const clawX = swingPose === 1 ? p * 3 : 0;
  pxRect(ctx, 7 + clawX, -2, 4, 4, c('#fef08a'), p);
  ctx.restore();
}

function drawPixelVoidStalker(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, isWindup } = st;
  const primeFlash = isWindup && Math.floor(Date.now() / 55) % 2 === 0;
  const pulseP = isWindup ? (Math.floor(Date.now() / 60) % 2 === 0 ? p * 2 : 0) : Math.floor(Date.now() / 200) % 2 === 0 ? p : 0;
  const hover = snap(Math.sin(Date.now() / 140 + enemy.id) * 2.5, p);

  ctx.save();
  ctx.translate(0, hover);

  // Orbiting Jagged Void Spikes
  const spRot = Date.now() / (isWindup ? 140 : 320);
  for (let sp = 0; sp < 6; sp++) {
    const sa = spRot + (Math.PI * 2 * sp) / 6;
    const sx = Math.cos(sa) * (14 + pulseP);
    const sy = Math.sin(sa) * (14 + pulseP);
    pxRect(ctx, sx - p * 1.5, sy - p * 1.5, p * 3, p * 3, primeFlash ? '#ffffff' : c(isWindup ? '#f43f5e' : '#7e22ce'), p);
  }

  // Faceted Obsidian Diamond Shell
  const r = 12 + pulseP;
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -r },
      { x: r, y: 0 },
      { x: 0, y: r },
      { x: -r, y: 0 },
    ],
    p,
    primeFlash ? '#fecdd3' : c('#1e1b4b')
  );
  pxRect(ctx, -6, -6, 12, 12, primeFlash ? '#ffffff' : c(isWindup ? '#fb7185' : '#e879f9'), p);
  pxRect(ctx, -3, -3, 6, 6, c(isWindup ? '#fef08a' : '#38bdf8'), p);
  pxRect(ctx, 2, -2, 5, 3, c('#ffffff'), p);

  ctx.restore();
}

function drawPixelBoneSentinel(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, strideA, strideB, liftA, liftB, swingPose, isWindup, breatheP } = st;
  const lunge = swingPose === 1 || st.isCharging ? p * 2 : isWindup ? -p : 0;

  // Articulated Walking Skeletal Legs
  drawPixelLeg(ctx, -7, 8, p, strideA, liftA, '#cbd5e1', '#1e293b', '#475569', 2, 4);
  drawPixelLeg(ctx, 2, 8, p, strideB, liftB, '#cbd5e1', '#1e293b', '#475569', 2, 4);

  // Tattered Crypt Cloak Hem behind ribs
  pxRect(ctx, -11 + lunge * 0.3, -7 + breatheP, 18, 17, c('#0f172a'), p);
  pxRect(ctx, -9 + lunge * 0.3, -6 + breatheP, 14, 14, c('#334155'), p);
  // Ivory Pixel Ribcage
  pxRect(ctx, -6 + lunge * 0.5, -5 + breatheP, 12, 2, c('#e2e8f0'), p);
  pxRect(ctx, -5 + lunge * 0.5, -1 + breatheP, 10, 2, c('#e2e8f0'), p);
  pxRect(ctx, -4 + lunge * 0.5, 3 + breatheP, 8, 2, c('#cbd5e1'), p);
  pxRect(ctx, -1 + lunge * 0.5, -5 + breatheP, 2, 11, c('#f8fafc'), p);

  // Off-hand Round Bone Buckler
  const shieldX = -10 + snap(strideA * 2, p);
  pxCircleFill(ctx, shieldX, 0 + breatheP, 6, p, c('#090d16'));
  pxCircleFill(ctx, shieldX, 0 + breatheP, 4, p, c('#94a3b8'));
  pxRect(ctx, shieldX - 1, -1 + breatheP, 2, 2, c('#38bdf8'), p);

  // Skull Head Sprite (eyes turn fiery crimson on windup/slash!)
  const pal = isWindup || swingPose > 0 ? { ...PAL_SENTINEL, C: '#ef4444' } : PAL_SENTINEL;
  pxSprite(ctx, lunge * 0.6, -13 + breatheP, p, SPR_SKULL_HEAD, pal, { centered: true, flashWhite: st.flash });

  // Physical Bone Cleaver Blade (pulls behind head on windup, slashes cleanly forward on strike!)
  const bladeAngle = isWindup ? -1.45 : swingPose === 1 ? 1.35 : swingPose === 2 ? 1.75 : 0.25 + strideB * 0.2;
  drawPixelWeaponRotated(ctx, 8 + lunge, -2 + breatheP, bladeAngle, p, 'bone_blade', c, isWindup || swingPose > 0 ? '#f87171' : '#38bdf8', 1.15);

  // Pixel Slash Arc Smear during Strike!
  if (swingPose === 1) {
    pxSlashArc(ctx, 6, -2, 20, -1.1, 0.9, p, c('#ef4444'), '#ffffff');
  }
}

function drawPixelPlagueCyst(ctx: CanvasRenderingContext2D, _enemy: Enemy, st: AnimState) {
  const { p, c, isMoving, walkPhase, swingPose } = st;
  const scuttle = isMoving ? Math.sin(walkPhase * 1.8) * 3 : 0;
  const swell = swingPose === 1 ? p * 2 : Math.floor(Date.now() / 220) % 2 === 0 ? p : 0;

  // 4 Scuttling Chitin Legs
  for (const side of [-1, 1] as const) {
    pxLine(ctx, side * 6, 4, side * 12, 11 + scuttle * side, p, c('#090d16'), 2);
    pxLine(ctx, side * 10, 0, side * 15, 7 - scuttle * side, p, c('#14532d'), 2);
  }

  // Translucent Blight Sac Body
  pxCircleFill(ctx, 0, 0, 12 + swell, p, c('#090d16'));
  pxCircleFill(ctx, 0, 0, 10 + swell, p, c('#14532d'));
  pxCircleFill(ctx, -2, -2, 7 + swell * 0.5, p, c('#16a34a'));
  // Glowing yellow spore nuclei
  pxRect(ctx, -7, -7, 5, 5, c('#4ade80'), p);
  pxRect(ctx, 2, -8, 5, 5, c('#86efac'), p);
  pxRect(ctx, -4, -1, 3, 3, c('#fef08a'), p);
  pxRect(ctx, 3, 0, 3, 3, c('#fef08a'), p);
}

/* ============================================================================
 * MINIBOSS BUTCHER (SHARED BY LABYRINTH VARIANT 3)
 * ============================================================================ */

function drawPixelButcher(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState, isLabyrinthBoss: boolean) {
  const { p, c, strideA, strideB, liftA, liftB, swingPose, isWindup, isCharging, isPhase2, isPhase3, breatheP } = st;
  const crouch = isWindup ? p * 1.5 : 0;
  const lunge = swingPose === 1 || isCharging ? p * 3 : isWindup ? -p * 1.5 : 0;

  if (isPhase2) {
    const auraR = enemy.radius + (isPhase3 ? 11 : 7);
    pxCircleOutline(ctx, 0, 0, auraR, p, isPhase3 ? '#ef4444' : '#f59e0b', 1, 10);
  }

  // Heavy Stomping Executioner Boots
  drawPixelLeg(ctx, -13, 12, p, strideA, liftA, '#1e293b', '#090d16', '#64748b', 4, 5);
  drawPixelLeg(ctx, 4, 12, p, strideB, liftB, '#1e293b', '#090d16', '#64748b', 4, 5);

  // Broad Armored Cuirass + Blood-Stained Leather Apron + Chains
  pxRect(ctx, -18 + lunge * 0.4, -15 + breatheP + crouch, 36, 30, c('#090d16'), p);
  pxRect(ctx, -16 + lunge * 0.4, -13 + breatheP + crouch, 32, 26, c(isPhase3 ? '#991b1b' : '#7f1d1d'), p);
  pxRect(ctx, -12 + lunge * 0.4, -3 + breatheP + crouch, 24, 16, c('#450a0a'), p);
  pxRect(ctx, -14 + lunge * 0.4, -4 + breatheP + crouch, 28, 3, c('#94a3b8'), p);
  pxRect(ctx, -4 + lunge * 0.4, -1 + breatheP + crouch, 8, 12, c('#64748b'), p);

  // Massive Spiked Iron Shoulder Pauldrons
  for (const side of [-1, 1] as const) {
    const px = side === -1 ? -22 : 10;
    pxRect(ctx, px + lunge * 0.4, -17 + breatheP + crouch, 12, 11, c('#090d16'), p);
    pxRect(ctx, px + 2 + lunge * 0.4, -15 + breatheP + crouch, 8, 8, c('#475569'), p);
    pxRect(ctx, px + 4 + lunge * 0.4, -23 + breatheP + crouch, 4, 7, c('#e2e8f0'), p);
  }

  // Off-hand Spiked Iron Meat-Hook swinging opposite weapon
  const hookY = snap(strideA * 4, p);
  pxRect(ctx, -20 + lunge * 0.3, -2 + hookY + breatheP, 6, 10, c('#475569'), p);
  pxRect(ctx, -22 + lunge * 0.3, 6 + hookY + breatheP, 5, 5, c('#cbd5e1'), p);

  // Chained Iron Cage Executioner Helm + Horned Crest
  pxRect(ctx, -12 + lunge * 0.6, -26 + breatheP + crouch, 24, 15, c('#090d16'), p);
  pxRect(ctx, -10 + lunge * 0.6, -24 + breatheP + crouch, 20, 11, c('#1e293b'), p);
  pxRect(ctx, -16 + lunge * 0.6, -32 + breatheP + crouch, 5, 8, c('#f8fafc'), p);
  pxRect(ctx, 11 + lunge * 0.6, -32 + breatheP + crouch, 5, 8, c('#f8fafc'), p);
  pxRect(ctx, -7 + lunge * 0.6, -20 + breatheP + crouch, 14, 4, c(isPhase3 || isWindup ? '#fef08a' : '#ef4444'), p);
  pxRect(ctx, -2 + lunge * 0.6, -21 + breatheP + crouch, 2, 6, c('#64748b'), p);
  pxRect(ctx, 2 + lunge * 0.6, -21 + breatheP + crouch, 2, 6, c('#64748b'), p);

  // Giant Serrated Cleaver / Battleaxe (Winds up high behind head -> Slashes cleanly forward!)
  const wAngle = isWindup ? -1.45 : isCharging ? 0.95 : swingPose === 1 ? 1.45 : swingPose === 2 ? 1.8 : 0.25 + strideB * 0.18;
  drawPixelWeaponRotated(
    ctx,
    14 + lunge,
    -4 + breatheP + crouch,
    wAngle,
    p,
    isLabyrinthBoss ? 'axe' : 'cleaver',
    c,
    '#dc2626',
    isLabyrinthBoss ? 1.55 : 1.35
  );

  if (swingPose === 1 || isCharging) {
    pxSlashArc(ctx, 10, -4, enemy.radius + 14, -1.0, 1.1, p, c('#ef4444'), '#fef08a');
  }
}

/* ============================================================================
 * 5 IMPOSING LABYRINTH BOSSES (VARIANTS 0..4)
 * ============================================================================ */

function drawPixelLabyrinthBoss(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const variant = (enemy.bossVariant ?? 0) % 5;
  const { p, c, strideA, strideB, liftA, liftB, swingPose, isWindup, isPhase2, isPhase3, breatheP, isMoving, walkPhase } = st;

  // Phase II/III Stepped Pixel Ritual Halo
  if (isPhase2) {
    const haloR = enemy.radius + (isPhase3 ? 16 : 11);
    const haloCol = isPhase3 ? '#ef4444' : variant === 2 ? '#c084fc' : '#f59e0b';
    pxCircleOutline(ctx, 0, 0, haloR, p, haloCol, 1, 14);
  }

  if (variant === 0) {
    // EL TORMENTADOR ABISAL — Twin-Winged Demon Gargoyle
    const flapFrame = Math.floor((((isMoving ? walkPhase * 1.4 : Date.now() / 170) / (Math.PI * 0.5)) % 4 + 4) % 4);
    const wingAttack = swingPose === 1 ? 2 : isWindup ? 0 : flapFrame;
    drawPixelDemonWing(ctx, -10, -8 + breatheP, -1, p, wingAttack, c('#f59e0b'), c('#450a0a'), c('#dc2626'), 1.35);
    drawPixelDemonWing(ctx, 10, -8 + breatheP, 1, p, wingAttack, c('#f59e0b'), c('#450a0a'), c('#dc2626'), 1.35);

    drawPixelLeg(ctx, -15, enemy.radius * 0.55, p, strideA, liftA, '#312e81', '#090d16', '#f97316', 4, 5);
    drawPixelLeg(ctx, 6, enemy.radius * 0.55, p, strideB, liftB, '#312e81', '#090d16', '#f97316', 4, 5);

    // Chiseled Obsidian Demon Torso
    const r = enemy.radius;
    pxPolygonFill(
      ctx,
      [
        { x: -r * 0.88, y: -r * 0.52 + breatheP },
        { x: 0, y: -r * 0.98 + breatheP },
        { x: r * 0.88, y: -r * 0.52 + breatheP },
        { x: r * 0.98, y: 8 + breatheP },
        { x: r * 0.62, y: r * 0.8 + breatheP },
        { x: -r * 0.62, y: r * 0.8 + breatheP },
        { x: -r * 0.98, y: 8 + breatheP },
      ],
      p,
      c('#2e054e')
    );
    // Volcanic Magma Chest V-Fissures
    const magCol = c(isPhase3 || swingPose === 1 ? '#fef08a' : '#f97316');
    pxLine(ctx, -14, 6 + breatheP, 0, 18 + breatheP, p, magCol, 2);
    pxLine(ctx, 14, 6 + breatheP, 0, 18 + breatheP, p, magCol, 2);

    // Crown Horns
    pxPolygonFill(
      ctx,
      [
        { x: -r * 0.8, y: -r * 0.55 + breatheP },
        { x: -r * 0.5, y: -r * 1.5 + breatheP },
        { x: 0, y: -r * 0.72 + breatheP },
      ],
      p,
      c('#f59e0b')
    );
    pxPolygonFill(
      ctx,
      [
        { x: r * 0.8, y: -r * 0.55 + breatheP },
        { x: r * 0.5, y: -r * 1.5 + breatheP },
        { x: 0, y: -r * 0.72 + breatheP },
      ],
      p,
      c('#f59e0b')
    );

    // Cyclops Burning Eye + Articulated Fanged Jaw
    pxRect(ctx, -4, -14 + breatheP, 18, 12, c('#dc2626'), p);
    pxRect(ctx, 3, -11 + breatheP, 6, 7, c('#fef08a'), p);
    pxRect(ctx, 5, -10 + breatheP, 3, 4, c('#ffffff'), p);

    const jawOpen = swingPose === 1 ? p * 2.5 : isWindup ? p * 1.5 : 0;
    for (let i = -2; i <= 2; i++) {
      pxRect(ctx, i * 6 - 1, breatheP + r * 0.34 + jawOpen, 4, 7, c('#f8fafc'), p);
    }
    // Clawed gauntlets thrust forward when casting
    const thrustX = swingPose === 1 ? p * 4 : 0;
    pxRect(ctx, r * 0.7 + thrustX, -2 + breatheP, 10, 8, c('#7f1d1d'), p);
    pxRect(ctx, r * 0.9 + thrustX, -1 + breatheP, 5, 5, c('#fef08a'), p);
  } else if (variant === 1) {
    // COLOSO DE SANGRE — Massive Horned Bone-Plated Juggernaut
    drawPixelLeg(ctx, -20, enemy.radius * 0.6, p, strideA, liftA, '#450a0a', '#090d16', '#cbd5e1', 5, 5);
    drawPixelLeg(ctx, 6, enemy.radius * 0.6, p, strideB, liftB, '#450a0a', '#090d16', '#cbd5e1', 5, 5);

    const r = enemy.radius;
    pxRect(ctx, -r * 1.02, -r * 0.82 + breatheP, r * 2.04, r * 1.62, c('#090d16'), p);
    pxRect(ctx, -r * 0.96, -r * 0.76 + breatheP, r * 1.92, r * 1.5, c('#7f1d1d'), p);

    // Spiked Bone Shoulder Pauldrons & Chained Gauntlets
    const fistL = snap(strideA * 5, p) + (swingPose === 1 ? p * 3 : 0);
    const fistR = snap(strideB * 5, p) + (swingPose === 1 ? p * 4 : isWindup ? -p * 3 : 0);
    pxRect(ctx, -r - 8, -r * 0.86 + breatheP + fistL * 0.4, 15, 15, c('#e2e8f0'), p);
    pxRect(ctx, r - 7, -r * 0.86 + breatheP + fistR * 0.4, 15, 15, c('#e2e8f0'), p);
    pxRect(ctx, -r - 4, -r * 1.1 + breatheP + fistL * 0.4, 5, 9, c('#f8fafc'), p);
    pxRect(ctx, r - 1, -r * 1.1 + breatheP + fistR * 0.4, 5, 9, c('#f8fafc'), p);

    // Bone ribs & pulsing crimson heart core
    for (let rib = -1; rib <= 1; rib++) {
      pxRect(ctx, -16, rib * 8 + 4 + breatheP, 32, 3.5, c('#f1f5f9'), p);
    }
    const coreS = swingPose === 1 || Math.floor(Date.now() / 160) % 2 === 0 ? 16 : 12;
    pxRect(ctx, -coreS / 2, 4 + breatheP - coreS / 2, coreS, coreS, c(isPhase3 || swingPose === 1 ? '#fef08a' : '#fb7185'), p);

    // Horned Skull Helm
    pxRect(ctx, -15, -r - 4 + breatheP, 30, 18, c('#0f172a'), p);
    pxPolygonFill(
      ctx,
      [
        { x: -13, y: -r + breatheP },
        { x: -25, y: -r - 17 + breatheP },
        { x: -4, y: -r + breatheP },
      ],
      p,
      c('#f8fafc')
    );
    pxPolygonFill(
      ctx,
      [
        { x: 13, y: -r + breatheP },
        { x: 25, y: -r - 17 + breatheP },
        { x: 4, y: -r + breatheP },
      ],
      p,
      c('#f8fafc')
    );
    pxRect(ctx, -9, -r + 4 + breatheP, 7, 4, c('#fef08a'), p);
    pxRect(ctx, 3, -r + 4 + breatheP, 7, 4, c('#fef08a'), p);

    if (swingPose === 1) {
      pxSlashArc(ctx, 10, 0, r + 14, -0.9, 0.9, p, c('#ef4444'), '#fef08a');
    }
  } else if (variant === 2) {
    // SEÑOR DEL VACÍO ETERNO — Faceted Cosmic Diamond Lich
    const hover = snap(Math.sin(Date.now() / 220) * 3.5, p);
    const r = enemy.radius;
    ctx.save();
    ctx.translate(0, hover);

    // 7 Writhing Pixel Shadow Tendrils
    for (let k = -3; k <= 3; k++) {
      const sway = snap(Math.sin(Date.now() / 170 + k * 0.9) * 5, p);
      pxRect(ctx, k * 9 - 4, 10 + sway, 8, 30, c(k % 2 === 0 ? '#4c1d95' : '#6d28d9'), p);
      pxRect(ctx, k * 9 - 2, 36 + sway, 4, 6, c('#c084fc'), p);
    }

    // Faceted Octagonal Void Mantle
    pxPolygonFill(
      ctx,
      [
        { x: 0, y: -r * 1.02 },
        { x: r * 1.0, y: -r * 0.25 },
        { x: r * 0.72, y: r * 0.76 },
        { x: -r * 0.72, y: r * 0.76 },
        { x: -r * 1.0, y: -r * 0.25 },
      ],
      p,
      c('#090d16')
    );
    pxPolygonFill(
      ctx,
      [
        { x: 0, y: -r * 0.94 },
        { x: r * 0.9, y: -r * 0.25 },
        { x: r * 0.64, y: r * 0.68 },
        { x: -r * 0.64, y: r * 0.68 },
        { x: -r * 0.9, y: -r * 0.25 },
      ],
      p,
      c('#1e1b4b')
    );

    // Diamond Face Rift
    pxPolygonFill(
      ctx,
      [
        { x: 0, y: -r * 0.58 },
        { x: r * 0.56, y: 0 },
        { x: 0, y: r * 0.52 },
        { x: -r * 0.56, y: 0 },
      ],
      p,
      c('#020617')
    );
    pxRect(ctx, -9, -6, 6, 6, c(swingPose === 1 || isPhase3 ? '#ffffff' : '#e879f9'), p);
    pxRect(ctx, 4, -6, 6, 6, c(swingPose === 1 || isPhase3 ? '#ffffff' : '#e879f9'), p);

    // Raised Astral Crown + Casting Hands
    const crownLift = swingPose === 1 || isWindup ? -p * 3 : 0;
    pxRect(ctx, -18, -r - 12 + crownLift, 7, 12, c('#38bdf8'), p);
    pxRect(ctx, -5, -r - 20 + crownLift, 10, 18, c('#38bdf8'), p);
    pxRect(ctx, 11, -r - 12 + crownLift, 7, 12, c('#38bdf8'), p);

    // 6 Orbiting Pixel Crystals
    const crRot = Date.now() / (isPhase3 ? 340 : 520);
    for (let cr = 0; cr < 6; cr++) {
      const ca = crRot + (Math.PI * 2 * cr) / 6;
      const cx = Math.cos(ca) * (r + 14);
      const cy = Math.sin(ca) * (r + 14);
      pxRect(ctx, cx - 4, cy - 4, 8, 8, c(cr % 2 === 0 ? '#38bdf8' : '#e879f9'), p);
      pxRect(ctx, cx - 1, cy - 1, 3, 3, '#ffffff', p);
    }
    ctx.restore();
  } else if (variant === 3) {
    drawPixelButcher(ctx, enemy, st, true);
  } else {
    // GUARDIÁN DE LA QUINTA LLAVE — Fallen Seraph Key-Knight with 6 Pixel Golden Wings
    const flapFrame = Math.floor((((isMoving ? walkPhase * 1.4 : Date.now() / 160) / (Math.PI * 0.5)) % 4 + 4) % 4);
    const wingLift = flapFrame === 0 ? -p * 2 : flapFrame === 2 ? p * 2 : 0;
    const r = enemy.radius;

    // Pixel Golden Sun-Halo Crown
    pxRectOutline(ctx, -r - 4, -r - 14 + breatheP, (r + 4) * 2, 10, p, c(isPhase3 ? '#ef4444' : '#fbbf24'), 1);

    // 6 Articulated Golden Blade-Wings
    for (const side of [-1, 1] as const) {
      const wxBase = side === -1 ? -r - 26 : r;
      pxRect(ctx, wxBase, -22 + wingLift, 26, 7, c('#b45309'), p);
      pxRect(ctx, wxBase + (side === -1 ? 3 : 0), -20 + wingLift, 23, 4, c('#fbbf24'), p);
      pxRect(ctx, side === -1 ? -r - 20 : r, -10 + wingLift * 0.7, 20, 6, c('#d97706'), p);
      pxRect(ctx, side === -1 ? -r - 14 : r, 2 + wingLift * 0.4, 14, 5, c('#f59e0b'), p);
    }

    // Faceted Royal Obsidian & Gold Armor
    pxPolygonFill(
      ctx,
      [
        { x: 0, y: -r - 4 + breatheP },
        { x: r * 0.95, y: -r * 0.25 + breatheP },
        { x: r * 0.68, y: r * 0.9 + breatheP },
        { x: -r * 0.68, y: r * 0.9 + breatheP },
        { x: -r * 0.95, y: -r * 0.25 + breatheP },
      ],
      p,
      c('#1e1b4b')
    );
    // Solar Key Chest Crest
    pxRect(ctx, -6, 4 + breatheP, 12, 11, c(isPhase3 || swingPose === 1 ? '#ffffff' : '#fef08a'), p);
    pxRect(ctx, -2, 15 + breatheP, 4, 11, c('#fbbf24'), p);

    // Triple-Eyed Visor
    pxRect(ctx, -10, -10 + breatheP, 6, 4, c(isPhase3 ? '#ef4444' : '#22d3ee'), p);
    pxRect(ctx, -3, -15 + breatheP, 6, 4, c(isPhase3 ? '#ef4444' : '#22d3ee'), p);
    pxRect(ctx, 4, -10 + breatheP, 6, 4, c(isPhase3 ? '#ef4444' : '#22d3ee'), p);

    // Radiant Golden Halberd
    const hAng = isWindup ? -1.3 : swingPose === 1 ? 1.35 : swingPose === 2 ? 1.65 : 0.25;
    drawPixelWeaponRotated(ctx, r * 0.78, breatheP, hAng, p, 'halberd', c, '#fbbf24', 1.35);
    if (swingPose === 1) {
      pxSlashArc(ctx, 8, 0, r + 14, -1.0, 0.95, p, c('#fbbf24'), '#ffffff');
    }
  }
}

/* ============================================================================
 * 4 COLOSSAL FINAL BOSSES (MALAKOR, NYXARA, OSTEÓN, VEXOR)
 * ============================================================================ */

function drawPixelFinalBoss(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, isPhase2, isPhase3 } = st;

  const isVexorSubmerged =
    enemy.type === 'final_boss_plague_leviathan' &&
    ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0);

  // Crisp Pixel-Art Rotating Ritual Halo Ring behind Final Bosses
  if (!isVexorSubmerged) {
    const haloR = enemy.radius + (isPhase3 ? 20 : 14);
    const haloCol = isPhase3 ? '#ef4444' : enemy.color;
    ctx.save();
    ctx.globalAlpha = isPhase3 ? 0.65 : isPhase2 ? 0.48 : 0.26;
    pxCircleOutline(ctx, 0, 0, haloR, p, haloCol, 1, isPhase3 ? 16 : 12);
    if (isPhase2) {
      const rot = Date.now() / (isPhase3 ? 340 : 560);
      const spikes = isPhase3 ? 8 : 4;
      for (let s = 0; s < spikes; s++) {
        const ang = rot + (Math.PI * 2 * s) / spikes;
        pxLine(
          ctx,
          Math.cos(ang) * (haloR - 2),
          Math.sin(ang) * (haloR - 2),
          Math.cos(ang) * (haloR + 10),
          Math.sin(ang) * (haloR + 10),
          p,
          haloCol,
          1
        );
      }
    }
    ctx.restore();
  }

  if (enemy.type === 'final_boss_archdemon') {
    drawMalakorPixel(ctx, enemy, st);
  } else if (enemy.type === 'final_boss_void_weaver') {
    drawNyxaraPixel(ctx, enemy, st);
  } else if (enemy.type === 'final_boss_bone_sovereign') {
    drawOsteonPixel(ctx, enemy, st);
  } else {
    drawVexorPixel(ctx, enemy, st);
  }
}

function drawMalakorPixel(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, strideA, strideB, liftA, liftB, swingPose, isWindup, isCharging, isPhase2, isPhase3, breatheP, isMoving, walkPhase } = st;
  const r = enemy.radius;
  const crouch = isWindup ? p * 2 : 0;
  const lunge = swingPose === 1 || isCharging ? p * 3 : isWindup ? -p * 2 : 0;
  const flapSpeed = isMoving ? walkPhase * 1.3 : Date.now() / 190;
  const flapFrame = isWindup ? 0 : swingPose === 1 || isCharging ? 2 : Math.floor(((flapSpeed / (Math.PI * 0.5)) % 4 + 4) % 4);

  // 1. Colossal Articulated Demon Bat Wings
  drawPixelDemonWing(ctx, -14, -12 + breatheP + crouch, -1, p, flapFrame, c('#f59e0b'), c('#450a0a'), c(isPhase3 ? '#f97316' : '#dc2626'), 1.8);
  drawPixelDemonWing(ctx, 14, -12 + breatheP + crouch, 1, p, flapFrame, c('#f59e0b'), c('#450a0a'), c(isPhase3 ? '#f97316' : '#dc2626'), 1.8);

  // 2. Heavy Striding Demon Legs & Hooves
  drawPixelLeg(ctx, -23, r * 0.58, p, strideA, liftA, '#450a0a', '#090d16', '#f97316', 5, 5);
  drawPixelLeg(ctx, 8, r * 0.58, p, strideB, liftB, '#450a0a', '#090d16', '#f97316', 5, 5);

  // 3. Obsidian Volcanic Armor Torso
  pxPolygonFill(
    ctx,
    [
      { x: -r * 0.92 + lunge * 0.4, y: -r * 0.6 + breatheP + crouch },
      { x: lunge * 0.4, y: -r * 1.06 + breatheP + crouch },
      { x: r * 0.92 + lunge * 0.4, y: -r * 0.6 + breatheP + crouch },
      { x: r * 1.04 + lunge * 0.4, y: 12 + breatheP + crouch },
      { x: r * 0.68 + lunge * 0.4, y: r * 0.82 + breatheP + crouch },
      { x: -r * 0.68 + lunge * 0.4, y: r * 0.82 + breatheP + crouch },
      { x: -r * 1.04 + lunge * 0.4, y: 12 + breatheP + crouch },
    ],
    p,
    c('#090d16')
  );
  pxPolygonFill(
    ctx,
    [
      { x: -r * 0.82 + lunge * 0.4, y: -r * 0.54 + breatheP + crouch },
      { x: lunge * 0.4, y: -r * 0.96 + breatheP + crouch },
      { x: r * 0.82 + lunge * 0.4, y: -r * 0.54 + breatheP + crouch },
      { x: r * 0.92 + lunge * 0.4, y: 10 + breatheP + crouch },
      { x: r * 0.6 + lunge * 0.4, y: r * 0.72 + breatheP + crouch },
      { x: -r * 0.6 + lunge * 0.4, y: r * 0.72 + breatheP + crouch },
      { x: -r * 0.92 + lunge * 0.4, y: 10 + breatheP + crouch },
    ],
    p,
    c('#1c1917')
  );

  // Bronze & Magma Riveted Pauldrons
  for (const side of [-1, 1] as const) {
    const px = side === -1 ? -r - 7 : r - 11;
    pxRect(ctx, px + lunge * 0.4, -r * 0.66 + breatheP + crouch, 18, 17, c('#090d16'), p);
    pxRect(ctx, px + 3 + lunge * 0.4, -r * 0.62 + breatheP + crouch, 12, 12, c('#7f1d1d'), p);
    pxRect(ctx, px + 6 + lunge * 0.4, -r * 0.9 + breatheP + crouch, 6, 10, c('#fbbf24'), p);
  }

  // Blazing Molten Furnace Ribcage Core
  const coreCol = c(isPhase3 ? '#ffffff' : isPhase2 || swingPose === 1 ? '#fef08a' : '#f97316');
  pxRect(ctx, -15 + lunge * 0.4, -6 + breatheP + crouch, 30, 22, coreCol, p);
  pxRect(ctx, -15 + lunge * 0.4, 0 + breatheP + crouch, 30, 3, c('#1c1917'), p);
  pxRect(ctx, -15 + lunge * 0.4, 8 + breatheP + crouch, 30, 3, c('#1c1917'), p);

  // Off-hand Clawed Gauntlet (swings opposite sword, raises high during shockwave/bomb cast)
  const clawY = swingPose === 1 ? -14 : snap(strideA * 6, p);
  pxRect(ctx, -r * 0.95 + lunge * 0.3, -2 + clawY + breatheP + crouch, 11, 14, c('#090d16'), p);
  pxRect(ctx, -r * 0.9 + lunge * 0.3, 0 + clawY + breatheP + crouch, 8, 10, c('#7f1d1d'), p);
  pxRect(ctx, -r * 0.9 + lunge * 0.3, 9 + clawY + breatheP + crouch, 8, 3, c('#fbbf24'), p);

  // Towering Crowned Demon Skull & Ivory Tusks
  pxRect(ctx, -16 + lunge * 0.6, -r * 0.72 + breatheP + crouch, 32, 20, c('#090d16'), p);
  pxRect(ctx, -13 + lunge * 0.6, -r * 0.66 + breatheP + crouch, 26, 15, c('#292524'), p);
  pxPolygonFill(
    ctx,
    [
      { x: -26 + lunge * 0.6, y: -r * 0.64 + breatheP + crouch },
      { x: -38 + lunge * 0.6, y: -r * 1.56 + breatheP + crouch },
      { x: -10 + lunge * 0.6, y: -r * 0.78 + breatheP + crouch },
    ],
    p,
    c(isPhase3 ? '#fef08a' : '#f59e0b')
  );
  pxPolygonFill(
    ctx,
    [
      { x: 26 + lunge * 0.6, y: -r * 0.64 + breatheP + crouch },
      { x: 38 + lunge * 0.6, y: -r * 1.56 + breatheP + crouch },
      { x: 10 + lunge * 0.6, y: -r * 0.78 + breatheP + crouch },
    ],
    p,
    c(isPhase3 ? '#fef08a' : '#f59e0b')
  );
  // Fierce glowing eyes + roaring jaw
  pxRect(ctx, -12 + lunge * 0.6, -r * 0.48 + breatheP + crouch, 9, 5, c('#fef08a'), p);
  pxRect(ctx, 3 + lunge * 0.6, -r * 0.48 + breatheP + crouch, 9, 5, c('#fef08a'), p);
  const jawDrop = swingPose === 1 || isWindup ? p * 2 : 0;
  pxRect(ctx, -9 + lunge * 0.6, -r * 0.28 + breatheP + crouch + jawDrop, 18, 5, c('#f8fafc'), p);

  // Colossal Molten Obsidian Greatsword (Animated 4-phase cleave!)
  const swordAngle = isWindup ? -1.45 : isCharging ? 1.15 : swingPose === 1 ? 1.5 : swingPose === 2 ? 1.85 : 0.35 + strideB * 0.16;
  drawPixelWeaponRotated(ctx, r * 0.8 + lunge, breatheP + crouch, swordAngle, p, 'greatsword', c, isPhase3 ? '#ef4444' : '#f97316', 1.45);
  if (swingPose === 1 || isCharging) {
    pxSlashArc(ctx, 10, 0, r + 20, -1.1, 1.15, p, c('#f97316'), '#fef08a');
  }
}

function drawNyxaraPixel(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, swingPose, isWindup, isPhase2, isPhase3, isMoving, walkPhase } = st;
  const r = enemy.radius;
  const hover = snap(Math.sin(Date.now() / 220) * 3.5, p);
  const isChargingLaser = Boolean(enemy.laserChargeTimer && enemy.laserChargeTimer > 0);
  const isFiringLaser = Boolean(enemy.laserActiveTimer && enemy.laserActiveTimer > 0);
  const isCasting = swingPose === 1 || isWindup || isChargingLaser || isFiringLaser;

  ctx.save();
  ctx.translate(0, hover);

  // 1. 7 Writhing Articulated Void Tentacles (wave faster when moving or beaming!)
  const waveSpeed = isMoving ? walkPhase * 1.4 : Date.now() / 160;
  for (let k = -3; k <= 3; k++) {
    const sway1 = snap(Math.sin(waveSpeed + k * 0.95) * 6, p);
    const sway2 = snap(Math.cos(waveSpeed * 1.2 + k * 0.8) * 8, p);
    const baseX = k * 10;
    pxLine(ctx, baseX, 14, baseX + sway1, 34, p, c(k % 2 === 0 ? '#4c1d95' : '#6d28d9'), 2);
    pxLine(ctx, baseX + sway1, 34, baseX + sway2, 50, p, c('#7e22ce'), 1);
    pxRect(ctx, baseX + sway2 - p * 0.5, 49, p * 2, p * 2, c('#e879f9'), p);
  }

  // 2. Faceted Eldritch Astral Mantle & Corset Armor
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -r - 10 },
      { x: r + 8, y: -12 },
      { x: r * 0.78, y: r * 0.78 },
      { x: -r * 0.78, y: r * 0.78 },
      { x: -r - 8, y: -12 },
    ],
    p,
    c('#090d16')
  );
  pxPolygonFill(
    ctx,
    [
      { x: 0, y: -r - 6 },
      { x: r + 4, y: -12 },
      { x: r * 0.68, y: r * 0.68 },
      { x: -r * 0.68, y: r * 0.68 },
      { x: -r - 4, y: -12 },
    ],
    p,
    c('#1e1b4b')
  );
  // Rune trim border & star specks on robe
  pxRect(ctx, -10, 12, 20, 16, c('#4c1d95'), p);
  pxRect(ctx, -6, 15, 12, 10, c('#c084fc'), p);
  pxRect(ctx, -18, 4, p, p, '#38bdf8', p);
  pxRect(ctx, 16, 8, p, p, '#e879f9', p);

  // 3. Articulated Astral Weaver Arms (raise high & spread runes when casting barrage/kamikazes!)
  const armLift = isCasting ? -p * 4 : Math.round(Math.sin(Date.now() / 240)) * p;
  for (const side of [-1, 1] as const) {
    const sx = side * (r * 0.72);
    const sy = -6 + armLift * 0.5;
    const ex = side * (r + (isCasting ? 10 : 4));
    const ey = 6 + armLift;
    pxLine(ctx, sx, sy, ex, ey, p, c('#c084fc'), 2);
    pxRect(ctx, ex - p, ey - p, p * 3, p * 3, c('#38bdf8'), p);
    if (isCasting) {
      pxCircleOutline(ctx, ex, ey, 9, 2, c('#f472b6'), 1, 4);
    }
  }

  // 4. Floating Broken Astral Crown (lifts & flares on attack!)
  const crownLift = isCasting ? -p * 3 : snap(Math.sin(Date.now() / 250) * 2, p);
  pxRect(ctx, -20, -r - 16 + crownLift, 8, 13, c('#38bdf8'), p);
  pxRect(ctx, -6, -r - 25 + crownLift, 12, 20, c('#38bdf8'), p);
  pxRect(ctx, 12, -r - 16 + crownLift, 8, 13, c('#38bdf8'), p);
  pxRect(ctx, -3, -r - 22 + crownLift, 6, 8, c('#ffffff'), p);

  // 5. Cosmic Cyclops Rift Eye (pixel iris tracks laserAngle!)
  pxRect(ctx, -18, -18, 36, 22, c('#020617'), p);
  pxRectOutline(ctx, -18, -18, 36, 22, p, c(isFiringLaser ? '#ffffff' : '#c084fc'), 1);

  if (isChargingLaser || isFiringLaser) {
    pxCircleOutline(ctx, 0, -7, 20, 2, c(isFiringLaser ? '#ffffff' : '#f0abfc'), 1, 6);
  }
  const eyeCol = c(isFiringLaser ? '#ffffff' : isChargingLaser ? '#f0abfc' : isPhase3 ? '#ef4444' : isPhase2 ? '#f472b6' : '#e879f9');
  pxRect(ctx, -12, -13, 24, 12, eyeCol, p);
  // Pupil tracks laser aim direction!
  const lookAng = enemy.laserAngle ?? 0;
  const pupilOffX = isChargingLaser || isFiringLaser ? snap(Math.cos(lookAng) * (enemy.facing === 'left' ? -1 : 1) * 5, p) : 0;
  const pupilOffY = isChargingLaser || isFiringLaser ? snap(Math.sin(lookAng) * 3, p) : 0;
  pxRect(ctx, -4 + pupilOffX, -13 + pupilOffY, 8, 12, c(isFiringLaser ? '#38bdf8' : '#ffffff'), p);

  // 6. 8 Orbiting Faceted Pixel Astral Obelisk Shards
  const orbT = Date.now() / (isPhase3 ? 340 : 520);
  for (let cr = 0; cr < 8; cr++) {
    const ca = orbT + (Math.PI * 2 * cr) / 8;
    const rad = r + (cr % 2 === 0 ? 19 : 12);
    const ox = Math.cos(ca) * rad;
    const oy = Math.sin(ca) * rad;
    pxRect(ctx, ox - 4, oy - 4, 8, 8, c(cr % 2 === 0 ? '#38bdf8' : '#e879f9'), p);
    pxRect(ctx, ox - 1, oy - 1, 3, 3, '#ffffff', p);
  }

  ctx.restore();
}

function drawOsteonPixel(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, strideA, strideB, liftA, liftB, swingPose, isWindup, isCharging, isPhase2, isPhase3, breatheP, isMoving, walkPhase } = st;
  const r = enemy.radius;
  const crouch = isWindup ? p * 2 : 0;
  const lunge = swingPose === 1 || isCharging ? p * 4 : isWindup ? -p * 2 : 0;
  const capeSway = isMoving ? snap(Math.sin(walkPhase * 1.4) * 5, p) : snap(Math.sin(Date.now() / 230) * 3, p);

  // 1. Tattered Royal Frost-Navy Ossuary Cape (billows behind as he marches!)
  pxPolygonFill(
    ctx,
    [
      { x: -r * 0.85, y: -18 + breatheP + crouch },
      { x: -r * 1.2 + capeSway, y: r * 0.94 + breatheP },
      { x: r * 1.15 + capeSway * 0.6, y: r * 0.94 + breatheP },
      { x: r * 0.85, y: -18 + breatheP + crouch },
    ],
    p,
    c('#090d16')
  );
  pxPolygonFill(
    ctx,
    [
      { x: -r * 0.72, y: -14 + breatheP + crouch },
      { x: -r * 1.0 + capeSway, y: r * 0.82 + breatheP },
      { x: r * 0.95 + capeSway * 0.6, y: r * 0.82 + breatheP },
      { x: r * 0.72, y: -14 + breatheP + crouch },
    ],
    p,
    c('#0f172a')
  );

  // 2. Articulated Skeletal Greaves & Armored Bone Boots
  drawPixelLeg(ctx, -22, r * 0.56, p, strideA, liftA, '#cbd5e1', '#1e293b', '#38bdf8', 4, 5);
  drawPixelLeg(ctx, 8, r * 0.56, p, strideB, liftB, '#cbd5e1', '#1e293b', '#38bdf8', 4, 5);

  // 3. Ossuary Cuirass + Glowing Soul Phylactery Core + Ribs
  pxRect(ctx, -r * 0.94 + lunge * 0.4, -r * 0.74 + breatheP + crouch, r * 1.88, r * 1.52, c('#090d16'), p);
  pxRect(ctx, -r * 0.86 + lunge * 0.4, -r * 0.66 + breatheP + crouch, r * 1.72, r * 1.38, c('#1e293b'), p);
  const coreCol = c(isPhase3 ? '#ef4444' : '#38bdf8');
  pxRect(ctx, -11 + lunge * 0.4, -5 + breatheP + crouch, 22, 22, coreCol, p);
  pxRect(ctx, -5 + lunge * 0.4, 1 + breatheP + crouch, 10, 10, '#ffffff', p);
  for (let rib = -1; rib <= 2; rib++) {
    pxRect(ctx, -22 + lunge * 0.4, rib * 8 + breatheP + crouch, 44, 4, c('#e2e8f0'), p);
  }

  // 4. Horned Skull Shoulder Pauldrons
  for (const side of [-1, 1] as const) {
    const px = side === -1 ? -r - 10 : r - 8;
    pxRect(ctx, px + lunge * 0.4, -r * 0.8 + breatheP + crouch, 18, 17, c('#cbd5e1'), p);
    pxRect(ctx, px + 4 + lunge * 0.4, -r - 10 + breatheP + crouch, 6, 15, c('#f8fafc'), p);
    pxRect(ctx, px + 4 + lunge * 0.4, -r * 0.65 + breatheP + crouch, 4, 4, c('#090d16'), p);
  }

  // Off-hand Necromancer Casting Claw (raises cyan sigil when summoning tombstones / walls / phylactery)
  const castRaise = swingPose === 1 && !enemy.scytheSpinTimer ? -p * 4 : snap(strideA * 5, p);
  pxRect(ctx, -r * 0.95 + lunge * 0.3, -2 + castRaise + breatheP + crouch, 10, 11, c('#e2e8f0'), p);
  if (swingPose === 1) {
    pxCircleOutline(ctx, -r * 0.85, -4 + castRaise + breatheP, 9, 2, coreCol, 1, 4);
  }

  // 5. Crowned Emperor Skull + Articulated Mandible Jaw
  pxRect(ctx, -19 + lunge * 0.6, -r - 10 + breatheP + crouch, 38, 25, c('#090d16'), p);
  pxRect(ctx, -17 + lunge * 0.6, -r - 8 + breatheP + crouch, 34, 21, c('#f8fafc'), p);
  // Jagged Gold Bone-Crown
  pxRect(ctx, -20 + lunge * 0.6, -r - 19 + breatheP + crouch, 9, 12, c('#fbbf24'), p);
  pxRect(ctx, -5 + lunge * 0.6, -r - 26 + breatheP + crouch, 10, 19, c('#fbbf24'), p);
  pxRect(ctx, 11 + lunge * 0.6, -r - 19 + breatheP + crouch, 9, 12, c('#fbbf24'), p);
  // Burning Soul Eye Sockets
  const eyeCol = c(isPhase3 ? '#ef4444' : isPhase2 ? '#22d3ee' : '#38bdf8');
  pxRect(ctx, -12 + lunge * 0.6, -r - 1 + breatheP + crouch, 9, 7, c('#090d16'), p);
  pxRect(ctx, 3 + lunge * 0.6, -r - 1 + breatheP + crouch, 9, 7, c('#090d16'), p);
  pxRect(ctx, -10 + lunge * 0.6, -r + 1 + breatheP + crouch, 6, 4, eyeCol, p);
  pxRect(ctx, 5 + lunge * 0.6, -r + 1 + breatheP + crouch, 6, 4, eyeCol, p);
  // Articulated Bone Jaw (opens on attacks / roar)
  const jawOpen = swingPose === 1 || isWindup ? p * 2 : 0;
  pxRect(ctx, -11 + lunge * 0.6, -r + 12 + breatheP + crouch + jawOpen, 22, 5, c('#cbd5e1'), p);

  // 6. Reaper Bone-Scythe / Whirlwind Spin / Boomerang Empty Hand
  const scytheCol = isPhase3 ? '#ef4444' : '#38bdf8';
  if (enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0) {
    // Crisp Rotating Pixel Whirlwind Scythe Blades
    const spinRot = Date.now() / 42;
    pxCircleOutline(ctx, 0, 0, r + 32, p, scytheCol, 2, 12);
    pxCircleOutline(ctx, 0, 0, r + 24, p, '#ffffff', 1, 8);
    for (let b = 0; b < 3; b++) {
      const ba = spinRot + (Math.PI * 2 * b) / 3;
      const bx = Math.cos(ba) * (r + 16);
      const by = Math.sin(ba) * (r + 16);
      drawPixelWeaponRotated(ctx, bx, by, ba + Math.PI * 0.5, p, 'scythe', c, scytheCol, 1.3);
    }
  } else if (!enemy.scytheOut) {
    const scAngle = isWindup ? -1.45 : isCharging ? 1.15 : swingPose === 1 ? 1.5 : swingPose === 2 ? 1.85 : 0.25 + strideB * 0.16;
    drawPixelWeaponRotated(ctx, r * 0.86 + lunge, breatheP + crouch, scAngle, p, 'scythe', c, scytheCol, 1.75);
    if (swingPose === 1 || isCharging) {
      pxSlashArc(ctx, 12, 0, r + 24, -1.15, 1.15, p, c(scytheCol), '#ffffff');
    }
  } else {
    // Crackling empty spectral fist while scythe is boomeranging across arena
    const pulseR = 6 + (Math.floor(Date.now() / 70) % 2) * 3;
    pxCircleFill(ctx, r * 0.85, breatheP, pulseR, p, scytheCol);
    pxCircleFill(ctx, r * 0.85, breatheP, 3, p, '#ffffff');
  }
}

function drawVexorPixel(ctx: CanvasRenderingContext2D, enemy: Enemy, st: AnimState) {
  const { p, c, swingPose, isWindup, isPhase2, isPhase3, breatheP, isMoving, walkPhase } = st;
  const r = enemy.radius;
  const isSubmerged = (enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0;

  if (isSubmerged) {
    // Leviathan glides under toxic mire — only churning bubbles & serrated dorsal spines breach the surface!
    const bob = snap(Math.sin(Date.now() / 90) * 3, p);
    const isBreaching = (enemy.emergeTelegraphTimer ?? 0) > 0;
    pxEllipseFill(ctx, 0, 10, r * 0.92, r * 0.46, p, '#064e3b');
    pxEllipseFill(ctx, 0, 8, r * 0.72, r * 0.34, p, '#15803d');
    for (let fin = -1; fin <= 1; fin++) {
      const fh = (fin === 0 ? 18 : 12) + (isBreaching ? 6 : 0);
      pxPolygonFill(
        ctx,
        [
          { x: fin * 14 - 5, y: 6 + bob },
          { x: fin * 14 + 1, y: 6 - fh + bob },
          { x: fin * 14 + 6, y: 6 + bob },
        ],
        p,
        isBreaching ? '#fde047' : '#4ade80'
      );
    }
    pxRect(ctx, -18, 2 - bob, 5, 5, '#bef264', p);
    pxRect(ctx, 14, 4 + bob, 5, 5, '#bef264', p);
    return;
  }

  const tentSpeed = isMoving ? walkPhase * 1.5 : Date.now() / 160;
  const isSpitting = enemy.attackKind === 'shoot' || enemy.attackKind === 'cast' || isWindup;

  // 1. 6 Crawling / Slithering Barbed Pixel Tentacles propelling it forward
  for (let k = -3; k <= 3; k++) {
    if (k === 0) continue;
    const reach = snap(Math.sin(tentSpeed + k * 1.1) * (isSpitting ? 10 : 7), p);
    const lift = isMoving ? Math.max(0, snap(Math.cos(tentSpeed + k * 1.1) * 4, p)) : 0;
    pxLine(ctx, k * 10, 12 + breatheP, k * 12 + reach, 34 - lift + breatheP, p, c('#090d16'), 3);
    pxLine(ctx, k * 10, 12 + breatheP, k * 12 + reach, 34 - lift + breatheP, p, c(k % 2 === 0 ? '#14532d' : '#166534'), 2);
    pxRect(ctx, k * 12 + reach - p, 33 - lift + breatheP, p * 2.5, p * 2.5, c(isPhase3 ? '#fde047' : '#4ade80'), p);
  }

  // 2. Colossal Bio-Carapace Hood + Lateral Spore Sacs
  pxPolygonFill(
    ctx,
    [
      { x: -r * 1.06, y: -10 + breatheP },
      { x: 0, y: -r * 1.12 + breatheP },
      { x: r * 1.06, y: -10 + breatheP },
      { x: r * 0.88, y: r * 0.78 + breatheP },
      { x: -r * 0.88, y: r * 0.78 + breatheP },
    ],
    p,
    c('#090d16')
  );
  pxPolygonFill(
    ctx,
    [
      { x: -r * 0.96, y: -10 + breatheP },
      { x: 0, y: -r * 1.0 + breatheP },
      { x: r * 0.96, y: -10 + breatheP },
      { x: r * 0.78, y: r * 0.68 + breatheP },
      { x: -r * 0.78, y: r * 0.68 + breatheP },
    ],
    p,
    c('#064e3b')
  );

  // Armored dorsal rib ridges
  pxRect(ctx, -6, -r * 0.92 + breatheP, 12, 16, c('#14532d'), p);
  pxRect(ctx, -3, -r * 0.86 + breatheP, 6, 12, c('#22c55e'), p);

  // Pulsing Toxic Pustules + Bile Sacs
  const pusCol = c(isPhase3 ? '#fde047' : isPhase2 || swingPose === 1 || isSpitting ? '#bef264' : '#4ade80');
  pxRect(ctx, -28, -16 + breatheP, 13, 13, pusCol, p);
  pxRect(ctx, 15, -16 + breatheP, 13, 13, pusCol, p);
  pxRect(ctx, -10, 4 + breatheP, 20, 14, pusCol, p);
  if (isSpitting) {
    pxRect(ctx, -5, 8 + breatheP, 10, 8, c('#ecfccb'), p);
  }

  // Articulated Snapping Bone Mandibles (flare outward wide when spitting bile/summoning tentacles!)
  const snapJaw = swingPose === 1 || isSpitting ? p * 3.5 : 0;
  pxRect(ctx, -19 - snapJaw, 18 + breatheP, 7, 13, c('#f8fafc'), p);
  pxRect(ctx, 12 + snapJaw, 18 + breatheP, 7, 13, c('#f8fafc'), p);

  // 5-Eyed Abyssal Crest
  const eyeCol = c(isPhase3 ? '#ef4444' : '#fde047');
  pxRect(ctx, -19, -22 + breatheP, 6, 5, eyeCol, p);
  pxRect(ctx, -10, -28 + breatheP, 5, 5, eyeCol, p);
  pxRect(ctx, -3, -32 + breatheP, 6, 6, eyeCol, p);
  pxRect(ctx, 5, -28 + breatheP, 5, 5, eyeCol, p);
  pxRect(ctx, 13, -22 + breatheP, 6, 5, eyeCol, p);
}
