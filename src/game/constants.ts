import { CharacterSkin, DifficultyMode, LevelPerk, WeaponDef, WeaponType } from '../types/game';

export interface DifficultyConfig {
  id: DifficultyMode;
  label: string;
  subtitle: string;
  summary: string;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  enemyProjSpeedMult: number;
  playerMaxHpBonus: number;
  coinMult: number;
  dropBonus: number;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyMode, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Fácil',
    subtitle: 'Explorador',
    summary: '-28% vida y -35% daño enemigo · +25 HP · Más botín',
    enemyHpMult: 0.72,
    enemyDamageMult: 0.65,
    enemySpeedMult: 0.86,
    enemyProjSpeedMult: 0.85,
    playerMaxHpBonus: 25,
    coinMult: 0.85,
    dropBonus: 1.25,
  },
  normal: {
    id: 'normal',
    label: 'Medio',
    subtitle: 'Aventurero',
    summary: 'Equilibrio clásico del laberinto abisal',
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    enemyProjSpeedMult: 1.0,
    playerMaxHpBonus: 0,
    coinMult: 1.0,
    dropBonus: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Difícil',
    subtitle: 'Pesadilla',
    summary: '+40% vida y daño enemigo · Proyectiles veloces · +50% oro',
    enemyHpMult: 1.4,
    enemyDamageMult: 1.4,
    enemySpeedMult: 1.14,
    enemyProjSpeedMult: 1.18,
    playerMaxHpBonus: 0,
    coinMult: 1.5,
    dropBonus: 0.88,
  },
};

export const WEAPON_DEFS: Record<WeaponType, WeaponDef> = {
  sword: {
    id: 'sword',
    name: 'Espada de Almas',
    description: 'Arma cuerpo a cuerpo de alcance versátil. Da tajos potentes, bloquea proyectiles y otorga 10% de resistencia al daño.',
    icon: 'Sword',
    damage: 25,
    fireRate: 2.2,
    clipSize: 0,
    maxReserve: 0,
    reloadTime: 0,
    spread: 0,
    bulletSpeed: 240,
    bulletColor: '#38bdf8',
    bulletRadius: 6,
    pellets: 1,
    isMelee: true,
  },
  revolver: {
    id: 'revolver',
    name: 'Cañón de Mano',
    description: 'Arma precisa de doce disparos con proyectil pesado de gran calibre y recarga ágil.',
    icon: 'Crosshair',
    damage: 32,
    fireRate: 4.0,
    clipSize: 12,
    maxReserve: 36,
    reloadTime: 0.95,
    spread: 0.035,
    bulletSpeed: 740,
    bulletColor: '#38bdf8',
    bulletRadius: 7.0,
    pellets: 1,
  },
  shotgun: {
    id: 'shotgun',
    name: 'Trabuco de Hueso',
    description: 'Dispersa 5 metrallas de alcance medio. Devastador a corta y media distancia.',
    icon: 'Flame',
    damage: 18, // per pellet (x5 = 90)
    fireRate: 1.5,
    clipSize: 8,
    maxReserve: 32,
    reloadTime: 1.4,
    spread: 0.28,
    bulletSpeed: 580,
    bulletLife: 0.42,
    bulletColor: '#fb923c',
    bulletRadius: 3.5,
    pellets: 5,
  },
  plasma: {
    id: 'plasma',
    name: 'Vara Arcana del Vacío',
    description: 'Disparos veloces de energía arcana que perforan enemigos.',
    icon: 'Sparkles',
    damage: 16,
    fireRate: 6.5,
    clipSize: 16,
    maxReserve: 64,
    reloadTime: 1.1,
    spread: 0.08,
    bulletSpeed: 780,
    bulletColor: '#c084fc',
    bulletRadius: 4.5,
    pellets: 1,
    piercing: true,
  },
  launcher: {
    id: 'launcher',
    name: 'Lanzabombas de Sangre',
    description: 'Lanza proyectiles explosivos con amplia área de detonación. Aumenta en 5% el daño recibido mientras está equipado.',
    icon: 'Bomb',
    damage: 38,
    fireRate: 0.85,
    clipSize: 6,
    maxReserve: 18,
    reloadTime: 1.75,
    spread: 0.03,
    bulletSpeed: 520,
    bulletColor: '#ef4444',
    bulletRadius: 6,
    pellets: 1,
    explosive: true,
  },
};

export const CHARACTER_SKINS: CharacterSkin[] = [
  {
    id: 'novice',
    name: 'Novato Maldito',
    description: 'Portador de la espada oxidada. El comienzo de la pesadilla.',
    unlockFloor: 1,
    price: 0,
    colors: {
      body: '#334155',
      cloak: '#1e293b',
      trim: '#94a3b8',
      eyes: '#38bdf8',
    },
    swordName: 'Espada de Acero Oxidado',
    swordColor: '#94a3b8',
  },
  {
    id: 'crimson_knight',
    name: 'Caballero Carmesí',
    description: 'Armadura empapada en sangre de monstruos abisales. +10% daño.',
    unlockFloor: 2,
    price: 150,
    colors: {
      body: '#7f1d1d',
      cloak: '#991b1b',
      trim: '#fca5a5',
      eyes: '#f87171',
      aura: 'rgba(239, 68, 68, 0.4)',
    },
    swordName: 'Mandoble Sangriento',
    swordColor: '#ef4444',
  },
  {
    id: 'shadow_stalker',
    name: 'Espectro del Abismo',
    description: 'Envoltorio de sombras que desconcierta a los enemigos. +10% velocidad.',
    unlockFloor: 3,
    price: 350,
    colors: {
      body: '#3b0764',
      cloak: '#581c87',
      trim: '#c084fc',
      eyes: '#e879f9',
      aura: 'rgba(192, 132, 252, 0.45)',
    },
    swordName: 'Filo del Vacío',
    swordColor: '#c084fc',
  },
  {
    id: 'celestial_slayer',
    name: 'Paladín Celestial',
    description: 'Guerrero bañado en luz dorada purificadora. +15% probabilidad de crítico.',
    unlockFloor: 4,
    price: 600,
    colors: {
      body: '#78350f',
      cloak: '#b45309',
      trim: '#fde047',
      eyes: '#fef08a',
      aura: 'rgba(250, 204, 21, 0.5)',
    },
    swordName: 'Excalibur Divina',
    swordColor: '#fde047',
  },
  {
    id: 'crypt_god',
    name: 'Dios de la Cripta',
    description: 'Evolución final. La encarnación del juicio eterno en la mazmorra.',
    unlockFloor: 5,
    price: 1000,
    colors: {
      body: '#0f172a',
      cloak: '#0284c7',
      trim: '#38bdf8',
      eyes: '#22d3ee',
      aura: 'rgba(34, 211, 238, 0.6)',
    },
    swordName: 'Guadaña de la Muerte',
    swordColor: '#22d3ee',
  },
  {
    id: 'academy_ace',
    name: 'Maestro de Academia',
    description: 'Chaqueta universitaria azul marino, cuello rayado y camiseta turquesa. Estilo urbano único.',
    unlockFloor: 99,
    price: 1000,
    colors: {
      body: '#14b8a6',
      cloak: '#14213d',
      trim: '#fde047',
      eyes: '#1c1917',
      aura: 'rgba(20, 184, 166, 0.5)',
    },
    swordName: 'Filo Turquesa',
    swordColor: '#2dd4bf',
  },
];

export const LEVEL_PERKS: LevelPerk[] = [
  {
    id: 'blade_master',
    name: 'Filo Vorpal',
    description: '+35% Daño de espada cuerpo a cuerpo y +20% alcance de tajo.',
    icon: 'Sword',
    rarity: 'rare',
    apply: (stats) => ({
      stats: {
        ...stats,
        meleeDamage: Math.round(stats.meleeDamage * 1.35),
        meleeRange: Math.round(stats.meleeRange * 1.2),
      },
    }),
  },
  {
    id: 'vampiric_ammo',
    name: 'Botín Sangriento',
    description: 'Los enemigos sueltan +50% más paquetes de munición y monedas.',
    icon: 'Package',
    rarity: 'common',
    apply: (stats) => ({
      stats: {
        ...stats,
        ammoDropBonus: stats.ammoDropBonus + 0.5,
      },
    }),
  },
  {
    id: 'extended_mag',
    name: 'Cargador Extendido',
    description: '+50% capacidad del cargador de armas y +20 munición de reserva.',
    icon: 'Layers',
    rarity: 'common',
    apply: (stats) => ({
      stats,
      bonusClip: 4,
      bonusReserve: 20,
    }),
  },
  {
    id: 'quick_reload',
    name: 'Recarga Relámpago',
    description: 'Reduce el tiempo de recarga de armas de fuego en un 35%.',
    icon: 'Zap',
    rarity: 'rare',
    apply: (stats) => ({
      stats: {
        ...stats,
        reloadSpeedMultiplier: stats.reloadSpeedMultiplier * 0.65,
      },
    }),
  },
  {
    id: 'bullet_hell_master',
    name: 'Bloqueo de Balas',
    description: 'Tu espada bloquea proyectiles enemigos con mayor alcance y velocidad de tajo.',
    icon: 'ShieldAlert',
    rarity: 'legendary',
    apply: (stats) => ({
      stats: {
        ...stats,
        meleeRange: Math.round(stats.meleeRange * 1.15),
        meleeCooldown: Math.max(0.2, stats.meleeCooldown * 0.85),
      },
    }),
  },
  {
    id: 'titan_heart',
    name: 'Corazón de Titán',
    description: '+40 de Vida Máxima y cura 30 HP inmediatamente.',
    icon: 'Heart',
    rarity: 'rare',
    apply: (stats) => ({
      stats: {
        ...stats,
        maxHp: stats.maxHp + 40,
        hp: Math.min(stats.maxHp + 40, stats.hp + 30),
      },
    }),
  },
  {
    id: 'berserk_speed',
    name: 'Paso Espectral',
    description: '+25% de velocidad de movimiento del personaje.',
    icon: 'Wind',
    rarity: 'common',
    apply: (stats) => ({
      stats: {
        ...stats,
        speed: Math.round(stats.speed * 1.25),
      },
    }),
  },
  {
    id: 'death_critical',
    name: 'Ojo de la Muerte',
    description: '+20% de probabilidad de golpe crítico (x2.5 de daño).',
    icon: 'Target',
    rarity: 'legendary',
    apply: (stats) => ({
      stats: {
        ...stats,
        critChance: Math.min(0.75, stats.critChance + 0.2),
        damageMultiplier: stats.damageMultiplier * 1.15,
      },
    }),
  },
];
