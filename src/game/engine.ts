import { soundManager } from '../audio/soundManager';
import { CHARACTER_SKINS, DIFFICULTY_CONFIGS, WEAPON_DEFS } from './constants';
import {
  createBossPracticeFloor,
  createCustomMinionForBoss,
  createFinalBossRoom,
  FloorLayout,
  generateFloor,
  spawnFinalBoss,
  spawnWaveEnemies,
  syncEnemyIdCounter,
} from './dungeonGenerator';
import {
  drawBonePhylactery,
  drawBoneTombstone,
  drawBossBomb,
  drawDashShockwave,
  drawDungeonRoom,
  drawEnemy,
  drawGravityVortex,
  drawHazardZone,
  drawLoot,
  drawPlagueSporePod,
  drawPlayer,
  drawProjectile,
  drawSaveShrine,
  drawShockwave,
  drawSolidArenaPillar,
  drawSubmergeMireTelegraph,
  drawTentacleLash,
  drawTrapdoor,
  drawTreasureChest,
} from './pixelSprites';
import {
  pxBeam,
  pxCircleFill,
  pxCircleOutline,
  pxEllipseOutline,
  pxLine,
  pxPolygonFill,
  pxRingArc,
} from './pixelPrimitives';
import {
  ActiveRunState,
  BonePhylactery,
  BoneTombstone,
  BossArenaTarget,
  BossBomb,
  CharacterSkin,
  DashShockwave,
  DifficultyMode,
  Enemy,
  FloatingText,
  HazardZone,
  LootItem,
  LootType,
  Particle,
  PermanentUpgrades,
  PlagueSporePod,
  PlayerStats,
  Projectile,
  Room,
  RoomPillar,
  ShockwaveEffect,
  WeaponDef,
  WeaponType,
} from '../types/game';

export interface GameEngineCallbacks {
  onHpChange: (hp: number, maxHp: number) => void;
  onAmmoChange: (clip: number, reserve: number, maxClip: number) => void;
  onCoinsChange: (coins: number) => void;
  onCoinPickup?: (amount: number) => void;
  onRoomChange: (currentRoom: Room, floor: FloorLayout) => void;
  onBossHpChange: (boss: Enemy | null) => void;
  onFloorComplete: (floorNum: number) => void;
  onGameOver: (floorNum: number, kills: number, score: number) => void;
  onReloadStatus: (isReloading: boolean, progress: number) => void;
  onCcChargeChange?: (charge: number) => void;
  onDashCooldownChange?: (cooldownRatio: number) => void;
  onKeysChange?: (keys: number, required: number) => void;
  onPotionsChange?: (potions: number) => void;
  onDamageReductionChange?: (remainingSeconds: number) => void;
  onNearSaveShrineChange?: (state: { visible: boolean; saved: boolean }) => void;
  onCheckpointRun?: (run: ActiveRunState) => void;
  onOutOfAmmo?: () => void;
  onBossPracticeVictory?: () => void;
}

export class GameEngine {
  public canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameEngineCallbacks;

  // Viewport dimensions vs active room arena dimensions (supports double-sized Final Boss Arena!)
  public viewWidth: number = 880;
  public viewHeight: number = 560;
  public width: number = 880;
  public height: number = 560;
  public camX: number = 0;
  public camY: number = 0;
  private readonly wallThickness = 42;

  // Floor & Dungeon
  public floor: FloorLayout;
  public currentRoom: Room;
  public floorNumber: number = 1;

  // Player state
  public px: number = 440;
  public py: number = 280;
  public pvx: number = 0;
  public pvy: number = 0;
  public pRadius: number = 16;
  public aimAngle: number = 0;
  public facing: 'left' | 'right' = 'right';
  public walkCycle: number = 0;
  public invulnerableTimer: number = 0;

  // Dash / Dodge Roll mechanic (works simultaneously with movement!)
  public isDashing: boolean = false;
  public dashTimer: number = 0;
  public dashCooldown: number = 0;
  public dashDir: { x: number; y: number } = { x: 1, y: 0 };
  private readonly dashDuration = 0.28;
  private readonly dashCooldownTime = 1.15;
  private lastReportedDashCooldown: number = 0;

  // Melee attack (Sword)
  public isSlashing: boolean = false;
  public slashTimer: number = 0;
  public slashCooldownTimer: number = 0;
  private readonly slashDuration = 0.16;

  // Ranged Weapon & Consistent Shared Ammo Pool
  public currentWeaponType: WeaponType = 'revolver';
  public weaponDef: WeaponDef;
  public currentClip: number = 6;
  public reserveAmmo: number = 36;
  public weaponClips: Record<WeaponType, number> = {
    sword: 0,
    revolver: WEAPON_DEFS.revolver.clipSize,
    shotgun: WEAPON_DEFS.shotgun.clipSize,
    plasma: WEAPON_DEFS.plasma.clipSize,
    launcher: WEAPON_DEFS.launcher.clipSize,
  };
  private readonly startingReserveAmmo = 36;
  private readonly maxReserveBase = 150;
  public shootCooldownTimer: number = 0;
  public shootFlashTimer: number = 0;
  public isReloading: boolean = false;
  public reloadTimer: number = 0;
  private emptyAmmoAlertCooldown: number = 0;
  private emptyAmmoSoundCooldown: number = 0;
  private walkDustTimer: number = 0;

  // Player Stats & Customization
  public stats: PlayerStats;
  public currentSkin: CharacterSkin;
  public heroName: string = 'Aventurero';
  public difficulty: DifficultyMode = 'normal';
  public magnetBonus: number = 0;
  public coinsCollectedInRun: number = 0;
  public killsInRun: number = 0;
  public keysCollected: number = 0;
  public potionsInRun: number = 0;
  public damageReductionTimer: number = 0;
  private lastReportedShieldSec: number = 0;
  private lastNearShrineVisible: boolean = false;
  private lastNearShrineSaved: boolean = false;
  private lastShrineCheckpoint: ActiveRunState | null = null;
  public appliedUpgrades: PermanentUpgrades = {
    maxHpLevel: 0,
    speedLevel: 0,
    meleeDamageLevel: 0,
    meleeRangeLevel: 0,
    gunDamageLevel: 0,
    reloadSpeedLevel: 0,
    ammoCapLevel: 0,
    magnetRangeLevel: 0,
  };
  public readonly keysRequired: number = 5;
  private exitWarningCooldown: number = 0;
  private floorCompletedTriggered: boolean = false;
  private acidTickCooldown: number = 0;
  private bleedTimer: number = 0;
  private bleedTickTimer: number = 0;
  private bleedDamage: number = 3;
  private ossuarySlowTimer: number = 0;
  public bossPracticeTarget: BossArenaTarget | null = null;
  private bossPracticeVictoryTimer: number = -1;

  // Crowd Control (CC) Ultimate Ability (Vórtice del Abismo)
  public ccCharge: number = 0; // 0 to 1
  public ccMaxChargeTime: number = 56.25; // 125% slower passive charge; hitting enemies accelerates charge!
  public isVortexActive: boolean = false;
  public vortexTimer: number = 0;
  public vortexPos: { x: number; y: number } = { x: 400, y: 300 };

  // Entities
  public enemies: Enemy[] = [];
  public projectiles: Projectile[] = [];
  public hazards: HazardZone[] = [];
  public tombstones: BoneTombstone[] = [];
  public plaguePods: PlagueSporePod[] = [];
  public phylactery: BonePhylactery | null = null;
  public dashShockwaves: DashShockwave[] = [];
  public bossBombs: BossBomb[] = [];
  public shockwaves: ShockwaveEffect[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public lootItems: LootItem[] = [];

  // Wave state
  public waveTransitionTimer: number = 0;
  public screenShake: number = 0;
  public screenFlash: { color: string; alpha: number } | null = null;

  // Input states (desktop & mobile joystick)
  public moveInput = { x: 0, y: 0 };
  public aimInput = { x: 0, y: 0, active: false };
  private aimJoyFireDelayTimer: number = 0;
  private wasAimingWithJoystick: boolean = false;
  public isMouseDown = false;
  public isShootHeld = false;
  public autoAttackEnabled: boolean = true;

  private isRunning: boolean = false;
  private lastTime: number = 0;
  private animFrameId: number | null = null;
  private nextId: number = 1000;

  constructor(
    canvas: HTMLCanvasElement,
    callbacks: GameEngineCallbacks,
    initialSkinId: string = 'novice',
    initialWeaponId: WeaponType = 'sword',
    initialFloor: number = 1,
    permanentStatsBonus?: Partial<PlayerStats>,
    savedRun?: ActiveRunState | null,
    autoAttackEnabled: boolean = true,
    heroName: string = 'Aventurero',
    difficulty: DifficultyMode = 'normal',
    magnetBonus: number = 0,
    currentUpgrades?: PermanentUpgrades,
    bossPracticeTarget: BossArenaTarget | null = null
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.callbacks = callbacks;
    this.autoAttackEnabled = autoAttackEnabled;
    this.heroName = heroName || 'Aventurero';
    this.bossPracticeTarget = bossPracticeTarget;
    this.difficulty = bossPracticeTarget ? difficulty || 'normal' : savedRun?.difficulty || difficulty || 'normal';
    this.magnetBonus = magnetBonus;
    this.floorNumber = bossPracticeTarget ? bossPracticeTarget.floorNumber : savedRun ? savedRun.floorNumber : initialFloor;

    const diffCfg = DIFFICULTY_CONFIGS[this.difficulty] || DIFFICULTY_CONFIGS.normal;

    const baseSkin = CHARACTER_SKINS.find((s) => s.id === initialSkinId) || CHARACTER_SKINS[0];
    this.currentSkin = baseSkin;
    this.currentWeaponType = savedRun ? savedRun.activeWeaponId : initialWeaponId;
    this.weaponDef = WEAPON_DEFS[this.currentWeaponType];

    this.stats = savedRun?.stats
      ? { ...savedRun.stats }
      : {
          maxHp: 100 + diffCfg.playerMaxHpBonus + (permanentStatsBonus?.maxHp || 0),
          hp: 100 + diffCfg.playerMaxHpBonus + (permanentStatsBonus?.maxHp || 0),
          speed: 195 + (permanentStatsBonus?.speed || 0),
          meleeDamage: 25 + (permanentStatsBonus?.meleeDamage || 0),
          meleeRange: 60 + (permanentStatsBonus?.meleeRange || 0),
          meleeCooldown: 0.43,
          critChance: 0.1 + (permanentStatsBonus?.critChance || 0),
          ammoDropBonus: 1.0 + (permanentStatsBonus?.ammoDropBonus || 0),
          reloadSpeedMultiplier: Math.max(0.4, 1.0 - (currentUpgrades?.reloadSpeedLevel || 0) * 0.12),
          damageMultiplier: 1.0 + (permanentStatsBonus?.damageMultiplier || 0),
        };

    const maxCapInit = this.maxReserveBase + (currentUpgrades?.ammoCapLevel || 0) * 25;

    if (savedRun) {
      this.stats.hp = Math.min(this.stats.maxHp, savedRun.hp);
      if (savedRun.appliedUpgrades) {
        this.appliedUpgrades = { ...savedRun.appliedUpgrades };
      } else if (currentUpgrades) {
        this.appliedUpgrades = { ...currentUpgrades };
      }
      if (currentUpgrades) {
        this.syncPermanentUpgrades(currentUpgrades);
      }

      const safeReserve =
        typeof savedRun.reserveAmmo === 'number' && Number.isFinite(savedRun.reserveAmmo)
          ? savedRun.reserveAmmo >= 900
            ? this.startingReserveAmmo
            : Math.max(0, Math.min(maxCapInit, Math.floor(savedRun.reserveAmmo)))
          : this.startingReserveAmmo;
      this.reserveAmmo = safeReserve;

      this.weaponClips = {
        sword: 0,
        revolver: savedRun.weaponClips?.revolver ?? WEAPON_DEFS.revolver.clipSize,
        shotgun: savedRun.weaponClips?.shotgun ?? WEAPON_DEFS.shotgun.clipSize,
        plasma: savedRun.weaponClips?.plasma ?? WEAPON_DEFS.plasma.clipSize,
        launcher: savedRun.weaponClips?.launcher ?? WEAPON_DEFS.launcher.clipSize,
      };
      if (this.currentWeaponType === 'sword') {
        this.currentClip = 0;
        this.weaponClips.sword = 0;
      } else {
        const clampedClip = Math.max(0, Math.min(this.weaponDef.clipSize, Math.floor(savedRun.currentClip || 0)));
        this.currentClip = clampedClip;
        this.weaponClips[this.currentWeaponType] = clampedClip;
      }

      this.coinsCollectedInRun = savedRun.coinsRun;
      this.keysCollected = savedRun.keysCollected ?? 0;
      this.potionsInRun = savedRun.potions ?? 0;
      this.damageReductionTimer = savedRun.damageReductionTimer ?? 0;
      this.ccCharge = savedRun.ccCharge ?? 0;
      this.lastShrineCheckpoint = savedRun.shrineCheckpoint ? { ...savedRun.shrineCheckpoint } : null;
    } else {
      this.weaponClips = {
        sword: 0,
        revolver: WEAPON_DEFS.revolver.clipSize,
        shotgun: WEAPON_DEFS.shotgun.clipSize,
        plasma: WEAPON_DEFS.plasma.clipSize,
        launcher: WEAPON_DEFS.launcher.clipSize,
      };
      this.currentClip = this.currentWeaponType === 'sword' ? 0 : this.weaponClips[this.currentWeaponType];
      this.reserveAmmo = this.startingReserveAmmo;
      this.coinsCollectedInRun = 0;
      this.keysCollected = 0;
      this.potionsInRun = 0;
      this.damageReductionTimer = 0;
      this.ccCharge = 0;
      if (currentUpgrades) {
        this.appliedUpgrades = { ...currentUpgrades };
      }
    }

    if (bossPracticeTarget) {
      this.reserveAmmo = Math.min(
        maxCapInit,
        Math.max(this.startingReserveAmmo, Math.round(this.weaponDef.maxReserve * 1.5), 60)
      );
      const practice = createBossPracticeFloor(bossPracticeTarget, this.difficulty);
      this.floor = practice.floor;
      this.currentRoom = this.floor.rooms[0];
      this.currentRoom.visited = true;
      this.width = this.currentRoom.width || this.viewWidth;
      this.height = this.currentRoom.height || this.viewHeight;
      this.enemies = practice.enemies;
      this.px = this.width / 2;
      this.py = this.height - (bossPracticeTarget.category === 'final_boss' ? 105 : 85);
      this.invulnerableTimer = 1.0;
      this.screenShake = 10;
      this.screenFlash = { color: bossPracticeTarget.color || '#dc2626', alpha: 0.24 };
      this.spawnShockwave(this.width / 2, 220, 200, bossPracticeTarget.color || '#ef4444', 0.55, 8);
      this.addFloatingText(this.width / 2 - 115, this.height - 155, '¡DUELO DE JEFE!', bossPracticeTarget.color, 1.4);
      this.addFloatingText(this.width / 2 - 175, 160, bossPracticeTarget.name, bossPracticeTarget.color, 1.3);
      this.snapCamera();
    } else if (savedRun?.floorLayout && Array.isArray(savedRun.floorLayout.rooms) && savedRun.floorLayout.rooms.length > 0) {
      // Restore EXACT floor layout, room states, player position, facing, and active room entities!
      const restoredRooms = savedRun.floorLayout.rooms.map((r) => ({
        ...r,
        doors: Array.isArray(r.doors) ? r.doors.map((d) => ({ ...d })) : [],
        decorations: Array.isArray(r.decorations) ? r.decorations.map((dec) => ({ ...dec })) : [],
        ...(Array.isArray(r.pillars) ? { pillars: r.pillars.map((p) => ({ ...p })) } : {}),
      }));
      this.floor = {
        floorNumber: savedRun.floorLayout.floorNumber || this.floorNumber,
        currentRoomIndex: savedRun.floorLayout.currentRoomIndex ?? 0,
        rooms: restoredRooms,
      };
      this.currentRoom =
        this.floor.rooms.find((r) => r.index === this.floor.currentRoomIndex) || this.floor.rooms[0];
      this.floor.currentRoomIndex = this.currentRoom.index;
      this.currentRoom.visited = true;
      this.width = this.currentRoom.width || this.viewWidth;
      this.height = this.currentRoom.height || this.viewHeight;

      const minX = this.wallThickness + this.pRadius;
      const maxX = this.width - this.wallThickness - this.pRadius;
      const minY = this.wallThickness + this.pRadius;
      const maxY = this.height - this.wallThickness - this.pRadius;
      this.px = typeof savedRun.px === 'number' ? Math.max(minX, Math.min(maxX, savedRun.px)) : this.width / 2;
      this.py = typeof savedRun.py === 'number' ? Math.max(minY, Math.min(maxY, savedRun.py)) : this.height / 2;
      this.facing = savedRun.facing === 'left' ? 'left' : 'right';
      this.aimAngle = typeof savedRun.aimAngle === 'number' ? savedRun.aimAngle : 0;
      this.killsInRun = savedRun.killsInRun ?? 0;
      this.waveTransitionTimer = savedRun.waveTransitionTimer ?? 0;

      this.enemies = Array.isArray(savedRun.enemies)
        ? savedRun.enemies.map((e) => ({
            ...e,
            ...(e.chargeTarget ? { chargeTarget: { ...e.chargeTarget } } : {}),
          }))
        : [];
      this.lootItems = Array.isArray(savedRun.lootItems) ? savedRun.lootItems.map((l) => ({ ...l })) : [];
      this.hazards = Array.isArray(savedRun.hazards) ? savedRun.hazards.map((h) => ({ ...h })) : [];
      this.dashShockwaves = Array.isArray(savedRun.dashShockwaves)
        ? savedRun.dashShockwaves.map((w) => ({ ...w }))
        : [];
      this.bossBombs = Array.isArray(savedRun.bossBombs)
        ? savedRun.bossBombs.map((b) => ({ ...b }))
        : [];
      this.projectiles = Array.isArray(savedRun.projectiles)
        ? savedRun.projectiles.map((p) => ({
            ...p,
            ...(p.hitEnemyIds ? { hitEnemyIds: [...p.hitEnemyIds] } : {}),
          }))
        : [];

      let maxId = this.nextId;
      for (const e of this.enemies) if (e.id >= maxId) maxId = e.id + 1;
      for (const l of this.lootItems) if (l.id >= maxId) maxId = l.id + 1;
      for (const h of this.hazards) if (h.id >= maxId) maxId = h.id + 1;
      for (const p of this.projectiles) if (p.id >= maxId) maxId = p.id + 1;
      for (const w of this.dashShockwaves) if (w.id >= maxId) maxId = w.id + 1;
      for (const b of this.bossBombs) if (b.id >= maxId) maxId = b.id + 1;
      this.nextId = maxId + 1;
      syncEnemyIdCounter(maxId + 1);
      this.snapCamera();
    } else {
      this.floor = generateFloor(this.floorNumber);
      this.currentRoom = this.floor.rooms[0];
      this.setupRoom(this.currentRoom, 'center', false);
    }
  }

  public syncPermanentUpgrades(nextUpgrades: PermanentUpgrades) {
    const prev = this.appliedUpgrades;
    const dHp = (nextUpgrades.maxHpLevel - prev.maxHpLevel) * 20;
    const dMeleeDmg = (nextUpgrades.meleeDamageLevel - prev.meleeDamageLevel) * 4;
    const dMeleeRange = (nextUpgrades.meleeRangeLevel - prev.meleeRangeLevel) * 5;
    const dSpeed = (nextUpgrades.speedLevel - prev.speedLevel) * 16;
    const dGunLvl = nextUpgrades.gunDamageLevel - prev.gunDamageLevel;
    const dAmmoLvl = nextUpgrades.ammoCapLevel - prev.ammoCapLevel;
    const dReloadLvl = nextUpgrades.reloadSpeedLevel - prev.reloadSpeedLevel;

    if (dHp !== 0) {
      this.stats.maxHp = Math.max(50, this.stats.maxHp + dHp);
      if (dHp > 0) this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + dHp);
      this.callbacks.onHpChange(this.stats.hp, this.stats.maxHp);
    }
    if (dMeleeDmg !== 0) this.stats.meleeDamage += dMeleeDmg;
    if (dMeleeRange !== 0) this.stats.meleeRange += dMeleeRange;
    if (dSpeed !== 0) this.stats.speed += dSpeed;
    if (dGunLvl !== 0) {
      this.stats.critChance += dGunLvl * 0.03;
      this.stats.damageMultiplier += dGunLvl * 0.12;
    }
    if (dAmmoLvl !== 0) this.stats.ammoDropBonus += dAmmoLvl * 0.2;
    if (dReloadLvl !== 0) {
      this.stats.reloadSpeedMultiplier = Math.max(0.4, 1.0 - nextUpgrades.reloadSpeedLevel * 0.12);
    }
    this.magnetBonus = (nextUpgrades.magnetRangeLevel || 0) * 24;
    this.appliedUpgrades = { ...nextUpgrades };
  }

  public applyAmmoBonus(bonusClip: number = 0, bonusReserve: number = 0) {
    const cap = this.maxReserveBase + this.appliedUpgrades.ammoCapLevel * 25;
    if (bonusReserve > 0) {
      this.reserveAmmo = Math.min(cap, this.reserveAmmo + bonusReserve);
    }
    if (bonusClip > 0) {
      if (this.currentWeaponType !== 'sword') {
        this.currentClip = Math.min(this.weaponDef.clipSize + bonusClip, this.currentClip + bonusClip);
        this.weaponClips[this.currentWeaponType] = this.currentClip;
      } else {
        this.weaponClips.revolver = Math.min(WEAPON_DEFS.revolver.clipSize + bonusClip, this.weaponClips.revolver + bonusClip);
      }
    }
    this.callbacks.onAmmoChange(this.currentClip, this.reserveAmmo, this.weaponDef.clipSize);
  }

  public getLastShrineCheckpoint(): ActiveRunState | null {
    return this.lastShrineCheckpoint;
  }

  public notifyShrineRespawn() {
    soundManager.playLevelClear();
    this.spawnShockwave(this.px, this.py, 78, '#34d399', 0.5, 4);
    this.addFloatingText(this.px - 95, this.py - 38, '¡REVIVIDO EN EL ALTAR!', '#34d399', 1.25);
  }

  private buildRunSnapshot(includeShrineCheckpoint: boolean): ActiveRunState {
    if (this.currentWeaponType !== 'sword') {
      this.weaponClips[this.currentWeaponType] = this.currentClip;
    }
    return {
      floorNumber: this.floorNumber,
      hp: this.stats.hp,
      maxHp: this.stats.maxHp,
      currentClip: this.currentClip,
      reserveAmmo: this.reserveAmmo,
      weaponClips: { ...this.weaponClips },
      coinsRun: this.coinsCollectedInRun,
      keysCollected: this.keysCollected,
      potions: this.potionsInRun,
      damageReductionTimer: Math.max(0, Math.round(this.damageReductionTimer * 10) / 10),
      ccCharge: Math.round(this.ccCharge * 100) / 100,
      appliedUpgrades: { ...this.appliedUpgrades },
      activeWeaponId: this.currentWeaponType,
      difficulty: this.difficulty,
      stats: { ...this.stats },
      px: Math.round(this.px * 10) / 10,
      py: Math.round(this.py * 10) / 10,
      facing: this.facing,
      aimAngle: Math.round(this.aimAngle * 1000) / 1000,
      killsInRun: this.killsInRun,
      waveTransitionTimer: Math.round(this.waveTransitionTimer * 100) / 100,
      floorLayout: {
        floorNumber: this.floor.floorNumber,
        currentRoomIndex: this.currentRoom.index,
        rooms: this.floor.rooms.map((r) => ({
          ...r,
          doors: r.doors.map((d) => ({ ...d })),
          decorations: r.decorations.map((dec) => ({ ...dec })),
          ...(Array.isArray(r.pillars) ? { pillars: r.pillars.map((p) => ({ ...p })) } : {}),
        })),
      },
      enemies: this.enemies.map((e) => ({
        ...e,
        ...(e.chargeTarget ? { chargeTarget: { ...e.chargeTarget } } : {}),
      })),
      lootItems: this.lootItems.map((l) => ({ ...l })),
      hazards: this.hazards.map((h) => ({ ...h })),
      dashShockwaves: this.dashShockwaves.map((w) => ({ ...w })),
      bossBombs: this.bossBombs.map((b) => ({ ...b })),
      projectiles: this.projectiles.map((p) => ({
        ...p,
        ...(p.hitEnemyIds ? { hitEnemyIds: [...p.hitEnemyIds] } : {}),
      })),
      ...(includeShrineCheckpoint && this.lastShrineCheckpoint
        ? { shrineCheckpoint: this.lastShrineCheckpoint }
        : {}),
      timestamp: Date.now(),
    };
  }

  public getActiveRunState(): ActiveRunState {
    return this.buildRunSnapshot(true);
  }

  public setDimensions(w: number, h: number) {
    this.viewWidth = w;
    this.viewHeight = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx.imageSmoothingEnabled = false;
    this.width = this.currentRoom?.width || w;
    this.height = this.currentRoom?.height || h;
    this.snapCamera();
  }

  private snapCamera() {
    const maxCamX = Math.max(0, this.width - this.viewWidth);
    const maxCamY = Math.max(0, this.height - this.viewHeight);
    this.camX = Math.max(0, Math.min(maxCamX, this.px - this.viewWidth / 2));
    this.camY = Math.max(0, Math.min(maxCamY, this.py - this.viewHeight / 2));
  }

  private updateCamera(dt: number) {
    const maxCamX = Math.max(0, this.width - this.viewWidth);
    const maxCamY = Math.max(0, this.height - this.viewHeight);
    if (maxCamX === 0 && maxCamY === 0) {
      this.camX = 0;
      this.camY = 0;
      return;
    }
    const targetX = Math.max(0, Math.min(maxCamX, this.px - this.viewWidth / 2));
    const targetY = Math.max(0, Math.min(maxCamY, this.py - this.viewHeight / 2));
    const factor = 1 - Math.exp(-10 * dt);
    this.camX += (targetX - this.camX) * factor;
    this.camY += (targetY - this.camY) * factor;
  }

  public switchWeapon(type: WeaponType) {
    if (this.currentWeaponType === type) return;
    if (this.currentWeaponType !== 'sword') {
      this.weaponClips[this.currentWeaponType] = this.currentClip;
    }

    this.currentWeaponType = type;
    this.weaponDef = WEAPON_DEFS[type];
    this.isReloading = false;
    this.reloadTimer = 0;
    this.callbacks.onReloadStatus(false, 0);

    if (type === 'sword') {
      this.currentClip = 0;
    } else {
      const savedClip = this.weaponClips[type] ?? this.weaponDef.clipSize;
      this.currentClip = Math.max(0, Math.min(this.weaponDef.clipSize, savedClip));
      this.weaponClips[type] = this.currentClip;
    }

    this.callbacks.onAmmoChange(this.currentClip, this.reserveAmmo, this.weaponDef.clipSize);

    if (type !== 'sword' && this.currentClip === 0) {
      if (this.reserveAmmo > 0) {
        this.triggerReload();
      } else {
        this.notifyOutOfAmmo(true);
      }
    }
  }

  public setAutoAttack(enabled: boolean) {
    this.autoAttackEnabled = enabled;
  }

  public triggerAttack() {
    if (this.currentWeaponType === 'sword') {
      this.triggerMeleeSlash();
    } else {
      this.triggerShoot();
    }
  }

  public setSkin(skinId: string) {
    const skin = CHARACTER_SKINS.find((s) => s.id === skinId);
    if (skin) {
      this.currentSkin = skin;
    }
  }

  public syncRoomMusic() {
    if (!this.isRunning) return;
    if (this.currentRoom && !this.currentRoom.cleared && (this.currentRoom.type === 'boss' || this.currentRoom.type === 'final_boss')) {
      const variant = this.currentRoom.bossVariant ?? this.getBossEnemy()?.bossVariant ?? 0;
      soundManager.startMusic('boss', this.floorNumber, variant);
    } else {
      soundManager.startMusic('floor', this.floorNumber);
    }
  }

  public start() {
    this.isRunning = true;
    this.lastTime = performance.now();
    this.syncRoomMusic();
    this.loop(this.lastTime);
  }

  public stop() {
    this.isRunning = false;
    soundManager.stopMusic();
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  public setupRoom(room: Room, enterFrom: 'top' | 'bottom' | 'left' | 'right' | 'center', shouldCheckpoint: boolean = true) {
    // Safeguard: auto-collect any Boss Keys still on the floor before switching rooms
    for (const item of this.lootItems) {
      if (item.type === 'key') {
        this.collectLoot(item);
      }
    }

    this.currentRoom = room;
    this.floor.currentRoomIndex = room.index;
    this.currentRoom.visited = true;
    this.width = room.width || this.viewWidth;
    this.height = room.height || this.viewHeight;
    this.projectiles = [];
    this.hazards = [];
    this.tombstones = [];
    this.plaguePods = [];
    this.phylactery = null;
    this.bleedTimer = 0;
    this.bleedTickTimer = 0;
    this.ossuarySlowTimer = 0;
    this.dashShockwaves = [];
    this.bossBombs = [];
    this.shockwaves = [];
    this.lootItems = [];
    this.enemies = [];
    this.screenFlash = null;
    if (this.lastNearShrineVisible) {
      this.lastNearShrineVisible = false;
      this.lastNearShrineSaved = false;
      this.callbacks.onNearSaveShrineChange?.({ visible: false, saved: false });
    }

    // Position player near door entered
    const pMargin = 95;
    if (enterFrom === 'top') {
      this.px = this.width / 2;
      this.py = pMargin;
    } else if (enterFrom === 'bottom') {
      this.px = this.width / 2;
      this.py = this.height - pMargin;
    } else if (enterFrom === 'left') {
      this.px = pMargin;
      this.py = this.height / 2;
    } else if (enterFrom === 'right') {
      this.px = this.width - pMargin;
      this.py = this.height / 2;
    } else {
      this.px = this.width / 2;
      this.py = this.height / 2;
    }

    // Room announcements
    if (room.type === 'exit') {
      if (this.keysCollected >= this.keysRequired) {
        this.addFloatingText(this.width / 2 - 125, this.height / 2 - 75, '¡SALIDA ABIERTA! ENTRA AL PORTAL', '#22d3ee', 1.3);
      } else {
        this.addFloatingText(
          this.width / 2 - 135,
          this.height / 2 - 75,
          `¡SALIDA SELLADA! LLAVES: ${this.keysCollected}/${this.keysRequired}`,
          '#f59e0b',
          1.3
        );
      }
    } else if (room.type === 'treasure' && !room.chestOpened) {
      this.addFloatingText(this.width / 2 - 75, this.height / 2 - 65, '¡CÁMARA DEL TESORO!', '#fbbf24', 1.3);
    } else if (room.type === 'shop') {
      this.addFloatingText(this.width / 2 - 110, this.height / 2 - 75, '¡BAZAR DEL BUHONERO!', '#fbbf24', 1.3);
    }

    // Spawn enemies if room is uncleared!
    if (!room.cleared && (room.type === 'combat' || room.type === 'boss')) {
      room.currentWave = 1;
      this.enemies = spawnWaveEnemies(room, 1, this.floorNumber, this.width, this.height, this.difficulty);
      this.screenShake = 5;

      if (room.type === 'boss') {
        soundManager.playBossRoar();
        this.addFloatingText(this.width / 2 - 95, this.height / 2 - 80, '¡GUARDIÁN DE LLAVE!', '#ef4444', 1.4);
      } else {
        soundManager.playEnemyDeath();
        this.addFloatingText(this.width / 2 - 60, this.height / 2 - 60, '¡OLEADA 1 ENTRANTE!', '#f59e0b', 1.3);
      }

      // Summoning circle particles
      for (let s = 0; s < 18; s++) {
        const ang = (Math.PI * 2 * s) / 18;
        this.particles.push({
          x: this.width / 2 + Math.cos(ang) * 60,
          y: this.height / 2 + Math.sin(ang) * 60,
          vx: Math.cos(ang) * 40,
          vy: Math.sin(ang) * 40,
          color: '#ef4444',
          size: 4,
          life: 0.6,
          maxLife: 0.6,
        });
      }
    }

    this.snapCamera();
    this.syncRoomMusic();
    this.callbacks.onRoomChange(this.currentRoom, this.floor);
    this.callbacks.onBossHpChange(this.getBossEnemy());
    void shouldCheckpoint;
  }

  public enterFinalBossArena() {
    let bossRoom = this.floor.rooms.find((r) => r.type === 'final_boss');
    if (!bossRoom) {
      bossRoom = createFinalBossRoom(this.floorNumber, this.floor.rooms.length);
      this.floor.rooms.push(bossRoom);
    }

    this.currentRoom = bossRoom;
    this.floor.currentRoomIndex = bossRoom.index;
    bossRoom.visited = true;
    this.width = bossRoom.width || this.viewWidth;
    this.height = bossRoom.height || this.viewHeight;

    this.projectiles = [];
    this.hazards = [];
    this.tombstones = [];
    this.plaguePods = [];
    this.phylactery = null;
    this.bleedTimer = 0;
    this.bleedTickTimer = 0;
    this.ossuarySlowTimer = 0;
    this.dashShockwaves = [];
    this.bossBombs = [];
    this.shockwaves = [];
    this.lootItems = [];
    this.enemies = [];

    if (this.lastNearShrineVisible) {
      this.lastNearShrineVisible = false;
      this.lastNearShrineSaved = false;
      this.callbacks.onNearSaveShrineChange?.({ visible: false, saved: false });
    }

    // Spawn player at bottom archway of the double-sized arena
    this.px = this.width / 2;
    this.py = this.height - 105;
    this.invulnerableTimer = 1.0;

    if (!bossRoom.cleared) {
      this.enemies = spawnFinalBoss(this.floorNumber, this.width, this.height, this.difficulty);
      const boss = this.enemies[0];
      this.screenShake = 12;
      this.screenFlash = { color: boss?.color || '#dc2626', alpha: 0.3 };
      soundManager.playBossRoar();
      this.spawnShockwave(this.width / 2, 230, 220, boss?.color || '#ef4444', 0.65, 8);
      this.addFloatingText(this.width / 2 - 145, this.height - 175, '¡CÁMARA DEL JEFE FINAL!', '#fbbf24', 1.45);
      if (boss?.bossName) {
        this.addFloatingText(this.width / 2 - 175, 175, boss.bossName, boss.color, 1.35);
      }
    }

    this.snapCamera();
    this.syncRoomMusic();
    this.callbacks.onRoomChange(this.currentRoom, this.floor);
    this.callbacks.onBossHpChange(this.getBossEnemy());
  }

  public nextFloor() {
    this.floorNumber++;
    this.keysCollected = 0;
    this.floorCompletedTriggered = false;
    this.callbacks.onKeysChange?.(0, this.keysRequired);
    this.floor = generateFloor(this.floorNumber);
    this.currentRoom = this.floor.rooms[0];
    this.setupRoom(this.currentRoom, 'center', false);
    soundManager.playLevelClear();
    if (!this.isRunning) {
      this.start();
    }
  }

  public getBossEnemy(): Enemy | null {
    return this.enemies.find((e) => e.isBoss || e.isMiniboss) || null;
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    duration: number = 0.4,
    lineWidth: number = 6
  ) {
    this.shockwaves.push({
      x,
      y,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  /**
   * Action: Trigger Dodge Roll (WORKS SEAMLESSLY WHILE MOVING!)
   */
  public triggerDash() {
    if (this.dashCooldown <= 0 && !this.isDashing) {
      const dx = this.moveInput.x;
      const dy = this.moveInput.y;
      const len = Math.hypot(dx, dy);

      if (len > 0.05) {
        this.dashDir = { x: dx / len, y: dy / len };
      } else {
        // If stationary, roll in aim or facing direction
        this.dashDir = {
          x: Math.cos(this.aimAngle),
          y: Math.sin(this.aimAngle),
        };
      }

      this.facing = this.dashDir.x >= 0 ? 'right' : 'left';
      this.isDashing = true;
      this.dashTimer = this.dashDuration;
      this.dashCooldown = this.dashCooldownTime;
      this.lastReportedDashCooldown = 1;
      this.callbacks.onDashCooldownChange?.(1);
      this.invulnerableTimer = 0.34;

      // Roll kickoff dust & aura puffs at hero's boots
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: this.px + (Math.random() - 0.5) * 14,
          y: this.py + 12 + (Math.random() - 0.5) * 6,
          vx: -this.dashDir.x * (85 + Math.random() * 55) + (Math.random() - 0.5) * 36,
          vy: -this.dashDir.y * (85 + Math.random() * 55) + (Math.random() - 0.5) * 28,
          color: i % 2 === 0 ? '#cbd5e1' : this.currentSkin.colors.aura || '#38bdf8',
          size: i % 2 === 0 ? 4 : 3,
          life: 0.28,
          maxLife: 0.28,
        });
      }

      soundManager.playDash();
    }
  }

  /**
   * Action: Melee Slash with Sword (WIDE 180° SWING + FORWARD CRESCENT ENERGY WAVE!)
   */
  public triggerMeleeSlash() {
    // Cannot use sword if another weapon is equipped!
    if (this.currentWeaponType !== 'sword') return;
    if (this.slashCooldownTimer > 0 || this.isSlashing) return;

    this.isSlashing = true;
    this.slashTimer = this.slashDuration;
    this.slashCooldownTimer = this.stats.meleeCooldown;

    soundManager.playSwordSlash();

    // 1. Direct Melee Slash Arc: Buffed reach & power for responsive sweeping & parries
    const slashRange = this.stats.meleeRange + 14;
    const slashDamage = Math.round(this.stats.meleeDamage * this.stats.damageMultiplier);
    const halfAngle = Math.PI * 0.44; // 158° arc
    const directHitIds: number[] = [];

    this.enemies.forEach((enemy) => {
      if (
        enemy.type === 'final_boss_plague_leviathan' &&
        ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0)
      ) {
        return;
      }
      const dx = enemy.x - this.px;
      const dy = enemy.y - this.py;
      const dist = Math.hypot(dx, dy);

      if (dist <= slashRange + enemy.radius) {
        const enemyAngle = Math.atan2(dy, dx);
        let angleDiff = enemyAngle - this.aimAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        if (Math.abs(angleDiff) <= halfAngle) {
          const isCrit = Math.random() < this.stats.critChance;
          const finalDamage = isCrit ? Math.round(slashDamage * 1.5) : slashDamage;

          this.applyDamageToEnemy(
            enemy,
            finalDamage,
            isCrit ? '#facc15' : '#ffffff',
            isCrit ? 1.3 : 1.0
          );
          directHitIds.push(enemy.id);
          this.addCcChargeFromHit(0.055);

          // Moderate Knockback
          const knockback = enemy.isBoss ? 30 : 120;
          enemy.vx += Math.cos(enemyAngle) * knockback;
          enemy.vy += Math.sin(enemyAngle) * knockback;

          soundManager.playHit();

          for (let p = 0; p < (isCrit ? 10 : 5); p++) {
            this.particles.push({
              x: enemy.x,
              y: enemy.y,
              vx: (Math.random() - 0.5) * 160 + Math.cos(enemyAngle) * 70,
              vy: (Math.random() - 0.5) * 160 + Math.sin(enemyAngle) * 70,
              color: '#ef4444',
              size: Math.random() * 3 + 2,
              life: 0.3,
              maxLife: 0.3,
            });
          }
        }
      }
    });

    // 1b. Check Melee Hits against Osteón's Tombstones & Bone Walls!
    const isPhase3Osteon = this.enemies.some((e) => e.type === 'final_boss_bone_sovereign' && e.hp <= e.maxHp * 0.25);
    this.tombstones.forEach((tomb) => {
      if (tomb.hp <= 0) return;
      const dx = tomb.x - this.px;
      const dy = tomb.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRange + tomb.radius) {
        const ang = Math.atan2(dy, dx);
        let diff = ang - this.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= halfAngle) {
          this.triggerTombstoneHit(tomb, isPhase3Osteon);
        }
      }
    });
    if (this.currentRoom.pillars) {
      for (const p of this.currentRoom.pillars) {
        if (!p.isBoneWall || p.hp === undefined || p.hp <= 0) continue;
        const dx = p.x - this.px;
        const dy = p.y - this.py;
        const dist = Math.hypot(dx, dy);
        if (dist <= slashRange + Math.max(p.halfW, p.halfH)) {
          const ang = Math.atan2(dy, dx);
          let diff = ang - this.aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) <= halfAngle) {
            p.hp -= slashDamage;
            p.hitFlash = 0.14;
            soundManager.playHit();
          }
        }
      }
    }
    if (this.phylactery && this.phylactery.hp > 0) {
      const dx = this.phylactery.x - this.px;
      const dy = this.phylactery.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRange + this.phylactery.radius) {
        const ang = Math.atan2(dy, dx);
        let diff = ang - this.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= halfAngle) {
          this.damagePhylactery(slashDamage);
        }
      }
    }
    this.plaguePods.forEach((pod) => {
      if (pod.hp <= 0) return;
      const dx = pod.x - this.px;
      const dy = pod.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRange + pod.radius) {
        const ang = Math.atan2(dy, dx);
        let diff = ang - this.aimAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= halfAngle) {
          this.damagePlaguePod(pod, slashDamage);
        }
      }
    });

    // 2. Crescent Tip Wave (never double-hits enemies struck directly!)
    const waveSpeed = 285;
    this.projectiles.push({
      id: this.nextId++,
      x: this.px + Math.cos(this.aimAngle) * 16,
      y: this.py + Math.sin(this.aimAngle) * 16,
      vx: Math.cos(this.aimAngle) * waveSpeed,
      vy: Math.sin(this.aimAngle) * waveSpeed,
      radius: 17,
      color: this.currentSkin.swordColor,
      damage: Math.max(6, Math.round(slashDamage * 0.55)),
      fromPlayer: true,
      weaponType: 'sword',
      piercing: true,
      isSlashWave: true,
      angle: this.aimAngle,
      hitEnemyIds: directHitIds,
      life: 0.16,
      maxLife: 0.16,
    });

    // 3. Block & destroy enemy projectiles in swing path (Boomerang Scythe rebounds back to Osteón!)
    this.projectiles = this.projectiles.filter((proj) => {
      if (proj.fromPlayer) return true;
      const dx = proj.x - this.px;
      const dy = proj.y - this.py;
      const dist = Math.hypot(dx, dy);
      if (dist <= slashRange + 28) {
        const projAngle = Math.atan2(dy, dx);
        let angleDiff = projAngle - this.aimAngle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

        if (Math.abs(angleDiff) <= halfAngle) {
          this.screenShake = Math.max(this.screenShake, 2.5);
          this.spawnShockwave(proj.x, proj.y, 38, '#38bdf8', 0.22, 3.5);
          if (proj.isScytheBoomerang) {
            proj.boomerangPhase = 'return';
            this.addFloatingText(proj.x, proj.y, '¡GUADAÑA DESVIADA!', '#38bdf8', 1.05);
            return true;
          }
          this.addFloatingText(proj.x, proj.y, '¡BLOQUEADO!', '#38bdf8', 1.05);
          for (let p = 0; p < 6; p++) {
            this.particles.push({
              x: proj.x,
              y: proj.y,
              vx: (Math.random() - 0.5) * 170,
              vy: (Math.random() - 0.5) * 170,
              color: p % 2 === 0 ? '#38bdf8' : '#f8fafc',
              size: 3,
              life: 0.25,
              maxLife: 0.25,
            });
          }
          return false;
        }
      }
      return true;
    });
  }

  private addCcChargeFromHit(amount: number) {
    if (this.ccCharge >= 1 || amount <= 0) return;
    this.ccCharge = Math.min(1, this.ccCharge + amount);
    this.callbacks.onCcChargeChange?.(this.ccCharge);
  }

  /**
   * Action: Chargeable Crowd Control (CC) Ultimate: Vórtice del Abismo
   */
  public triggerCrowdControl() {
    if (this.ccCharge < 0.98) return;

    this.ccCharge = 0;
    this.callbacks.onCcChargeChange?.(0);
    this.isVortexActive = true;
    this.vortexTimer = 1.4;
    this.vortexPos = { x: this.width / 2, y: this.height / 2 };
    this.screenShake = 11;
    this.screenFlash = { color: '#a855f7', alpha: 0.28 };
    this.spawnShockwave(this.vortexPos.x, this.vortexPos.y, 260, '#c084fc', 0.55, 8);
    this.spawnShockwave(this.vortexPos.x, this.vortexPos.y, 170, '#38bdf8', 0.38, 5);
    soundManager.playBossRoar();

    for (let i = 0; i < 24; i++) {
      const ang = (Math.PI * 2 * i) / 24;
      const startR = 160 + Math.random() * 60;
      this.particles.push({
        x: this.vortexPos.x + Math.cos(ang) * startR,
        y: this.vortexPos.y + Math.sin(ang) * startR,
        vx: -Math.cos(ang) * 210,
        vy: -Math.sin(ang) * 210,
        color: i % 2 === 0 ? '#c084fc' : '#38bdf8',
        size: 4 + Math.random() * 2,
        life: 0.55,
        maxLife: 0.55,
      });
    }

    // Wipe all hostile enemy projectiles on screen & return any thrown scythes cleanly!
    this.projectiles = this.projectiles.filter((p) => p.fromPlayer);
    if (this.phylactery && this.phylactery.hp > 0) {
      this.damagePhylactery(35);
    }
    this.enemies.forEach((enemy) => {
      enemy.scytheOut = false;
      enemy.submergeTimer = 0;
      enemy.emergeTelegraphTimer = 0;
      enemy.stunnedTimer = 3.5;
      this.applyDamageToEnemy(enemy, 65, '#c084fc', 1.1);

      const dx = this.vortexPos.x - enemy.x;
      const dy = this.vortexPos.y - enemy.y;
      const d = Math.hypot(dx, dy) || 1;
      enemy.vx = (dx / d) * 360;
      enemy.vy = (dy / d) * 360;
    });

    this.addFloatingText(this.width / 2 - 95, this.height / 2 - 40, '¡VÓRTICE GRAVITATORIO!', '#c084fc', 1.5);
  }

  private notifyOutOfAmmo(forceText: boolean = false) {
    const muzzleX = this.px + Math.cos(this.aimAngle) * 20;
    const muzzleY = this.py + Math.sin(this.aimAngle) * 20;

    if (this.emptyAmmoSoundCooldown <= 0) {
      this.emptyAmmoSoundCooldown = 0.35;
      soundManager.playEmptyClick();
      this.spawnShockwave(muzzleX, muzzleY, 24, '#ef4444', 0.22, 3);
      for (let i = 0; i < 5; i++) {
        this.particles.push({
          x: muzzleX,
          y: muzzleY,
          vx: Math.cos(this.aimAngle + (Math.random() - 0.5) * 1.1) * (50 + Math.random() * 55),
          vy: Math.sin(this.aimAngle + (Math.random() - 0.5) * 1.1) * (50 + Math.random() * 55),
          color: i % 2 === 0 ? '#f87171' : '#94a3b8',
          size: 2.5,
          life: 0.22,
          maxLife: 0.22,
        });
      }
    }

    if (forceText || this.emptyAmmoAlertCooldown <= 0) {
      this.emptyAmmoAlertCooldown = 0.85;
      this.addFloatingText(this.px - 44, this.py - 28, '¡SIN BALAS!', '#f87171', 1.25);
      this.callbacks.onOutOfAmmo?.();
    }
  }

  /**
   * Action: Shoot Ranged Weapon
   */
  public triggerShoot() {
    if (this.currentWeaponType === 'sword') {
      this.triggerMeleeSlash();
      return;
    }
    if (this.shootCooldownTimer > 0 || this.isReloading) return;

    if (this.currentClip <= 0) {
      if (this.reserveAmmo > 0) {
        this.triggerReload();
      } else {
        this.shootCooldownTimer = 0.28;
        this.notifyOutOfAmmo();
      }
      return;
    }

    this.currentClip--;
    this.weaponClips[this.currentWeaponType] = this.currentClip;
    this.shootCooldownTimer = 1 / this.weaponDef.fireRate;
    this.shootFlashTimer = 0.12;
    soundManager.playGunshot(this.weaponDef.id);

    if (this.weaponDef.id === 'launcher' || this.weaponDef.id === 'shotgun') {
      this.screenShake = Math.max(this.screenShake, this.weaponDef.id === 'launcher' ? 4 : 2.5);
    }

    const baseAngle = this.aimAngle;
    const finalDamage = Math.round(this.weaponDef.damage * this.stats.damageMultiplier);
    const bulletLife = this.weaponDef.bulletLife ?? 1.8;

    for (let i = 0; i < this.weaponDef.pellets; i++) {
      const spreadOffset = (Math.random() - 0.5) * this.weaponDef.spread * 2;
      const angle = baseAngle + spreadOffset;
      const speed = this.weaponDef.bulletSpeed * (0.95 + Math.random() * 0.1);

      this.projectiles.push({
        id: this.nextId++,
        x: this.px + Math.cos(baseAngle) * 22,
        y: this.py + Math.sin(baseAngle) * 22,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: this.weaponDef.bulletRadius,
        color: this.weaponDef.bulletColor,
        damage: finalDamage,
        fromPlayer: true,
        weaponType: this.weaponDef.id,
        piercing: this.weaponDef.piercing,
        explosive: this.weaponDef.explosive,
        life: bulletLife,
        maxLife: bulletLife,
      });
    }

    // Muzzle flash + gunsmoke particles
    for (let p = 0; p < 6; p++) {
      this.particles.push({
        x: this.px + Math.cos(baseAngle) * 22,
        y: this.py + Math.sin(baseAngle) * 22,
        vx: Math.cos(baseAngle + (Math.random() - 0.5) * 0.65) * (85 + Math.random() * 55),
        vy: Math.sin(baseAngle + (Math.random() - 0.5) * 0.65) * (85 + Math.random() * 55),
        color: p < 4 ? this.weaponDef.bulletColor : '#cbd5e1',
        size: p < 4 ? 3.2 : 2.5,
        life: 0.14,
        maxLife: 0.14,
      });
    }

    // Eject warm brass casing for ballistic firearms
    if (this.weaponDef.id === 'revolver' || this.weaponDef.id === 'shotgun') {
      const ejectAngle = baseAngle - Math.PI * 0.58 + (Math.random() - 0.5) * 0.4;
      this.particles.push({
        x: this.px + Math.cos(baseAngle) * 10,
        y: this.py + Math.sin(baseAngle) * 10,
        vx: Math.cos(ejectAngle) * 75,
        vy: Math.sin(ejectAngle) * 75 - 20,
        color: '#fbbf24',
        size: 3,
        life: 0.28,
        maxLife: 0.28,
      });
    }

    this.callbacks.onAmmoChange(this.currentClip, this.reserveAmmo, this.weaponDef.clipSize);

    // Auto reload if clip hits 0 and reserve exists, or alert when completely out of bullets!
    if (this.currentClip === 0) {
      if (this.reserveAmmo > 0) {
        this.triggerReload();
      } else {
        this.notifyOutOfAmmo(true);
      }
    }
  }

  /**
   * Action: Reload Ranged Weapon
   */
  public triggerReload() {
    if (this.currentWeaponType === 'sword' || this.isReloading) return;
    if (this.currentClip >= this.weaponDef.clipSize) return;
    if (this.reserveAmmo <= 0) {
      this.notifyOutOfAmmo(true);
      return;
    }

    this.isReloading = true;
    this.reloadTimer = Math.max(0.25, this.weaponDef.reloadTime * this.stats.reloadSpeedMultiplier);
    soundManager.playReload();
  }

  private completeReload() {
    this.isReloading = false;
    if (this.currentWeaponType === 'sword') {
      this.callbacks.onReloadStatus(false, 1);
      return;
    }
    const needed = Math.max(0, this.weaponDef.clipSize - this.currentClip);
    const toLoad = Math.min(needed, this.reserveAmmo);
    this.currentClip += toLoad;
    this.reserveAmmo -= toLoad;
    this.weaponClips[this.currentWeaponType] = this.currentClip;
    this.callbacks.onAmmoChange(this.currentClip, this.reserveAmmo, this.weaponDef.clipSize);
    this.callbacks.onReloadStatus(false, 1);
  }

  public addFloatingText(x: number, y: number, text: string, color: string, scale: number = 1.0) {
    this.floatingTexts.push({
      id: this.nextId++,
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private loop(currentTime: number) {
    if (!this.isRunning) return;

    const dt = Math.min(0.05, (currentTime - this.lastTime) / 1000);
    this.lastTime = currentTime;

    this.update(dt);
    this.render();

    this.animFrameId = requestAnimationFrame((t) => this.loop(t));
  }

  private update(dt: number) {
    // Screen shake & flash decay
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 15);
    }
    if (this.screenFlash) {
      this.screenFlash.alpha -= dt * 1.1;
      if (this.screenFlash.alpha <= 0) {
        this.screenFlash = null;
      }
    }

    // Update shockwaves
    this.shockwaves = this.shockwaves.filter((fx) => {
      fx.life -= dt;
      return fx.life > 0;
    });

    if (this.bossPracticeVictoryTimer >= 0) {
      this.bossPracticeVictoryTimer -= dt;
      this.updateParticles(dt);
      if (this.bossPracticeVictoryTimer <= 0) {
        this.bossPracticeVictoryTimer = -1;
        this.stop();
        this.callbacks.onBossPracticeVictory?.();
      }
      return;
    }

    // Cooldown timers
    if (this.invulnerableTimer > 0) this.invulnerableTimer -= dt;
    if (this.dashCooldown > 0) {
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      const ratio = this.dashCooldown / this.dashCooldownTime;
      if (this.dashCooldown === 0 || Math.abs(ratio - this.lastReportedDashCooldown) >= 0.04) {
        this.lastReportedDashCooldown = ratio;
        this.callbacks.onDashCooldownChange?.(ratio);
      }
    } else if (this.lastReportedDashCooldown !== 0) {
      this.lastReportedDashCooldown = 0;
      this.callbacks.onDashCooldownChange?.(0);
    }
    if (this.slashCooldownTimer > 0) this.slashCooldownTimer -= dt;
    if (this.shootCooldownTimer > 0) this.shootCooldownTimer -= dt;
    if (this.shootFlashTimer > 0) this.shootFlashTimer = Math.max(0, this.shootFlashTimer - dt);
    if (this.exitWarningCooldown > 0) this.exitWarningCooldown -= dt;
    if (this.acidTickCooldown > 0) this.acidTickCooldown -= dt;
    if (this.bleedTimer > 0) {
      this.bleedTimer = Math.max(0, this.bleedTimer - dt);
      this.bleedTickTimer -= dt;
      if (Math.random() < 0.32) {
        this.particles.push({
          x: this.px + (Math.random() - 0.5) * 16,
          y: this.py + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 28,
          vy: 26 + Math.random() * 34,
          color: Math.random() < 0.55 ? '#f43f5e' : '#4ade80',
          size: 3,
          life: 0.36,
          maxLife: 0.36,
        });
      }
      if (this.bleedTickTimer <= 0) {
        this.bleedTickTimer = 0.5;
        this.applyBleedDamage(this.bleedDamage);
      }
    }
    if (this.ossuarySlowTimer > 0) this.ossuarySlowTimer = Math.max(0, this.ossuarySlowTimer - dt);
    if (this.emptyAmmoAlertCooldown > 0) this.emptyAmmoAlertCooldown -= dt;
    if (this.emptyAmmoSoundCooldown > 0) this.emptyAmmoSoundCooldown -= dt;
    if (this.walkDustTimer > 0) this.walkDustTimer -= dt;

    // Damage-reduction shield potion countdown (-30% incoming damage for 10s)
    if (this.damageReductionTimer > 0) {
      this.damageReductionTimer = Math.max(0, this.damageReductionTimer - dt);
      const sec = Math.ceil(this.damageReductionTimer);
      if (sec !== this.lastReportedShieldSec) {
        this.lastReportedShieldSec = sec;
        this.callbacks.onDamageReductionChange?.(this.damageReductionTimer);
      }
    } else if (this.lastReportedShieldSec !== 0) {
      this.lastReportedShieldSec = 0;
      this.callbacks.onDamageReductionChange?.(0);
    }

    // Crowd Control (CC) Ultimate cooldown & passive charge
    if (this.isVortexActive) {
      this.vortexTimer -= dt;
      if (this.vortexTimer <= 0) {
        this.isVortexActive = false;
      }
    }

    if (this.ccCharge < 1) {
      this.ccCharge = Math.min(1, this.ccCharge + dt / this.ccMaxChargeTime);
      this.callbacks.onCcChargeChange?.(this.ccCharge);
    }

    // Slashing state
    if (this.isSlashing) {
      this.slashTimer -= dt;
      if (this.slashTimer <= 0) {
        this.isSlashing = false;
      }
    }

    // Dodge Roll state & continuous rolling movement
    if (this.isDashing) {
      this.dashTimer -= dt;
      const rollRatio = Math.max(0, this.dashTimer / this.dashDuration);
      const dashSpeed = this.stats.speed * (2.6 + 0.9 * Math.sin(rollRatio * Math.PI));
      this.px += this.dashDir.x * dashSpeed * dt;
      this.py += this.dashDir.y * dashSpeed * dt;

      // Ground roll dust puffs & aura sparks
      this.particles.push({
        x: this.px + (Math.random() - 0.5) * 10,
        y: this.py + 12 + (Math.random() - 0.5) * 6,
        vx: -this.dashDir.x * 35 + (Math.random() - 0.5) * 20,
        vy: -this.dashDir.y * 25 - 12,
        color: Math.random() < 0.6 ? '#94a3b8' : this.currentSkin.colors.aura || '#38bdf8',
        size: 3.5,
        life: 0.2,
        maxLife: 0.2,
      });

      if (this.dashTimer <= 0) {
        this.isDashing = false;
      }
    } else {
      // Normal Player Movement (slowed slightly on Osteón's cursed ossuary ground!)
      const speed = this.stats.speed * (this.ossuarySlowTimer > 0 ? 0.74 : 1);
      const mx = this.moveInput.x;
      const my = this.moveInput.y;

      if (mx !== 0 || my !== 0) {
        this.pvx = mx * speed;
        this.pvy = my * speed;
        this.walkCycle += dt * 12;
        if (this.walkDustTimer <= 0) {
          this.walkDustTimer = 0.16;
          this.particles.push({
            x: this.px + (Math.random() - 0.5) * 10,
            y: this.py + 15,
            vx: -mx * 24 + (Math.random() - 0.5) * 16,
            vy: -my * 16 - 8,
            color: '#94a3b8',
            size: 2.5,
            life: 0.22,
            maxLife: 0.22,
          });
        }
        if (!this.aimInput.active && !this.isMouseDown) {
          this.facing = mx > 0 ? 'right' : 'left';
        }
      } else {
        this.pvx = 0;
        this.pvy = 0;
      }

      this.px += this.pvx * dt;
      this.py += this.pvy * dt;
    }

    // Reload state
    if (this.isReloading) {
      this.reloadTimer -= dt;
      const totalTime = this.weaponDef.reloadTime * this.stats.reloadSpeedMultiplier;
      const progress = 1 - Math.max(0, this.reloadTimer / totalTime);
      this.callbacks.onReloadStatus(true, progress);
      if (this.reloadTimer <= 0) {
        this.completeReload();
      }
    }

    // Update Aim angle when using aim joystick
    if (this.aimInput.active) {
      this.aimAngle = Math.atan2(this.aimInput.y, this.aimInput.x);
      this.facing = Math.cos(this.aimAngle) >= 0 ? 'right' : 'left';
    }

    // Continuous attack: wait 0.5s before the first shot when pressing the aim/shoot joystick,
    // then fire continuously at normal weapon cadence while held.
    // Separate attack button / mouse still responds immediately.
    const isAimingWithJoystick = this.aimInput.active;
    if (isAimingWithJoystick && !this.wasAimingWithJoystick) {
      this.aimJoyFireDelayTimer = 0.5;
    } else if (!isAimingWithJoystick) {
      this.aimJoyFireDelayTimer = 0;
    }
    this.wasAimingWithJoystick = isAimingWithJoystick;

    if (this.aimJoyFireDelayTimer > 0) {
      this.aimJoyFireDelayTimer = Math.max(0, this.aimJoyFireDelayTimer - dt);
    }

    const canFireFromJoystick = isAimingWithJoystick && this.aimJoyFireDelayTimer <= 0;
    const isAttacking = canFireFromJoystick || this.isMouseDown || this.isShootHeld;

    if (isAttacking && !this.isReloading && !this.isSlashing) {
      this.triggerAttack();
    }

    // Update Dash-only Expanding Shockwaves & Boss Bombs
    this.updateDashShockwaves(dt);
    this.updateBossBombs(dt);

    // Arena boundary collision, Solid Pillar & Tombstone Hitboxes & Door room transitions
    this.updateBoneWallsAndTombstones(dt);
    this.checkWallAndDoorsCollision();
    const resolvedPlayer = this.resolvePillarCollisions(this.px, this.py, this.pRadius);
    this.px = resolvedPlayer.x;
    this.py = resolvedPlayer.y;
    for (const tomb of this.tombstones) {
      const dx = this.px - tomb.x;
      const dy = this.py - tomb.y;
      const dist = Math.hypot(dx, dy);
      const minDist = this.pRadius + tomb.radius;
      if (dist < minDist && dist > 0.001) {
        this.px += (dx / dist) * (minDist - dist);
        this.py += (dy / dist) * (minDist - dist);
      }
    }
    this.updateCamera(dt);

    // Check Room Chest & Trapdoor interactions
    this.checkRoomEntitiesInteraction();

    // Update Floor Hazards (Acid Pools, Arcane Sigils, Blood Spikes)
    this.updateHazards(dt);

    // Update Enemies
    this.updateEnemies(dt);

    // Update Projectiles
    this.updateProjectiles(dt);

    // Update Loot items
    this.updateLoot(dt);

    // Update Particles & Floating Text
    this.updateParticles(dt);

    // Check Room Cleared status
    this.checkRoomCompletion(dt);
  }

  private resolvePillarCollisions(cx: number, cy: number, radius: number): { x: number; y: number; hit: boolean } {
    const pillars = this.currentRoom.pillars;
    if (!pillars || pillars.length === 0) return { x: cx, y: cy, hit: false };
    let x = cx;
    let y = cy;
    let hit = false;

    for (const p of pillars) {
      const closestX = Math.max(p.x - p.halfW, Math.min(x, p.x + p.halfW));
      const closestY = Math.max(p.y - p.halfH, Math.min(y, p.y + p.halfH));
      const dx = x - closestX;
      const dy = y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq < radius * radius) {
        hit = true;
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = radius - dist;
          x += (dx / dist) * push;
          y += (dy / dist) * push;
        } else {
          // Center inside pillar AABB: push along shallowest axis
          const leftPen = Math.abs(x - (p.x - p.halfW));
          const rightPen = Math.abs(p.x + p.halfW - x);
          const topPen = Math.abs(y - (p.y - p.halfH));
          const bottomPen = Math.abs(p.y + p.halfH - y);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) x = p.x - p.halfW - radius;
          else if (minPen === rightPen) x = p.x + p.halfW + radius;
          else if (minPen === topPen) y = p.y - p.halfH - radius;
          else y = p.y + p.halfH + radius;
        }
      }
    }
    return { x, y, hit };
  }

  private pointHitsPillar(cx: number, cy: number, radius: number): boolean {
    return this.findHitPillar(cx, cy, radius) !== null;
  }

  private findHitPillar(cx: number, cy: number, radius: number): RoomPillar | null {
    const pillars = this.currentRoom.pillars;
    if (!pillars || pillars.length === 0) return null;
    for (const p of pillars) {
      const closestX = Math.max(p.x - p.halfW, Math.min(cx, p.x + p.halfW));
      const closestY = Math.max(p.y - p.halfH, Math.min(cy, p.y + p.halfH));
      const dx = cx - closestX;
      const dy = cy - closestY;
      if (dx * dx + dy * dy <= radius * radius) {
        return p;
      }
    }
    return null;
  }

  private updateBoneWallsAndTombstones(dt: number) {
    if (this.currentRoom.pillars && this.currentRoom.pillars.length > 0) {
      this.currentRoom.pillars = this.currentRoom.pillars.filter((p) => {
        if (!p.isBoneWall) return true;
        if (p.hitFlash && p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
        if (p.ttl !== undefined) p.ttl -= dt;
        const broken = (p.ttl !== undefined && p.ttl <= 0) || (p.hp !== undefined && p.hp <= 0);
        if (broken) {
          this.spawnShockwave(p.x, p.y, 52, '#cbd5e1', 0.28, 4);
          for (let i = 0; i < 10; i++) {
            this.particles.push({
              x: p.x + (Math.random() - 0.5) * p.halfW,
              y: p.y + (Math.random() - 0.5) * p.halfH,
              vx: (Math.random() - 0.5) * 180,
              vy: (Math.random() - 0.5) * 180,
              color: i % 2 === 0 ? '#e2e8f0' : '#38bdf8',
              size: 4,
              life: 0.34,
              maxLife: 0.34,
            });
          }
          return false;
        }
        return true;
      });
    }

    this.tombstones = this.tombstones.filter((t) => {
      if (t.hp <= 0) return false;
      t.ttl -= dt;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      if (t.ttl <= 0) {
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            x: t.x,
            y: t.y,
            vx: (Math.random() - 0.5) * 100,
            vy: -20 - Math.random() * 60,
            color: '#64748b',
            size: 3.5,
            life: 0.3,
            maxLife: 0.3,
          });
        }
        return false;
      }
      return true;
    });

    // Update Osteón's Phase III Soul Phylactery Altar
    if (this.phylactery) {
      const phy = this.phylactery;
      const osteon = this.enemies.find((e) => e.type === 'final_boss_bone_sovereign' && e.hp > 0);
      if (!osteon) {
        this.phylactery = null;
      } else {
        phy.ttl -= dt;
        if (phy.hitFlash > 0) phy.hitFlash = Math.max(0, phy.hitFlash - dt);
        phy.pulseTimer -= dt;
        if (phy.pulseTimer <= 0) {
          phy.pulseTimer = 2.35;
          const baseAng = Math.atan2(this.py - phy.y, this.px - phy.x);
          for (let k = 0; k < 4; k++) {
            const ang = baseAng + (Math.PI * 2 * k) / 4;
            this.projectiles.push({
              id: this.nextId++,
              x: phy.x,
              y: phy.y,
              vx: Math.cos(ang) * 205,
              vy: Math.sin(ang) * 205,
              radius: 6,
              color: '#ef4444',
              damage: Math.max(8, Math.round(osteon.damage * 0.72)),
              fromPlayer: false,
              life: 3.0,
              maxLife: 3.0,
            });
          }
        }
        if (phy.hp <= 0) {
          // Player destroyed Phylactery in time: Stun & Backlash damage on Osteón!
          this.phylactery = null;
          const backlash = Math.max(35, Math.round(osteon.maxHp * 0.08));
          osteon.stunnedTimer = 1.85;
          osteon.scytheSpinTimer = 0;
          osteon.isTelegraphing = false;
          osteon.isCharging = false;
          osteon.hp = Math.max(1, osteon.hp - backlash);
          osteon.hitFlashTimer = 0.25;
          this.screenShake = Math.max(this.screenShake, 11);
          this.screenFlash = { color: '#38bdf8', alpha: 0.24 };
          this.spawnShockwave(phy.x, phy.y, 160, '#38bdf8', 0.45, 7);
          this.spawnShockwave(osteon.x, osteon.y, 140, '#38bdf8', 0.4, 6);
          soundManager.playBossRoar();
          this.addFloatingText(osteon.x - 105, osteon.y - 62, `¡FILACTERIA ROTA! -${backlash}`, '#38bdf8', 1.35);
          this.callbacks.onBossHpChange({ ...osteon });
        } else if (phy.ttl <= 0) {
          // Time ran out: Osteón harvests soul energy (heals 8% + releases curved scythe burst)
          this.phylactery = null;
          const healAmt = Math.max(30, Math.round(osteon.maxHp * 0.08));
          osteon.hp = Math.min(osteon.maxHp, osteon.hp + healAmt);
          this.screenShake = Math.max(this.screenShake, 9);
          this.screenFlash = { color: '#ef4444', alpha: 0.24 };
          this.spawnShockwave(osteon.x, osteon.y, 190, '#ef4444', 0.45, 8);
          soundManager.playBossRoar();
          this.addFloatingText(osteon.x - 105, osteon.y - 62, `¡COSECHA DE ALMAS! +${healAmt}`, '#ef4444', 1.32);
          for (let k = 0; k < 8; k++) {
            const ang = (Math.PI * 2 * k) / 8;
            this.projectiles.push({
              id: this.nextId++,
              x: osteon.x,
              y: osteon.y,
              vx: Math.cos(ang) * 285,
              vy: Math.sin(ang) * 285,
              radius: 12,
              color: '#ef4444',
              damage: osteon.damage,
              fromPlayer: false,
              isCrescentWave: true,
              curveRate: k % 2 === 0 ? 0.65 : -0.65,
              life: 2.8,
              maxLife: 2.8,
            });
          }
          this.callbacks.onBossHpChange({ ...osteon });
        }
      }
    }

    this.updatePlaguePods(dt);
  }

  private spawnPlagueSporePod(boss: Enemy, isMutant: boolean) {
    if (this.plaguePods.length >= 4) return;
    const pad = this.wallThickness + 68;
    const ang = Math.random() * Math.PI * 2;
    const rad = 115 + Math.random() * 145;
    let sx = Math.max(pad, Math.min(this.width - pad, this.px + Math.cos(ang) * rad));
    let sy = Math.max(pad, Math.min(this.height - pad, this.py + Math.sin(ang) * rad));
    if (Math.hypot(sx - this.px, sy - this.py) < 88) {
      sx = Math.max(pad, Math.min(this.width - pad, boss.x + (Math.random() - 0.5) * 180));
      sy = Math.max(pad, Math.min(this.height - pad, boss.y + (Math.random() - 0.5) * 180));
    }
    if (this.pointHitsPillar(sx, sy, 28)) return;

    const maxHp = isMutant ? 26 : 18;
    const fuse = isMutant ? 4.8 : 5.2;
    this.plaguePods.push({
      id: this.nextId++,
      x: sx,
      y: sy,
      radius: 19,
      hp: maxHp,
      maxHp,
      fuse,
      maxFuse: fuse,
      isMutant,
      hitFlash: 0,
    });
    this.spawnShockwave(sx, sy, 48, isMutant ? '#fde047' : '#4ade80', 0.28, 4);
  }

  private damagePlaguePod(pod: PlagueSporePod, amount: number) {
    if (pod.hp <= 0) return;
    pod.hp -= amount;
    pod.hitFlash = 0.1;
    soundManager.playHit();
    this.addFloatingText(pod.x, pod.y - 20, `${amount}`, '#bef264', 0.95);
    if (pod.hp <= 0) {
      this.detonatePlaguePod(pod, true);
    }
  }

  private detonatePlaguePod(pod: PlagueSporePod, triggeredByPlayer: boolean) {
    pod.hp = 0;
    const blastRadius = pod.isMutant ? 165 : 135;
    this.screenShake = Math.max(this.screenShake, triggeredByPlayer ? 8 : 5);
    this.spawnShockwave(pod.x, pod.y, blastRadius, triggeredByPlayer ? (pod.isMutant ? '#fde047' : '#bef264') : '#15803d', 0.36, 7);
    soundManager.playHit();

    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + Math.random() * 0.2;
      const spd = 130 + Math.random() * 140;
      this.particles.push({
        x: pod.x,
        y: pod.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 2 === 0 ? (pod.isMutant ? '#fde047' : '#4ade80') : '#bef264',
        size: 4,
        life: 0.38,
        maxLife: 0.38,
      });
    }

    if (triggeredByPlayer) {
      // Rewarding counterplay: friendly bio-blast damages Vexor & nearby enemies!
      const bioDmg = pod.isMutant ? Math.round(58 + this.floorNumber * 8) : Math.round(36 + this.floorNumber * 6);
      this.addFloatingText(pod.x - 85, pod.y - 34, pod.isMutant ? '¡ESPORA MUTANTE!' : '¡ESPORA DETONADA!', '#bef264', 1.15);
      this.enemies.forEach((e) => {
        if (Math.hypot(e.x - pod.x, e.y - pod.y) <= blastRadius + e.radius) {
          this.applyDamageToEnemy(e, bioDmg, '#bef264', 1.25);
          if (pod.isMutant && e.type === 'final_boss_plague_leviathan' && (e.submergeTimer ?? 0) <= 0 && (e.emergeTelegraphTimer ?? 0) <= 0) {
            e.stunnedTimer = Math.max(e.stunnedTimer ?? 0, 0.75);
          }
          this.addCcChargeFromHit(0.03);
        }
      });
    } else {
      // Unchecked pod hatches into a Plague Cyst minion + acid puddle!
      this.addFloatingText(pod.x - 75, pod.y - 30, '¡ESPORA ECLOSIONADA!', '#4ade80', 1.05);
      this.spawnHazard('acid_pool', pod.x, pod.y, 40, 4.2, 12);
      const activeMinions = this.enemies.filter((e) => !e.isBoss && !e.isFinalBoss && !e.isMiniboss).length;
      if (activeMinions < 4) {
        const cyst = createCustomMinionForBoss('final_boss_plague_leviathan', pod.x, pod.y, this.floorNumber, this.difficulty);
        cyst.hp = Math.max(16, Math.round(cyst.maxHp * 0.65));
        cyst.maxHp = cyst.hp;
        this.enemies.push(cyst);
      }
      for (let k = 0; k < 6; k++) {
        const ang = (Math.PI * 2 * k) / 6 + Math.random() * 0.45;
        this.projectiles.push({
          id: this.nextId++,
          x: pod.x,
          y: pod.y,
          vx: Math.cos(ang) * 240,
          vy: Math.sin(ang) * 240,
          radius: 6,
          color: '#4ade80',
          damage: 14 + this.floorNumber * 2,
          fromPlayer: false,
          life: 2.3,
          maxLife: 2.3,
        });
      }
    }
  }

  private updatePlaguePods(dt: number) {
    this.plaguePods = this.plaguePods.filter((pod) => {
      if (pod.hp <= 0) return false;
      pod.fuse -= dt;
      if (pod.hitFlash > 0) pod.hitFlash = Math.max(0, pod.hitFlash - dt);
      if (pod.fuse <= 0) {
        this.detonatePlaguePod(pod, false);
        return false;
      }
      return true;
    });
  }

  private updateTentacleLashes(enemy: Enemy, dt: number) {
    if (!enemy.tentacleLanes || enemy.tentacleLanes.length === 0) return;
    enemy.tentacleLanes = enemy.tentacleLanes.filter((lane) => {
      if (lane.telegraphTimer > 0) {
        lane.telegraphTimer -= dt;
        if (lane.telegraphTimer <= 0) {
          lane.telegraphTimer = 0;
          this.screenShake = Math.max(this.screenShake, 6);
          soundManager.playDash();
          // Scatter two tiny brief venom droplets along the slam line
          const mx = (lane.x1 + lane.x2) * 0.5;
          const my = (lane.y1 + lane.y2) * 0.5;
          this.spawnHazard('acid_pool', mx, my, 24, 2.8, Math.max(6, Math.round(enemy.damage * 0.5)));
        }
        return true;
      }

      lane.activeTimer -= dt;
      if (!lane.hitPlayer && !this.isDashing && this.invulnerableTimer <= 0) {
        const d = this.distPointToSegment(this.px, this.py, lane.x1, lane.y1, lane.x2, lane.y2);
        if (d <= lane.width * 0.5 + this.pRadius * 0.45) {
          lane.hitPlayer = true;
          this.takeDamage(Math.max(10, Math.round(enemy.damage * 0.92)));
        }
      }
      return lane.activeTimer > 0;
    });
  }

  private spawnToxicTideWave(enemy: Enemy, isPhase3: boolean) {
    const pad = this.wallThickness + 24;
    const fromSide = Math.floor(Math.random() * 4); // 0: top->bottom, 1: bottom->top, 2: left->right, 3: right->left
    const speed = isPhase3 ? 255 : 225;
    const isHorizontal = fromSide === 0 || fromSide === 1;
    const span = isHorizontal ? this.width - pad * 2 : this.height - pad * 2;

    // Carve 2 generous swim-through safe gaps (~132px each) so the player can weave cleanly
    const gap1 = span * (0.22 + Math.random() * 0.14);
    const gap2 = span * (0.64 + Math.random() * 0.14);
    const gapHalf = 66;

    const step = 34;
    const count = Math.floor(span / step);
    const dirX = fromSide === 2 ? 1 : fromSide === 3 ? -1 : 0;
    const dirY = fromSide === 0 ? 1 : fromSide === 1 ? -1 : 0;
    const life = (isHorizontal ? this.height : this.width) / speed + 0.4;

    this.addFloatingText(enemy.x - 95, enemy.y - 58, '¡MAREA CORROSIVA!', '#4ade80', 1.3);
    this.screenShake = Math.max(this.screenShake, 7);
    soundManager.playBossRoar();

    for (let i = 0; i <= count; i++) {
      const posAlong = i * step;
      if (Math.abs(posAlong - gap1) < gapHalf || Math.abs(posAlong - gap2) < gapHalf) continue;

      const x = isHorizontal ? pad + posAlong : fromSide === 2 ? pad : this.width - pad;
      const y = isHorizontal ? (fromSide === 0 ? pad : this.height - pad) : pad + posAlong;

      this.projectiles.push({
        id: this.nextId++,
        x,
        y,
        vx: dirX * speed,
        vy: dirY * speed,
        radius: 13,
        color: '#22c55e',
        damage: Math.max(10, Math.round(enemy.damage * 0.9)),
        fromPlayer: false,
        ignorePillars: true,
        isToxicTide: true,
        life,
        maxLife: life,
      });
    }
  }

  private spawnBonePhylactery(boss: Enemy) {
    if (this.phylactery) return;
    const pad = this.wallThickness + 95;
    let px = boss.x + (this.px < this.width / 2 ? 230 : -230);
    let py = boss.y < this.height / 2 ? this.height * 0.66 : this.height * 0.34;
    px = Math.max(pad, Math.min(this.width - pad, px));
    py = Math.max(pad, Math.min(this.height - pad, py));
    if (this.pointHitsPillar(px, py, 36)) {
      px = Math.max(pad, Math.min(this.width - pad, this.width / 2 + (Math.random() < 0.5 ? -180 : 180)));
      py = Math.max(pad, Math.min(this.height - pad, this.height / 2));
    }
    const maxHp = Math.round(58 + this.floorNumber * 12);
    this.phylactery = {
      id: this.nextId++,
      x: px,
      y: py,
      radius: 22,
      hp: maxHp,
      maxHp,
      ttl: 7.5,
      maxTtl: 7.5,
      hitFlash: 0,
      pulseTimer: 1.5,
    };
    this.spawnShockwave(px, py, 95, '#ef4444', 0.4, 6);
    this.addFloatingText(px - 105, py - 56, '¡DESTRUYE LA FILACTERIA!', '#fbbf24', 1.25);
  }

  private damagePhylactery(amount: number) {
    if (!this.phylactery || this.phylactery.hp <= 0) return;
    this.phylactery.hp -= amount;
    this.phylactery.hitFlash = 0.12;
    soundManager.playHit();
    this.addFloatingText(this.phylactery.x, this.phylactery.y - 24, `${amount}`, '#fbbf24', 1.05);
  }

  private spawnBoneTombstone(x: number, y: number) {
    const pad = this.wallThickness + 60;
    let tx = Math.max(pad, Math.min(this.width - pad, x));
    let ty = Math.max(pad, Math.min(this.height - pad, y));
    // Never spawn right on top of the player
    const pdx = tx - this.px;
    const pdy = ty - this.py;
    const pDist = Math.hypot(pdx, pdy) || 1;
    if (pDist < 72) {
      tx = Math.max(pad, Math.min(this.width - pad, this.px + (pdx / pDist) * 85));
      ty = Math.max(pad, Math.min(this.height - pad, this.py + (pdy / pDist) * 85));
    }
    if (this.pointHitsPillar(tx, ty, 24)) return;

    this.tombstones.push({
      id: this.nextId++,
      x: tx,
      y: ty,
      radius: 20,
      hp: 24,
      maxHp: 24,
      ttl: 13.5,
      maxTtl: 13.5,
      hitFlash: 0,
    });
    this.spawnShockwave(tx, ty, 44, '#38bdf8', 0.28, 4);
    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: tx,
        y: ty + 8,
        vx: (Math.random() - 0.5) * 110,
        vy: -30 - Math.random() * 80,
        color: i % 2 === 0 ? '#94a3b8' : '#38bdf8',
        size: 3.5,
        life: 0.32,
        maxLife: 0.32,
      });
    }
  }

  private spawnBoneWall(x: number, y: number, horizontal: boolean) {
    if (!this.currentRoom.pillars) this.currentRoom.pillars = [];
    const activeBoneWalls = this.currentRoom.pillars.filter((p) => p.isBoneWall).length;
    if (activeBoneWalls >= 6) return;

    const halfW = horizontal ? 38 : 16;
    const halfH = horizontal ? 16 : 38;
    const padX = this.wallThickness + halfW + 24;
    const padY = this.wallThickness + halfH + 24;
    let bx = Math.max(padX, Math.min(this.width - padX, x));
    let by = Math.max(padY, Math.min(this.height - padY, y));

    // Keep safe clearance around player & boss so nobody gets trapped inside a wall
    const pdx = bx - this.px;
    const pdy = by - this.py;
    const pDist = Math.hypot(pdx, pdy) || 1;
    if (pDist < 96) {
      bx = Math.max(padX, Math.min(this.width - padX, this.px + (pdx / pDist) * 108));
      by = Math.max(padY, Math.min(this.height - padY, this.py + (pdy / pDist) * 108));
    }
    if (this.pointHitsPillar(bx, by, Math.max(halfW, halfH) + 8)) return;
    if (this.tombstones.some((t) => Math.hypot(t.x - bx, t.y - by) < Math.max(halfW, halfH) + t.radius + 8)) return;
    if (this.enemies.some((e) => Math.hypot(e.x - bx, e.y - by) < Math.max(halfW, halfH) + e.radius + 10)) return;

    this.currentRoom.pillars.push({
      x: bx,
      y: by,
      halfW,
      halfH,
      isBoneWall: true,
      ttl: 10.5,
      maxTtl: 10.5,
      hp: 85,
      maxHp: 85,
      hitFlash: 0,
    });
    this.spawnShockwave(bx, by, 68, '#cbd5e1', 0.34, 5);
    for (let i = 0; i < 12; i++) {
      this.particles.push({
        x: bx + (Math.random() - 0.5) * halfW,
        y: by + (Math.random() - 0.5) * halfH,
        vx: (Math.random() - 0.5) * 140,
        vy: -30 - Math.random() * 90,
        color: i % 2 === 0 ? '#f8fafc' : '#38bdf8',
        size: 4,
        life: 0.36,
        maxLife: 0.36,
      });
    }
  }

  private triggerTombstoneHit(tomb: BoneTombstone, isPhase3Boss: boolean = false) {
    if (tomb.hp <= 0) return;
    tomb.hp = 0;
    this.screenShake = Math.max(this.screenShake, 5);
    this.spawnShockwave(tomb.x, tomb.y, 72, '#38bdf8', 0.36, 5);
    soundManager.playHit();
    this.addFloatingText(tomb.x - 85, tomb.y - 28, '¡ESQUELETOS DESPERTADOS!', '#38bdf8', 1.08);

    for (let i = 0; i < 16; i++) {
      this.particles.push({
        x: tomb.x,
        y: tomb.y,
        vx: (Math.random() - 0.5) * 210,
        vy: (Math.random() - 0.5) * 210,
        color: i % 2 === 0 ? '#cbd5e1' : '#38bdf8',
        size: 4,
        life: 0.38,
        maxLife: 0.38,
      });
    }

    const activeMinions = this.enemies.filter((e) => !e.isBoss && !e.isFinalBoss && !e.isMiniboss).length;
    const spawnTotal = isPhase3Boss ? 3 + Math.floor(Math.random() * 2) : 2 + Math.floor(Math.random() * 2);
    const allowed = Math.max(2, Math.min(spawnTotal, 10 - activeMinions));
    for (let s = 0; s < allowed; s++) {
      const ang = (Math.PI * 2 * s) / allowed + Math.random() * 0.4;
      const sx = Math.max(
        this.wallThickness + 45,
        Math.min(this.width - this.wallThickness - 45, tomb.x + Math.cos(ang) * 26)
      );
      const sy = Math.max(
        this.wallThickness + 45,
        Math.min(this.height - this.wallThickness - 45, tomb.y + Math.sin(ang) * 26)
      );
      const skel = createCustomMinionForBoss('final_boss_bone_sovereign', sx, sy, this.floorNumber, this.difficulty);
      skel.hp = Math.max(16, Math.round(skel.maxHp * 0.46));
      skel.maxHp = skel.hp;
      skel.speed = Math.round(skel.speed * 1.16);
      this.enemies.push(skel);
    }
  }

  private castRayToObstacle(ox: number, oy: number, angle: number, maxLen: number = 1600): { x: number; y: number } {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    let bestT = maxLen;

    const minX = this.wallThickness;
    const maxX = this.width - this.wallThickness;
    const minY = this.wallThickness;
    const maxY = this.height - this.wallThickness;

    if (dx > 0.0001) bestT = Math.min(bestT, (maxX - ox) / dx);
    else if (dx < -0.0001) bestT = Math.min(bestT, (minX - ox) / dx);
    if (dy > 0.0001) bestT = Math.min(bestT, (maxY - oy) / dy);
    else if (dy < -0.0001) bestT = Math.min(bestT, (minY - oy) / dy);

    const pillars = this.currentRoom.pillars;
    if (pillars && pillars.length > 0) {
      for (const p of pillars) {
        const left = p.x - p.halfW;
        const right = p.x + p.halfW;
        const top = p.y - p.halfH;
        const bottom = p.y + p.halfH;

        let tMin = 0;
        let tMax = bestT;

        if (Math.abs(dx) < 0.00001) {
          if (ox < left || ox > right) continue;
        } else {
          const tx1 = (left - ox) / dx;
          const tx2 = (right - ox) / dx;
          tMin = Math.max(tMin, Math.min(tx1, tx2));
          tMax = Math.min(tMax, Math.max(tx1, tx2));
        }

        if (Math.abs(dy) < 0.00001) {
          if (oy < top || oy > bottom) continue;
        } else {
          const ty1 = (top - oy) / dy;
          const ty2 = (bottom - oy) / dy;
          tMin = Math.max(tMin, Math.min(ty1, ty2));
          tMax = Math.min(tMax, Math.max(ty1, ty2));
        }

        if (tMax >= tMin && tMin > 0 && tMin < bestT) {
          bestT = tMin;
        }
      }
    }

    bestT = Math.max(0, bestT);
    return { x: ox + dx * bestT, y: oy + dy * bestT };
  }

  private distPointToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  }

  private triggerVoidShieldExplosion(enemy: Enemy, shatteredEarly: boolean) {
    const blastRadius = 185;
    this.screenShake = Math.max(this.screenShake, 11);
    this.screenFlash = { color: '#e879f9', alpha: 0.24 };
    this.spawnShockwave(enemy.x, enemy.y, blastRadius + 24, '#e879f9', 0.48, 9);
    this.spawnShockwave(enemy.x, enemy.y, blastRadius * 0.72, '#38bdf8', 0.36, 6);
    soundManager.playBossRoar();
    this.addFloatingText(
      enemy.x - 95,
      enemy.y - 58,
      shatteredEarly ? '¡ESCUDO REVENTADO!' : '¡EXPLOSIÓN DE ESCUDO!',
      '#38bdf8',
      1.3
    );

    if (
      Math.hypot(this.px - enemy.x, this.py - enemy.y) <= blastRadius + this.pRadius * 0.4 &&
      this.invulnerableTimer <= 0 &&
      !this.isDashing
    ) {
      this.takeDamage(Math.max(10, Math.round(enemy.damage * 1.1)));
    }

    for (let p = 0; p < 24; p++) {
      const ang = (Math.PI * 2 * p) / 24 + Math.random() * 0.2;
      const spd = 190 + Math.random() * 140;
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: p % 2 === 0 ? '#e879f9' : '#38bdf8',
        size: 4.5,
        life: 0.45,
        maxLife: 0.45,
      });
    }

    if (shatteredEarly) {
      enemy.attackAnimTimer = 0.45;
    }
  }

  private applyDamageToEnemy(
    enemy: Enemy,
    amount: number,
    hitColor: string = '#ffffff',
    textScale: number = 1.0
  ) {
    if (
      enemy.type === 'final_boss_plague_leviathan' &&
      ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0)
    ) {
      return;
    }

    if (enemy.shieldTimer && enemy.shieldTimer > 0 && enemy.shieldHp && enemy.shieldHp > 0) {
      enemy.shieldHp -= amount;
      enemy.hitFlashTimer = 0.08;
      this.addFloatingText(enemy.x, enemy.y - 16, `${amount}`, '#38bdf8', Math.max(0.95, textScale));
      if (enemy.shieldHp <= 0) {
        enemy.shieldHp = 0;
        enemy.shieldTimer = 0;
        this.triggerVoidShieldExplosion(enemy, true);
      }
      return;
    }

    let finalAmount = amount;
    if (enemy.type === 'final_boss_bone_sovereign' && this.phylactery && this.phylactery.hp > 0) {
      finalAmount = Math.max(1, Math.round(amount * 0.5));
      enemy.hp -= finalAmount;
      enemy.hitFlashTimer = 0.08;
      this.addFloatingText(enemy.x, enemy.y - 14, `${finalAmount} (FILACTERIA)`, '#fbbf24', Math.max(0.85, textScale * 0.9));
      return;
    }

    enemy.hp -= finalAmount;
    enemy.hitFlashTimer = 0.1;
    this.addFloatingText(enemy.x, enemy.y - 12, `${finalAmount}`, hitColor, textScale);
  }

  private checkWallAndDoorsCollision() {
    const minX = this.wallThickness + this.pRadius;
    const maxX = this.width - this.wallThickness - this.pRadius;
    const minY = this.wallThickness + this.pRadius;
    const maxY = this.height - this.wallThickness - this.pRadius;

    // Check if player is near any open door (FIXED: allows seamless walk-through transition!)
    const doorTolerance = 52;
    const doorMargin = 12;

    if (this.currentRoom.cleared) {
      for (const door of this.currentRoom.doors) {
        if (
          door.side === 'top' &&
          Math.abs(this.px - this.width / 2) < doorTolerance &&
          this.py <= minY + doorMargin
        ) {
          const target = this.floor.rooms.find((r) => r.index === door.targetRoomIndex);
          if (target) {
            this.setupRoom(target, 'bottom');
            return;
          }
        } else if (
          door.side === 'bottom' &&
          Math.abs(this.px - this.width / 2) < doorTolerance &&
          this.py >= maxY - doorMargin
        ) {
          const target = this.floor.rooms.find((r) => r.index === door.targetRoomIndex);
          if (target) {
            this.setupRoom(target, 'top');
            return;
          }
        } else if (
          door.side === 'left' &&
          Math.abs(this.py - this.height / 2) < doorTolerance &&
          this.px <= minX + doorMargin
        ) {
          const target = this.floor.rooms.find((r) => r.index === door.targetRoomIndex);
          if (target) {
            this.setupRoom(target, 'right');
            return;
          }
        } else if (
          door.side === 'right' &&
          Math.abs(this.py - this.height / 2) < doorTolerance &&
          this.px >= maxX - doorMargin
        ) {
          const target = this.floor.rooms.find((r) => r.index === door.targetRoomIndex);
          if (target) {
            this.setupRoom(target, 'left');
            return;
          }
        }
      }
    }

    // Clamp player within room boundaries
    this.px = Math.max(minX, Math.min(maxX, this.px));
    this.py = Math.max(minY, Math.min(maxY, this.py));
  }

  private checkRoomEntitiesInteraction() {
    if (this.bossPracticeTarget) {
      return;
    }
    // 1. Center Treasure Chest (appears in cleared combat rooms and treasure chambers)
    if (
      this.currentRoom.cleared &&
      (this.currentRoom.type === 'combat' || this.currentRoom.type === 'treasure') &&
      !this.currentRoom.chestOpened
    ) {
      const cx = this.width / 2;
      const cy = this.height / 2;
      const dist = Math.hypot(this.px - cx, this.py - cy);
      if (dist < 34) {
        this.currentRoom.chestOpened = true;
        soundManager.playLevelClear();
        this.addFloatingText(cx, cy - 25, '¡BOTÍN DEL COFRE!', '#fbbf24', 1.3);

        // Shower of loot (nerfed gold economy, extra ammo & heart in treasure room)
        const chestCoinMult = DIFFICULTY_CONFIGS[this.difficulty]?.coinMult ?? 1;
        if (this.currentRoom.type === 'treasure') {
          this.spawnLoot(cx - 20, cy, 'super_ammo', 50);
          this.spawnLoot(cx + 20, cy, 'super_ammo', 50);
          this.spawnLoot(cx, cy - 18, 'coin', Math.max(5, Math.round(16 * chestCoinMult)));
          this.spawnLoot(cx, cy + 18, 'heart', 50);
        } else {
          this.spawnLoot(cx - 16, cy, 'ammo', 30);
          this.spawnLoot(cx + 16, cy, 'ammo', 30);
          this.spawnLoot(cx, cy - 14, 'coin', Math.max(3, Math.round(7 * chestCoinMult)));
          this.spawnLoot(cx, cy + 14, 'heart', 35);
        }
      }
    }

    // 2. Labyrinth Exit Portal -> Enters Final Boss Arena; Final Boss Descent Portal -> Completes Floor!
    if (this.currentRoom.cleared && this.currentRoom.type === 'exit') {
      const cx = this.width / 2;
      const cy = this.height / 2;
      const dist = Math.hypot(this.px - cx, this.py - cy);
      if (dist < 40) {
        if (this.keysCollected >= this.keysRequired) {
          this.enterFinalBossArena();
          return;
        } else if (this.exitWarningCooldown <= 0) {
          this.exitWarningCooldown = 1.5;
          soundManager.playError();
          this.addFloatingText(
            cx - 105,
            cy - 42,
            `¡NECESITAS ${this.keysRequired} LLAVES! (${this.keysCollected}/${this.keysRequired})`,
            '#f59e0b',
            1.25
          );
        }
      }
    } else if (this.currentRoom.cleared && this.currentRoom.type === 'final_boss' && !this.floorCompletedTriggered) {
      const cx = this.width / 2;
      const cy = this.height / 2;
      const dist = Math.hypot(this.px - cx, this.py - cy);
      if (dist < 42) {
        this.floorCompletedTriggered = true;
        this.stop();
        this.callbacks.onFloorComplete(this.floorNumber);
        return;
      }
    }

    // 3. Interactive Save Shrine in combat, boss, miniboss, exit (next to 5-key portal), & cleared final_boss!
    const isShrineRoom =
      this.currentRoom.type === 'combat' ||
      this.currentRoom.type === 'boss' ||
      this.currentRoom.type === 'miniboss' ||
      this.currentRoom.type === 'exit' ||
      this.currentRoom.type === 'final_boss';
    const shrinePos = this.getSaveShrinePos();
    const showShrine =
      this.currentRoom.cleared &&
      isShrineRoom &&
      !!this.currentRoom.hasSaveShrine &&
      Math.hypot(this.px - shrinePos.x, this.py - shrinePos.y) < 58;
    const savedState = !!this.currentRoom.shrineSaved;
    if (showShrine !== this.lastNearShrineVisible || (showShrine && savedState !== this.lastNearShrineSaved)) {
      this.lastNearShrineVisible = showShrine;
      this.lastNearShrineSaved = savedState;
      this.callbacks.onNearSaveShrineChange?.({ visible: showShrine, saved: savedState });
    }
  }

  private getSaveShrinePos(): { x: number; y: number } {
    const offsetX = this.currentRoom.type === 'exit' || this.currentRoom.type === 'final_boss' ? 130 : 120;
    return { x: this.width / 2 - offsetX, y: this.height / 2 };
  }

  public interactSaveShrine(): boolean {
    const isShrineRoom =
      this.currentRoom.type === 'combat' ||
      this.currentRoom.type === 'boss' ||
      this.currentRoom.type === 'miniboss' ||
      this.currentRoom.type === 'exit' ||
      this.currentRoom.type === 'final_boss';
    if (!this.currentRoom.cleared || !isShrineRoom || !this.currentRoom.hasSaveShrine) {
      return false;
    }
    const { x: sx, y: sy } = this.getSaveShrinePos();
    if (Math.hypot(this.px - sx, this.py - sy) > 64) {
      return false;
    }

    this.currentRoom.shrineSaved = true;
    this.lastNearShrineSaved = true;
    const shrineSnap = this.buildRunSnapshot(false);
    this.lastShrineCheckpoint = shrineSnap;
    this.callbacks.onNearSaveShrineChange?.({ visible: true, saved: true });
    this.callbacks.onCheckpointRun?.({ ...shrineSnap, shrineCheckpoint: { ...shrineSnap } });

    soundManager.playLevelClear();
    this.spawnShockwave(sx, sy, 85, '#34d399', 0.45, 5);
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      this.particles.push({
        x: sx,
        y: sy,
        vx: Math.cos(ang) * 95,
        vy: Math.sin(ang) * 95,
        color: i % 2 === 0 ? '#34d399' : '#38bdf8',
        size: 3.5,
        life: 0.45,
        maxLife: 0.45,
      });
    }
    this.addFloatingText(sx - 85, sy - 36, '¡PROGRESO GUARDADO!', '#34d399', 1.25);
    return true;
  }

  public usePotion(): boolean {
    if (this.potionsInRun <= 0) return false;
    this.potionsInRun--;
    this.damageReductionTimer = 10.0;
    this.lastReportedShieldSec = 10;
    this.callbacks.onPotionsChange?.(this.potionsInRun);
    this.callbacks.onDamageReductionChange?.(this.damageReductionTimer);
    soundManager.playPotionDrink();
    this.spawnShockwave(this.px, this.py, 72, '#34d399', 0.42, 5);
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18;
      this.particles.push({
        x: this.px + Math.cos(ang) * 14,
        y: this.py + Math.sin(ang) * 14,
        vx: Math.cos(ang) * 70,
        vy: Math.sin(ang) * 70 - 15,
        color: i % 2 === 0 ? '#34d399' : '#a7f3d0',
        size: 3.5,
        life: 0.5,
        maxLife: 0.5,
      });
    }
    this.addFloatingText(this.px - 90, this.py - 28, '¡ESCUDO -30% DAÑO (10s)!', '#34d399', 1.25);
    return true;
  }

  private spawnHazard(type: HazardZone['type'], x: number, y: number, radius: number, timer: number, damage: number) {
    const pad = this.wallThickness + radius + 4;
    const clampedX = Math.max(pad, Math.min(this.width - pad, x));
    const clampedY = Math.max(pad, Math.min(this.height - pad, y));
    this.hazards.push({
      id: this.nextId++,
      type,
      x: clampedX,
      y: clampedY,
      radius,
      timer,
      maxTimer: timer,
      damage,
    });
  }

  private updateHazards(dt: number) {
    this.hazards = this.hazards.filter((h) => {
      h.timer -= dt;
      const dist = Math.hypot(this.px - h.x, this.py - h.y);

      if (h.type === 'acid_pool') {
        if (dist < h.radius + this.pRadius * 0.4 && this.acidTickCooldown <= 0 && this.invulnerableTimer <= 0 && !this.isDashing) {
          this.acidTickCooldown = 0.65;
          this.takeDamage(h.damage);
        }
        return h.timer > 0;
      }

      if (h.type === 'void_poison') {
        if (dist < h.radius + this.pRadius * 0.45 && !this.isDashing) {
          if (this.bleedTimer <= 0) {
            this.bleedTickTimer = 0.15;
          }
          this.bleedTimer = Math.max(this.bleedTimer, 2.0);
          this.bleedDamage = Math.max(2, h.damage);
        }
        return h.timer > 0;
      }

      if (h.type === 'ossuary_ground') {
        if (dist < h.radius + this.pRadius * 0.4) {
          this.ossuarySlowTimer = 0.2;
        }
        return h.timer > 0;
      }

      if (h.timer <= 0) {
        // Detonate Arcane Sigil or Blood Spike!
        this.screenShake = Math.max(this.screenShake, 5);
        const burstColor = h.type === 'arcane_sigil' ? '#c084fc' : '#ef4444';
        this.spawnShockwave(h.x, h.y, h.radius * 1.45, burstColor, 0.32, 5);
        for (let i = 0; i < 14; i++) {
          const ang = (Math.PI * 2 * i) / 14;
          this.particles.push({
            x: h.x,
            y: h.y,
            vx: Math.cos(ang) * 140,
            vy: Math.sin(ang) * 140,
            color: burstColor,
            size: 4,
            life: 0.35,
            maxLife: 0.35,
          });
        }
        if (dist < h.radius + this.pRadius * 0.5 && this.invulnerableTimer <= 0 && !this.isDashing) {
          this.takeDamage(h.damage);
        }
        return false;
      }

      return true;
    });
  }

  private spawnDashShockwave(
    x: number,
    y: number,
    damage: number,
    color: string,
    delay: number = 0.78,
    speed: number = 315
  ) {
    this.dashShockwaves.push({
      id: this.nextId++,
      x,
      y,
      currentRadius: 42,
      maxRadius: Math.hypot(this.width, this.height),
      ringThickness: 22,
      speed,
      delayTimer: delay,
      maxDelay: delay,
      damage,
      color,
    });
  }

  private updateDashShockwaves(dt: number) {
    this.dashShockwaves = this.dashShockwaves.filter((wave) => {
      if (wave.delayTimer > 0) {
        wave.delayTimer -= dt;
        if (wave.delayTimer <= 0) {
          this.screenShake = Math.max(this.screenShake, 7);
          soundManager.playBossRoar();
        }
        return true;
      }

      wave.currentRadius += wave.speed * dt;
      const distToPlayer = Math.hypot(this.px - wave.x, this.py - wave.y);
      const bandHalf = wave.ringThickness * 0.55 + this.pRadius * 0.5;

      if (Math.abs(distToPlayer - wave.currentRadius) <= bandHalf) {
        if (this.isDashing) {
          if (!wave.dodgedByPlayer) {
            wave.dodgedByPlayer = true;
            this.addFloatingText(this.px - 32, this.py - 28, '¡ESQUIVADO!', '#22d3ee', 1.15);
          }
        } else if (!wave.hitPlayer) {
          wave.hitPlayer = true;
          this.takeDamage(wave.damage);
        }
      }

      return wave.currentRadius < wave.maxRadius;
    });
  }

  private spawnBossBomb(
    startX: number,
    startY: number,
    targetX: number,
    targetY: number,
    damage: number,
    color: string,
    fuseTime: number = 1.75
  ) {
    const pad = this.wallThickness + 65;
    const tx = Math.max(pad, Math.min(this.width - pad, targetX));
    const ty = Math.max(pad, Math.min(this.height - pad, targetY));
    this.bossBombs.push({
      id: this.nextId++,
      startX,
      startY,
      x: tx,
      y: ty,
      timer: fuseTime,
      maxTimer: fuseTime,
      travelTimer: 0.42,
      travelDuration: 0.42,
      blastRadius: 86,
      damage,
      shrapnelCount: 6,
      color,
    });
  }

  private updateBossBombs(dt: number) {
    this.bossBombs = this.bossBombs.filter((bomb) => {
      if (bomb.travelTimer > 0) {
        bomb.travelTimer = Math.max(0, bomb.travelTimer - dt);
      }
      bomb.timer -= dt;
      if (bomb.timer <= 0) {
        // Detonate Volatile Bomb!
        this.screenShake = Math.max(this.screenShake, 8);
        this.spawnShockwave(bomb.x, bomb.y, bomb.blastRadius * 1.3, bomb.color, 0.36, 7);
        soundManager.playHit();

        const dist = Math.hypot(this.px - bomb.x, this.py - bomb.y);
        if (dist <= bomb.blastRadius + this.pRadius * 0.4 && this.invulnerableTimer <= 0 && !this.isDashing) {
          this.takeDamage(bomb.damage);
        }

        // Shrapnel burst (blocked by solid pillars!)
        for (let s = 0; s < bomb.shrapnelCount; s++) {
          const ang = (Math.PI * 2 * s) / bomb.shrapnelCount + Math.random() * 0.25;
          this.projectiles.push({
            id: this.nextId++,
            x: bomb.x,
            y: bomb.y,
            vx: Math.cos(ang) * 235,
            vy: Math.sin(ang) * 235,
            radius: 5.5,
            color: bomb.color,
            damage: Math.max(8, Math.round(bomb.damage * 0.72)),
            fromPlayer: false,
            life: 2.2,
            maxLife: 2.2,
          });
        }

        for (let p = 0; p < 16; p++) {
          this.particles.push({
            x: bomb.x,
            y: bomb.y,
            vx: (Math.random() - 0.5) * 240,
            vy: (Math.random() - 0.5) * 240,
            color: p % 2 === 0 ? bomb.color : '#fef08a',
            size: 4,
            life: 0.4,
            maxLife: 0.4,
          });
        }
        return false;
      }
      return true;
    });
  }

  private updateEnemies(dt: number) {
    this.enemies.forEach((enemy) => {
      const prevX = enemy.x;
      const prevY = enemy.y;

      if (enemy.hitFlashTimer && enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer -= dt;
      }
      if (enemy.attackAnimTimer && enemy.attackAnimTimer > 0) {
        if (!enemy.attackMaxAnim || enemy.attackAnimTimer > enemy.attackMaxAnim) {
          enemy.attackMaxAnim = enemy.attackAnimTimer;
        }
        enemy.attackAnimTimer = Math.max(0, enemy.attackAnimTimer - dt);
        if (enemy.attackAnimTimer <= 0) {
          enemy.attackMaxAnim = 0;
        }
      } else {
        enemy.attackMaxAnim = 0;
      }

      // Stunned by Crowd Control Vortex!
      if (enemy.stunnedTimer && enemy.stunnedTimer > 0) {
        enemy.stunnedTimer -= dt;
        enemy.isTelegraphing = false;
        enemy.isMoving = false;
        enemy.vx *= Math.pow(0.08, dt);
        enemy.vy *= Math.pow(0.08, dt);
        enemy.x += enemy.vx * dt;
        enemy.y += enemy.vy * dt;
        return; // Stunned: cannot attack or chase!
      }

      // Drag / friction for knockback
      enemy.vx *= Math.pow(0.08, dt);
      enemy.vy *= Math.pow(0.08, dt);

      const dx = this.px - enemy.x;
      const dy = this.py - enemy.y;
      const dist = Math.hypot(dx, dy) || 1;
      enemy.facing = dx >= 0 ? 'right' : 'left';

      // Creative Behavior per Enemy & Boss Type
      if (enemy.type === 'crawler') {
        // Skittering spider with telegraphed pounce leap!
        enemy.specialTimer = (enemy.specialTimer ?? 1.8) - dt;
        if (enemy.specialTimer <= 0 && !enemy.isCharging && !enemy.isTelegraphing) {
          enemy.isTelegraphing = true;
          enemy.stateTimer = 0.38;
          enemy.chargeTarget = { x: dx / dist, y: dy / dist };
        } else if (enemy.isTelegraphing) {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.isTelegraphing = false;
            enemy.isCharging = true;
            enemy.stateTimer = 0.24;
            enemy.attackAnimTimer = 0.28;
          }
        } else if (enemy.isCharging) {
          enemy.stateTimer -= dt;
          const lungeSpeed = enemy.speed * 3.4;
          enemy.x += (enemy.chargeTarget!.x * lungeSpeed + enemy.vx) * dt;
          enemy.y += (enemy.chargeTarget!.y * lungeSpeed + enemy.vy) * dt;
          if (enemy.stateTimer <= 0) {
            enemy.isCharging = false;
            enemy.specialTimer = 2.1 + Math.random() * 0.8;
          }
        } else {
          // Lateral weave while stalking
          const perpX = -dy / dist;
          const perpY = dx / dist;
          const weave = Math.sin(Date.now() / 190 + enemy.id) * 0.45;
          enemy.x += (enemy.vx + ((dx / dist) + perpX * weave) * enemy.speed) * dt;
          enemy.y += (enemy.vy + ((dy / dist) + perpY * weave) * enemy.speed) * dt;
        }
      } else if (enemy.type === 'miniboss_butcher') {
        // Butcher Miniboss: Phase II Furia (<=50%) + Phase III Matanza Final (<=25%)!
        const isMiniPhase2 = enemy.hp <= enemy.maxHp * 0.5;
        const isMiniPhase3 = enemy.hp <= enemy.maxHp * 0.25;
        if (isMiniPhase2 && !enemy.phaseTwoTriggered) {
          enemy.phaseTwoTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.15);
          this.screenShake = Math.max(this.screenShake, 7.5);
          this.screenFlash = { color: '#f59e0b', alpha: 0.2 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 130, '#f59e0b', 0.45, 6);
          this.addFloatingText(enemy.x - 85, enemy.y - 42, '¡FURIA CARNICERA!', '#fbbf24', 1.25);
        }
        if (isMiniPhase3 && !enemy.phaseThreeTriggered) {
          enemy.phaseThreeTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.12);
          enemy.phaseAttackCooldown = 1.2;
          this.screenShake = Math.max(this.screenShake, 10);
          this.screenFlash = { color: '#ef4444', alpha: 0.25 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 175, '#ef4444', 0.55, 8);
          this.addFloatingText(enemy.x - 90, enemy.y - 48, '¡FASE III: MATANZA!', '#ef4444', 1.35);
        }

        // Butcher Boss: aggressive pursuit + dash lunge + triple cleaver scatter
        enemy.specialTimer = (enemy.specialTimer ?? 3.2) - dt;
        if (enemy.specialTimer <= 0 && !enemy.isCharging && !enemy.isTelegraphing) {
          enemy.isTelegraphing = true;
          enemy.stateTimer = isMiniPhase3 ? 0.35 : 0.45;
          enemy.chargeTarget = { x: dx / dist, y: dy / dist };
        } else if (enemy.isTelegraphing) {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.isTelegraphing = false;
            enemy.isCharging = true;
            enemy.stateTimer = 0.42;
            enemy.attackAnimTimer = 0.38;
            soundManager.playDash();
          }
        } else if (enemy.isCharging) {
          enemy.stateTimer -= dt;
          const lunge = enemy.speed * (isMiniPhase3 ? 3.5 : 3.1);
          enemy.x += (enemy.chargeTarget!.x * lunge + enemy.vx) * dt;
          enemy.y += (enemy.chargeTarget!.y * lunge + enemy.vy) * dt;
          if (enemy.stateTimer <= 0) {
            enemy.isCharging = false;
            enemy.specialTimer = isMiniPhase2 ? 2.4 : 3.2;
            if (isMiniPhase2) {
              this.screenShake = Math.max(this.screenShake, 5.5);
              this.spawnShockwave(enemy.x, enemy.y, 90, '#ef4444', 0.3, 5);
            }
          }
        } else {
          const speed = enemy.speed * 1.3;
          enemy.x += (enemy.vx + (dx / dist) * speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * speed) * dt;
        }

        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = isMiniPhase3 ? 1.4 : isMiniPhase2 ? 1.65 : 1.95;
            enemy.attackAnimTimer = 0.28;
            const angle = Math.atan2(dy, dx);
            [-0.36, -0.18, 0, 0.18, 0.36].forEach((spread) => {
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(angle + spread) * 255,
                vy: Math.sin(angle + spread) * 255,
                radius: 6.5,
                color: '#ef4444',
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.0,
                maxLife: 3.0,
              });
            });
          }
        }

        // Phase III New Attack: Carnage Bombs + 10-Cleaver Radial Nova!
        if (isMiniPhase3) {
          enemy.phaseAttackCooldown = (enemy.phaseAttackCooldown ?? 3.6) - dt;
          if (enemy.phaseAttackCooldown <= 0) {
            enemy.phaseAttackCooldown = 4.2;
            enemy.attackAnimTimer = 0.35;
            this.screenShake = Math.max(this.screenShake, 7.5);
            this.spawnBossBomb(enemy.x, enemy.y, this.px + 42, this.py, Math.round(enemy.damage * 0.95), '#ef4444', 1.45);
            this.spawnBossBomb(enemy.x, enemy.y, this.px - 42, this.py, Math.round(enemy.damage * 0.95), '#f97316', 1.45);
            for (let c = 0; c < 10; c++) {
              const ang = (Math.PI * 2 * c) / 10;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 220,
                vy: Math.sin(ang) * 220,
                radius: 7,
                color: '#fbbf24',
                damage: enemy.damage,
                fromPlayer: false,
                life: 2.8,
                maxLife: 2.8,
              });
            }
          }
        }

        if (enemy.isMiniboss) {
          this.callbacks.onBossHpChange({ ...enemy });
        }
      } else if (enemy.type === 'spitter') {
        // Lateral orbiting strafe + alternates between targeted fan & 5-orb radial burst
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const orbitDir = enemy.id % 2 === 0 ? 1 : -1;
        if (dist < 165) {
          enemy.x += (enemy.vx - (dx / dist) * enemy.speed + perpX * orbitDir * enemy.speed * 0.6) * dt;
          enemy.y += (enemy.vy - (dy / dist) * enemy.speed + perpY * orbitDir * enemy.speed * 0.6) * dt;
        } else if (dist > 275) {
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;
        } else {
          enemy.x += (enemy.vx + perpX * orbitDir * enemy.speed * 0.75) * dt;
          enemy.y += (enemy.vy + perpY * orbitDir * enemy.speed * 0.75) * dt;
        }

        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 2.0;
            enemy.attackAnimTimer = 0.26;
            enemy.specialTimer = (enemy.specialTimer ?? 0) + 1;
            const baseAngle = Math.atan2(dy, dx);
            if (Math.floor(enemy.specialTimer) % 2 === 0) {
              // 5-way radial burst
              for (let a = 0; a < 5; a++) {
                const ang = baseAngle + (Math.PI * 2 * a) / 5;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 205,
                  vy: Math.sin(ang) * 205,
                  radius: 5.5,
                  color: '#fb7185',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.0,
                  maxLife: 3.0,
                });
              }
            } else {
              // Targeted double-curve shot
              [-0.14, 0.14].forEach((offset) => {
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(baseAngle + offset) * 240,
                  vy: Math.sin(baseAngle + offset) * 240,
                  radius: 6,
                  color: '#ef4444',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.2,
                  maxLife: 3.2,
                });
              });
            }
          }
        }
      } else if (enemy.type === 'charger') {
        // Telegraphed red laser aim-line charge + rock-shard slam burst!
        if (!enemy.isCharging && !enemy.isTelegraphing) {
          enemy.chargeCooldown = (enemy.chargeCooldown || 2.8) - dt;
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;

          if (enemy.chargeCooldown <= 0) {
            enemy.isTelegraphing = true;
            enemy.telegraphX = dx / dist;
            enemy.telegraphY = dy / dist;
            enemy.chargeTarget = { x: dx / dist, y: dy / dist };
            enemy.stateTimer = 0.55;
          }
        } else if (enemy.isTelegraphing) {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.isTelegraphing = false;
            enemy.isCharging = true;
            enemy.stateTimer = 0.85;
            enemy.attackAnimTimer = 0.3;
            soundManager.playDash();
          }
        } else {
          enemy.stateTimer -= dt;
          const chargeSpeed = enemy.speed * 4.3;
          enemy.x += (enemy.chargeTarget!.x * chargeSpeed + enemy.vx) * dt;
          enemy.y += (enemy.chargeTarget!.y * chargeSpeed + enemy.vy) * dt;

          const hitWall =
            enemy.x <= this.wallThickness + enemy.radius + 2 ||
            enemy.x >= this.width - this.wallThickness - enemy.radius - 2 ||
            enemy.y <= this.wallThickness + enemy.radius + 2 ||
            enemy.y >= this.height - this.wallThickness - enemy.radius - 2;

          if (enemy.stateTimer <= 0 || hitWall) {
            enemy.isCharging = false;
            enemy.chargeCooldown = 2.6;
            enemy.attackAnimTimer = 0.28;
            this.screenShake = Math.max(this.screenShake, 5);
            this.spawnShockwave(enemy.x, enemy.y, 70, '#f59e0b', 0.3, 5);
            // Rock-shard shockwave burst!
            for (let s = 0; s < 6; s++) {
              const ang = (Math.PI * 2 * s) / 6;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 185,
                vy: Math.sin(ang) * 185,
                radius: 5,
                color: '#f59e0b',
                damage: Math.max(8, Math.round(enemy.damage * 0.7)),
                fromPlayer: false,
                life: 1.4,
                maxLife: 1.4,
              });
            }
          }
        }
      } else if (enemy.type === 'bloat') {
        enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
        enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;

        // Periodically leaks toxic acid pools onto the arena floor!
        enemy.specialTimer = (enemy.specialTimer ?? 2.4) - dt;
        if (enemy.specialTimer <= 0) {
          enemy.specialTimer = 2.8;
          this.spawnHazard('acid_pool', enemy.x, enemy.y, 32, 5.5, Math.max(8, Math.round(enemy.damage * 0.65)));
        }

        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 3.0;
            enemy.attackAnimTimer = 0.28;
            for (let a = 0; a < 8; a++) {
              const ang = (Math.PI * 2 * a) / 8;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 200,
                vy: Math.sin(ang) * 200,
                radius: 5,
                color: '#f97316',
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.0,
                maxLife: 3.0,
              });
            }
          }
        }
      } else if (enemy.type === 'warlock') {
        if (dist < 110) {
          for (let p = 0; p < 8; p++) {
            this.particles.push({
              x: enemy.x,
              y: enemy.y,
              vx: (Math.random() - 0.5) * 80,
              vy: (Math.random() - 0.5) * 80,
              color: '#c084fc',
              size: 4,
              life: 0.3,
              maxLife: 0.3,
            });
          }
          enemy.x = this.wallThickness + 60 + Math.random() * (this.width - this.wallThickness * 2 - 120);
          enemy.y = this.wallThickness + 60 + Math.random() * (this.height - this.wallThickness * 2 - 120);
        } else {
          enemy.x += enemy.vx * dt;
          enemy.y += enemy.vy * dt;
        }

        // Summon delayed Arcane Sigil Rune Trap beneath player!
        enemy.specialTimer = (enemy.specialTimer ?? 2.6) - dt;
        if (enemy.specialTimer <= 0) {
          enemy.specialTimer = 3.4;
          enemy.attackAnimTimer = 0.3;
          this.spawnHazard('arcane_sigil', this.px, this.py, 36, 1.15, enemy.damage);
        }

        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 2.2;
            enemy.attackAnimTimer = 0.24;
            const angle = Math.atan2(dy, dx);
            [-0.22, 0, 0.22].forEach((spread) => {
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(angle + spread) * 245,
                vy: Math.sin(angle + spread) * 245,
                radius: 5,
                color: '#c084fc',
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.0,
                maxLife: 3.0,
              });
            });
          }
        }
      } else if (enemy.type === 'minion_ember_imp') {
        // Fast fiery winged imp: weaves around player & shoots ember darts
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const orbitDir = enemy.id % 2 === 0 ? 1 : -1;
        const wave = Math.sin(Date.now() / 180 + enemy.id) * 0.75;
        enemy.x += (enemy.vx + ((dx / dist) * 0.75 + perpX * orbitDir * wave) * enemy.speed) * dt;
        enemy.y += (enemy.vy + ((dy / dist) * 0.75 + perpY * orbitDir * wave) * enemy.speed) * dt;
        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 1.65;
            enemy.attackAnimTimer = 0.24;
            const ang = Math.atan2(dy, dx);
            this.projectiles.push({
              id: this.nextId++,
              x: enemy.x,
              y: enemy.y,
              vx: Math.cos(ang) * 270,
              vy: Math.sin(ang) * 270,
              radius: 5.5,
              color: '#f97316',
              damage: enemy.damage,
              fromPlayer: false,
              life: 2.6,
              maxLife: 2.6,
            });
          }
        }
      } else if (enemy.type === 'minion_void_stalker') {
        // Kamikaze del Vacío: muy poca vida, persigue sin tregua y explota al alcanzar al jugador
        if (enemy.isTelegraphing) {
          enemy.specialTimer = (enemy.specialTimer ?? 0) - dt;
          if ((enemy.specialTimer ?? 0) <= 0) {
            const blastRadius = 74;
            this.screenShake = Math.max(this.screenShake, 5.5);
            this.spawnShockwave(enemy.x, enemy.y, blastRadius + 14, '#e879f9', 0.34, 6);
            soundManager.playHit();
            if (
              Math.hypot(this.px - enemy.x, this.py - enemy.y) <= blastRadius + this.pRadius * 0.35 &&
              this.invulnerableTimer <= 0 &&
              !this.isDashing
            ) {
              this.takeDamage(enemy.damage);
            }
            for (let p = 0; p < 16; p++) {
              this.particles.push({
                x: enemy.x,
                y: enemy.y,
                vx: (Math.random() - 0.5) * 240,
                vy: (Math.random() - 0.5) * 240,
                color: p % 2 === 0 ? '#e879f9' : '#fb7185',
                size: 4,
                life: 0.38,
                maxLife: 0.38,
              });
            }
            enemy.explodedOnPlayer = true;
            enemy.hp = 0;
          }
        } else {
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;
          if (dist <= this.pRadius + enemy.radius + 16) {
            enemy.isTelegraphing = true;
            enemy.specialTimer = 0.16;
            enemy.attackAnimTimer = 0.16;
          }
        }
      } else if (enemy.type === 'minion_bone_sentinel') {
        // Esqueleto guerrero físico: persigue y realiza un tajo cuerpo a cuerpo con su hoja ósea
        if (enemy.attackCooldown > 0) enemy.attackCooldown -= dt;
        if (enemy.isTelegraphing) {
          enemy.specialTimer = (enemy.specialTimer ?? 0) - dt;
          if ((enemy.specialTimer ?? 0) <= 0) {
            enemy.isTelegraphing = false;
            enemy.isCharging = true;
            enemy.stateTimer = 0.22;
            enemy.attackAnimTimer = 0.3;
            enemy.attackCooldown = 1.15;
            const target = enemy.chargeTarget || { x: dx / dist, y: dy / dist };
            enemy.chargeTarget = target;
            if (dist <= this.pRadius + enemy.radius + 32 && this.invulnerableTimer <= 0 && !this.isDashing) {
              this.takeDamage(enemy.damage);
            }
            this.spawnShockwave(enemy.x + target.x * 16, enemy.y + target.y * 16, 36, '#e2e8f0', 0.22, 3.5);
          }
        } else if (enemy.isCharging) {
          enemy.stateTimer -= dt;
          const slashSpeed = enemy.speed * 2.8;
          enemy.x += (enemy.chargeTarget!.x * slashSpeed + enemy.vx) * dt;
          enemy.y += (enemy.chargeTarget!.y * slashSpeed + enemy.vy) * dt;
          if (enemy.stateTimer <= 0) {
            enemy.isCharging = false;
          }
        } else {
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;
          if (dist <= this.pRadius + enemy.radius + 46 && enemy.attackCooldown <= 0) {
            enemy.isTelegraphing = true;
            enemy.specialTimer = 0.22;
            enemy.chargeTarget = { x: dx / dist, y: dy / dist };
          }
        }
      } else if (enemy.type === 'minion_plague_cyst') {
        // Bio-horror spore: drifts, leaks acid pools & spits 4-way burst
        enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
        enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;
        enemy.specialTimer = (enemy.specialTimer ?? 2.4) - dt;
        if (enemy.specialTimer <= 0) {
          enemy.specialTimer = 3.1;
          this.spawnHazard('acid_pool', enemy.x, enemy.y, 28, 4.5, Math.max(6, Math.round(enemy.damage * 0.6)));
        }
        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = 2.25;
            enemy.attackAnimTimer = 0.26;
            for (let k = 0; k < 4; k++) {
              const ang = (Math.PI * 2 * k) / 4 + Math.atan2(dy, dx);
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 210,
                vy: Math.sin(ang) * 210,
                radius: 5,
                color: '#f97316',
                damage: enemy.damage,
                fromPlayer: false,
                life: 2.5,
                maxLife: 2.5,
              });
            }
          }
        }
      } else if (enemy.isFinalBoss) {
        // FINAL BOSS ARENA AI: Phase II (<=50%), Phase III Apocalipsis (<=25%), Dash-Only Shockwaves, Bombs, Custom Minions & Signature Attacks!
        const isPhase2 = enemy.hp <= enemy.maxHp * 0.5;
        const isPhase3 = enemy.hp <= enemy.maxHp * 0.25;

        // Void Weaver 5-second Phase Shield countdown (explodes at medium range when timer ends)
        if (enemy.shieldTimer && enemy.shieldTimer > 0) {
          enemy.shieldTimer -= dt;
          if (enemy.shieldTimer <= 0) {
            enemy.shieldTimer = 0;
            enemy.shieldHp = 0;
            this.triggerVoidShieldExplosion(enemy, false);
          }
        }

        if (isPhase2 && !enemy.phaseTwoTriggered) {
          enemy.phaseTwoTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.18);
          this.screenShake = Math.max(this.screenShake, 12);
          this.screenFlash = { color: enemy.color, alpha: 0.25 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 240, enemy.color, 0.55, 8);
          const p2Title =
            enemy.type === 'final_boss_plague_leviathan' ? '¡FASE II: MAREA CORROSIVA!' : '¡FASE II: IRA ABISAL!';
          this.addFloatingText(enemy.x - 110, enemy.y - 54, p2Title, '#fef08a', 1.4);
          if (enemy.type === 'final_boss_void_weaver') {
            const shieldCap = Math.round(enemy.maxHp * 0.16);
            enemy.shieldHp = shieldCap;
            enemy.maxShieldHp = shieldCap;
            enemy.shieldTimer = 5.0;
            this.addFloatingText(enemy.x - 90, enemy.y - 78, '¡ESCUDO ASTRAL 5s!', '#38bdf8', 1.2);
          } else if (enemy.type === 'final_boss_plague_leviathan') {
            this.spawnToxicTideWave(enemy, false);
            this.spawnPlagueSporePod(enemy, false);
          }
        }
        if (isPhase3 && !enemy.phaseThreeTriggered) {
          enemy.phaseThreeTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.15);
          enemy.phaseAttackCooldown = 1.0;
          this.screenShake = Math.max(this.screenShake, 15);
          this.screenFlash = { color: '#ef4444', alpha: 0.32 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 300, '#ef4444', 0.68, 10);
          const p3Title =
            enemy.type === 'final_boss_plague_leviathan' ? '¡FASE III: NÚCLEO PANDÉMICO!' : '¡FASE III: APOCALIPSIS!';
          this.addFloatingText(enemy.x - 135, enemy.y - 62, p3Title, '#ef4444', 1.5);
          if (enemy.type === 'final_boss_void_weaver') {
            const shieldCap = Math.round(enemy.maxHp * 0.18);
            enemy.shieldHp = shieldCap;
            enemy.maxShieldHp = shieldCap;
            enemy.shieldTimer = 5.0;
            enemy.poisonCooldown = 0.9;
            this.addFloatingText(enemy.x - 90, enemy.y - 84, '¡ESCUDO ASTRAL 5s!', '#38bdf8', 1.25);
          } else if (enemy.type === 'final_boss_plague_leviathan') {
            this.spawnToxicTideWave(enemy, true);
            this.spawnPlagueSporePod(enemy, true);
            this.spawnPlagueSporePod(enemy, true);
          }
        }

        if (enemy.type === 'final_boss_void_weaver') {
          // REWORKED FLOOR 2 FINAL BOSS (NYXARA):
          // 1) Slightly faster tactical movement (slower while beaming eye laser)
          const isBeaming = Boolean(
            (enemy.laserChargeTimer && enemy.laserChargeTimer > 0) ||
              (enemy.laserActiveTimer && enemy.laserActiveTimer > 0)
          );
          const moveScale = enemy.laserActiveTimer && enemy.laserActiveTimer > 0 ? 0.55 : enemy.laserChargeTimer && enemy.laserChargeTimer > 0 ? 0.65 : 1.0;
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed * moveScale) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed * moveScale) * dt;

          // 2) Tracking Eye Laser (follows player at fair speed, blocked by arena pillars)
          const eyeX = enemy.x;
          const eyeY = enemy.y - 10;
          if (enemy.laserChargeTimer && enemy.laserChargeTimer > 0) {
            enemy.laserChargeTimer -= dt;
            // Hold warning sightline at fixed lead angle while charging so the beam doesn't snap onto the player's head
            const chargeAng = enemy.laserAngle ?? Math.atan2(this.py - eyeY, this.px - eyeX);
            enemy.laserAngle = chargeAng;
            const hitPt = this.castRayToObstacle(eyeX, eyeY, chargeAng, 1650);
            enemy.laserEndX = hitPt.x;
            enemy.laserEndY = hitPt.y;

            if (enemy.laserChargeTimer <= 0) {
              enemy.laserChargeTimer = 0;
              enemy.laserActiveTimer = isPhase3 ? 3.4 : isPhase2 ? 3.1 : 2.8;
              enemy.laserHitTick = 0;
              enemy.attackAnimTimer = 0.45;
              this.screenShake = Math.max(this.screenShake, 7);
              soundManager.playBossRoar();
              this.addFloatingText(enemy.x - 82, enemy.y - 52, '¡RAYO DEL OJO!', '#f472b6', 1.25);
            }
          } else if (enemy.laserActiveTimer && enemy.laserActiveTimer > 0) {
            enemy.laserActiveTimer -= dt;
            const targetAng = Math.atan2(this.py - eyeY, this.px - eyeX);
            let diff = targetAng - (enemy.laserAngle ?? targetAng);
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            // Smoothly sweeps after the player to chase them across the arena
            const maxTurnRate = isPhase3 ? 1.17 : isPhase2 ? 1.06 : 0.95;
            enemy.laserAngle = (enemy.laserAngle ?? targetAng) + Math.sign(diff) * Math.min(Math.abs(diff), maxTurnRate * dt);
            const hitPt = this.castRayToObstacle(eyeX, eyeY, enemy.laserAngle, 1650);
            enemy.laserEndX = hitPt.x;
            enemy.laserEndY = hitPt.y;

            if (Math.random() < 0.55) {
              this.particles.push({
                x: hitPt.x,
                y: hitPt.y,
                vx: (Math.random() - 0.5) * 140,
                vy: (Math.random() - 0.5) * 140,
                color: Math.random() < 0.5 ? '#f472b6' : '#ffffff',
                size: 4,
                life: 0.22,
                maxLife: 0.22,
              });
            }

            enemy.laserHitTick = Math.max(0, (enemy.laserHitTick ?? 0) - dt);
            const beamDist = this.distPointToSegment(this.px, this.py, eyeX, eyeY, hitPt.x, hitPt.y);
            if (beamDist <= this.pRadius + 15 && !this.isDashing && this.invulnerableTimer <= 0 && enemy.laserHitTick <= 0) {
              enemy.laserHitTick = 0.34;
              this.takeDamage(Math.max(7, Math.round(enemy.damage * 0.55)));
            }
          } else {
            enemy.laserCooldown = (enemy.laserCooldown ?? 4.2) - dt;
            if (enemy.laserCooldown <= 0) {
              enemy.laserCooldown = isPhase3 ? 5.6 : isPhase2 ? 6.5 : 7.4;
              enemy.laserChargeTimer = 0.85;
              // Start laser angled to one side (~33 deg) so it ignites beside the player and chases them
              const sweepSide = Math.random() < 0.5 ? 1 : -1;
              enemy.laserAngle = Math.atan2(this.py - eyeY, this.px - eyeX) + sweepSide * 0.58;
              const hitPt = this.castRayToObstacle(eyeX, eyeY, enemy.laserAngle, 1650);
              enemy.laserEndX = hitPt.x;
              enemy.laserEndY = hitPt.y;
            }
          }

          // 3) Summon Low-HP Kamikaze Minions (slightly more frequent)
          if (enemy.summonCooldown !== undefined) {
            enemy.summonCooldown -= dt;
            if (enemy.summonCooldown <= 0) {
              enemy.summonCooldown = isPhase3 ? 5.0 : isPhase2 ? 6.0 : 7.2;
              const activeMinions = this.enemies.filter((e) => !e.isBoss && !e.isFinalBoss && !e.isMiniboss).length;
              if (activeMinions < 8) {
                const toSummon = Math.min(isPhase2 ? 4 : 3, 8 - activeMinions);
                enemy.attackAnimTimer = 0.36;
                this.spawnShockwave(enemy.x, enemy.y, 130, '#e879f9', 0.4, 5);
                this.addFloatingText(enemy.x - 95, enemy.y - 52, '¡KAMIKAZES DEL VACÍO!', '#e879f9', 1.2);
                for (let m = 0; m < toSummon; m++) {
                  const ang = (Math.PI * 2 * m) / toSummon + Math.random() * 0.6;
                  const sx = Math.max(
                    this.wallThickness + 70,
                    Math.min(this.width - this.wallThickness - 70, enemy.x + Math.cos(ang) * 145)
                  );
                  const sy = Math.max(
                    this.wallThickness + 70,
                    Math.min(this.height - this.wallThickness - 70, enemy.y + Math.sin(ang) * 145)
                  );
                  const minion = createCustomMinionForBoss(enemy.type, sx, sy, this.floorNumber, this.difficulty);
                  this.enemies.push(minion);
                  this.spawnShockwave(sx, sy, 44, minion.color, 0.28, 4);
                }
              }
            }
          }

          // 4) Periodic Dodgeable Bullet-Hell Hordes (staggered multi-wave bullet rings)
          if (enemy.barrageWavesLeft && enemy.barrageWavesLeft > 0) {
            enemy.barrageWaveTimer = (enemy.barrageWaveTimer ?? 0) - dt;
            if ((enemy.barrageWaveTimer ?? 0) <= 0) {
              enemy.barrageWaveTimer = isPhase3 ? 0.34 : 0.4;
              const waveIdx = enemy.barrageWavesLeft;
              enemy.barrageWavesLeft -= 1;
              enemy.attackAnimTimer = 0.28;
              const count = isPhase3 ? 16 : 14;
              const rotOffset = waveIdx * (Math.PI / count);
              const spd = isPhase3 ? 235 : 210;
              for (let k = 0; k < count; k++) {
                const ang = rotOffset + (Math.PI * 2 * k) / count;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  radius: 6,
                  color: waveIdx % 2 === 0 ? '#e879f9' : '#38bdf8',
                  damage: Math.max(7, Math.round(enemy.damage * 0.85)),
                  fromPlayer: false,
                  ignorePillars: true,
                  life: 4.0,
                  maxLife: 4.0,
                });
              }
            }
          } else {
            enemy.barrageCooldown = (enemy.barrageCooldown ?? 5.0) - dt;
            if (enemy.barrageCooldown <= 0 && !isBeaming) {
              enemy.barrageCooldown = isPhase3 ? 4.4 : isPhase2 ? 5.2 : 6.0;
              enemy.barrageWavesLeft = isPhase3 ? 4 : 3;
              enemy.barrageWaveTimer = 0;
              this.screenShake = Math.max(this.screenShake, 5);
              this.addFloatingText(enemy.x - 82, enemy.y - 54, '¡HORDA ASTRAL!', '#38bdf8', 1.25);
            }
          }

          // 5) Light Aimed Astral Tri-Burst between major patterns (passes through pillars)
          if (enemy.shootCooldown !== undefined && !isBeaming && !(enemy.barrageWavesLeft && enemy.barrageWavesLeft > 0)) {
            enemy.shootCooldown -= dt;
            if (enemy.shootCooldown <= 0) {
              enemy.shootCooldown = isPhase3 ? 1.55 : isPhase2 ? 1.85 : 2.2;
              enemy.attackAnimTimer = 0.24;
              const baseAng = Math.atan2(dy, dx);
              [-0.22, 0, 0.22].forEach((off) => {
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(baseAng + off) * 245,
                  vy: Math.sin(baseAng + off) * 245,
                  radius: 6,
                  color: '#c084fc',
                  damage: enemy.damage,
                  fromPlayer: false,
                  ignorePillars: true,
                  life: 3.4,
                  maxLife: 3.4,
                });
              });
            }
          }

          // 6) Phase III Arcane Sigils & Void Poison Bleed Areas (last several seconds)
          if (isPhase3) {
            enemy.phaseAttackCooldown = (enemy.phaseAttackCooldown ?? 4.5) - dt;
            if (enemy.phaseAttackCooldown <= 0) {
              enemy.phaseAttackCooldown = 6.5;
              this.spawnHazard('arcane_sigil', this.px, this.py, 44, 1.05, enemy.damage);
            }

            enemy.poisonCooldown = (enemy.poisonCooldown ?? 1.2) - dt;
            if (enemy.poisonCooldown <= 0) {
              enemy.poisonCooldown = 5.4;
              const bleedPerTick = Math.max(3, Math.round(enemy.damage * 0.12));
              this.addFloatingText(enemy.x - 95, enemy.y - 62, '¡VENENO DE SANGRADO!', '#4ade80', 1.25);
              // One poison pool near player + two flanking pools across the arena
              this.spawnHazard('void_poison', this.px + (Math.random() - 0.5) * 32, this.py + (Math.random() - 0.5) * 32, 58, 5.5, bleedPerTick);
              const baseAng = Math.random() * Math.PI * 2;
              for (let p = 0; p < 2; p++) {
                const ang = baseAng + (p === 0 ? 1.15 : -1.15);
                const spread = 135 + Math.random() * 45;
                this.spawnHazard(
                  'void_poison',
                  this.px + Math.cos(ang) * spread,
                  this.py + Math.sin(ang) * spread,
                  56,
                  5.5,
                  bleedPerTick
                );
              }
            }
          }

          this.callbacks.onBossHpChange({ ...enemy });
        } else if (enemy.type === 'final_boss_bone_sovereign') {
          // REWORKED FLOOR 3 FINAL BOSS (OSTEÓN): Scythe Boomerang, Whirlwind, Crescent Cleaves, Interactive Tombstones & Territory Warping!
          const onOssuary = this.hazards.some(
            (h) => h.type === 'ossuary_ground' && Math.hypot(enemy.x - h.x, enemy.y - h.y) <= h.radius + enemy.radius * 0.5
          );
          const territoryMoveMult = onOssuary ? 1.26 : 1.0;
          const territoryCdMult = onOssuary ? 1.2 : 1.0;
          const effDt = dt * territoryCdMult;

          if (isPhase2 && !enemy.phaseTwoTriggered) {
            enemy.phaseTwoTriggered = true;
            enemy.speed = Math.round(enemy.speed * 1.14);
            this.screenShake = Math.max(this.screenShake, 12);
            this.screenFlash = { color: '#38bdf8', alpha: 0.25 };
            soundManager.playBossRoar();
            this.spawnShockwave(enemy.x, enemy.y, 240, '#38bdf8', 0.55, 8);
            this.addFloatingText(enemy.x - 115, enemy.y - 54, '¡FASE II: TRONO DEL OSARIO!', '#38bdf8', 1.38);
            // Reshape territory immediately on Phase II
            this.spawnBoneWall(this.px - 135, this.py, false);
            this.spawnBoneWall(this.px + 135, this.py, false);
            this.spawnHazard('ossuary_ground', this.px, this.py, 78, 8.0, 0);
            this.spawnBoneTombstone(enemy.x - 110, enemy.y + 85);
            this.spawnBoneTombstone(enemy.x + 110, enemy.y + 85);
          }

          if (isPhase3 && !enemy.phaseThreeTriggered) {
            enemy.phaseThreeTriggered = true;
            enemy.speed = Math.round(enemy.speed * 1.12);
            enemy.phylacteryCooldown = 10.5;
            this.screenShake = Math.max(this.screenShake, 15);
            this.screenFlash = { color: '#ef4444', alpha: 0.3 };
            soundManager.playBossRoar();
            this.spawnShockwave(enemy.x, enemy.y, 300, '#ef4444', 0.68, 10);
            this.addFloatingText(enemy.x - 135, enemy.y - 62, '¡FASE III: PARCA DEL OSARIO!', '#ef4444', 1.45);
            this.spawnBoneWall(this.px, this.py - 125, true);
            this.spawnBoneWall(this.px, this.py + 125, true);
            this.spawnHazard('ossuary_ground', enemy.x, enemy.y, 85, 8.5, 0);
            this.spawnBoneTombstone(this.px - 150, this.py - 60);
            this.spawnBoneTombstone(this.px + 150, this.py - 60);
            this.spawnBonePhylactery(enemy);
          }

          if (isPhase3 && !this.phylactery) {
            enemy.phylacteryCooldown = (enemy.phylacteryCooldown ?? 10.5) - effDt;
            if (enemy.phylacteryCooldown <= 0) {
              enemy.phylacteryCooldown = 11.5;
              this.spawnBonePhylactery(enemy);
            }
          }

          // Movement & Scythe Cleave Lunge / Whirlwind Spin
          if (enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0) {
            enemy.scytheSpinTimer -= dt;
            const spinSpeed = enemy.speed * 1.18 * territoryMoveMult;
            enemy.x += (enemy.vx + (dx / dist) * spinSpeed) * dt;
            enemy.y += (enemy.vy + (dy / dist) * spinSpeed) * dt;

            // Whirlwind blade contact damage
            if (dist <= enemy.radius + 36 + this.pRadius && this.invulnerableTimer <= 0 && !this.isDashing) {
              this.takeDamage(Math.max(8, Math.round(enemy.damage * 0.85)));
            }

            // Emit spiral crescent scythe shards while spinning
            enemy.specialTimer = (enemy.specialTimer ?? 0) - dt;
            if ((enemy.specialTimer ?? 0) <= 0) {
              enemy.specialTimer = isPhase3 ? 0.28 : 0.34;
              const baseSpiral = Date.now() / 160;
              for (let s = 0; s < 2; s++) {
                const ang = baseSpiral + s * Math.PI;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x + Math.cos(ang) * 28,
                  y: enemy.y + Math.sin(ang) * 28,
                  vx: Math.cos(ang) * 255,
                  vy: Math.sin(ang) * 255,
                  radius: 10,
                  color: isPhase3 ? '#ef4444' : '#38bdf8',
                  damage: Math.max(8, Math.round(enemy.damage * 0.85)),
                  fromPlayer: false,
                  isCrescentWave: true,
                  life: 2.8,
                  maxLife: 2.8,
                });
              }
            }
          } else if (enemy.isTelegraphing) {
            enemy.stateTimer -= dt;
            if (enemy.stateTimer <= 0) {
              enemy.isTelegraphing = false;
              enemy.isCharging = true;
              enemy.stateTimer = 0.34;
              enemy.attackAnimTimer = 0.42;
              soundManager.playDash();
              this.screenShake = Math.max(this.screenShake, 7);

              // Unleash sweeping Reaper Crescent Wave fan!
              const baseAng = Math.atan2(dy, dx);
              const halfFan = isPhase2 ? 2 : 1;
              for (let f = -halfFan; f <= halfFan; f++) {
                const ang = baseAng + f * 0.28;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x + Math.cos(ang) * 24,
                  y: enemy.y + Math.sin(ang) * 24,
                  vx: Math.cos(ang) * 320,
                  vy: Math.sin(ang) * 320,
                  radius: 14,
                  color: isPhase3 ? '#ef4444' : '#38bdf8',
                  damage: enemy.damage,
                  fromPlayer: false,
                  isCrescentWave: true,
                  ignorePillars: isPhase3,
                  life: 2.6,
                  maxLife: 2.6,
                });
              }
            }
          } else if (enemy.isCharging) {
            enemy.stateTimer -= dt;
            const lungeSpeed = enemy.speed * 3.4;
            enemy.x += (enemy.chargeTarget!.x * lungeSpeed + enemy.vx) * dt;
            enemy.y += (enemy.chargeTarget!.y * lungeSpeed + enemy.vy) * dt;
            if (enemy.stateTimer <= 0) {
              enemy.isCharging = false;
              this.spawnShockwave(enemy.x, enemy.y, 120, '#38bdf8', 0.32, 6);
            }
          } else {
            enemy.x += (enemy.vx + (dx / dist) * enemy.speed * territoryMoveMult) * dt;
            enemy.y += (enemy.vy + (dy / dist) * enemy.speed * territoryMoveMult) * dt;
          }

          // 1) Guadaña Bumerán (Hurls spinning Soul Scythe over Bone Walls, hovers & boomerangs back!)
          enemy.scytheThrowCooldown = (enemy.scytheThrowCooldown ?? 2.8) - effDt;
          if (
            enemy.scytheThrowCooldown <= 0 &&
            !enemy.scytheOut &&
            !(enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0) &&
            !enemy.isTelegraphing &&
            !enemy.isCharging
          ) {
            enemy.scytheThrowCooldown = isPhase3 ? 4.0 : isPhase2 ? 4.6 : 5.4;
            enemy.scytheOut = true;
            enemy.attackAnimTimer = 0.35;
            soundManager.playSwordSlash();
            this.addFloatingText(enemy.x - 85, enemy.y - 54, '¡GUADAÑA BUMERÁN!', '#38bdf8', 1.2);
            const throwAng = Math.atan2(dy, dx);
            const angles = isPhase3 ? [throwAng - 0.22, throwAng + 0.22] : [throwAng];
            angles.forEach((ang) => {
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x + Math.cos(ang) * 26,
                y: enemy.y + Math.sin(ang) * 26,
                vx: Math.cos(ang) * 390,
                vy: Math.sin(ang) * 390,
                radius: 24,
                color: isPhase3 ? '#ef4444' : '#38bdf8',
                damage: enemy.damage,
                fromPlayer: false,
                ignorePillars: true,
                isScytheBoomerang: true,
                boomerangPhase: 'out',
                boomerangTimer: 0,
                ownerEnemyId: enemy.id,
                life: 4.5,
                maxLife: 4.5,
              });
            });
          }

          // 2) Tajo Segador (Telegraphed Scythe Lunge + Crescent Blades)
          enemy.scytheCleaveCooldown = (enemy.scytheCleaveCooldown ?? 3.8) - effDt;
          if (
            enemy.scytheCleaveCooldown <= 0 &&
            !enemy.scytheOut &&
            !(enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0) &&
            !enemy.isTelegraphing &&
            !enemy.isCharging
          ) {
            enemy.scytheCleaveCooldown = isPhase3 ? 2.9 : isPhase2 ? 3.4 : 4.0;
            enemy.isTelegraphing = true;
            enemy.stateTimer = 0.45;
            enemy.chargeTarget = { x: dx / dist, y: dy / dist };
            this.addFloatingText(enemy.x - 75, enemy.y - 48, '¡TAJO SEGADOR!', '#f8fafc', 1.15);
          }

          // 3) Torbellino de la Parca (Spinning Scythe Whirlwind + Spiral Waves)
          enemy.scytheSpinCooldown = (enemy.scytheSpinCooldown ?? 6.5) - effDt;
          if (
            enemy.scytheSpinCooldown <= 0 &&
            !enemy.scytheOut &&
            !(enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0) &&
            !enemy.isTelegraphing &&
            !enemy.isCharging
          ) {
            enemy.scytheSpinCooldown = isPhase3 ? 6.4 : isPhase2 ? 7.4 : 8.4;
            enemy.scytheSpinTimer = 1.9;
            enemy.specialTimer = 0.15;
            this.screenShake = Math.max(this.screenShake, 6);
            soundManager.playBossRoar();
            this.addFloatingText(enemy.x - 95, enemy.y - 54, '¡TORBELLINO DE LA PARCA!', '#38bdf8', 1.25);
          }

          // 4) Lápidas Malditas (Interactive Tombstones — shooting them awakens Skeletons!)
          enemy.tombstoneCooldown = (enemy.tombstoneCooldown ?? 3.0) - effDt;
          if (enemy.tombstoneCooldown <= 0) {
            enemy.tombstoneCooldown = isPhase3 ? 6.0 : isPhase2 ? 7.0 : 8.2;
            if (this.tombstones.length < 5) {
              const count = Math.min(isPhase2 ? 3 : 2, 5 - this.tombstones.length);
              enemy.attackAnimTimer = 0.34;
              this.addFloatingText(enemy.x - 90, enemy.y - 52, '¡LÁPIDAS MALDITAS!', '#cbd5e1', 1.2);
              const baseAng = Math.atan2(dy, dx);
              for (let t = 0; t < count; t++) {
                const offsetAng = baseAng + (t - (count - 1) / 2) * 0.65;
                const dFrac = Math.min(dist * 0.55, 190) + t * 25;
                this.spawnBoneTombstone(enemy.x + Math.cos(offsetAng) * dFrac, enemy.y + Math.sin(offsetAng) * dFrac);
              }
            }
          }

          // 5) Modificación de Territorio (Bone Walls + Ossuary Ground + Harvest Old Tombstones)
          enemy.terrainCooldown = (enemy.terrainCooldown ?? 4.8) - effDt;
          if (enemy.terrainCooldown <= 0) {
            enemy.terrainCooldown = isPhase3 ? 6.4 : isPhase2 ? 7.4 : 8.6;
            enemy.attackAnimTimer = 0.38;
            this.screenShake = Math.max(this.screenShake, 7);
            this.addFloatingText(enemy.x - 95, enemy.y - 54, '¡DOMINIO DEL OSARIO!', '#38bdf8', 1.25);

            // Raise 2 tactical Bone Walls flanking the player's escape angle
            const perpAng = Math.atan2(dy, dx) + Math.PI / 2;
            const horiz = Math.abs(Math.cos(perpAng)) > Math.abs(Math.sin(perpAng));
            this.spawnBoneWall(this.px + Math.cos(perpAng) * 125, this.py + Math.sin(perpAng) * 125, horiz);
            this.spawnBoneWall(this.px - Math.cos(perpAng) * 125, this.py - Math.sin(perpAng) * 125, horiz);

            // Convert ground under player & Osteón into Cursed Ossuary Territory
            this.spawnHazard('ossuary_ground', this.px, this.py, 76, 7.5, 0);
            this.spawnHazard('ossuary_ground', enemy.x, enemy.y, 76, 7.5, 0);

            // Harvest 1 unbroken tombstone in Phase 2+ into bone shrapnel!
            if (isPhase2 && this.tombstones.length > 2) {
              const oldTomb = this.tombstones.shift();
              if (oldTomb) {
                this.spawnShockwave(oldTomb.x, oldTomb.y, 88, '#38bdf8', 0.35, 6);
                for (let b = 0; b < 6; b++) {
                  const ba = (Math.PI * 2 * b) / 6;
                  this.projectiles.push({
                    id: this.nextId++,
                    x: oldTomb.x,
                    y: oldTomb.y,
                    vx: Math.cos(ba) * 230,
                    vy: Math.sin(ba) * 230,
                    radius: 6,
                    color: '#f8fafc',
                    damage: Math.max(8, Math.round(enemy.damage * 0.8)),
                    fromPlayer: false,
                    life: 2.8,
                    maxLife: 2.8,
                  });
                }
              }
            }
          }

          // 6) Tajo Curvo Dirigido (Replaces expanding ring: moderately fast aimed slash creating 2 curved crescent waves!)
          if (enemy.waveCooldown !== undefined) {
            enemy.waveCooldown -= effDt;
            if (
              enemy.waveCooldown <= 0 &&
              !enemy.scytheOut &&
              !(enemy.scytheSpinTimer && enemy.scytheSpinTimer > 0)
            ) {
              enemy.waveCooldown = isPhase3 ? 3.8 : isPhase2 ? 4.4 : 5.1;
              enemy.attackAnimTimer = 0.36;
              this.screenShake = Math.max(this.screenShake, 6);
              soundManager.playSwordSlash();
              const baseAng = Math.atan2(dy, dx);
              const waveColor = isPhase3 ? '#ef4444' : '#22d3ee';
              this.addFloatingText(enemy.x - 85, enemy.y - 52, '¡TAJO CURVO!', waveColor, 1.2);
              this.spawnShockwave(enemy.x + Math.cos(baseAng) * 26, enemy.y + Math.sin(baseAng) * 26, 68, waveColor, 0.28, 5);

              // Launch twin curved waves fanning outward slightly and arcing inward across the player's position
              [-1, 1].forEach((side) => {
                const startAng = baseAng + side * 0.42;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x + Math.cos(startAng) * 26,
                  y: enemy.y + Math.sin(startAng) * 26,
                  vx: Math.cos(startAng) * 355,
                  vy: Math.sin(startAng) * 355,
                  radius: 15,
                  color: waveColor,
                  damage: enemy.damage,
                  fromPlayer: false,
                  isCrescentWave: true,
                  curveRate: -side * 0.94,
                  ignorePillars: isPhase2,
                  life: 2.5,
                  maxLife: 2.5,
                });
              });
            }
          }

          this.callbacks.onBossHpChange({ ...enemy });
        } else if (enemy.type === 'final_boss_plague_leviathan') {
          // REWORKED FLOOR 4 FINAL BOSS (VEXOR): Submerged Mire Ambush, Tentacle Lashes, Viscous Bile Spray, Shoot-to-Detonate Spore Pods & Sweeping Toxic Tides!
          this.updateTentacleLashes(enemy, dt);

          const isSubmerging = (enemy.submergeTimer ?? 0) > 0;
          const isEmerging = (enemy.emergeTelegraphTimer ?? 0) > 0;

          if (isSubmerging) {
            enemy.submergeTimer = (enemy.submergeTimer ?? 0) - dt;
            const tx = enemy.submergeTargetX ?? this.px;
            const ty = enemy.submergeTargetY ?? this.py;
            const tdx = tx - enemy.x;
            const tdy = ty - enemy.y;
            const tdist = Math.hypot(tdx, tdy) || 1;
            const mireSpeed = enemy.speed * (isPhase3 ? 4.35 : 3.85);
            if (tdist > 10) {
              enemy.x += (tdx / tdist) * Math.min(mireSpeed * dt, tdist);
              enemy.y += (tdy / tdist) * Math.min(mireSpeed * dt, tdist);
            }
            if (Math.random() < 0.55) {
              this.particles.push({
                x: enemy.x + (Math.random() - 0.5) * 38,
                y: enemy.y + (Math.random() - 0.5) * 22,
                vx: (Math.random() - 0.5) * 45,
                vy: -28 - Math.random() * 45,
                color: Math.random() < 0.5 ? '#4ade80' : '#bef264',
                size: 4,
                life: 0.3,
                maxLife: 0.3,
              });
            }
            if ((enemy.submergeTimer ?? 0) <= 0) {
              enemy.submergeTimer = 0;
              const resolvedEmerge = this.resolvePillarCollisions(enemy.x, enemy.y, enemy.radius + 6);
              enemy.x = resolvedEmerge.x;
              enemy.y = resolvedEmerge.y;
              enemy.emergeTelegraphTimer = isPhase3 ? 0.46 : 0.52;
              soundManager.playHit();
            }
          } else if (isEmerging) {
            enemy.emergeTelegraphTimer = (enemy.emergeTelegraphTimer ?? 0) - dt;
            if ((enemy.emergeTelegraphTimer ?? 0) <= 0) {
              enemy.emergeTelegraphTimer = 0;
              enemy.attackAnimTimer = 0.48;
              enemy.attackKind = 'cast';
              this.screenShake = Math.max(this.screenShake, 11);
              this.spawnShockwave(enemy.x, enemy.y, 195, '#4ade80', 0.44, 7);
              soundManager.playBossRoar();
              this.addFloatingText(enemy.x - 100, enemy.y - 54, '¡EMBOSCADA DEL FANGO!', '#bef264', 1.25);

              if (Math.hypot(this.px - enemy.x, this.py - enemy.y) <= 98 + this.pRadius * 0.4 && this.invulnerableTimer <= 0 && !this.isDashing) {
                this.takeDamage(Math.max(10, Math.round(enemy.damage * 1.05)));
              }
              this.spawnHazard('acid_pool', enemy.x, enemy.y, 72, 4.4, Math.max(8, Math.round(enemy.damage * 0.55)));

              // Splash organic decelerating venom droplets around breach
              const splashCount = isPhase3 ? 13 : isPhase2 ? 11 : 9;
              const randOff = Math.random() * Math.PI * 2;
              for (let s = 0; s < splashCount; s++) {
                const ang = randOff + (Math.PI * 2 * s) / splashCount + (Math.random() - 0.5) * 0.22;
                const spd = 270 + Math.random() * 115;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x + Math.cos(ang) * 20,
                  y: enemy.y + Math.sin(ang) * 20,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  radius: 7.5,
                  color: '#4ade80',
                  damage: Math.max(8, Math.round(enemy.damage * 0.8)),
                  fromPlayer: false,
                  drag: 1.85,
                  spawnAcidOnExpire: true,
                  life: 1.05,
                  maxLife: 1.05,
                });
              }
            }
          } else {
            // Surfaced Leviathan stalks with gentle organic weaving
            const strafe = Math.sin(Date.now() / 680 + enemy.id) * 0.35;
            const moveAng = Math.atan2(dy, dx) + strafe;
            enemy.x += (enemy.vx + Math.cos(moveAng) * enemy.speed) * dt;
            enemy.y += (enemy.vy + Math.sin(moveAng) * enemy.speed) * dt;

            // 1. Submerge & Leviathan Mire Ambush (extended swim reach!)
            enemy.submergeCooldown = (enemy.submergeCooldown ?? 4.5) - dt;
            if (enemy.submergeCooldown <= 0) {
              enemy.submergeCooldown = isPhase3 ? 5.2 : isPhase2 ? 6.0 : 7.0;
              enemy.submergeTimer = isPhase3 ? 1.04 : 1.18;
              const flankAng = Math.atan2(enemy.y - this.py, enemy.x - this.px) + (Math.random() < 0.5 ? 1.25 : -1.25);
              const pad = this.wallThickness + enemy.radius + 36;
              let tx = Math.max(pad, Math.min(this.width - pad, this.px + Math.cos(flankAng) * 105));
              let ty = Math.max(pad, Math.min(this.height - pad, this.py + Math.sin(flankAng) * 105));
              const resolvedT = this.resolvePillarCollisions(tx, ty, enemy.radius + 8);
              tx = resolvedT.x;
              ty = resolvedT.y;
              enemy.submergeTargetX = tx;
              enemy.submergeTargetY = ty;
              this.spawnShockwave(enemy.x, enemy.y, 92, '#166534', 0.34, 5);
              this.addFloatingText(enemy.x - 75, enemy.y - 46, '¡AL FANGO!', '#4ade80', 1.15);
            }

            // 2. Tentacle Lash Corridors (Dodged laterally or dashed!)
            enemy.tentacleCooldown = (enemy.tentacleCooldown ?? 2.2) - dt;
            if (enemy.tentacleCooldown <= 0 && (enemy.submergeTimer ?? 0) <= 0) {
              enemy.tentacleCooldown = isPhase3 ? 3.1 : isPhase2 ? 3.8 : 4.5;
              enemy.attackAnimTimer = 0.42;
              enemy.attackKind = 'cast';
              const laneCount = isPhase3 ? 4 : isPhase2 ? 3 : 2;
              const baseAng = Math.atan2(dy, dx);
              const lanes = enemy.tentacleLanes ?? [];
              const halfLen = 295;
              for (let l = 0; l < laneCount; l++) {
                const ang = baseAng + (l - (laneCount - 1) / 2) * (isPhase3 ? 0.68 : 0.85) + (Math.random() - 0.5) * 0.16;
                const cx = this.px + (l === 0 ? 0 : (Math.random() - 0.5) * 60);
                const cy = this.py + (l === 0 ? 0 : (Math.random() - 0.5) * 60);
                lanes.push({
                  x1: cx - Math.cos(ang) * halfLen,
                  y1: cy - Math.sin(ang) * halfLen,
                  x2: cx + Math.cos(ang) * halfLen,
                  y2: cy + Math.sin(ang) * halfLen,
                  width: 28,
                  telegraphTimer: isPhase3 ? 0.6 : 0.68,
                  maxTelegraph: isPhase3 ? 0.6 : 0.68,
                  activeTimer: 0.35,
                });
              }
              enemy.tentacleLanes = lanes;
              this.addFloatingText(enemy.x - 95, enemy.y - 50, '¡AZOTE DE TENTÁCULOS!', '#bef264', 1.2);
            }

            // 3. Viscous Corrosive Bile Spray (faster & denser decelerating globs that puddle where they land)
            enemy.bileCooldown = (enemy.bileCooldown ?? 1.4) - dt;
            if (enemy.bileCooldown <= 0 && (enemy.submergeTimer ?? 0) <= 0) {
              enemy.bileCooldown = isPhase3 ? 1.5 : isPhase2 ? 1.8 : 2.2;
              enemy.attackAnimTimer = 0.36;
              enemy.attackKind = 'shoot';
              const aim = Math.atan2(dy, dx);
              const globs = isPhase3 ? 11 : isPhase2 ? 9 : 7;
              for (let g = 0; g < globs; g++) {
                const spread = ((g - (globs - 1) / 2) / Math.max(1, globs - 1)) * 1.08 + (Math.random() - 0.5) * 0.1;
                const ang = aim + spread;
                const spd = 315 + Math.random() * 125;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x + Math.cos(aim) * 24,
                  y: enemy.y + Math.sin(aim) * 24,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  radius: 8,
                  color: '#4ade80',
                  damage: Math.max(8, Math.round(enemy.damage * 0.85)),
                  fromPlayer: false,
                  drag: 1.75,
                  spawnAcidOnExpire: true,
                  life: 1.08 + Math.random() * 0.24,
                  maxLife: 1.32,
                });
              }
            }

            // 4. Interactive Plague Spore Pods (Shoot early to blast Vexor; ignore and they hatch!)
            enemy.sporePodCooldown = (enemy.sporePodCooldown ?? 3.1) - dt;
            if (enemy.sporePodCooldown <= 0 && (enemy.submergeTimer ?? 0) <= 0) {
              enemy.sporePodCooldown = isPhase3 ? 3.8 : isPhase2 ? 4.5 : 5.3;
              const toPlant = isPhase2 && this.plaguePods.length < 3 ? 2 : 1;
              for (let p = 0; p < toPlant; p++) {
                this.spawnPlagueSporePod(enemy, isPhase3 && (p === 0 || Math.random() < 0.6));
              }
              this.addFloatingText(enemy.x - 95, enemy.y - 46, '¡ESPORAS! ¡DISPÁRALES!', '#fde047', 1.15);
            }

            // 5. Phase II & III: Sweeping Corrosive Toxic Tide across the Arena!
            if (isPhase2) {
              enemy.tideCooldown = (enemy.tideCooldown ?? 4.6) - dt;
              if (enemy.tideCooldown <= 0 && (enemy.submergeTimer ?? 0) <= 0) {
                enemy.tideCooldown = isPhase3 ? 5.6 : 7.0;
                enemy.attackAnimTimer = 0.45;
                enemy.attackKind = 'cast';
                this.spawnToxicTideWave(enemy, isPhase3);
              }

              // 6. Phase II & III Exclusive Attack: Splitting Bio-Core Orbs (telegraphed burst into radial darts)
              enemy.phaseAttackCooldown = (enemy.phaseAttackCooldown ?? 3.4) - dt;
              if (enemy.phaseAttackCooldown <= 0 && (enemy.submergeTimer ?? 0) <= 0) {
                enemy.phaseAttackCooldown = isPhase3 ? 4.2 : 5.4;
                enemy.attackAnimTimer = 0.44;
                enemy.attackKind = 'cast';
                const orbCount = isPhase3 ? 3 : 2;
                const aim = Math.atan2(dy, dx);
                this.addFloatingText(enemy.x - 90, enemy.y - 52, '¡ORBES DE PLAGA!', '#bef264', 1.2);
                soundManager.playHit();
                for (let o = 0; o < orbCount; o++) {
                  const spread = (o - (orbCount - 1) / 2) * (isPhase3 ? 0.58 : 0.72);
                  const ang = aim + spread;
                  this.projectiles.push({
                    id: this.nextId++,
                    x: enemy.x + Math.cos(ang) * 28,
                    y: enemy.y + Math.sin(ang) * 28,
                    vx: Math.cos(ang) * 215,
                    vy: Math.sin(ang) * 215,
                    radius: 15,
                    color: '#bef264',
                    damage: Math.max(10, Math.round(enemy.damage * 0.95)),
                    fromPlayer: false,
                    ignorePillars: true,
                    isBioSplitOrb: true,
                    splitDartCount: isPhase3 ? 8 : 6,
                    life: 1.1,
                    maxLife: 1.1,
                  });
                }
              }
            }
          }

          this.callbacks.onBossHpChange({ ...enemy });
        } else {
        // Boss movement (telegraphed furious charge or tactical pursuit) for Malakor (Archdemon)
        if (enemy.isTelegraphing) {
          enemy.stateTimer -= dt;
          if (enemy.stateTimer <= 0) {
            enemy.isTelegraphing = false;
            enemy.isCharging = true;
            enemy.stateTimer = 0.58;
            enemy.attackAnimTimer = 0.38;
            soundManager.playDash();
          }
        } else if (enemy.isCharging) {
          enemy.stateTimer -= dt;
          const chargeSpeed = enemy.speed * (isPhase3 ? 4.1 : 3.8);
          enemy.x += (enemy.chargeTarget!.x * chargeSpeed + enemy.vx) * dt;
          enemy.y += (enemy.chargeTarget!.y * chargeSpeed + enemy.vy) * dt;
          if (enemy.stateTimer <= 0) {
            enemy.isCharging = false;
            this.screenShake = Math.max(this.screenShake, 9);
            this.spawnShockwave(enemy.x, enemy.y, 145, enemy.color, 0.38, 7);
          }
        } else {
          enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
          enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;
        }

        // 1. Dash-Only Expanding Shockwave Ring!
        if (enemy.waveCooldown !== undefined) {
          enemy.waveCooldown -= dt;
          if (enemy.waveCooldown <= 0) {
            enemy.waveCooldown = isPhase3 ? 4.4 : isPhase2 ? 5.2 : 6.8;
            enemy.attackAnimTimer = 0.4;
            this.screenShake = Math.max(this.screenShake, 5);
            this.spawnDashShockwave(enemy.x, enemy.y, enemy.damage, enemy.color, 0.78, isPhase2 ? 340 : 305);
            if (isPhase2) {
              // Second harmonic ring slightly delayed!
              this.spawnDashShockwave(enemy.x, enemy.y, enemy.damage, '#fef08a', 1.38, 340);
            }
            if (isPhase3) {
              // Third crimson shockwave pulse in Phase III!
              this.spawnDashShockwave(enemy.x, enemy.y, enemy.damage, '#ef4444', 1.98, 360);
            }
          }
        }

        // 2. Volatile Arena Bombs!
        if (enemy.bombCooldown !== undefined) {
          enemy.bombCooldown -= dt;
          if (enemy.bombCooldown <= 0) {
            enemy.bombCooldown = isPhase3 ? 3.8 : isPhase2 ? 4.4 : 5.8;
            enemy.attackAnimTimer = 0.32;
            this.screenShake = Math.max(this.screenShake, 4.5);
            const bombCount = isPhase3 ? 5 : isPhase2 ? 4 : 3;
            for (let b = 0; b < bombCount; b++) {
              const offsetAng = (Math.PI * 2 * b) / bombCount + Math.random() * 0.5;
              const spreadDist = b === 0 ? 18 : 95 + Math.random() * 75;
              this.spawnBossBomb(
                enemy.x,
                enemy.y,
                this.px + Math.cos(offsetAng) * spreadDist,
                this.py + Math.sin(offsetAng) * spreadDist,
                Math.round(enemy.damage * 1.1),
                enemy.color,
                isPhase2 ? 1.5 : 1.75
              );
            }
            this.addFloatingText(enemy.x - 75, enemy.y - 46, '¡BOMBAS ABISALES!', '#fbbf24', 1.15);
          }
        }

        // 3. Summon Custom Minions matched to this Final Boss!
        if (enemy.summonCooldown !== undefined) {
          enemy.summonCooldown -= dt;
          if (enemy.summonCooldown <= 0) {
            enemy.summonCooldown = isPhase3 ? 9.0 : isPhase2 ? 10.5 : 13.0;
            const activeMinions = this.enemies.filter((e) => !e.isBoss && !e.isFinalBoss && !e.isMiniboss).length;
            if (activeMinions < 4) {
              const toSummon = Math.min(isPhase2 ? 3 : 2, 4 - activeMinions);
              enemy.attackAnimTimer = 0.4;
              this.screenShake = Math.max(this.screenShake, 4.5);
              this.spawnShockwave(enemy.x, enemy.y, 150, enemy.color, 0.45, 5);
              this.addFloatingText(enemy.x - 85, enemy.y - 52, '¡INVOCACIÓN ABISAL!', enemy.color, 1.25);
              for (let m = 0; m < toSummon; m++) {
                const ang = (Math.PI * 2 * m) / toSummon + Math.random() * 0.6;
                const sx = Math.max(
                  this.wallThickness + 70,
                  Math.min(this.width - this.wallThickness - 70, enemy.x + Math.cos(ang) * 145)
                );
                const sy = Math.max(
                  this.wallThickness + 70,
                  Math.min(this.height - this.wallThickness - 70, enemy.y + Math.sin(ang) * 145)
                );
                const minion = createCustomMinionForBoss(enemy.type, sx, sy, this.floorNumber, this.difficulty);
                this.enemies.push(minion);
                this.spawnShockwave(sx, sy, 48, minion.color, 0.3, 4);
              }
            }
          }
        }

        // 4. Boss-Specific Signature Projectile & Hazard Pattern!
        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            enemy.shootCooldown = isPhase3 ? 0.95 : isPhase2 ? 1.15 : 1.5;
            enemy.attackAnimTimer = 0.28;
            const baseAng = Math.atan2(dy, dx);
            enemy.specialTimer = (enemy.specialTimer ?? 0) + 1;

            // Aimed 5-way high-pressure volley (7-way in Phase 2+)
            const halfSpan = isPhase2 ? 3 : 2;
            for (let b = -halfSpan; b <= halfSpan; b++) {
              const ang = baseAng + b * 0.2;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 265,
                vy: Math.sin(ang) * 265,
                radius: 7,
                color: enemy.color,
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.4,
                maxLife: 3.4,
              });
            }
          }
        }

        // 5. Boss Charge / Arena Hazard Eruption
        if (enemy.chargeCooldown !== undefined && !enemy.isCharging && !enemy.isTelegraphing) {
          enemy.chargeCooldown -= dt;
          if (enemy.chargeCooldown <= 0) {
            enemy.chargeCooldown = isPhase3 ? 3.5 : isPhase2 ? 4.2 : 5.4;
            enemy.isTelegraphing = true;
            enemy.stateTimer = 0.52;
            enemy.chargeTarget = { x: dx / dist, y: dy / dist };
            this.spawnHazard('blood_spike', this.px, this.py, 44, 1.1, enemy.damage);
          }
        }

        // 6. Phase III Exclusive Signature Cataclysm Attack: Lluvia de Meteoros Infernales
        if (isPhase3) {
          enemy.phaseAttackCooldown = (enemy.phaseAttackCooldown ?? 4.2) - dt;
          if (enemy.phaseAttackCooldown <= 0) {
            enemy.phaseAttackCooldown = 4.6;
            enemy.attackAnimTimer = 0.45;
            this.screenShake = Math.max(this.screenShake, 9);
            soundManager.playBossRoar();
            this.addFloatingText(enemy.x - 105, enemy.y - 54, '¡METEOROS INFERNALES!', '#f97316', 1.25);
            for (let m = 0; m < 5; m++) {
              const ang = (Math.PI * 2 * m) / 5 + Math.random() * 0.4;
              const distM = 45 + m * 32;
              this.spawnHazard('blood_spike', this.px + Math.cos(ang) * distM, this.py + Math.sin(ang) * distM, 48, 0.95, enemy.damage);
            }
            for (let k = 0; k < 10; k++) {
              const ang = (Math.PI * 2 * k) / 10;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 285,
                vy: Math.sin(ang) * 285,
                radius: 7.5,
                color: '#fef08a',
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.4,
                maxLife: 3.4,
              });
            }
          }
        }

        this.callbacks.onBossHpChange({ ...enemy });
        }
      } else if (enemy.isBoss) {
        const variant = (enemy.bossVariant ?? 0) % 5;
        const isPhase2 = enemy.hp <= enemy.maxHp * 0.5;
        const isPhase3 = enemy.hp <= enemy.maxHp * 0.25;

        if (isPhase2 && !enemy.phaseTwoTriggered) {
          enemy.phaseTwoTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.14);
          this.screenShake = Math.max(this.screenShake, 9.5);
          this.screenFlash = { color: variant === 2 ? '#a855f7' : '#ef4444', alpha: 0.22 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 175, variant === 2 ? '#c084fc' : '#f59e0b', 0.5, 7);
          this.addFloatingText(enemy.x - 85, enemy.y - 46, '¡FASE II: FURIA!', '#fbbf24', 1.3);
        }
        if (isPhase3 && !enemy.phaseThreeTriggered) {
          enemy.phaseThreeTriggered = true;
          enemy.speed = Math.round(enemy.speed * 1.14);
          enemy.phaseAttackCooldown = 0.9;
          this.screenShake = Math.max(this.screenShake, 12.5);
          this.screenFlash = { color: '#ef4444', alpha: 0.28 };
          soundManager.playBossRoar();
          this.spawnShockwave(enemy.x, enemy.y, 210, '#ef4444', 0.6, 9);
          this.addFloatingText(enemy.x - 105, enemy.y - 52, '¡FASE III: DESESPERACIÓN!', '#ef4444', 1.38);
        }

        enemy.x += (enemy.vx + (dx / dist) * enemy.speed) * dt;
        enemy.y += (enemy.vy + (dy / dist) * enemy.speed) * dt;

        // Signature Boss Pattern 1: Rapid Projectile Pattern
        if (enemy.shootCooldown !== undefined) {
          enemy.shootCooldown -= dt;
          if (enemy.shootCooldown <= 0) {
            const baseCd = Math.max(1.0, 1.55 - this.floorNumber * 0.08);
            enemy.shootCooldown = isPhase3 ? baseCd * 0.72 : isPhase2 ? baseCd * 0.85 : baseCd;
            enemy.attackAnimTimer = 0.24;
            const baseAngle = Math.atan2(dy, dx);
            enemy.specialTimer = (enemy.specialTimer ?? 0) + 1;

            if (variant === 0 || variant === 4) {
              // Spiral Barrage + Aimed Fan
              const twist = (enemy.specialTimer % 4) * 0.18;
              const span = isPhase2 ? 3 : 2;
              for (let b = -span; b <= span; b++) {
                const ang = baseAngle + b * 0.22 + twist * 0.2;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 260,
                  vy: Math.sin(ang) * 260,
                  radius: 7,
                  color: variant === 4 ? '#f59e0b' : '#ef4444',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.5,
                  maxLife: 3.5,
                });
              }
            } else {
              const span = isPhase2 ? 3 : 2;
              for (let b = -span; b <= span; b++) {
                const ang = baseAngle + b * 0.24;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 245,
                  vy: Math.sin(ang) * 245,
                  radius: 7,
                  color: variant === 2 ? '#c084fc' : '#ef4444',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.5,
                  maxLife: 3.5,
                });
              }
            }
          }
        }

        // Signature Boss Pattern 2: Creative Arena Traps, Rings & Shockwaves!
        if (enemy.chargeCooldown !== undefined) {
          enemy.chargeCooldown -= dt;
          if (enemy.chargeCooldown <= 0) {
            const baseCharge = Math.max(2.6, 4.1 - this.floorNumber * 0.18);
            enemy.chargeCooldown = isPhase3 ? baseCharge * 0.78 : isPhase2 ? baseCharge * 0.88 : baseCharge;
            enemy.attackAnimTimer = 0.35;
            this.screenShake = Math.max(this.screenShake, 8.5);
            const fxColor = variant === 2 ? '#c084fc' : '#ef4444';
            this.spawnShockwave(enemy.x, enemy.y, 145, fxColor, 0.45, 7);
            this.screenFlash = { color: variant === 2 ? '#a855f7' : '#dc2626', alpha: 0.18 };
            soundManager.playBossRoar();

            if (variant === 1) {
              // Coloso de Sangre: Blood Spike Eruption around player + Acid Pool under boss
              this.spawnHazard('blood_spike', this.px, this.py, 44, 1.05, enemy.damage);
              this.spawnHazard('blood_spike', this.px + 75, this.py - 35, 36, 1.2, enemy.damage);
              this.spawnHazard('acid_pool', enemy.x, enemy.y, 40, 5.0, Math.round(enemy.damage * 0.6));
            } else if (variant === 2) {
              // Señor del Vacío: Arcane Rune Triangle around player!
              for (let k = 0; k < 3; k++) {
                const ang = (Math.PI * 2 * k) / 3 + Math.random() * 0.4;
                this.spawnHazard('arcane_sigil', this.px + Math.cos(ang) * 52, this.py + Math.sin(ang) * 52, 38, 1.2, enemy.damage);
              }
            } else if (variant === 4) {
              // Guardián de la Quinta Llave: Dual Arcane Sigils + 12-orb Void Ring!
              this.spawnHazard('arcane_sigil', this.px, this.py, 42, 1.1, enemy.damage);
              this.spawnHazard('blood_spike', this.px + (Math.random() - 0.5) * 110, this.py + (Math.random() - 0.5) * 110, 36, 1.25, enemy.damage);
            }

            // Radial Shockwave Ring
            for (let c = 0; c < 12; c++) {
              const ang = (Math.PI * 2 * c) / 12;
              this.projectiles.push({
                id: this.nextId++,
                x: enemy.x,
                y: enemy.y,
                vx: Math.cos(ang) * 195,
                vy: Math.sin(ang) * 195,
                radius: 6,
                color: variant === 2 ? '#c084fc' : '#dc2626',
                damage: enemy.damage,
                fromPlayer: false,
                life: 3.5,
                maxLife: 3.5,
              });
            }
          }
        }

        // Signature Boss Pattern 3: NEW Phase III (<=25% HP) Exclusive Ultimate Attack per Boss Variant!
        if (isPhase3) {
          enemy.phaseAttackCooldown = (enemy.phaseAttackCooldown ?? 4.2) - dt;
          if (enemy.phaseAttackCooldown <= 0) {
            enemy.phaseAttackCooldown = 4.8;
            enemy.attackAnimTimer = 0.42;
            this.screenShake = Math.max(this.screenShake, 9);
            soundManager.playBossRoar();

            if (variant === 0) {
              // Tormentador Abisal: Furia Infernal (16-bolt X-Cross Spiral + Blood Spike Slam)
              this.addFloatingText(enemy.x - 85, enemy.y - 46, '¡FURIA INFERNAL!', '#f97316', 1.2);
              this.spawnHazard('blood_spike', this.px, this.py, 46, 0.95, enemy.damage);
              for (let c = 0; c < 16; c++) {
                const ang = (Math.PI * 2 * c) / 16 + 0.15;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * (c % 2 === 0 ? 255 : 195),
                  vy: Math.sin(ang) * (c % 2 === 0 ? 255 : 195),
                  radius: 6.5,
                  color: c % 2 === 0 ? '#f97316' : '#fef08a',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.2,
                  maxLife: 3.2,
                });
              }
            } else if (variant === 1) {
              // Coloso de Sangre: Impacto Sísmico (Dash-Only Shockwave + 3 Blood Spikes!)
              this.addFloatingText(enemy.x - 85, enemy.y - 46, '¡IMPACTO SÍSMICO!', '#ef4444', 1.2);
              this.spawnDashShockwave(enemy.x, enemy.y, enemy.damage, '#ef4444', 0.75, 290);
              for (let s = 0; s < 3; s++) {
                const ang = (Math.PI * 2 * s) / 3;
                this.spawnHazard('blood_spike', this.px + Math.cos(ang) * 58, this.py + Math.sin(ang) * 58, 38, 1.05, enemy.damage);
              }
            } else if (variant === 2) {
              // Señor del Vacío: Prisión del Vacío (Teleport + 4 Arcane Sigils + 2 Void Bombs!)
              this.addFloatingText(enemy.x - 85, enemy.y - 46, '¡PRISIÓN DEL VACÍO!', '#c084fc', 1.2);
              enemy.x = this.wallThickness + 85 + Math.random() * (this.width - this.wallThickness * 2 - 170);
              enemy.y = this.wallThickness + 85 + Math.random() * (this.height - this.wallThickness * 2 - 170);
              this.spawnShockwave(enemy.x, enemy.y, 110, '#c084fc', 0.4, 5);
              for (let k = 0; k < 4; k++) {
                const ang = (Math.PI * 2 * k) / 4;
                this.spawnHazard('arcane_sigil', this.px + Math.cos(ang) * 62, this.py + Math.sin(ang) * 62, 36, 1.05, enemy.damage);
              }
              this.spawnBossBomb(enemy.x, enemy.y, this.px, this.py, enemy.damage, '#c084fc', 1.5);
            } else if (variant === 3) {
              // Carnicero del Laberinto: Lluvia de Cuchillas (2 Volatile Bombs + 12-blade Crimson Ring)
              this.addFloatingText(enemy.x - 95, enemy.y - 46, '¡LLUVIA DE CUCHILLAS!', '#ef4444', 1.2);
              this.spawnBossBomb(enemy.x, enemy.y, this.px + 45, this.py, enemy.damage, '#ef4444', 1.45);
              this.spawnBossBomb(enemy.x, enemy.y, this.px - 45, this.py, enemy.damage, '#f59e0b', 1.45);
              for (let c = 0; c < 12; c++) {
                const ang = (Math.PI * 2 * c) / 12;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 245,
                  vy: Math.sin(ang) * 245,
                  radius: 7.5,
                  color: '#fb7185',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.0,
                  maxLife: 3.0,
                });
              }
            } else {
              // Guardián de la Quinta Llave: Juicio Solar (Dash-Only Golden Shockwave + 8-Ray Star Cross)
              this.addFloatingText(enemy.x - 80, enemy.y - 46, '¡JUICIO SOLAR!', '#fbbf24', 1.2);
              this.spawnDashShockwave(enemy.x, enemy.y, enemy.damage, '#fbbf24', 0.78, 305);
              for (let c = 0; c < 8; c++) {
                const ang = (Math.PI * 2 * c) / 8;
                this.projectiles.push({
                  id: this.nextId++,
                  x: enemy.x,
                  y: enemy.y,
                  vx: Math.cos(ang) * 270,
                  vy: Math.sin(ang) * 270,
                  radius: 7.5,
                  color: '#fef08a',
                  damage: enemy.damage,
                  fromPlayer: false,
                  life: 3.3,
                  maxLife: 3.3,
                });
              }
            }
          }
        }

        this.callbacks.onBossHpChange({ ...enemy });
      }

      // Clamp enemy in room & resolve solid pillar hitboxes
      const minX = this.wallThickness + enemy.radius;
      const maxX = this.width - this.wallThickness - enemy.radius;
      const minY = this.wallThickness + enemy.radius;
      const maxY = this.height - this.wallThickness - enemy.radius;
      enemy.x = Math.max(minX, Math.min(maxX, enemy.x));
      enemy.y = Math.max(minY, Math.min(maxY, enemy.y));
      const resolvedEnemy = this.resolvePillarCollisions(enemy.x, enemy.y, enemy.radius);
      enemy.x = resolvedEnemy.x;
      enemy.y = resolvedEnemy.y;
      if (resolvedEnemy.hit && enemy.isCharging) {
        enemy.isCharging = false;
        this.screenShake = Math.max(this.screenShake, 5);
        this.spawnShockwave(enemy.x, enemy.y, 70, enemy.color, 0.28, 4);
      }

      // Accumulate walk animation phase proportional to ground distance moved
      const movedDist = Math.hypot(enemy.x - prevX, enemy.y - prevY);
      enemy.isMoving = movedDist > 0.25 && !enemy.isTelegraphing;
      enemy.walkPhase = (enemy.walkPhase ?? 0) + movedDist * 0.2;

      // Player Collision / Contact Damage (skip while Vexor is submerged!)
      const isVexorSubmerged =
        enemy.type === 'final_boss_plague_leviathan' &&
        ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0);
      if (!isVexorSubmerged && dist < this.pRadius + enemy.radius && this.invulnerableTimer <= 0) {
        this.takeDamage(enemy.damage);
        this.px += (dx / dist) * 35;
        this.py += (dy / dist) * 35;
      }
    });

    // Check Enemy Deaths & Loot Drops
    this.enemies = this.enemies.filter((enemy) => {
      if (enemy.hp <= 0) {
        this.onEnemyDefeated(enemy);
        return false;
      }
      return true;
    });

    if (this.enemies.length === 0 || !this.enemies.some((e) => e.isBoss || e.isMiniboss)) {
      this.callbacks.onBossHpChange(null);
    } else {
      this.callbacks.onBossHpChange(this.getBossEnemy());
    }
  }

  private onEnemyDefeated(enemy: Enemy) {
    if (enemy.explodedOnPlayer) {
      return;
    }
    this.killsInRun++;
    soundManager.playEnemyDeath();

    // Reward CC Charge on enemy kill (slightly toned down for longer CC cooldown)
    this.ccCharge = Math.min(1, this.ccCharge + (enemy.isBoss ? 0.25 : enemy.isMiniboss ? 0.14 : 0.05));
    this.callbacks.onCcChargeChange?.(this.ccCharge);

    for (let p = 0; p < (enemy.isBoss ? 35 : 12); p++) {
      this.particles.push({
        x: enemy.x,
        y: enemy.y,
        vx: (Math.random() - 0.5) * 220,
        vy: (Math.random() - 0.5) * 220,
        color: enemy.color,
        size: Math.random() * 4 + 2,
        life: 0.45,
        maxLife: 0.45,
      });
    }

    if (this.bossPracticeTarget) {
      if ((enemy.isBoss || enemy.isFinalBoss) && this.bossPracticeVictoryTimer < 0) {
        this.currentRoom.cleared = true;
        this.enemies = this.enemies.filter((e) => e.id === enemy.id);
        this.projectiles = [];
        this.hazards = [];
        this.tombstones = [];
        this.plaguePods = [];
        this.phylactery = null;
        this.bleedTimer = 0;
        this.bleedTickTimer = 0;
        this.ossuarySlowTimer = 0;
        this.dashShockwaves = [];
        this.bossBombs = [];
        this.lootItems = [];
        this.screenShake = Math.max(this.screenShake, 14);
        this.screenFlash = { color: '#22d3ee', alpha: 0.28 };
        this.spawnShockwave(enemy.x, enemy.y, 240, '#22d3ee', 0.7, 9);
        soundManager.playLevelClear();
        this.syncRoomMusic();
        this.addFloatingText(enemy.x - 110, enemy.y - 38, '¡JEFE DERROTADO!', '#22d3ee', 1.5);
        this.bossPracticeVictoryTimer = 1.15;
      } else {
        this.spawnLoot(enemy.x, enemy.y, 'ammo', 16);
      }
      return;
    }

    const diffCfg = DIFFICULTY_CONFIGS[this.difficulty] || DIFFICULTY_CONFIGS.normal;
    const isSummonedMinion = enemy.type.startsWith('minion_');
    const ammoDropChance = (isSummonedMinion ? 0.35 : 0.55) * this.stats.ammoDropBonus * diffCfg.dropBonus;
    const coinDropChance = isSummonedMinion
      ? Math.min(0.4, 0.22 * diffCfg.dropBonus)
      : Math.min(0.68, 0.38 * diffCfg.dropBonus);
    const heartDropChance = enemy.isBoss ? 1.0 : (isSummonedMinion ? 0.12 : 0.22) * diffCfg.dropBonus;
    const potionDropChance = enemy.isBoss ? 0.45 : enemy.isMiniboss ? 0.28 : isSummonedMinion ? 0.02 : 0.06;

    if (Math.random() < ammoDropChance || enemy.isBoss) {
      this.spawnLoot(enemy.x, enemy.y, enemy.isBoss ? 'super_ammo' : 'ammo', enemy.isBoss ? 40 : 18);
    }

    if (Math.random() < coinDropChance || enemy.isBoss || enemy.isMiniboss) {
      const baseAmount = enemy.isFinalBoss
        ? 22
        : enemy.isBoss
        ? 18
        : enemy.isMiniboss
        ? 14
        : isSummonedMinion
        ? 1
        : Math.floor(Math.random() * 3) + 1;
      const amount = Math.max(1, Math.round(baseAmount * diffCfg.coinMult));
      this.spawnLoot(enemy.x + 12, enemy.y, 'coin', amount);
    }

    if (Math.random() < heartDropChance) {
      this.spawnLoot(enemy.x - 12, enemy.y, 'heart', 25);
    }

    if (Math.random() < potionDropChance) {
      this.spawnLoot(enemy.x, enemy.y - 10, 'potion', 1);
    }

    if (enemy.isFinalBoss) {
      this.screenShake = Math.max(this.screenShake, 14);
      this.spawnShockwave(enemy.x, enemy.y, 240, '#22d3ee', 0.65, 9);
      this.spawnLoot(enemy.x - 18, enemy.y, 'coin', Math.max(12, Math.round(32 * diffCfg.coinMult)));
      this.spawnLoot(enemy.x + 18, enemy.y, 'potion', 1);
      this.addFloatingText(enemy.x - 115, enemy.y - 34, '¡GUARDIÁN FINAL VENCIDO!', '#22d3ee', 1.45);
    } else if (enemy.isBoss) {
      this.screenShake = Math.max(this.screenShake, 10);
      this.spawnShockwave(enemy.x, enemy.y, 175, '#fbbf24', 0.55, 8);
      this.spawnLoot(enemy.x, enemy.y - 12, 'key', 1);
      this.addFloatingText(enemy.x - 70, enemy.y - 28, '¡LLAVE DEL LABERINTO!', '#fbbf24', 1.35);
    }
  }

  private spawnLoot(x: number, y: number, type: LootType, value: number) {
    this.lootItems.push({
      id: this.nextId++,
      type,
      x: x + (Math.random() - 0.5) * 16,
      y: y + (Math.random() - 0.5) * 16,
      value,
      vx: (Math.random() - 0.5) * 60,
      vy: (Math.random() - 0.5) * 60,
      life: type === 'key' ? 9999 : 60,
    });
  }

  private updateProjectiles(dt: number) {
    const projSpeedMult = DIFFICULTY_CONFIGS[this.difficulty]?.enemyProjSpeedMult ?? 1.0;
    const isPhase3Osteon = this.enemies.some((e) => e.type === 'final_boss_bone_sovereign' && e.hp <= e.maxHp * 0.25);
    const spawnedAfterFilter: Projectile[] = [];

    this.projectiles = this.projectiles.filter((proj) => {
      if (proj.isScytheBoomerang) {
        proj.boomerangTimer = (proj.boomerangTimer ?? 0) + dt;
        const owner = this.enemies.find((e) => e.id === proj.ownerEnemyId && e.hp > 0);
        if (!owner) {
          return false;
        }
        if (proj.boomerangPhase === 'out') {
          proj.x += proj.vx * projSpeedMult * dt;
          proj.y += proj.vy * projSpeedMult * dt;
          if (proj.boomerangTimer >= 0.62) {
            proj.boomerangPhase = 'hover';
          }
        } else if (proj.boomerangPhase === 'hover') {
          proj.vx *= Math.pow(0.04, dt);
          proj.vy *= Math.pow(0.04, dt);
          proj.x += proj.vx * dt;
          proj.y += proj.vy * dt;
          if (proj.boomerangTimer >= 0.86) {
            proj.boomerangPhase = 'return';
          }
        } else {
          const rdx = owner.x - proj.x;
          const rdy = owner.y - proj.y;
          const rdist = Math.hypot(rdx, rdy) || 1;
          const retSpeed = 435 * projSpeedMult;
          proj.vx = (rdx / rdist) * retSpeed;
          proj.vy = (rdy / rdist) * retSpeed;
          proj.x += proj.vx * dt;
          proj.y += proj.vy * dt;
          if (rdist <= owner.radius + 20) {
            owner.scytheOut = false;
            this.spawnShockwave(owner.x, owner.y, 44, proj.color, 0.22, 4);
            return false;
          }
        }
        proj.life -= dt;
        if (proj.life <= 0) {
          owner.scytheOut = false;
          return false;
        }
        const pdist = Math.hypot(this.px - proj.x, this.py - proj.y);
        if (pdist < this.pRadius + proj.radius && this.invulnerableTimer <= 0) {
          this.takeDamage(proj.damage);
        }
        return true;
      }

      if (proj.curveRate) {
        const rot = proj.curveRate * dt;
        const cos = Math.cos(rot);
        const sin = Math.sin(rot);
        const nvx = proj.vx * cos - proj.vy * sin;
        const nvy = proj.vx * sin + proj.vy * cos;
        proj.vx = nvx;
        proj.vy = nvy;
      }

      if (proj.drag) {
        const damp = Math.exp(-proj.drag * dt);
        proj.vx *= damp;
        proj.vy *= damp;
      }

      const speedMul = proj.fromPlayer ? 1 : projSpeedMult;
      proj.x += proj.vx * speedMul * dt;
      proj.y += proj.vy * speedMul * dt;
      proj.life -= dt;

      // Wall & Solid Pillar collision (bullets cannot pass through pillars!)
      const hitWall =
        proj.x <= this.wallThickness ||
        proj.x >= this.width - this.wallThickness ||
        proj.y <= this.wallThickness ||
        proj.y >= this.height - this.wallThickness;
      const hitPillarObj =
        !proj.isSlashWave && !proj.ignorePillars ? this.findHitPillar(proj.x, proj.y, proj.radius) : null;
      const hitPillar = hitPillarObj !== null;

      if (hitWall || hitPillar) {
        if (hitPillarObj && proj.fromPlayer && hitPillarObj.isBoneWall && hitPillarObj.hp !== undefined) {
          hitPillarObj.hp -= proj.damage;
          hitPillarObj.hitFlash = 0.12;
        }
        if (proj.explosive) {
          this.triggerExplosion(proj.x, proj.y, proj.damage);
        } else {
          for (let s = 0; s < 3; s++) {
            this.particles.push({
              x: proj.x,
              y: proj.y,
              vx: -proj.vx * 0.18 + (Math.random() - 0.5) * 90,
              vy: -proj.vy * 0.18 + (Math.random() - 0.5) * 90,
              color: hitPillar ? '#cbd5e1' : proj.color,
              size: 2.5,
              life: 0.16,
              maxLife: 0.16,
            });
          }
        }
        return false;
      }

      if (proj.fromPlayer) {
        // Player bullet vs Osteón's Phase III Soul Phylactery
        if (this.phylactery && this.phylactery.hp > 0) {
          if (Math.hypot(this.phylactery.x - proj.x, this.phylactery.y - proj.y) <= this.phylactery.radius + proj.radius) {
            this.damagePhylactery(proj.damage);
            if (proj.explosive) {
              this.triggerExplosion(proj.x, proj.y, proj.damage);
              return false;
            }
            if (!proj.piercing) {
              return false;
            }
          }
        }

        // Player bullet vs Vexor's Interactive Plague Spore Pods (detonates friendly bio-blast!)
        for (const pod of this.plaguePods) {
          if (pod.hp <= 0) continue;
          if (Math.hypot(pod.x - proj.x, pod.y - proj.y) <= pod.radius + proj.radius) {
            this.damagePlaguePod(pod, proj.damage);
            if (proj.explosive) {
              this.triggerExplosion(proj.x, proj.y, proj.damage);
              return false;
            }
            if (!proj.piercing) {
              return false;
            }
          }
        }

        // Player bullet vs Osteón's Interactive Tombstones (shooting them spawns 2-4 Skeletons!)
        for (const tomb of this.tombstones) {
          if (tomb.hp <= 0) continue;
          if (Math.hypot(tomb.x - proj.x, tomb.y - proj.y) <= tomb.radius + proj.radius) {
            this.triggerTombstoneHit(tomb, isPhase3Osteon);
            if (proj.explosive) {
              this.triggerExplosion(proj.x, proj.y, proj.damage);
              return false;
            }
            if (!proj.piercing) {
              return false;
            }
          }
        }

        // Player bullet vs enemies
        for (const enemy of this.enemies) {
          if (proj.hitEnemyIds?.includes(enemy.id)) continue;
          if (
            enemy.type === 'final_boss_plague_leviathan' &&
            ((enemy.submergeTimer ?? 0) > 0 || (enemy.emergeTelegraphTimer ?? 0) > 0)
          ) {
            continue;
          }

          const dx = enemy.x - proj.x;
          const dy = enemy.y - proj.y;
          const dist = Math.hypot(dx, dy);

          if (dist < enemy.radius + proj.radius) {
            this.applyDamageToEnemy(enemy, proj.damage, proj.isSlashWave ? '#facc15' : '#38bdf8');
            soundManager.playHit();
            const hitCharge =
              proj.weaponType === 'shotgun'
                ? 0.014
                : proj.weaponType === 'plasma' || proj.isSlashWave
                ? 0.025
                : proj.weaponType === 'launcher'
                ? 0.04
                : 0.045;
            this.addCcChargeFromHit(hitCharge);

            if (proj.explosive) {
              this.triggerExplosion(proj.x, proj.y, proj.damage);
              return false;
            }

            if (!proj.piercing) {
              return false;
            }

            if (!proj.hitEnemyIds) proj.hitEnemyIds = [];
            proj.hitEnemyIds.push(enemy.id);
          }
        }
      } else {
        // Enemy bullet vs player
        const dx = this.px - proj.x;
        const dy = this.py - proj.y;
        const dist = Math.hypot(dx, dy);

        if (dist < this.pRadius + proj.radius) {
          if (this.invulnerableTimer <= 0) {
            this.takeDamage(proj.damage);
          }
          return false;
        }
      }

      if (proj.life <= 0) {
        if (proj.isBioSplitOrb) {
          const dartCount = proj.splitDartCount ?? 6;
          const dartSpeed = dartCount >= 8 ? 315 : 285;
          const baseRot = Math.random() * Math.PI * 2;
          this.spawnShockwave(proj.x, proj.y, 72, '#bef264', 0.28, 5);
          this.spawnHazard('acid_pool', proj.x, proj.y, 32, 3.4, Math.max(6, Math.round(proj.damage * 0.55)));
          for (let d = 0; d < dartCount; d++) {
            const ang = baseRot + (Math.PI * 2 * d) / dartCount;
            spawnedAfterFilter.push({
              id: this.nextId++,
              x: proj.x,
              y: proj.y,
              vx: Math.cos(ang) * dartSpeed,
              vy: Math.sin(ang) * dartSpeed,
              radius: 6.5,
              color: '#4ade80',
              damage: Math.max(8, Math.round(proj.damage * 0.85)),
              fromPlayer: false,
              life: 2.3,
              maxLife: 2.3,
            });
          }
          return false;
        }
        if (proj.spawnAcidOnExpire) {
          this.spawnHazard('acid_pool', proj.x, proj.y, 26, 3.4, Math.max(6, Math.round(proj.damage * 0.55)));
        }
        return false;
      }

      return true;
    });

    if (spawnedAfterFilter.length > 0) {
      this.projectiles.push(...spawnedAfterFilter);
    }
  }

  private triggerExplosion(x: number, y: number, damage: number) {
    const explosionRadius = 90;
    this.screenShake = Math.max(this.screenShake, 8);
    this.spawnShockwave(x, y, 106, '#f97316', 0.36, 7);
    this.screenFlash = { color: '#ef4444', alpha: 0.14 };

    this.enemies.forEach((enemy) => {
      const dist = Math.hypot(enemy.x - x, enemy.y - y);
      if (dist <= explosionRadius + enemy.radius) {
        this.applyDamageToEnemy(enemy, damage, '#f97316', 1.3);
        this.addCcChargeFromHit(0.02);
      }
    });

    if (this.phylactery && this.phylactery.hp > 0 && Math.hypot(this.phylactery.x - x, this.phylactery.y - y) <= explosionRadius + this.phylactery.radius) {
      this.damagePhylactery(damage);
    }
    const isPhase3Osteon = this.enemies.some((e) => e.type === 'final_boss_bone_sovereign' && e.hp <= e.maxHp * 0.25);
    this.tombstones.forEach((tomb) => {
      if (tomb.hp > 0 && Math.hypot(tomb.x - x, tomb.y - y) <= explosionRadius + tomb.radius) {
        this.triggerTombstoneHit(tomb, isPhase3Osteon);
      }
    });
    this.plaguePods.forEach((pod) => {
      if (pod.hp > 0 && Math.hypot(pod.x - x, pod.y - y) <= explosionRadius + pod.radius) {
        this.damagePlaguePod(pod, damage);
      }
    });
    if (this.currentRoom.pillars) {
      for (const p of this.currentRoom.pillars) {
        if (p.isBoneWall && p.hp !== undefined && Math.hypot(p.x - x, p.y - y) <= explosionRadius + Math.max(p.halfW, p.halfH)) {
          p.hp -= damage;
          p.hitFlash = 0.14;
        }
      }
    }

    for (let p = 0; p < 24; p++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 260,
        vy: (Math.random() - 0.5) * 260,
        color: Math.random() < 0.5 ? '#ef4444' : '#fbbf24',
        size: Math.random() * 6 + 3,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  private updateLoot(dt: number) {
    this.lootItems = this.lootItems.filter((item) => {
      const magnetRange = (item.type === 'key' ? 220 : 105) + this.magnetBonus;
      item.life -= dt;

      item.vx *= Math.pow(0.1, dt);
      item.vy *= Math.pow(0.1, dt);
      item.x += item.vx * dt;
      item.y += item.vy * dt;

      const dx = this.px - item.x;
      const dy = this.py - item.y;
      const dist = Math.hypot(dx, dy);

      if (dist < magnetRange) {
        const pullSpeed = 260 * (1 - dist / magnetRange);
        item.x += (dx / dist) * pullSpeed * dt;
        item.y += (dy / dist) * pullSpeed * dt;
      }

      if (dist < this.pRadius + 15) {
        this.collectLoot(item);
        return false;
      }

      return item.life > 0;
    });
  }

  private collectLoot(item: LootItem) {
    if (item.type === 'ammo' || item.type === 'super_ammo') {
      soundManager.playPickup('ammo');
      const maxCap = this.maxReserveBase + this.appliedUpgrades.ammoCapLevel * 25;
      this.reserveAmmo = Math.min(maxCap, this.reserveAmmo + item.value);
      this.callbacks.onAmmoChange(this.currentClip, this.reserveAmmo, this.weaponDef.clipSize);
      this.addFloatingText(this.px, this.py - 16, `+${item.value} BALAS`, '#38bdf8', 1.1);
      if (this.currentWeaponType !== 'sword' && this.currentClip === 0 && !this.isReloading && this.reserveAmmo > 0) {
        this.triggerReload();
      }
    } else if (item.type === 'coin') {
      soundManager.playPickup('coin');
      this.coinsCollectedInRun += item.value;
      this.callbacks.onCoinPickup?.(item.value);
      this.callbacks.onCoinsChange(this.coinsCollectedInRun);
      this.addFloatingText(this.px, this.py - 16, `+${item.value} ORO`, '#fbbf24', 1.0);
    } else if (item.type === 'heart') {
      soundManager.playPickup('heart');
      const healed = Math.min(this.stats.maxHp - this.stats.hp, item.value);
      this.stats.hp += healed;
      this.callbacks.onHpChange(this.stats.hp, this.stats.maxHp);
      this.addFloatingText(this.px, this.py - 16, `+${healed} HP`, '#ef4444', 1.1);
    } else if (item.type === 'potion') {
      this.potionsInRun += item.value;
      soundManager.playPickup('potion');
      this.callbacks.onPotionsChange?.(this.potionsInRun);
      this.addFloatingText(this.px - 55, this.py - 20, '+1 POCIÓN (-30% DAÑO)', '#34d399', 1.15);
    } else if (item.type === 'key') {
      this.keysCollected = Math.min(this.keysRequired, this.keysCollected + item.value);
      soundManager.playPickup('key');
      if (this.keysCollected >= this.keysRequired) {
        soundManager.playLevelClear();
        this.addFloatingText(this.px - 90, this.py - 28, '¡5/5 LLAVES! ¡VE A LA SALIDA!', '#22d3ee', 1.35);
      } else {
        this.addFloatingText(
          this.px - 55,
          this.py - 20,
          `¡LLAVE (${this.keysCollected}/${this.keysRequired})!`,
          '#fbbf24',
          1.25
        );
      }
      this.callbacks.onKeysChange?.(this.keysCollected, this.keysRequired);
    }
  }

  public takeDamage(amount: number) {
    if (this.invulnerableTimer > 0 || this.isDashing) return;

    const hasShield = this.damageReductionTimer > 0;
    const isSwordEquipped = this.currentWeaponType === 'sword';
    const isLauncherEquipped = this.currentWeaponType === 'launcher';
    const shieldMult = hasShield ? 0.7 : 1.0;
    const weaponMult = isSwordEquipped ? 0.9 : isLauncherEquipped ? 1.05 : 1.0;
    const finalDamage = Math.max(1, Math.round(amount * weaponMult * shieldMult));

    if (hasShield) {
      this.spawnShockwave(this.px, this.py, 42, '#34d399', 0.25, 4);
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        this.particles.push({
          x: this.px + Math.cos(a) * 16,
          y: this.py + Math.sin(a) * 16,
          vx: Math.cos(a) * 80,
          vy: Math.sin(a) * 80,
          color: '#6ee7b7',
          size: 3,
          life: 0.24,
          maxLife: 0.24,
        });
      }
    }

    this.stats.hp = Math.max(0, this.stats.hp - finalDamage);
    this.invulnerableTimer = 0.7;
    this.screenShake = 6;
    soundManager.playPlayerHurt();

    this.callbacks.onHpChange(this.stats.hp, this.stats.maxHp);
    const dmgLabel = hasShield
      ? isSwordEquipped
        ? `-${finalDamage} (-37%)`
        : `-${finalDamage} (-30%)`
      : isSwordEquipped
      ? `-${finalDamage} (-10%)`
      : isLauncherEquipped
      ? `-${finalDamage} (+5%)`
      : `-${finalDamage}`;
    const dmgColor = hasShield
      ? '#6ee7b7'
      : isSwordEquipped
      ? '#38bdf8'
      : isLauncherEquipped
      ? '#fb7185'
      : '#ef4444';
    this.addFloatingText(this.px, this.py - 18, dmgLabel, dmgColor, 1.2);

    if (this.stats.hp <= 0) {
      this.bleedTimer = 0;
      this.stop();
      this.callbacks.onGameOver(this.floorNumber, this.killsInRun, this.coinsCollectedInRun * 10 + this.killsInRun * 25);
    }
  }

  private applyBleedDamage(amount: number) {
    if (this.stats.hp <= 0) return;
    const hasShield = this.damageReductionTimer > 0;
    const shieldMult = hasShield ? 0.7 : 1.0;
    const finalDamage = Math.max(1, Math.round(amount * shieldMult));
    this.stats.hp = Math.max(0, this.stats.hp - finalDamage);
    this.callbacks.onHpChange(this.stats.hp, this.stats.maxHp);
    this.addFloatingText(this.px - 26, this.py - 22, `-${finalDamage} SANGRADO`, '#f43f5e', 0.92);

    if (this.stats.hp <= 0) {
      this.bleedTimer = 0;
      this.stop();
      this.callbacks.onGameOver(this.floorNumber, this.killsInRun, this.coinsCollectedInRun * 10 + this.killsInRun * 25);
    }
  }

  private checkRoomCompletion(dt: number) {
    if (this.bossPracticeTarget) return;
    if (!this.currentRoom.cleared && this.enemies.length === 0) {
      if (this.currentRoom.currentWave < this.currentRoom.wavesTotal) {
        // Next wave countdown
        this.waveTransitionTimer += dt;
        if (this.waveTransitionTimer >= 1.2) {
          this.waveTransitionTimer = 0;
          this.currentRoom.currentWave++;
          this.enemies = spawnWaveEnemies(
            this.currentRoom,
            this.currentRoom.currentWave,
            this.floorNumber,
            this.width,
            this.height,
            this.difficulty
          );
          this.screenShake = 5;
          soundManager.playEnemyDeath();
          this.addFloatingText(
            this.width / 2 - 80,
            this.height / 2 - 60,
            `¡OLEADA ${this.currentRoom.currentWave} ENTRANTE!`,
            '#ef4444',
            1.3
          );
        }
      } else {
        // ENTIRE ROOM CLEARED! Unlock all doors & activate the Save Pillar!
        this.currentRoom.cleared = true;
        if (
          this.currentRoom.type === 'combat' ||
          this.currentRoom.type === 'boss' ||
          this.currentRoom.type === 'miniboss' ||
          this.currentRoom.type === 'final_boss'
        ) {
          this.currentRoom.hasSaveShrine = true;
          this.currentRoom.shrineSaved = this.currentRoom.shrineSaved ?? false;
        }
        this.hazards = [];
        this.tombstones = [];
        this.plaguePods = [];
        this.phylactery = null;
        this.bleedTimer = 0;
        this.bleedTickTimer = 0;
        this.ossuarySlowTimer = 0;
        if (this.currentRoom.pillars) {
          this.currentRoom.pillars = this.currentRoom.pillars.filter((p) => !p.isBoneWall);
        }
        this.dashShockwaves = [];
        this.bossBombs = [];
        this.currentRoom.doors.forEach((d) => (d.isOpen = true));
        soundManager.playLevelClear();
        this.syncRoomMusic();

        if (this.currentRoom.type === 'final_boss') {
          this.addFloatingText(
            this.width / 2 - 150,
            this.height / 2 - 70,
            '¡PORTAL DE DESCENSO DESBLOQUEADO!',
            '#22d3ee',
            1.35
          );
        } else {
          this.addFloatingText(
            this.width / 2 - 120,
            this.height / 2 - 50,
            '¡SALA DESPEJADA! PUERTAS DESBLOQUEADAS',
            '#38bdf8',
            1.2
          );

          if (this.currentRoom.type === 'boss') {
            this.addFloatingText(
              this.width / 2 - 120,
              this.height / 2 + 50,
              '¡JEFE DERROTADO! RECOGE LA LLAVE',
              '#fbbf24',
              1.25
            );
          }
        }

        this.callbacks.onRoomChange(this.currentRoom, this.floor);
      }
    }
  }

  private updateParticles(dt: number) {
    this.particles = this.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });

    this.floatingTexts = this.floatingTexts.filter((f) => {
      f.y -= 26 * dt;
      f.life -= dt;
      return f.life > 0;
    });
  }

  private render() {
    this.ctx.save();
    this.ctx.imageSmoothingEnabled = false;

    if (this.screenShake > 0) {
      const sx = (Math.random() - 0.5) * this.screenShake;
      const sy = (Math.random() - 0.5) * this.screenShake;
      this.ctx.translate(sx, sy);
    }

    // Apply Smooth Camera Scroll for oversized arenas (like the double-sized Final Boss Sanctum)
    this.ctx.save();
    this.ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    // 1. Draw Dungeon Room with radial lighting, themed biomes, shopkeeper & boss rooms
    drawDungeonRoom(
      this.ctx,
      this.width,
      this.height,
      this.currentRoom.decorations,
      this.currentRoom.cleared,
      this.currentRoom.doors,
      this.currentRoom.type,
      this.floorNumber,
      this.currentRoom.bossVariant ?? 0
    );

    // Floor Hazards (Acid Pools, Arcane Sigils, Blood Spikes)
    this.hazards.forEach((h) => drawHazardZone(this.ctx, h));

    // Active Gravity Vortex CC Ultimate
    if (this.isVortexActive) {
      drawGravityVortex(this.ctx, this.vortexPos.x, this.vortexPos.y, 88, this.vortexTimer / 1.4);
    }

    // 2. Draw Flat Floor Exit Trapdoor (in 'exit' OR cleared 'final_boss') & Loot + Shockwaves beneath upright actors
    if (
      !this.bossPracticeTarget &&
      this.currentRoom.cleared &&
      (this.currentRoom.type === 'exit' || this.currentRoom.type === 'final_boss')
    ) {
      drawTrapdoor(this.ctx, this.width / 2, this.height / 2, this.keysCollected, this.keysRequired);
    }

    this.lootItems.forEach((item) => drawLoot(this.ctx, item));
    this.shockwaves.forEach((fx) => drawShockwave(this.ctx, fx));
    this.dashShockwaves.forEach((wave) => drawDashShockwave(this.ctx, wave));

    // Vexor's Tentacle Lash Corridors & Submerged Mire Breach Telegraphs
    this.enemies.forEach((enemy) => {
      if (enemy.tentacleLanes) {
        enemy.tentacleLanes.forEach((lane) => drawTentacleLash(this.ctx, lane));
      }
      if (enemy.type === 'final_boss_plague_leviathan') {
        if ((enemy.submergeTimer ?? 0) > 0) {
          drawSubmergeMireTelegraph(this.ctx, enemy.x, enemy.y, 0.5, false);
        } else if ((enemy.emergeTelegraphTimer ?? 0) > 0) {
          const prog = 1 - Math.min(1, (enemy.emergeTelegraphTimer ?? 0) / 0.52);
          drawSubmergeMireTelegraph(this.ctx, enemy.x, enemy.y, prog, true);
        }
      }
    });

    // 3. Y-Sorted 2.5D Painter's Algorithm (Chest, Save Shrine, Solid Pillars, Enemies & Player overlap naturally!)
    const slashProgress = this.isSlashing ? 1 - this.slashTimer / this.slashDuration : 0;
    const dashProgress = this.isDashing ? Math.max(0, Math.min(1, 1 - this.dashTimer / this.dashDuration)) : 0;
    const shootRecoil = Math.max(0, Math.min(1, this.shootFlashTimer / 0.12));
    const isMoving = !this.isDashing && (Math.abs(this.moveInput.x) > 0.05 || Math.abs(this.moveInput.y) > 0.05);

    const drawables: { sortY: number; draw: () => void }[] = [];

    if (this.currentRoom.cleared && (this.currentRoom.type === 'combat' || this.currentRoom.type === 'treasure')) {
      drawables.push({
        sortY: this.height / 2 + 12,
        draw: () => drawTreasureChest(this.ctx, this.width / 2, this.height / 2, !!this.currentRoom.chestOpened),
      });
    }

    if (
      this.currentRoom.cleared &&
      (this.currentRoom.type === 'combat' ||
        this.currentRoom.type === 'boss' ||
        this.currentRoom.type === 'miniboss' ||
        this.currentRoom.type === 'exit' ||
        this.currentRoom.type === 'final_boss') &&
      this.currentRoom.hasSaveShrine
    ) {
      const shrinePos = this.getSaveShrinePos();
      drawables.push({
        sortY: shrinePos.y + 14,
        draw: () => drawSaveShrine(this.ctx, shrinePos.x, shrinePos.y, !!this.currentRoom.shrineSaved),
      });
    }

    if (this.currentRoom.pillars) {
      const bv = this.currentRoom.bossVariant ?? 0;
      for (const pillar of this.currentRoom.pillars) {
        drawables.push({
          sortY: pillar.y + pillar.halfH,
          draw: () => drawSolidArenaPillar(this.ctx, pillar, bv),
        });
      }
    }

    for (const tomb of this.tombstones) {
      drawables.push({
        sortY: tomb.y + 12,
        draw: () => drawBoneTombstone(this.ctx, tomb),
      });
    }

    for (const pod of this.plaguePods) {
      drawables.push({
        sortY: pod.y + 10,
        draw: () => drawPlagueSporePod(this.ctx, pod),
      });
    }

    if (this.phylactery) {
      const phy = this.phylactery;
      const osteon = this.enemies.find((e) => e.type === 'final_boss_bone_sovereign' && e.hp > 0);
      drawables.push({
        sortY: phy.y + 14,
        draw: () => drawBonePhylactery(this.ctx, phy, osteon?.x, osteon?.y),
      });
    }

    for (const enemy of this.enemies) {
      drawables.push({
        sortY: enemy.y + enemy.radius * 0.45,
        draw: () => drawEnemy(this.ctx, enemy),
      });
    }

    drawables.push({
      sortY: this.py + 12,
      draw: () => {
        if (this.ossuarySlowTimer > 0) {
          this.ctx.save();
          pxEllipseOutline(this.ctx, this.px, this.py + 14, 18, 8, 2, 'rgba(56, 189, 248, 0.78)');
          this.ctx.restore();
        }
        if (this.bleedTimer > 0) {
          this.ctx.save();
          const pulse = 0.48 + 0.3 * Math.sin(Date.now() / 110);
          pxCircleOutline(this.ctx, this.px, this.py + 10, 21, 2, `rgba(244, 63, 94, ${pulse.toFixed(2)})`, 1, 8);
          this.ctx.restore();
        }
        drawPlayer(
          this.ctx,
          this.px,
          this.py,
          this.currentSkin,
          this.facing,
          this.walkCycle,
          this.isSlashing,
          slashProgress,
          this.aimAngle,
          this.isDashing,
          this.currentWeaponType,
          this.isReloading,
          this.heroName,
          dashProgress,
          shootRecoil,
          isMoving,
          this.dashDir,
          this.damageReductionTimer
        );
      },
    });

    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawables) {
      item.draw();
    }

    // 6. Draw Boss Volatile Bombs, Eye Laser Beams, Projectiles & Crescent Energy Waves
    this.enemies.forEach((enemy) => {
      if ((enemy.laserChargeTimer && enemy.laserChargeTimer > 0) || (enemy.laserActiveTimer && enemy.laserActiveTimer > 0)) {
        const ox = enemy.x;
        const oy = enemy.y - 10;
        const tx = enemy.laserEndX ?? ox;
        const ty = enemy.laserEndY ?? oy;

        this.ctx.save();
        const pixTick = Math.floor(Date.now() / 45);
        if (enemy.laserChargeTimer && enemy.laserChargeTimer > 0) {
          const chargeRatio = 1 - Math.min(1, enemy.laserChargeTimer / 0.85);
          pxLine(
            this.ctx,
            ox,
            oy,
            tx,
            ty,
            3,
            `rgba(244, 114, 182, ${(0.45 + chargeRatio * 0.45).toFixed(2)})`,
            chargeRatio > 0.6 ? 2 : 1,
            4,
            pixTick
          );
          pxCircleFill(this.ctx, ox, oy, 6 + chargeRatio * 8, 2, '#f0abfc');
          pxCircleFill(this.ctx, ox, oy, 3 + chargeRatio * 4, 2, '#ffffff');
        } else if (enemy.laserActiveTimer && enemy.laserActiveTimer > 0) {
          const pulse = Math.floor(Date.now() / 55) % 2 === 0 ? 1 : 0;
          // Crisp Multi-Layered Pixel-Art Astral Eye Laser Beam
          pxBeam(
            this.ctx,
            ox,
            oy,
            tx,
            ty,
            3,
            6 + pulse,
            3 + pulse,
            2,
            'rgba(192, 132, 252, 0.48)',
            '#f472b6',
            '#ffffff',
            pixTick
          );
          pxCircleFill(this.ctx, ox, oy, 14 + pulse * 3, 2, '#f472b6');
          pxCircleFill(this.ctx, ox, oy, 8 + pulse * 2, 2, '#ffffff');
          pxCircleFill(this.ctx, tx, ty, 16 + pulse * 3, 2, '#f472b6');
          pxCircleFill(this.ctx, tx, ty, 9 + pulse * 2, 2, '#ffffff');
        }
        this.ctx.restore();
      }

      if (enemy.type === 'final_boss_bone_sovereign' && enemy.isTelegraphing && enemy.chargeTarget) {
        const ang = Math.atan2(enemy.chargeTarget.y, enemy.chargeTarget.x);
        const rCone = 174;
        const pts: { x: number; y: number }[] = [{ x: enemy.x, y: enemy.y }];
        for (let s = 0; s <= 6; s++) {
          const a = ang - 0.45 + (0.9 * s) / 6;
          pts.push({ x: enemy.x + Math.cos(a) * rCone, y: enemy.y + Math.sin(a) * rCone });
        }
        this.ctx.save();
        pxPolygonFill(this.ctx, pts, 3, 'rgba(56, 189, 248, 0.16)');
        pxLine(this.ctx, enemy.x, enemy.y, pts[1].x, pts[1].y, 3, 'rgba(56, 189, 248, 0.78)', 1, 3);
        pxLine(this.ctx, enemy.x, enemy.y, pts[pts.length - 1].x, pts[pts.length - 1].y, 3, 'rgba(56, 189, 248, 0.78)', 1, 3);
        pxRingArc(this.ctx, enemy.x, enemy.y, rCone, ang - 0.45, ang + 0.45, 3, 'rgba(56, 189, 248, 0.85)', 1, 2);
        this.ctx.restore();
      }
    });

    this.bossBombs.forEach((bomb) => {
      drawBossBomb(this.ctx, bomb);
    });
    this.projectiles.forEach((proj) => {
      drawProjectile(this.ctx, proj);
    });

    // 7. Draw Particles (snapped to pixel grid)
    this.particles.forEach((p) => {
      this.ctx.save();
      this.ctx.fillStyle = p.color;
      this.ctx.globalAlpha = p.life / p.maxLife;
      const sz = Math.max(2, Math.round(p.size));
      this.ctx.fillRect(Math.round(p.x), Math.round(p.y), sz, sz);
      this.ctx.restore();
    });

    // 8. Draw Floating Numbers
    this.floatingTexts.forEach((f) => {
      this.ctx.save();
      this.ctx.font = `${Math.floor(12 * (f.scale || 1))}px 'Press Start 2P', monospace`;
      this.ctx.fillStyle = f.color;
      this.ctx.shadowColor = '#000000';
      this.ctx.shadowBlur = 4;
      this.ctx.globalAlpha = f.life / f.maxLife;
      this.ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
      this.ctx.restore();
    });

    // End World-Space Camera Transform
    this.ctx.restore();

    // 8.5 Imposing Dark Vignette in Final Boss Sanctum + Light Red Border Vignette at <= 25% HP
    const activeBoss = this.getBossEnemy();
    const playerLowHp = this.stats.hp > 0 && this.stats.hp <= this.stats.maxHp * 0.25;
    const bossLowHp = Boolean(activeBoss && activeBoss.hp > 0 && activeBoss.hp <= activeBoss.maxHp * 0.25);

    if (this.currentRoom.type === 'final_boss' && !this.currentRoom.cleared) {
      const isPhase2 = Boolean(activeBoss && activeBoss.hp <= activeBoss.maxHp * 0.5);
      const pulse = isPhase2 ? 0.14 + Math.sin(Date.now() / 160) * 0.08 : 0.08;
      const vig = this.ctx.createRadialGradient(
        this.viewWidth / 2,
        this.viewHeight / 2,
        this.viewHeight * 0.28,
        this.viewWidth / 2,
        this.viewHeight / 2,
        this.viewWidth * 0.72
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.7, `rgba(10, 5, 14, ${0.34 + pulse * 0.5})`);
      vig.addColorStop(1, isPhase2 ? `rgba(127, 29, 29, ${0.58 + pulse})` : 'rgba(5, 3, 10, 0.72)');
      this.ctx.fillStyle = vig;
      this.ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    if (playerLowHp || bossLowHp) {
      const heartbeat = 0.5 + 0.5 * Math.sin(Date.now() / (playerLowHp ? 150 : 210));
      const edgeAlpha = playerLowHp ? 0.22 + heartbeat * 0.14 : 0.16 + heartbeat * 0.11;
      const redVig = this.ctx.createRadialGradient(
        this.viewWidth / 2,
        this.viewHeight / 2,
        this.viewHeight * 0.36,
        this.viewWidth / 2,
        this.viewHeight / 2,
        this.viewWidth * 0.68
      );
      redVig.addColorStop(0, 'rgba(220, 38, 38, 0)');
      redVig.addColorStop(0.68, `rgba(185, 28, 28, ${(edgeAlpha * 0.35).toFixed(3)})`);
      redVig.addColorStop(1, `rgba(220, 38, 38, ${edgeAlpha.toFixed(3)})`);
      this.ctx.fillStyle = redVig;
      this.ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
    }

    // 9. Draw Screen Flash Overlay for Big Attacks
    if (this.screenFlash && this.screenFlash.alpha > 0) {
      this.ctx.save();
      this.ctx.fillStyle = this.screenFlash.color;
      this.ctx.globalAlpha = this.screenFlash.alpha;
      this.ctx.fillRect(-16, -16, this.viewWidth + 32, this.viewHeight + 32);
      this.ctx.restore();
    }

    this.ctx.restore();
  }
}
