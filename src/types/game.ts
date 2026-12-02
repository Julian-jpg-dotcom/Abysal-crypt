export type WeaponType = 'sword' | 'revolver' | 'shotgun' | 'plasma' | 'launcher';

export interface WeaponDef {
  id: WeaponType;
  name: string;
  description: string;
  icon: string;
  damage: number;
  fireRate: number; // shots per sec
  clipSize: number;
  maxReserve: number;
  reloadTime: number; // in seconds
  spread: number; // in radians
  bulletSpeed: number;
  bulletLife?: number; // custom projectile duration in seconds (controls range)
  bulletColor: string;
  bulletRadius: number;
  pellets: number; // for shotgun
  explosive?: boolean;
  piercing?: boolean;
  isMelee?: boolean;
}

export interface CharacterSkin {
  id: string;
  name: string;
  description: string;
  unlockFloor: number;
  price: number;
  colors: {
    body: string;
    cloak: string;
    trim: string;
    eyes: string;
    aura?: string;
  };
  swordName: string;
  swordColor: string;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  speed: number;
  meleeDamage: number;
  meleeRange: number;
  meleeCooldown: number; // in seconds
  critChance: number;
  ammoDropBonus: number;
  reloadSpeedMultiplier: number;
  damageMultiplier: number;
}

export interface PermanentUpgrades {
  maxHpLevel: number;
  speedLevel: number;
  meleeDamageLevel: number;
  meleeRangeLevel: number;
  gunDamageLevel: number;
  reloadSpeedLevel: number;
  ammoCapLevel: number;
  magnetRangeLevel: number;
}

export interface ControlPoint {
  x: number;
  y: number;
  scale?: number;
  opacity?: number;
}

export interface ControlPositions {
  moveJoy: ControlPoint;
  aimJoy: ControlPoint;
  shootBtn: ControlPoint;
  slashBtn?: ControlPoint;
  dashBtn: ControlPoint;
  ccBtn: ControlPoint;
  reloadBtn: ControlPoint;
  switchBtn: ControlPoint;
  scale?: number;
  opacity?: number;
}

export type DifficultyMode = 'easy' | 'normal' | 'hard';

export interface SavedFloorSnapshot {
  floorNumber: number;
  currentRoomIndex: number;
  rooms: Room[];
}

export interface ActiveRunState {
  floorNumber: number;
  hp: number;
  maxHp: number;
  currentClip: number;
  reserveAmmo: number;
  weaponClips?: Partial<Record<WeaponType, number>>;
  coinsRun: number;
  keysCollected?: number;
  potions?: number;
  damageReductionTimer?: number;
  ccCharge?: number;
  appliedUpgrades?: PermanentUpgrades;
  activeWeaponId: WeaponType;
  difficulty?: DifficultyMode;
  stats?: PlayerStats;
  px?: number;
  py?: number;
  facing?: 'left' | 'right';
  aimAngle?: number;
  killsInRun?: number;
  waveTransitionTimer?: number;
  floorLayout?: SavedFloorSnapshot;
  enemies?: Enemy[];
  lootItems?: LootItem[];
  hazards?: HazardZone[];
  projectiles?: Projectile[];
  dashShockwaves?: DashShockwave[];
  bossBombs?: BossBomb[];
  shrineCheckpoint?: ActiveRunState | null;
  timestamp: number;
}

export interface SaveData {
  heroName?: string;
  difficulty?: DifficultyMode;
  coins: number;
  highestFloor: number;
  totalKills: number;
  unlockedSkins: string[];
  activeSkinId: string;
  activeWeaponId: WeaponType;
  unlockedWeapons: WeaponType[];
  upgrades: PermanentUpgrades;
  soundEnabled: boolean;
  autoAttackEnabled?: boolean;
  controlPositions?: ControlPositions;
  savedRun?: ActiveRunState | null;
  redeemedCodes?: string[];
}

export type EnemyType = 
  | 'crawler'      // Fast chaser spider
  | 'spitter'      // Isaac eyeball that shoots red tears
  | 'charger'      // Armored bull that charges
  | 'bloat'        // Fat zombie that bursts into bullets
  | 'warlock'      // Teleporting caster that shoots rotating bullets
  | 'miniboss_butcher' // Elite Miniboss
  | 'boss_tormentor' // Floor 1 Boss
  | 'boss_gore_fiend'// Floor 2 Boss
  | 'boss_abyss_king'// Floor 3+ Boss
  | 'final_boss_archdemon'
  | 'final_boss_void_weaver'
  | 'final_boss_bone_sovereign'
  | 'final_boss_plague_leviathan'
  | 'minion_ember_imp'
  | 'minion_void_stalker'
  | 'minion_bone_sentinel'
  | 'minion_plague_cyst';

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  radius: number;
  color: string;
  damage: number;
  attackCooldown: number;
  stateTimer: number;
  facing: 'left' | 'right';
  isBoss?: boolean;
  isFinalBoss?: boolean;
  isMiniboss?: boolean;
  bossName?: string;
  bossVariant?: number;
  shootCooldown?: number;
  chargeCooldown?: number;
  summonCooldown?: number;
  waveCooldown?: number;
  bombCooldown?: number;
  phaseTwoTriggered?: boolean;
  phaseThreeTriggered?: boolean;
  phaseAttackCooldown?: number;
  poisonCooldown?: number;
  specialTimer?: number;
  isCharging?: boolean;
  isTelegraphing?: boolean;
  chargeTarget?: { x: number; y: number };
  telegraphX?: number;
  telegraphY?: number;
  hitFlashTimer?: number;
  stunnedTimer?: number;
  attackAnimTimer?: number;
  attackMaxAnim?: number;
  attackKind?: 'melee' | 'shoot' | 'charge' | 'cast' | 'slam' | 'spin' | 'laser';
  isMoving?: boolean;
  walkPhase?: number;
  laserCooldown?: number;
  laserChargeTimer?: number;
  laserActiveTimer?: number;
  laserAngle?: number;
  laserEndX?: number;
  laserEndY?: number;
  laserHitTick?: number;
  barrageCooldown?: number;
  barrageWavesLeft?: number;
  barrageWaveTimer?: number;
  shieldHp?: number;
  maxShieldHp?: number;
  shieldTimer?: number;
  explodedOnPlayer?: boolean;
  scytheThrowCooldown?: number;
  scytheSpinTimer?: number;
  scytheSpinCooldown?: number;
  scytheCleaveCooldown?: number;
  tombstoneCooldown?: number;
  terrainCooldown?: number;
  phylacteryCooldown?: number;
  scytheOut?: boolean;
  submergeCooldown?: number;
  submergeTimer?: number;
  emergeTelegraphTimer?: number;
  submergeTargetX?: number;
  submergeTargetY?: number;
  tentacleCooldown?: number;
  tentacleLanes?: TentacleLashLane[];
  bileCooldown?: number;
  sporePodCooldown?: number;
  tideCooldown?: number;
}

export interface DashShockwave {
  id: number;
  x: number;
  y: number;
  currentRadius: number;
  maxRadius: number;
  ringThickness: number;
  speed: number;
  delayTimer: number;
  maxDelay: number;
  damage: number;
  color: string;
  hitPlayer?: boolean;
  dodgedByPlayer?: boolean;
}

export interface BossBomb {
  id: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  timer: number;
  maxTimer: number;
  travelTimer: number;
  travelDuration: number;
  blastRadius: number;
  damage: number;
  shrapnelCount: number;
  color: string;
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth?: number;
}

export interface HazardZone {
  id: number;
  type: 'acid_pool' | 'arcane_sigil' | 'blood_spike' | 'void_poison' | 'ossuary_ground';
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  damage: number;
  triggered?: boolean;
}

export interface BoneTombstone {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  ttl: number;
  maxTtl: number;
  hitFlash: number;
}

export interface BonePhylactery {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  ttl: number;
  maxTtl: number;
  hitFlash: number;
  pulseTimer: number;
}

export interface PlagueSporePod {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  fuse: number;
  maxFuse: number;
  isMutant?: boolean;
  hitFlash: number;
}

export interface TentacleLashLane {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  telegraphTimer: number;
  maxTelegraph: number;
  activeTimer: number;
  hitPlayer?: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  damage: number;
  fromPlayer: boolean;
  weaponType?: WeaponType;
  reflected?: boolean;
  piercing?: boolean;
  explosive?: boolean;
  ignorePillars?: boolean;
  isSlashWave?: boolean;
  isCrescentWave?: boolean;
  curveRate?: number;
  drag?: number;
  spawnAcidOnExpire?: boolean;
  isToxicTide?: boolean;
  isBioSplitOrb?: boolean;
  splitDartCount?: number;
  isScytheBoomerang?: boolean;
  boomerangPhase?: 'out' | 'hover' | 'return';
  boomerangTimer?: number;
  ownerEnemyId?: number;
  angle?: number;
  hitEnemyIds?: number[];
  life: number;
  maxLife: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  alpha?: number;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export type LootType = 'ammo' | 'heart' | 'coin' | 'super_ammo' | 'key' | 'potion';

export interface LootItem {
  id: number;
  type: LootType;
  x: number;
  y: number;
  value: number;
  vx: number;
  vy: number;
  life: number;
}

export interface RoomDoor {
  side: 'top' | 'bottom' | 'left' | 'right';
  targetRoomIndex: number;
  isOpen: boolean;
  isBossDoor?: boolean;
  isMinibossDoor?: boolean;
  isExitDoor?: boolean;
}

export interface RoomPillar {
  x: number;
  y: number;
  halfW: number;
  halfH: number;
  variant?: number;
  isBoneWall?: boolean;
  ttl?: number;
  maxTtl?: number;
  hp?: number;
  maxHp?: number;
  hitFlash?: number;
}

export interface Room {
  index: number;
  gridX: number;
  gridY: number;
  type: 'spawn' | 'combat' | 'treasure' | 'shop' | 'boss' | 'miniboss' | 'exit' | 'final_boss';
  cleared: boolean;
  visited: boolean;
  doors: RoomDoor[];
  wavesTotal: number;
  currentWave: number;
  bossVariant?: number;
  width?: number;
  height?: number;
  pillars?: RoomPillar[];
  chestOpened?: boolean;
  hasSaveShrine?: boolean;
  shrineSaved?: boolean;
  decorations: {
    x: number;
    y: number;
    type: 'skull' | 'torch' | 'rubble' | 'stain' | 'bones' | 'pillar_broken' | 'chains' | 'moss' | 'crate';
  }[];
}

export interface LevelPerk {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'legendary';
  apply: (stats: PlayerStats, currentClip: number, reserve: number) => { stats: PlayerStats; bonusClip?: number; bonusReserve?: number };
}

export interface BossArenaTarget {
  id: string;
  name: string;
  subtitle: string;
  category: 'final_boss' | 'labyrinth_boss';
  enemyType: EnemyType;
  floorNumber: number;
  bossVariant: number;
  color: string;
  description: string;
}

