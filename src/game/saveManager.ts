import { DifficultyMode, SaveData, WeaponType } from '../types/game';

const SAVE_KEY_PREFIX = 'abyssal_crypt_save_v1';

export const DEFAULT_SAVE_DATA: SaveData = {
  heroName: 'Aventurero',
  difficulty: 'normal',
  coins: 50, // Starting purse
  highestFloor: 1,
  totalKills: 0,
  unlockedSkins: ['novice'],
  activeSkinId: 'novice',
  activeWeaponId: 'sword',
  unlockedWeapons: ['sword', 'revolver', 'shotgun'],
  upgrades: {
    maxHpLevel: 0,
    speedLevel: 0,
    meleeDamageLevel: 0,
    meleeRangeLevel: 0,
    gunDamageLevel: 0,
    reloadSpeedLevel: 0,
    ammoCapLevel: 0,
    magnetRangeLevel: 0,
  },
  soundEnabled: true,
  autoAttackEnabled: false,
  redeemedCodes: [],
};

export class SaveManager {
  private static activeUid: string | null = null;
  private static cloudHook: ((data: SaveData) => void) | null = null;

  private static getKey(): string {
    return this.activeUid ? `${SAVE_KEY_PREFIX}_${this.activeUid}` : SAVE_KEY_PREFIX;
  }

  public static setUserScope(uid: string | null, cloudHook?: ((data: SaveData) => void) | null) {
    this.activeUid = uid;
    this.cloudHook = cloudHook ?? null;
  }

  public static load(): SaveData {
    try {
      const raw = localStorage.getItem(this.getKey()) ?? (this.activeUid ? localStorage.getItem(SAVE_KEY_PREFIX) : null);
      if (!raw) return { ...DEFAULT_SAVE_DATA };
      const parsed = JSON.parse(raw);
      const unlocked = Array.isArray(parsed.unlockedWeapons) ? [...parsed.unlockedWeapons] : ['sword', 'revolver', 'shotgun'];
      if (!unlocked.includes('sword')) {
        unlocked.unshift('sword');
      }
      const difficulty: DifficultyMode =
        parsed.difficulty === 'easy' || parsed.difficulty === 'hard' || parsed.difficulty === 'normal'
          ? parsed.difficulty
          : 'normal';
      return {
        ...DEFAULT_SAVE_DATA,
        ...parsed,
        difficulty,
        unlockedWeapons: unlocked,
        autoAttackEnabled: parsed.autoAttackEnabled ?? false,
        redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
        upgrades: {
          ...DEFAULT_SAVE_DATA.upgrades,
          ...(parsed.upgrades || {}),
        },
      };
    } catch {
      return { ...DEFAULT_SAVE_DATA };
    }
  }

  public static save(data: SaveData, skipCloudSync: boolean = false) {
    try {
      localStorage.setItem(this.getKey(), JSON.stringify(data));
      if (!skipCloudSync && this.cloudHook) {
        this.cloudHook(data);
      }
    } catch (e) {
      console.warn('Could not save game to localStorage', e);
    }
  }

  public static addCoins(amount: number): SaveData {
    const data = this.load();
    data.coins += amount;
    this.save(data);
    return data;
  }

  public static updateHighestFloor(floor: number): SaveData {
    const data = this.load();
    if (floor > data.highestFloor) {
      data.highestFloor = floor;
      this.save(data);
    }
    return data;
  }

  public static unlockWeapon(weapon: WeaponType): SaveData {
    const data = this.load();
    if (!data.unlockedWeapons.includes(weapon)) {
      data.unlockedWeapons.push(weapon);
      this.save(data);
    }
    return data;
  }

  public static saveActiveRun(run: import('../types/game').ActiveRunState): SaveData {
    const data = this.load();
    data.savedRun = run;
    this.save(data);
    return data;
  }

  public static clearSavedRun(): SaveData {
    const data = this.load();
    data.savedRun = null;
    this.save(data);
    return data;
  }

  public static resetForNewGame(): SaveData {
    const data = this.load();
    const freshData: SaveData = {
      ...DEFAULT_SAVE_DATA,
      heroName: data.heroName || DEFAULT_SAVE_DATA.heroName,
      difficulty: data.difficulty || DEFAULT_SAVE_DATA.difficulty,
      soundEnabled: data.soundEnabled ?? DEFAULT_SAVE_DATA.soundEnabled,
      autoAttackEnabled: data.autoAttackEnabled ?? DEFAULT_SAVE_DATA.autoAttackEnabled,
      controlPositions: data.controlPositions,
      highestFloor: data.highestFloor || 1,
      totalKills: data.totalKills || 0,
      coins: typeof data.coins === 'number' ? data.coins : DEFAULT_SAVE_DATA.coins,
      unlockedSkins: [...DEFAULT_SAVE_DATA.unlockedSkins],
      activeSkinId: DEFAULT_SAVE_DATA.activeSkinId,
      activeWeaponId: DEFAULT_SAVE_DATA.activeWeaponId,
      unlockedWeapons: [...DEFAULT_SAVE_DATA.unlockedWeapons],
      upgrades: { ...DEFAULT_SAVE_DATA.upgrades },
      redeemedCodes: Array.isArray(data.redeemedCodes) ? [...data.redeemedCodes] : [],
      savedRun: null,
    };
    this.save(freshData);
    return freshData;
  }

  public static saveControlPositions(positions: import('../types/game').ControlPositions): SaveData {
    const data = this.load();
    data.controlPositions = positions;
    this.save(data);
    return data;
  }
}
