import { User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ActiveRunState, ControlPoint, ControlPositions, DifficultyMode, SaveData, WeaponType } from '../types/game';
import { DEFAULT_SAVE_DATA } from './saveManager';

const VALID_WEAPONS: WeaponType[] = ['sword', 'revolver', 'shotgun', 'plasma', 'launcher'];
const VALID_DIFFICULTIES: DifficultyMode[] = ['easy', 'normal', 'hard'];

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.floor(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

function sanitizeControlPositions(pos: ControlPositions | undefined | null): ControlPositions | null {
  if (!pos || typeof pos !== 'object') return null;
  const cleanPoint = (p?: ControlPoint): ControlPoint | undefined => {
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number' || !Number.isFinite(p.x) || !Number.isFinite(p.y)) {
      return undefined;
    }
    const cleaned: ControlPoint = {
      x: Math.round(p.x * 100) / 100,
      y: Math.round(p.y * 100) / 100,
    };
    if (typeof p.scale === 'number' && Number.isFinite(p.scale)) {
      cleaned.scale = Math.round(Math.max(0.6, Math.min(1.45, p.scale)) * 100) / 100;
    }
    if (typeof p.opacity === 'number' && Number.isFinite(p.opacity)) {
      cleaned.opacity = Math.round(Math.max(0.15, Math.min(1.0, p.opacity)) * 100) / 100;
    }
    return cleaned;
  };

  const result: Partial<ControlPositions> = {};
  const keys = [
    'moveJoy',
    'aimJoy',
    'shootBtn',
    'slashBtn',
    'dashBtn',
    'ccBtn',
    'reloadBtn',
    'switchBtn',
  ] as const;
  for (const k of keys) {
    const cleaned = cleanPoint(pos[k]);
    if (cleaned) {
      result[k] = cleaned;
    }
  }
  if (typeof pos.scale === 'number' && Number.isFinite(pos.scale)) {
    result.scale = Math.round(Math.max(0.6, Math.min(1.5, pos.scale)) * 100) / 100;
  }
  if (typeof pos.opacity === 'number' && Number.isFinite(pos.opacity)) {
    result.opacity = Math.round(Math.max(0.15, Math.min(1.0, pos.opacity)) * 100) / 100;
  }
  return Object.keys(result).length > 0 ? (result as ControlPositions) : null;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      if (typeof v === 'number' && !Number.isFinite(v)) {
        out[k] = 0;
      } else {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  if (typeof value === 'number' && !Number.isFinite(value)) {
    return 0 as unknown as T;
  }
  return value;
}

function sanitizeSavePayload(uid: string, raw: SaveData) {
  const unlockedSkins = Array.isArray(raw.unlockedSkins)
    ? raw.unlockedSkins.filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 64).slice(0, 10)
    : ['novice'];
  if (unlockedSkins.length === 0) unlockedSkins.push('novice');

  const unlockedWeapons = Array.isArray(raw.unlockedWeapons)
    ? raw.unlockedWeapons.filter((w): w is WeaponType => VALID_WEAPONS.includes(w)).slice(0, 10)
    : ['sword', 'revolver', 'shotgun'];
  if (!unlockedWeapons.includes('sword')) unlockedWeapons.unshift('sword');

  const activeWeaponId: WeaponType = VALID_WEAPONS.includes(raw.activeWeaponId)
    ? raw.activeWeaponId
    : 'sword';

  const activeSkinId =
    typeof raw.activeSkinId === 'string' && raw.activeSkinId.length > 0 && raw.activeSkinId.length <= 64
      ? raw.activeSkinId
      : 'novice';

  const up = raw.upgrades || DEFAULT_SAVE_DATA.upgrades;
  const heroName =
    typeof raw.heroName === 'string' && raw.heroName.trim().length > 0
      ? raw.heroName.trim().slice(0, 24)
      : DEFAULT_SAVE_DATA.heroName || 'Aventurero';

  const difficulty: DifficultyMode = VALID_DIFFICULTIES.includes(raw.difficulty as DifficultyMode)
    ? (raw.difficulty as DifficultyMode)
    : 'normal';

    const redeemedCodes = Array.isArray(raw.redeemedCodes)
      ? raw.redeemedCodes
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0 && c.trim().length <= 32)
          .map((c) => c.trim())
          .slice(0, 20)
      : [];

  return {
    uid,
    heroName,
    difficulty,
    coins: clampInt(raw.coins, 0, 10000000, DEFAULT_SAVE_DATA.coins),
    highestFloor: clampInt(raw.highestFloor, 1, 1000, 1),
    totalKills: clampInt(raw.totalKills, 0, 10000000, 0),
    unlockedSkins,
    activeSkinId,
    activeWeaponId,
    unlockedWeapons: unlockedWeapons.slice(0, 10),
    upgrades: {
      maxHpLevel: clampInt(up.maxHpLevel, 0, 50, 0),
      speedLevel: clampInt(up.speedLevel, 0, 50, 0),
      meleeDamageLevel: clampInt(up.meleeDamageLevel, 0, 50, 0),
      meleeRangeLevel: clampInt(up.meleeRangeLevel, 0, 50, 0),
      gunDamageLevel: clampInt(up.gunDamageLevel, 0, 50, 0),
      reloadSpeedLevel: clampInt(up.reloadSpeedLevel, 0, 50, 0),
      ammoCapLevel: clampInt(up.ammoCapLevel, 0, 50, 0),
      magnetRangeLevel: clampInt(up.magnetRangeLevel, 0, 50, 0),
    },
    soundEnabled: Boolean(raw.soundEnabled ?? true),
    autoAttackEnabled: Boolean(raw.autoAttackEnabled ?? false),
    controlPositions: sanitizeControlPositions(raw.controlPositions),
    savedRun: sanitizeRunSnapshot(raw.savedRun, difficulty, true),
    redeemedCodes,
  };
}

function sanitizeRunSnapshot(
  rawRun: Partial<ActiveRunState> | null | undefined,
  fallbackDifficulty: DifficultyMode,
  includeShrineCheckpoint: boolean
): ActiveRunState | null {
  if (!rawRun) return null;
  return stripUndefinedDeep({
    floorNumber: clampInt(rawRun.floorNumber, 1, 1000, 1),
    hp: clampInt(rawRun.hp, 1, 50000, 100),
    maxHp: clampInt(rawRun.maxHp, 1, 50000, 100),
    currentClip: clampInt(rawRun.currentClip, 0, 100, 0),
    reserveAmmo:
      typeof rawRun.reserveAmmo === 'number' && rawRun.reserveAmmo >= 900
        ? 36
        : clampInt(rawRun.reserveAmmo, 0, 260, 36),
    ...(rawRun.weaponClips
      ? {
          weaponClips: {
            sword: 0,
            revolver: clampInt(rawRun.weaponClips.revolver, 0, 20, 12),
            shotgun: clampInt(rawRun.weaponClips.shotgun, 0, 20, 8),
            plasma: clampInt(rawRun.weaponClips.plasma, 0, 40, 16),
            launcher: clampInt(rawRun.weaponClips.launcher, 0, 20, 6),
          },
        }
      : {}),
    coinsRun: clampInt(rawRun.coinsRun, 0, 10000000, 0),
    keysCollected: clampInt(rawRun.keysCollected ?? 0, 0, 5, 0),
    potions: clampInt(rawRun.potions ?? 0, 0, 999, 0),
    damageReductionTimer:
      typeof rawRun.damageReductionTimer === 'number' && Number.isFinite(rawRun.damageReductionTimer)
        ? Math.max(0, Math.min(60, Math.round(rawRun.damageReductionTimer * 10) / 10))
        : 0,
    ccCharge:
      typeof rawRun.ccCharge === 'number' && Number.isFinite(rawRun.ccCharge)
        ? Math.max(0, Math.min(1, Math.round(rawRun.ccCharge * 100) / 100))
        : 0,
    activeWeaponId: VALID_WEAPONS.includes(rawRun.activeWeaponId as WeaponType)
      ? (rawRun.activeWeaponId as WeaponType)
      : 'sword',
    difficulty: VALID_DIFFICULTIES.includes(rawRun.difficulty as DifficultyMode)
      ? (rawRun.difficulty as DifficultyMode)
      : fallbackDifficulty,
    px: typeof rawRun.px === 'number' && Number.isFinite(rawRun.px) ? Math.round(rawRun.px * 10) / 10 : 440,
    py: typeof rawRun.py === 'number' && Number.isFinite(rawRun.py) ? Math.round(rawRun.py * 10) / 10 : 280,
    facing: (rawRun.facing === 'left' ? 'left' : 'right') as 'left' | 'right',
    aimAngle:
      typeof rawRun.aimAngle === 'number' && Number.isFinite(rawRun.aimAngle)
        ? Math.round(rawRun.aimAngle * 1000) / 1000
        : 0,
    killsInRun: clampInt(rawRun.killsInRun ?? 0, 0, 10000000, 0),
    waveTransitionTimer:
      typeof rawRun.waveTransitionTimer === 'number' && Number.isFinite(rawRun.waveTransitionTimer)
        ? Math.max(0, Math.min(10, Math.round(rawRun.waveTransitionTimer * 100) / 100))
        : 0,
    ...(rawRun.floorLayout
      ? {
          floorLayout: {
            floorNumber: clampInt(rawRun.floorLayout.floorNumber, 1, 1000, 1),
            currentRoomIndex: clampInt(rawRun.floorLayout.currentRoomIndex, 0, 100, 0),
            rooms: Array.isArray(rawRun.floorLayout.rooms) ? rawRun.floorLayout.rooms.slice(0, 40) : [],
          },
        }
      : {}),
    ...(Array.isArray(rawRun.enemies) ? { enemies: rawRun.enemies.slice(0, 60) } : {}),
    ...(Array.isArray(rawRun.lootItems) ? { lootItems: rawRun.lootItems.slice(0, 120) } : {}),
    ...(Array.isArray(rawRun.hazards) ? { hazards: rawRun.hazards.slice(0, 40) } : {}),
    ...(Array.isArray(rawRun.projectiles) ? { projectiles: rawRun.projectiles.slice(0, 120) } : {}),
    ...(Array.isArray(rawRun.dashShockwaves) ? { dashShockwaves: rawRun.dashShockwaves.slice(0, 20) } : {}),
    ...(Array.isArray(rawRun.bossBombs) ? { bossBombs: rawRun.bossBombs.slice(0, 30) } : {}),
    ...(rawRun.appliedUpgrades ? { appliedUpgrades: { ...rawRun.appliedUpgrades } } : {}),
    ...(rawRun.stats ? { stats: { ...rawRun.stats } } : {}),
    ...(includeShrineCheckpoint && rawRun.shrineCheckpoint
      ? { shrineCheckpoint: sanitizeRunSnapshot(rawRun.shrineCheckpoint, fallbackDifficulty, false) }
      : {}),
    timestamp: typeof rawRun.timestamp === 'number' ? Math.floor(rawRun.timestamp) : Date.now(),
  });
}

export async function syncUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}/private/profile`;
  const profileRef = doc(db, 'users', user.uid, 'private', 'profile');

  const safeEmail = (user.email || 'usuario@gmail.com').slice(0, 254);
  const safeName = (user.displayName || safeEmail.split('@')[0] || 'Explorador').slice(0, 120);
  const safePhoto = user.photoURL ? user.photoURL.slice(0, 512) : null;

  let exists = false;
  try {
    const snap = await getDoc(profileRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(profileRef, {
        uid: user.uid,
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    try {
      await updateDoc(profileRef, {
        email: safeEmail,
        displayName: safeName,
        photoURL: safePhoto,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export async function loadCloudSave(uid: string, localFallback: SaveData): Promise<SaveData> {
  const path = `users/${uid}/saves/main`;
  const saveRef = doc(db, 'users', uid, 'saves', 'main');

  let snapData: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(saveRef);
    if (snap.exists()) {
      snapData = snap.data();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snapData) {
    const sanitized = sanitizeSavePayload(uid, localFallback);
    try {
      await setDoc(saveRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return {
      ...DEFAULT_SAVE_DATA,
      ...localFallback,
      controlPositions: sanitized.controlPositions ?? undefined,
      savedRun: sanitized.savedRun,
    };
  }

  const unlocked = Array.isArray(snapData.unlockedWeapons)
    ? (snapData.unlockedWeapons as WeaponType[])
    : [...DEFAULT_SAVE_DATA.unlockedWeapons];
  if (!unlocked.includes('sword')) {
    unlocked.unshift('sword');
  }

  return {
    ...DEFAULT_SAVE_DATA,
    heroName: typeof snapData.heroName === 'string' && snapData.heroName.trim().length > 0 ? snapData.heroName.trim().slice(0, 24) : DEFAULT_SAVE_DATA.heroName,
    difficulty: VALID_DIFFICULTIES.includes(snapData.difficulty as DifficultyMode)
      ? (snapData.difficulty as DifficultyMode)
      : DEFAULT_SAVE_DATA.difficulty,
    coins: typeof snapData.coins === 'number' ? snapData.coins : DEFAULT_SAVE_DATA.coins,
    highestFloor: typeof snapData.highestFloor === 'number' ? snapData.highestFloor : DEFAULT_SAVE_DATA.highestFloor,
    totalKills: typeof snapData.totalKills === 'number' ? snapData.totalKills : DEFAULT_SAVE_DATA.totalKills,
    unlockedSkins: Array.isArray(snapData.unlockedSkins)
      ? (snapData.unlockedSkins as string[])
      : [...DEFAULT_SAVE_DATA.unlockedSkins],
    activeSkinId: typeof snapData.activeSkinId === 'string' ? snapData.activeSkinId : DEFAULT_SAVE_DATA.activeSkinId,
    activeWeaponId: VALID_WEAPONS.includes(snapData.activeWeaponId as WeaponType)
      ? (snapData.activeWeaponId as WeaponType)
      : DEFAULT_SAVE_DATA.activeWeaponId,
    unlockedWeapons: unlocked,
    upgrades: {
      ...DEFAULT_SAVE_DATA.upgrades,
      ...((snapData.upgrades as SaveData['upgrades']) || {}),
    },
    soundEnabled: typeof snapData.soundEnabled === 'boolean' ? snapData.soundEnabled : DEFAULT_SAVE_DATA.soundEnabled,
    autoAttackEnabled:
      typeof snapData.autoAttackEnabled === 'boolean'
        ? snapData.autoAttackEnabled
        : DEFAULT_SAVE_DATA.autoAttackEnabled,
    controlPositions: (snapData.controlPositions as ControlPositions | null) ?? undefined,
    savedRun: (snapData.savedRun as SaveData['savedRun']) ?? null,
    redeemedCodes: Array.isArray(snapData.redeemedCodes)
      ? (snapData.redeemedCodes as string[]).slice(0, 20)
      : [],
  };
}

let pendingSyncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSaveSnapshot: { uid: string; data: SaveData } | null = null;

export function queueCloudSave(uid: string, data: SaveData): void {
  pendingSaveSnapshot = { uid, data };
  if (pendingSyncTimer) {
    clearTimeout(pendingSyncTimer);
  }
  pendingSyncTimer = setTimeout(() => {
    const snap = pendingSaveSnapshot;
    pendingSaveSnapshot = null;
    pendingSyncTimer = null;
    if (snap) {
      void persistCloudSaveNow(snap.uid, snap.data);
    }
  }, 250);
}

export async function persistCloudSaveNow(uid: string, data: SaveData): Promise<void> {
  const path = `users/${uid}/saves/main`;
  const saveRef = doc(db, 'users', uid, 'saves', 'main');
  const sanitized = sanitizeSavePayload(uid, data);

  let exists = false;
  try {
    const snap = await getDoc(saveRef);
    exists = snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!exists) {
    try {
      await setDoc(saveRef, {
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  } else {
    const { uid: _omitUid, ...updateFields } = sanitized;
    try {
      await updateDoc(saveRef, {
        ...updateFields,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}
