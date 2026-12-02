import { BossArenaTarget, DifficultyMode, Enemy, EnemyType, Room, RoomDoor } from '../types/game';
import { DIFFICULTY_CONFIGS } from './constants';

/**
 * Labyrinth Floor Generator:
 * Generates a branching maze with 5 Key-Holding Bosses, 1 Sealed 5-Key Exit,
 * Shop, Treasure, and 3-wave Combat Corridors.
 */

export interface FloorLayout {
  floorNumber: number;
  rooms: Room[];
  currentRoomIndex: number;
}

interface MazeEdge {
  a: number;
  b: number;
  sideFromA: RoomDoor['side'];
  sideFromB: RoomDoor['side'];
}

export function generateFloor(floorNumber: number): FloorLayout {
  const baseTargetRooms = Math.min(24, 14 + floorNumber * 2);
  const rooms: Room[] = [];
  const edges: MazeEdge[] = [];

  // Room 0 = Central Labyrinth Entrance (cleared hub to start exploring branches)
  rooms.push({
    index: 0,
    gridX: 0,
    gridY: 0,
    type: 'spawn',
    cleared: true,
    visited: true,
    doors: [],
    wavesTotal: 0,
    currentWave: 0,
    decorations: generateDecorations(880, 560, 8),
  });

  const directions: {
    dx: number;
    dy: number;
    side: RoomDoor['side'];
    opp: RoomDoor['side'];
  }[] = [
    { dx: 0, dy: -1, side: 'top', opp: 'bottom' },
    { dx: 0, dy: 1, side: 'bottom', opp: 'top' },
    { dx: -1, dy: 0, side: 'left', opp: 'right' },
    { dx: 1, dy: 0, side: 'right', opp: 'left' },
  ];

  const occupied = new Map<string, number>();
  occupied.set('0,0', 0);

  // Growing Tree Maze Carving (mix of newest for winding tunnels + random for maze forks)
  const activeList: number[] = [0];
  let nextIdx = 1;

  while (rooms.length < baseTargetRooms && activeList.length > 0) {
    // 65% newest (winding labyrinth corridors), 35% random active (branching forks)
    const pickIdx =
      Math.random() < 0.65
        ? activeList.length - 1
        : Math.floor(Math.random() * activeList.length);
    const parentIdx = activeList[pickIdx];
    const parent = rooms[parentIdx];

    // Shuffle directions for random neighbor expansion
    const shuffledDirs = [...directions].sort(() => Math.random() - 0.5);
    let carved = false;

    for (const dir of shuffledDirs) {
      const nx = parent.gridX + dir.dx;
      const ny = parent.gridY + dir.dy;
      const key = `${nx},${ny}`;

      if (!occupied.has(key)) {
        occupied.set(key, nextIdx);
        rooms.push({
          index: nextIdx,
          gridX: nx,
          gridY: ny,
          type: 'combat',
          cleared: false,
          visited: false,
          doors: [],
          wavesTotal: 3,
          currentWave: 0,
          decorations: generateDecorations(880, 560, 11),
        });
        edges.push({
          a: parentIdx,
          b: nextIdx,
          sideFromA: dir.side,
          sideFromB: dir.opp,
        });
        activeList.push(nextIdx);
        nextIdx++;
        carved = true;
        break;
      }
    }

    if (!carved) {
      activeList.splice(pickIdx, 1);
    }
  }

  // Helper: calculate degree of each room in the carved maze
  const getDegrees = () => {
    const deg = new Array<number>(rooms.length).fill(0);
    for (const e of edges) {
      deg[e.a]++;
      deg[e.b]++;
    }
    return deg;
  };

  // Helper: BFS distances from spawn room 0
  const getDistances = () => {
    const adj: number[][] = Array.from({ length: rooms.length }, () => []);
    for (const e of edges) {
      adj[e.a].push(e.b);
      adj[e.b].push(e.a);
    }
    const dist = new Array<number>(rooms.length).fill(Infinity);
    dist[0] = 0;
    const queue = [0];
    while (queue.length > 0) {
      const u = queue.shift()!;
      for (const v of adj[u]) {
        if (dist[v] === Infinity) {
          dist[v] = dist[u] + 1;
          queue.push(v);
        }
      }
    }
    return dist;
  };

  // Ensure at least 6 dead-end rooms (leaves with degree === 1, excluding spawn)
  // so that the 5 Key Bosses + 1 Sealed Exit sit cleanly in dedicated labyrinth chambers!
  let safety = 0;
  while (safety < 40) {
    safety++;
    const deg = getDegrees();
    const leafCount = rooms.filter((r) => r.index !== 0 && deg[r.index] === 1).length;
    if (leafCount >= 6) break;

    const dists = getDistances();
    // Try attaching a new dead-end off a deeper room (preferably non-leaf, or any room)
    const candidates = [...rooms]
      .sort((a, b) => dists[b.index] - dists[a.index])
      .filter((r) => deg[r.index] >= 2 || r.index === 0);

    let added = false;
    for (const parent of candidates.length > 0 ? candidates : rooms) {
      const shuffledDirs = [...directions].sort(() => Math.random() - 0.5);
      for (const dir of shuffledDirs) {
        const nx = parent.gridX + dir.dx;
        const ny = parent.gridY + dir.dy;
        const key = `${nx},${ny}`;
        if (!occupied.has(key)) {
          occupied.set(key, nextIdx);
          rooms.push({
            index: nextIdx,
            gridX: nx,
            gridY: ny,
            type: 'combat',
            cleared: false,
            visited: false,
            doors: [],
            wavesTotal: 3,
            currentWave: 0,
            decorations: generateDecorations(880, 560, 11),
          });
          edges.push({
            a: parent.index,
            b: nextIdx,
            sideFromA: dir.side,
            sideFromB: dir.opp,
          });
          nextIdx++;
          added = true;
          break;
        }
      }
      if (added) break;
    }
    if (!added) break;
  }

  // Assign Special Rooms based on Maze Topology
  const deg = getDegrees();
  const dists = getDistances();

  const nonSpawnSorted = rooms
    .filter((r) => r.index !== 0)
    .sort((a, b) => {
      const aLeaf = deg[a.index] === 1 ? 1 : 0;
      const bLeaf = deg[b.index] === 1 ? 1 : 0;
      if (aLeaf !== bLeaf) return bLeaf - aLeaf; // Prefer dead ends
      return dists[b.index] - dists[a.index]; // Prefer deeper rooms
    });

  // 1. Deepest dead-end = Sealed Exit Room (requires 5 keys!) + Save Shrine right next to the portal!
  const exitRoom = nonSpawnSorted[0];
  if (exitRoom) {
    exitRoom.type = 'exit';
    exitRoom.cleared = true;
    exitRoom.wavesTotal = 0;
    exitRoom.currentWave = 0;
    exitRoom.hasSaveShrine = true;
    exitRoom.shrineSaved = false;
  }

  // 2. Next 5 dead-end/deep rooms = 5 Key-Bearing Boss Chambers!
  const bossCandidates = nonSpawnSorted.slice(1, 6);
  bossCandidates.forEach((bRoom, idx) => {
    bRoom.type = 'boss';
    bRoom.cleared = false;
    bRoom.wavesTotal = 1;
    bRoom.currentWave = 0;
    bRoom.bossVariant = idx;
  });

  // 3. Assign 1 Shop and 1 Treasure Room from remaining rooms
  const remainingRooms = nonSpawnSorted.slice(6);
  if (remainingRooms.length > 0) {
    // Pick a mid-depth room for shop
    const shopRoom = remainingRooms[Math.floor(remainingRooms.length / 2)];
    shopRoom.type = 'shop';
    shopRoom.cleared = true;
    shopRoom.wavesTotal = 0;
    shopRoom.currentWave = 0;
  }
  if (remainingRooms.length > 1) {
    const treasureRoom = remainingRooms[0];
    if (treasureRoom.type === 'combat') {
      treasureRoom.type = 'treasure';
      treasureRoom.cleared = true;
      treasureRoom.wavesTotal = 0;
      treasureRoom.currentWave = 0;
      treasureRoom.chestOpened = false;
    }
  }

  // Guarantee at least ONE Buhonero Shop room on every level
  if (!rooms.some((r) => r.type === 'shop')) {
    const fallbackShop = rooms.find((r) => r.type === 'combat') || remainingRooms[0];
    if (fallbackShop) {
      fallbackShop.type = 'shop';
      fallbackShop.cleared = true;
      fallbackShop.wavesTotal = 0;
      fallbackShop.currentWave = 0;
      fallbackShop.hasSaveShrine = false;
    }
  }

  // 4. Mark EVERY fight room (combat, boss, miniboss) with an interactive Save Shrine (unlocked upon clearing!)
  for (const room of rooms) {
    if (room.type === 'combat' || room.type === 'boss' || room.type === 'miniboss') {
      room.hasSaveShrine = true;
      room.shrineSaved = false;
    }
  }

  // Build Doors ONLY along carved labyrinth edges (so walls block non-connected neighbors!)
  for (const edge of edges) {
    const roomA = rooms[edge.a];
    const roomB = rooms[edge.b];

    roomA.doors.push({
      side: edge.sideFromA,
      targetRoomIndex: roomB.index,
      isOpen: roomA.cleared,
      isBossDoor: roomB.type === 'boss',
      isMinibossDoor: roomB.type === 'miniboss',
      isExitDoor: roomB.type === 'exit',
    });

    roomB.doors.push({
      side: edge.sideFromB,
      targetRoomIndex: roomA.index,
      isOpen: roomB.cleared,
      isBossDoor: roomA.type === 'boss',
      isMinibossDoor: roomA.type === 'miniboss',
      isExitDoor: roomA.type === 'exit',
    });
  }

  return {
    floorNumber,
    rooms,
    currentRoomIndex: 0,
  };
}

function generateDecorations(width: number, height: number, count: number) {
  const decs: Room['decorations'] = [];
  const types: Room['decorations'][number]['type'][] = [
    'skull',
    'rubble',
    'stain',
    'torch',
    'bones',
    'pillar_broken',
    'chains',
    'moss',
    'crate',
  ];
  let attempts = 0;
  while (decs.length < count && attempts < count * 5) {
    attempts++;
    const x = 68 + Math.random() * (width - 136);
    const y = 68 + Math.random() * (height - 136);
    // Keep center dais & shrine corridor readable
    const distFromCenter = Math.hypot(x - width / 2, y - height / 2);
    if (distFromCenter < 85) continue;
    decs.push({
      x,
      y,
      type: types[Math.floor(Math.random() * types.length)],
    });
  }
  return decs;
}

/**
 * Spawns an aggressive wave of enemies scaled with floor and wave number
 */
let enemyIdCounter = 1;

export function syncEnemyIdCounter(minNextId: number) {
  if (Number.isFinite(minNextId) && minNextId > enemyIdCounter) {
    enemyIdCounter = Math.floor(minNextId);
  }
}

export const FINAL_BOSS_ROOM_WIDTH = 1520;
export const FINAL_BOSS_ROOM_HEIGHT = 960;

export function createFinalBossRoom(floorNumber: number, roomIndex: number): Room {
  const w = FINAL_BOSS_ROOM_WIDTH;
  const h = FINAL_BOSS_ROOM_HEIGHT;
  const variant = (floorNumber - 1) % 4;

  // 6 solid towering obsidian pillars arranged in a balanced tactical hexagon around the ritual dais
  const pillars: Room['pillars'] = [
    { x: 480, y: 270, halfW: 26, halfH: 26, variant },
    { x: w - 480, y: 270, halfW: 26, halfH: 26, variant },
    { x: 320, y: h / 2, halfW: 28, halfH: 28, variant },
    { x: w - 320, y: h / 2, halfW: 28, halfH: 28, variant },
    { x: 480, y: h - 270, halfW: 26, halfH: 26, variant },
    { x: w - 480, y: h - 270, halfW: 26, halfH: 26, variant },
  ];

  // Ominous perimeter decorations & ritual torches
  const decorations: Room['decorations'] = [
    { x: 180, y: 150, type: 'torch' },
    { x: w - 180, y: 150, type: 'torch' },
    { x: 180, y: h - 150, type: 'torch' },
    { x: w - 180, y: h - 150, type: 'torch' },
    { x: w / 2 - 220, y: 120, type: 'chains' },
    { x: w / 2 + 220, y: 120, type: 'chains' },
    { x: w / 2 - 260, y: h - 130, type: 'skull' },
    { x: w / 2 + 260, y: h - 130, type: 'skull' },
    { x: 240, y: 310, type: 'bones' },
    { x: w - 240, y: 310, type: 'bones' },
    { x: 240, y: h - 310, type: 'stain' },
    { x: w - 240, y: h - 310, type: 'stain' },
    { x: 640, y: 170, type: 'skull' },
    { x: w - 640, y: 170, type: 'skull' },
    { x: 580, y: h - 180, type: 'pillar_broken' },
    { x: w - 580, y: h - 180, type: 'pillar_broken' },
  ];

  return {
    index: roomIndex,
    gridX: 99,
    gridY: 99,
    type: 'final_boss',
    cleared: false,
    visited: true,
    doors: [],
    wavesTotal: 1,
    currentWave: 1,
    bossVariant: variant,
    width: w,
    height: h,
    pillars,
    hasSaveShrine: true,
    shrineSaved: false,
    decorations,
  };
}

const FINAL_BOSS_CONFIGS: {
  type: EnemyType;
  name: string;
  speedBonus: number;
  color: string;
  minionType: EnemyType;
}[] = [
  {
    type: 'final_boss_archdemon',
    name: 'MALAKOR, ARCHIDEMONIO DE CENIZA',
    speedBonus: 8,
    color: '#f97316',
    minionType: 'minion_ember_imp',
  },
  {
    type: 'final_boss_void_weaver',
    name: 'NYXARA, TEJEDORA DEL VACÍO',
    speedBonus: 36,
    color: '#c084fc',
    minionType: 'minion_void_stalker',
  },
  {
    type: 'final_boss_bone_sovereign',
    name: 'OSTEÓN, SOBERANO DEL OSARIO',
    speedBonus: 6,
    color: '#38bdf8',
    minionType: 'minion_bone_sentinel',
  },
  {
    type: 'final_boss_plague_leviathan',
    name: 'VEXOR, LEVIATÁN DE PLAGA',
    speedBonus: 4,
    color: '#4ade80',
    minionType: 'minion_plague_cyst',
  },
];

export function spawnFinalBoss(
  floorNumber: number,
  arenaWidth: number,
  arenaHeight: number,
  difficulty: DifficultyMode = 'normal'
): Enemy[] {
  const diff = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.normal;
  const variant = (floorNumber - 1) % FINAL_BOSS_CONFIGS.length;
  const cfg = FINAL_BOSS_CONFIGS[variant];

  // Exactly double the HP of a miniboss on the same floor & difficulty!
  const minibossHp = Math.round((260 + floorNumber * 130) * diff.enemyHpMult);
  const finalBossHp = minibossHp * 2;

  return [
    {
      id: enemyIdCounter++,
      type: cfg.type,
      x: arenaWidth / 2,
      y: 230,
      vx: 0,
      vy: 0,
      hp: finalBossHp,
      maxHp: finalBossHp,
      speed: Math.round(
        (86 + floorNumber * 8 + cfg.speedBonus) *
          (cfg.type === 'final_boss_void_weaver' ? 0.78 : 1) *
          diff.enemySpeedMult
      ),
      radius: 42,
      color: cfg.color,
      damage: Math.max(
        8,
        Math.round(
          (24 + floorNumber * 5) *
            (cfg.type === 'final_boss_void_weaver' ? 0.85 : 1) *
            diff.enemyDamageMult
        )
      ),
      attackCooldown: 1.0,
      stateTimer: 0,
      facing: 'left',
      isBoss: true,
      isFinalBoss: true,
      bossName: cfg.name,
      bossVariant: variant,
      shootCooldown: 1.4,
      chargeCooldown: 3.4,
      waveCooldown: 4.5,
      bombCooldown: 3.0,
      summonCooldown: cfg.type === 'final_boss_void_weaver' ? 3.4 : 7.5,
      ...(cfg.type === 'final_boss_void_weaver'
        ? {
            laserCooldown: 3.2,
            barrageCooldown: 5.0,
            poisonCooldown: 1.2,
          }
        : {}),
      ...(cfg.type === 'final_boss_bone_sovereign'
        ? {
            scytheThrowCooldown: 2.2,
            scytheCleaveCooldown: 3.8,
            scytheSpinCooldown: 6.5,
            tombstoneCooldown: 2.8,
            terrainCooldown: 4.8,
            phylacteryCooldown: 0.6,
            waveCooldown: 4.4,
            scytheOut: false,
          }
        : {}),
      ...(cfg.type === 'final_boss_plague_leviathan'
        ? {
            submergeCooldown: 4.4,
            tentacleCooldown: 2.2,
            bileCooldown: 1.4,
            sporePodCooldown: 3.1,
            tideCooldown: 4.6,
            tentacleLanes: [],
          }
        : {}),
      phaseTwoTriggered: false,
      hitFlashTimer: 0,
    },
  ];
}

export function createCustomMinionForBoss(
  bossType: EnemyType,
  x: number,
  y: number,
  floorNumber: number,
  difficulty: DifficultyMode = 'normal'
): Enemy {
  const minionMap: Partial<Record<EnemyType, EnemyType>> = {
    final_boss_archdemon: 'minion_ember_imp',
    final_boss_void_weaver: 'minion_void_stalker',
    final_boss_bone_sovereign: 'minion_bone_sentinel',
    final_boss_plague_leviathan: 'minion_plague_cyst',
  };
  const minionType = minionMap[bossType] || 'minion_ember_imp';
  const minion = createEnemy(minionType, floorNumber, FINAL_BOSS_ROOM_WIDTH, FINAL_BOSS_ROOM_HEIGHT, difficulty);
  minion.x = x;
  minion.y = y;
  return minion;
}

const BOSS_CONFIGS: { type: EnemyType; name: string; hpMult: number; speedBonus: number }[] = [
  { type: 'boss_tormentor', name: 'EL TORMENTADOR ABISAL', hpMult: 1.0, speedBonus: 0 },
  { type: 'boss_gore_fiend', name: 'COLOSO DE SANGRE', hpMult: 1.12, speedBonus: 6 },
  { type: 'boss_abyss_king', name: 'SEÑOR DEL VACÍO ETERNO', hpMult: 1.2, speedBonus: 10 },
  { type: 'miniboss_butcher', name: 'CARNICERO DEL LABERINTO', hpMult: 0.95, speedBonus: 18 },
  { type: 'boss_tormentor', name: 'GUARDIÁN DE LA QUINTA LLAVE', hpMult: 1.25, speedBonus: 12 },
];

export const BOSS_ARENA_TARGETS: BossArenaTarget[] = [
  {
    id: 'final_archdemon',
    name: 'MALAKOR, ARCHIDEMONIO DE CENIZA',
    subtitle: 'Jefe Final · Piso 1',
    category: 'final_boss',
    enemyType: 'final_boss_archdemon',
    floorNumber: 1,
    bossVariant: 0,
    color: '#f97316',
    description: 'Ondas sísmicas esquivables con dash, meteoros infernales y diablillos ígneos.',
  },
  {
    id: 'final_void_weaver',
    name: 'NYXARA, TEJEDORA DEL VACÍO',
    subtitle: 'Jefe Final · Piso 2',
    category: 'final_boss',
    enemyType: 'final_boss_void_weaver',
    floorNumber: 2,
    bossVariant: 1,
    color: '#c084fc',
    description: 'Rayo láser rastreador, kamikazes explosivos, hordas, escudo de 5s y áreas de veneno sangrante.',
  },
  {
    id: 'final_bone_sovereign',
    name: 'OSTEÓN, SOBERANO DEL OSARIO',
    subtitle: 'Jefe Final · Piso 3',
    category: 'final_boss',
    enemyType: 'final_boss_bone_sovereign',
    floorNumber: 3,
    bossVariant: 2,
    color: '#38bdf8',
    description: 'Guadaña bumerán, tajos curvos, lápidas de esqueletos, muros de hueso y Filacteria en Fase III.',
  },
  {
    id: 'final_plague_leviathan',
    name: 'VEXOR, LEVIATÁN DE PLAGA',
    subtitle: 'Jefe Final · Piso 4',
    category: 'final_boss',
    enemyType: 'final_boss_plague_leviathan',
    floorNumber: 4,
    bossVariant: 3,
    color: '#4ade80',
    description: 'Emboscadas bajo el fango, azotes de tentáculos, bilis corrosiva, esporas detonables y mareas tóxicas.',
  },
  {
    id: 'key_tormentor',
    name: 'EL TORMENTADOR ABISAL',
    subtitle: 'Guardián de Llave · Piso 1',
    category: 'labyrinth_boss',
    enemyType: 'boss_tormentor',
    floorNumber: 1,
    bossVariant: 0,
    color: '#ef4444',
    description: 'Abanicos en espiral, anillos de proyectiles y furia infernal en Fase III.',
  },
  {
    id: 'key_gore_fiend',
    name: 'COLOSO DE SANGRE',
    subtitle: 'Guardián de Llave · Piso 2',
    category: 'labyrinth_boss',
    enemyType: 'boss_gore_fiend',
    floorNumber: 2,
    bossVariant: 1,
    color: '#dc2626',
    description: 'Púas de sangre bajo tus pies, charcos ácidos y golpe sísmico esquivable.',
  },
  {
    id: 'key_abyss_king',
    name: 'SEÑOR DEL VACÍO ETERNO',
    subtitle: 'Guardián de Llave · Piso 2',
    category: 'labyrinth_boss',
    enemyType: 'boss_abyss_king',
    floorNumber: 2,
    bossVariant: 2,
    color: '#a855f7',
    description: 'Runas arcanas, teletransporte táctico y prisión explosiva del vacío.',
  },
  {
    id: 'key_butcher',
    name: 'CARNICERO DEL LABERINTO',
    subtitle: 'Minijefe / Guardián · Piso 2',
    category: 'labyrinth_boss',
    enemyType: 'miniboss_butcher',
    floorNumber: 2,
    bossVariant: 3,
    color: '#fb7185',
    description: 'Embiste veloz en la arena y desata lluvia de cuchillas con bombas.',
  },
  {
    id: 'key_fifth_guardian',
    name: 'GUARDIÁN DE LA QUINTA LLAVE',
    subtitle: 'Guardián Élite · Piso 3',
    category: 'labyrinth_boss',
    enemyType: 'boss_tormentor',
    floorNumber: 3,
    bossVariant: 4,
    color: '#fbbf24',
    description: 'Sellos arcanos dobles, anillos dorados y Juicio Solar en Fase III.',
  },
];

export function createBossPracticeFloor(
  target: BossArenaTarget,
  difficulty: DifficultyMode = 'normal'
): { floor: FloorLayout; enemies: Enemy[] } {
  const diff = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.normal;

  if (target.category === 'final_boss') {
    const room = createFinalBossRoom(target.floorNumber, 0);
    room.hasSaveShrine = false;
    room.shrineSaved = false;
    const enemies = spawnFinalBoss(target.floorNumber, FINAL_BOSS_ROOM_WIDTH, FINAL_BOSS_ROOM_HEIGHT, difficulty);
    return {
      floor: {
        floorNumber: target.floorNumber,
        currentRoomIndex: 0,
        rooms: [room],
      },
      enemies,
    };
  }

  const variantIdx = target.bossVariant % BOSS_CONFIGS.length;
  const cfg = BOSS_CONFIGS[variantIdx];
  const floorScale = 1 + (target.floorNumber - 1) * 0.55;
  const bossHp = Math.round((360 + target.floorNumber * 190) * cfg.hpMult * floorScale * 0.75 * diff.enemyHpMult);

  const room: Room = {
    index: 0,
    gridX: 0,
    gridY: 0,
    type: 'boss',
    cleared: false,
    visited: true,
    doors: [],
    wavesTotal: 1,
    currentWave: 1,
    bossVariant: variantIdx,
    width: 880,
    height: 560,
    hasSaveShrine: false,
    shrineSaved: false,
    decorations: [
      { x: 110, y: 110, type: 'torch' },
      { x: 770, y: 110, type: 'torch' },
      { x: 110, y: 450, type: 'torch' },
      { x: 770, y: 450, type: 'torch' },
      { x: 240, y: 180, type: 'skull' },
      { x: 640, y: 180, type: 'skull' },
      { x: 240, y: 380, type: 'bones' },
      { x: 640, y: 380, type: 'stain' },
    ],
  };

  const bossEnemy: Enemy = {
    id: enemyIdCounter++,
    type: cfg.type,
    x: 440,
    y: 190,
    vx: 0,
    vy: 0,
    hp: bossHp,
    maxHp: bossHp,
    speed: Math.round((68 + target.floorNumber * 10 + cfg.speedBonus) * diff.enemySpeedMult),
    radius: cfg.type === 'miniboss_butcher' ? 28 : 35,
    color: target.color || '#dc2626',
    damage: Math.max(6, Math.round((22 + target.floorNumber * 6) * diff.enemyDamageMult)),
    attackCooldown: 1.1,
    stateTimer: 0,
    facing: 'left',
    isBoss: true,
    bossName: cfg.name,
    bossVariant: variantIdx,
    shootCooldown: Math.max(0.85, 1.45 - target.floorNumber * 0.12),
    chargeCooldown: Math.max(2.5, 4.0 - target.floorNumber * 0.2),
    hitFlashTimer: 0,
  };

  return {
    floor: {
      floorNumber: target.floorNumber,
      currentRoomIndex: 0,
      rooms: [room],
    },
    enemies: [bossEnemy],
  };
}

export function spawnWaveEnemies(
  room: Room,
  waveNumber: number,
  floorNumber: number,
  arenaWidth: number,
  arenaHeight: number,
  difficulty: DifficultyMode = 'normal'
): Enemy[] {
  const enemies: Enemy[] = [];
  const diff = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.normal;

  if (room.type === 'boss') {
    const variantIdx = (room.bossVariant ?? 0) % BOSS_CONFIGS.length;
    const cfg = BOSS_CONFIGS[variantIdx];

    // Escalates sharply on deeper labyrinth floors & selected difficulty!
    const floorScale = 1 + (floorNumber - 1) * 0.55;
    const bossHp = Math.round((360 + floorNumber * 190) * cfg.hpMult * floorScale * 0.75 * diff.enemyHpMult);

    enemies.push({
      id: enemyIdCounter++,
      type: cfg.type,
      x: arenaWidth / 2,
      y: arenaHeight / 2 - 40,
      vx: 0,
      vy: 0,
      hp: bossHp,
      maxHp: bossHp,
      speed: Math.round((68 + floorNumber * 10 + cfg.speedBonus) * diff.enemySpeedMult),
      radius: cfg.type === 'miniboss_butcher' ? 28 : 35,
      color: '#dc2626',
      damage: Math.max(6, Math.round((22 + floorNumber * 6) * diff.enemyDamageMult)),
      attackCooldown: 1.1,
      stateTimer: 0,
      facing: 'left',
      isBoss: true, // Always true so ALL 5 labyrinth bosses drop a key & show Boss Bar!
      bossName: `${cfg.name} (LLAVE ${variantIdx + 1}/5)`,
      bossVariant: variantIdx,
      shootCooldown: Math.max(0.85, 1.45 - floorNumber * 0.12),
      chargeCooldown: Math.max(2.5, 4.0 - floorNumber * 0.2),
      hitFlashTimer: 0,
    });

    // Spawn minion guards scaled with floor difficulty
    const guardCount = Math.min(4, 1 + Math.floor(floorNumber * 0.8));
    for (let i = 0; i < guardCount; i++) {
      enemies.push(createEnemy(i % 2 === 0 ? 'crawler' : 'spitter', floorNumber, arenaWidth, arenaHeight, difficulty));
    }

    return enemies;
  }

  if (room.type === 'miniboss') {
    const minibossHp = Math.round((260 + floorNumber * 130) * diff.enemyHpMult);
    enemies.push({
      id: enemyIdCounter++,
      type: 'miniboss_butcher',
      x: arenaWidth / 2,
      y: arenaHeight / 2 - 30,
      vx: 0,
      vy: 0,
      hp: minibossHp,
      maxHp: minibossHp,
      speed: Math.round((80 + floorNumber * 8) * diff.enemySpeedMult),
      radius: 26,
      color: '#b91c1c',
      damage: Math.max(6, Math.round((20 + floorNumber * 4) * diff.enemyDamageMult)),
      attackCooldown: 1.0,
      stateTimer: 0,
      facing: 'left',
      isMiniboss: true,
      bossName: 'CARNICERO DEL PURGATORIO',
      chargeCooldown: 3.2,
      shootCooldown: 2.0,
      hitFlashTimer: 0,
    });

    for (let i = 0; i < 2; i++) {
      enemies.push(createEnemy('crawler', floorNumber, arenaWidth, arenaHeight, difficulty));
    }
    return enemies;
  }

  // Standard Labyrinth Combat Room (3 progressive waves)
  const baseCount = 2 + waveNumber + Math.floor(floorNumber * 1.1);

  const pool: EnemyType[] = [];
  if (waveNumber === 1) {
    pool.push('crawler', 'spitter');
  } else if (waveNumber === 2) {
    pool.push('crawler', 'spitter', 'charger');
    if (floorNumber >= 2) pool.push('bloat');
  } else {
    pool.push('charger', 'bloat', 'warlock', 'spitter');
  }

  for (let i = 0; i < baseCount; i++) {
    const type = pool[Math.floor(Math.random() * pool.length)];
    enemies.push(createEnemy(type, floorNumber, arenaWidth, arenaHeight, difficulty));
  }

  return enemies;
}

function createEnemy(
  type: EnemyType,
  floorNumber: number,
  arenaWidth: number,
  arenaHeight: number,
  difficulty: DifficultyMode = 'normal'
): Enemy {
  const diff = DIFFICULTY_CONFIGS[difficulty] || DIFFICULTY_CONFIGS.normal;
  const wallPadding = 70;
  const side = Math.floor(Math.random() * 4);
  let x = arenaWidth / 2;
  let y = arenaHeight / 2;

  if (side === 0) {
    x = wallPadding + Math.random() * (arenaWidth - wallPadding * 2);
    y = wallPadding + 30;
  } else if (side === 1) {
    x = wallPadding + Math.random() * (arenaWidth - wallPadding * 2);
    y = arenaHeight - wallPadding - 30;
  } else if (side === 2) {
    x = wallPadding + 30;
    y = wallPadding + Math.random() * (arenaHeight - wallPadding * 2);
  } else {
    x = arenaWidth - wallPadding - 30;
    y = wallPadding + Math.random() * (arenaHeight - wallPadding * 2);
  }

  const hpScale = (1 + (floorNumber - 1) * 0.45) * diff.enemyHpMult;
  const speedScale = (1 + (floorNumber - 1) * 0.14) * diff.enemySpeedMult;
  const dmgScale = diff.enemyDamageMult;

  switch (type) {
    case 'crawler':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(30 * hpScale),
        maxHp: Math.round(30 * hpScale),
        speed: Math.round(145 * speedScale),
        radius: 14,
        color: '#71717a',
        damage: Math.max(4, Math.round((12 + floorNumber * 3) * dmgScale)),
        attackCooldown: 0.8,
        stateTimer: 0,
        facing: 'left',
        hitFlashTimer: 0,
      };

    case 'spitter':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(45 * hpScale),
        maxHp: Math.round(45 * hpScale),
        speed: Math.round(75 * speedScale),
        radius: 16,
        color: '#ef4444',
        damage: Math.max(4, Math.round((15 + floorNumber * 3) * dmgScale)),
        attackCooldown: 1.0,
        stateTimer: 0,
        facing: 'left',
        shootCooldown: Math.max(0.95, 2.2 - floorNumber * 0.25),
        hitFlashTimer: 0,
      };

    case 'charger':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(70 * hpScale),
        maxHp: Math.round(70 * hpScale),
        speed: Math.round(60 * speedScale),
        radius: 18,
        color: '#f97316',
        damage: Math.max(6, Math.round((22 + floorNumber * 4) * dmgScale)),
        attackCooldown: 1.2,
        stateTimer: 0,
        facing: 'left',
        chargeCooldown: Math.max(1.8, 2.8 - floorNumber * 0.15),
        isCharging: false,
        hitFlashTimer: 0,
      };

    case 'bloat':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(85 * hpScale),
        maxHp: Math.round(85 * hpScale),
        speed: Math.round(55 * speedScale),
        radius: 20,
        color: '#b91c1c',
        damage: Math.max(5, Math.round((18 + floorNumber * 3) * dmgScale)),
        attackCooldown: 1.0,
        stateTimer: 0,
        facing: 'left',
        shootCooldown: Math.max(1.5, 2.5 - floorNumber * 0.18),
        hitFlashTimer: 0,
      };

    case 'warlock':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(60 * hpScale),
        maxHp: Math.round(60 * hpScale),
        speed: Math.round(80 * speedScale),
        radius: 16,
        color: '#a855f7',
        damage: Math.max(5, Math.round((16 + floorNumber * 3) * dmgScale)),
        attackCooldown: 1.0,
        stateTimer: 0,
        facing: 'left',
        shootCooldown: Math.max(1.1, 1.8 - floorNumber * 0.15),
        hitFlashTimer: 0,
      };

    case 'minion_ember_imp':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(38 * hpScale),
        maxHp: Math.round(38 * hpScale),
        speed: Math.round(135 * speedScale),
        radius: 15,
        color: '#f97316',
        damage: Math.max(5, Math.round((13 + floorNumber * 3) * dmgScale)),
        attackCooldown: 0.9,
        stateTimer: 0,
        facing: 'left',
        shootCooldown: 1.7,
        specialTimer: 2.0,
        hitFlashTimer: 0,
      };

    case 'minion_void_stalker':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.max(10, Math.round(14 * hpScale)),
        maxHp: Math.max(10, Math.round(14 * hpScale)),
        speed: Math.round(166 * speedScale),
        radius: 14,
        color: '#e879f9',
        damage: Math.max(8, Math.round((18 + floorNumber * 3) * dmgScale)),
        attackCooldown: 0.9,
        stateTimer: 0,
        facing: 'left',
        specialTimer: 0,
        hitFlashTimer: 0,
      };

    case 'minion_bone_sentinel':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(52 * hpScale),
        maxHp: Math.round(52 * hpScale),
        speed: Math.round(120 * speedScale),
        radius: 17,
        color: '#38bdf8',
        damage: Math.max(6, Math.round((15 + floorNumber * 3) * dmgScale)),
        attackCooldown: 0.9,
        stateTimer: 0,
        facing: 'left',
        specialTimer: 0,
        hitFlashTimer: 0,
      };

    case 'minion_plague_cyst':
      return {
        id: enemyIdCounter++,
        type,
        x,
        y,
        vx: 0,
        vy: 0,
        hp: Math.round(52 * hpScale),
        maxHp: Math.round(52 * hpScale),
        speed: Math.round(78 * speedScale),
        radius: 17,
        color: '#4ade80',
        damage: Math.max(5, Math.round((14 + floorNumber * 3) * dmgScale)),
        attackCooldown: 1.0,
        stateTimer: 0,
        facing: 'left',
        shootCooldown: 2.2,
        specialTimer: 2.4,
        hitFlashTimer: 0,
      };

    default:
      return {
        id: enemyIdCounter++,
        type: 'crawler',
        x,
        y,
        vx: 0,
        vy: 0,
        hp: 30,
        maxHp: 30,
        speed: 130,
        radius: 14,
        color: '#71717a',
        damage: 12,
        attackCooldown: 1.0,
        stateTimer: 0,
        facing: 'left',
      };
  }
}
