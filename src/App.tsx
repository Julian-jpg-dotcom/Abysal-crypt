import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Move, Loader2, BookmarkCheck, CheckCircle2, ShoppingBag } from 'lucide-react';
import { onAuthStateChanged, getRedirectResult, signOut, User } from 'firebase/auth';
import { auth } from './firebase';
import { GameEngine } from './game/engine';
import { SaveManager } from './game/saveManager';
import { loadCloudSave, persistCloudSaveNow, queueCloudSave, syncUserProfile } from './game/cloudSave';
import { soundManager } from './audio/soundManager';
import { VirtualControls } from './components/VirtualJoystick';
import { GameHUD, FinalBossHealthBar } from './components/GameHUD';
import { MainMenu } from './components/MainMenu';
import { ShopModal } from './components/ShopModal';
import { LevelUpModal } from './components/LevelUpModal';
import { GameOverModal, RespawnAltarInfo } from './components/GameOverModal';
import { PauseModal } from './components/PauseModal';
import { InventoryModal } from './components/InventoryModal';
import { NewGameIntroModal } from './components/NewGameIntroModal';
import { FloorTransitionIntro } from './components/FloorTransitionIntro';
import { BossPracticeModal } from './components/BossPracticeModal';
import { GoogleLoginGate } from './components/GoogleLoginGate';
import { ActiveRunState, BossArenaTarget, DifficultyMode, Enemy, LevelPerk, PlayerStats, Room, SaveData, WeaponType } from './types/game';
import { CHARACTER_SKINS, WEAPON_DEFS } from './game/constants';
import { FloorLayout } from './game/dungeonGenerator';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // Google Auth & Cloud Sync State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  // App & Game State
  const [gameState, setGameState] = useState<'menu' | 'playing' | 'paused' | 'floor_complete' | 'floor_intro' | 'game_over'>('menu');
  const [saveData, setSaveData] = useState<SaveData>(() => SaveManager.load());
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isBossSelectorOpen, setIsBossSelectorOpen] = useState(false);
  const [activeBossTarget, setActiveBossTarget] = useState<BossArenaTarget | null>(null);
  const [showNewGameIntro, setShowNewGameIntro] = useState(false);
  const [activeDifficulty, setActiveDifficulty] = useState<DifficultyMode>(() => saveData.difficulty || 'normal');
  const [soundEnabled, setSoundEnabled] = useState(true);

  // In-Game Live HUD values
  const [hp, setHp] = useState(100);
  const [maxHp, setMaxHp] = useState(100);
  const [currentClip, setCurrentClip] = useState(12);
  const [reserveAmmo, setReserveAmmo] = useState(36);
  const [outOfAmmoAlert, setOutOfAmmoAlert] = useState(false);
  const outOfAmmoTimeoutRef = useRef<number | null>(null);
  const [keysCollected, setKeysCollected] = useState(0);
  const [floorLayout, setFloorLayout] = useState<FloorLayout | null>(null);
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [bossEnemy, setBossEnemy] = useState<Enemy | null>(null);
  const [activeWeapon, setActiveWeapon] = useState<WeaponType>(() => saveData.activeWeaponId || 'sword');
  const [isReloading, setIsReloading] = useState(false);
  const [reloadProgress, setReloadProgress] = useState(0);
  const [ccCharge, setCcCharge] = useState(0);
  const [dashCooldownRatio, setDashCooldownRatio] = useState(0);
  const [potionsRun, setPotionsRun] = useState(0);
  const [damageReductionTimer, setDamageReductionTimer] = useState(0);
  const [nearSaveShrine, setNearSaveShrine] = useState<{ visible: boolean; saved: boolean }>({
    visible: false,
    saved: false,
  });
  const [isEditLayoutMode, setIsEditLayoutMode] = useState(false);
  const [autoAttack, setAutoAttack] = useState<boolean>(() => saveData.autoAttackEnabled ?? true);

  useEffect(() => {
    return () => {
      if (outOfAmmoTimeoutRef.current) window.clearTimeout(outOfAmmoTimeoutRef.current);
    };
  }, []);

  // Floor complete & Game over info
  const [currentFloorNum, setCurrentFloorNum] = useState(1);
  const [gameOverStats, setGameOverStats] = useState({ floor: 1, kills: 0, score: 0, coins: 0, isRecord: false });
  const [respawnAltar, setRespawnAltar] = useState<RespawnAltarInfo | null>(null);

  // Mandatory Google Auth listener & Firestore save hydration (including Safari redirect login result)
  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      console.warn('Google redirect login check:', err);
    });

    const authTimeout = setTimeout(() => {
      setAuthReady(true);
    }, 4000);

    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        clearTimeout(authTimeout);
        if (!user || !user.emailVerified) {
          SaveManager.setUserScope(null, null);
          setCurrentUser(null);
          setCloudLoading(false);
          setAuthReady(true);
          if (engineRef.current) {
            engineRef.current.stop();
          }
          setGameState('menu');
          return;
        }

        setCurrentUser(user);
        setAuthReady(true);
        setCloudLoading(true);
        try {
          SaveManager.setUserScope(user.uid, (data) => queueCloudSave(user.uid, data));
          const localFallback = SaveManager.load();
          await syncUserProfile(user);
          const cloudData = await loadCloudSave(user.uid, localFallback);
          SaveManager.save(cloudData, true);
          setSaveData(cloudData);
          setActiveDifficulty(cloudData.difficulty || 'normal');
          setSoundEnabled(cloudData.soundEnabled);
          setActiveWeapon(cloudData.activeWeaponId || 'sword');
          setAutoAttack(cloudData.autoAttackEnabled ?? false);
        } catch (err) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        } finally {
          setCloudLoading(false);
        }
      },
      (error) => {
        clearTimeout(authTimeout);
        console.error('Firebase auth state error:', error);
        setAuthReady(true);
        setCloudLoading(false);
      }
    );

    return () => {
      clearTimeout(authTimeout);
      unsubscribe();
    };
  }, []);

  // Sync sound & BGM settings with SoundManager
  useEffect(() => {
    soundManager.syncMusicEnabled(soundEnabled);
  }, [soundEnabled]);

  // iPadOS Safari: unlock Web Audio on first touch/pointer gesture and prevent accidental Safari pinch-zoom during gameplay
  useEffect(() => {
    const handleUnlockAudio = () => {
      soundManager.unlockAudio();
    };
    const handleGesture = (e: Event) => {
      if (gameState === 'playing' || isEditLayoutMode) {
        e.preventDefault();
      }
    };

    window.addEventListener('pointerdown', handleUnlockAudio, { passive: true });
    window.addEventListener('touchstart', handleUnlockAudio, { passive: true });
    document.addEventListener('gesturestart', handleGesture, { passive: false });
    document.addEventListener('gesturechange', handleGesture, { passive: false });
    document.addEventListener('gestureend', handleGesture, { passive: false });

    return () => {
      window.removeEventListener('pointerdown', handleUnlockAudio);
      window.removeEventListener('touchstart', handleUnlockAudio);
      document.removeEventListener('gesturestart', handleGesture);
      document.removeEventListener('gesturechange', handleGesture);
      document.removeEventListener('gestureend', handleGesture);
    };
  }, [gameState, isEditLayoutMode]);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      soundManager.syncMusicEnabled(next);
      const latest = SaveManager.load();
      const updated = { ...latest, soundEnabled: next };
      setSaveData(updated);
      SaveManager.save(updated);
      return next;
    });
  };

  const handleSaveHeroName = (cleanName: string) => {
    const clean = (cleanName.trim() || 'Aventurero').slice(0, 20);
    const latest = SaveManager.load();
    const updated: SaveData = { ...latest, heroName: clean };
    setSaveData(updated);
    SaveManager.save(updated);
    if (engineRef.current) {
      engineRef.current.heroName = clean;
    }
    soundManager.playPickup('coin');
  };

  const handleSelectDifficulty = (mode: DifficultyMode) => {
    const latest = SaveManager.load();
    const updated: SaveData = { ...latest, difficulty: mode };
    setSaveData(updated);
    setActiveDifficulty(mode);
    SaveManager.save(updated);
    soundManager.playPickup('coin');
  };

  const toggleAutoAttack = useCallback(() => {
    setAutoAttack((prev) => {
      const next = !prev;
      if (engineRef.current) {
        engineRef.current.setAutoAttack(next);
      }
      const latest = SaveManager.load();
      const updated = { ...latest, autoAttackEnabled: next };
      setSaveData(updated);
      SaveManager.save(updated);
      return next;
    });
  }, []);

  // Convert permanent upgrades into bonus stats
  const calculateBonusesFromUpgrades = useCallback((up: SaveData['upgrades']): Partial<PlayerStats> => {
    return {
      maxHp: up.maxHpLevel * 20,
      meleeDamage: up.meleeDamageLevel * 4,
      meleeRange: up.meleeRangeLevel * 5,
      speed: up.speedLevel * 16,
      critChance: up.gunDamageLevel * 0.03,
      ammoDropBonus: up.ammoCapLevel * 0.2,
      damageMultiplier: up.gunDamageLevel * 0.12,
    };
  }, []);

  // Start / Init Game (New, Continue Saved Run, or Boss Duel)
  const startGame = useCallback(
    (
      startingFloor: number = 1,
      savedRunToRestore?: ActiveRunState | null,
      isShrineRespawn: boolean = false,
      bossPracticeTarget: BossArenaTarget | null = null
    ) => {
    if (!canvasRef.current) return;

    // Ensure any previous run loop and music are completely stopped before spawning a new engine
    if (engineRef.current) {
      engineRef.current.stop();
      engineRef.current = null;
    }

    // Always read latest SaveManager snapshot so New Game resets or Shop upgrades take effect immediately
    const latestSave = SaveManager.load();
    setSaveData(latestSave);
    setActiveBossTarget(bossPracticeTarget);
    setIsBossSelectorOpen(false);

    soundManager.playSwordSlash();
    setBossEnemy(null);
    setIsReloading(false);
    setReloadProgress(0);
    setOutOfAmmoAlert(false);
    setCcCharge(bossPracticeTarget ? 0 : savedRunToRestore?.ccCharge ?? 0);
    setDashCooldownRatio(0);
    setPotionsRun(bossPracticeTarget ? 0 : savedRunToRestore?.potions ?? 0);
    setDamageReductionTimer(bossPracticeTarget ? 0 : savedRunToRestore?.damageReductionTimer ?? 0);
    setNearSaveShrine({ visible: false, saved: false });
    setIsEditLayoutMode(false);
    setIsInventoryOpen(false);
    setIsShopOpen(false);
    setKeysCollected(bossPracticeTarget ? 0 : savedRunToRestore ? savedRunToRestore.keysCollected ?? 0 : 0);
    setCurrentFloorNum(bossPracticeTarget ? bossPracticeTarget.floorNumber : savedRunToRestore ? savedRunToRestore.floorNumber : startingFloor);

    // Fixed logical arena resolution (CSS object-contain scales it cleanly so 100% of room is always visible!)
    const width = 880;
    const height = 560;

    const bonus = calculateBonusesFromUpgrades(latestSave.upgrades);
    const heroName = (latestSave.heroName || 'Aventurero').trim().slice(0, 20) || 'Aventurero';
    const runDifficulty: DifficultyMode = bossPracticeTarget
      ? latestSave.difficulty || 'normal'
      : savedRunToRestore?.difficulty || latestSave.difficulty || 'normal';
    const magnetBonus = (latestSave.upgrades.magnetRangeLevel || 0) * 24;
    const startingWeapon = bossPracticeTarget
      ? latestSave.activeWeaponId
      : savedRunToRestore
      ? savedRunToRestore.activeWeaponId
      : latestSave.activeWeaponId;
    setActiveDifficulty(runDifficulty);

    const engine = new GameEngine(
      canvasRef.current,
      {
        onHpChange: (newHp, newMaxHp) => {
          setHp(newHp);
          setMaxHp(newMaxHp);
        },
        onAmmoChange: (clip, reserve) => {
          setCurrentClip(clip);
          setReserveAmmo(reserve);
        },
        onCoinsChange: () => {},
        onCoinPickup: (amount) => {
          if (bossPracticeTarget) return;
          const updated = SaveManager.addCoins(amount);
          setSaveData(updated);
        },
        onRoomChange: (room, floor) => {
          setCurrentRoom(room);
          setFloorLayout(floor);
        },
        onBossHpChange: (boss) => {
          setBossEnemy(boss);
        },
        onBossPracticeVictory: () => {
          if (engineRef.current) {
            engineRef.current.stop();
          }
          setBossEnemy(null);
          setActiveBossTarget(null);
          setGameState('menu');
        },
        onFloorComplete: (floorNum) => {
          setCurrentFloorNum(floorNum);
          SaveManager.updateHighestFloor(floorNum + 1);
          setSaveData(SaveManager.load());
          setGameState('floor_complete');
        },
        onGameOver: (floorNum, kills, score) => {
          if (engineRef.current) {
            engineRef.current.stop();
          }
          soundManager.playGameOver();

          if (bossPracticeTarget) {
            const currentLatest = SaveManager.load();
            setRespawnAltar(null);
            setGameOverStats({
              floor: floorNum,
              kills,
              score,
              coins: currentLatest.coins,
              isRecord: false,
            });
            setGameState('game_over');
            return;
          }

          const currentLatest = SaveManager.load();
          const isRecord = floorNum > currentLatest.highestFloor;

          SaveManager.updateHighestFloor(floorNum);
          const afterFloorSave = SaveManager.load();

          const shrineBase =
            engineRef.current?.getLastShrineCheckpoint() || afterFloorSave.savedRun?.shrineCheckpoint || null;

          let nextSavedRun: ActiveRunState | null = null;
          const totalPurseCoins = afterFloorSave.coins;
          let altarNotice: RespawnAltarInfo | null = null;

          if (shrineBase) {
            // Keep 100% of gold and 100% of bullets when returning to the last Save Pillar
            const activeWeaponAtShrine = shrineBase.activeWeaponId || 'sword';
            const activeClip = activeWeaponAtShrine === 'sword' ? 0 : Math.max(0, Math.floor(shrineBase.currentClip ?? 0));
            const reserve = Math.max(0, Math.floor(shrineBase.reserveAmmo ?? 0));

            const restoredStats = shrineBase.stats
              ? { ...shrineBase.stats, hp: shrineBase.maxHp }
              : undefined;

            const restoredCore: ActiveRunState = {
              ...shrineBase,
              hp: shrineBase.maxHp,
              coinsRun: totalPurseCoins,
              damageReductionTimer: 0,
              enemies: [],
              hazards: [],
              projectiles: [],
              dashShockwaves: [],
              bossBombs: [],
              ...(restoredStats ? { stats: restoredStats } : {}),
              timestamp: Date.now(),
            };
            delete restoredCore.shrineCheckpoint;

            nextSavedRun = {
              ...restoredCore,
              shrineCheckpoint: { ...restoredCore },
            };

            const shrineRoomIndex = shrineBase.floorLayout?.currentRoomIndex ?? 0;
            altarNotice = {
              floor: shrineBase.floorNumber,
              roomNumber: shrineRoomIndex + 1,
              remainingCoins: totalPurseCoins,
              remainingAmmo: reserve + activeClip,
            };
          } else {
            nextSavedRun = null;
          }

          const finalDeathSave: SaveData = {
            ...afterFloorSave,
            coins: totalPurseCoins,
            totalKills: afterFloorSave.totalKills + kills,
            savedRun: nextSavedRun,
          };
          SaveManager.save(finalDeathSave);
          setSaveData(finalDeathSave);

          setRespawnAltar(altarNotice);
          setGameOverStats({
            floor: floorNum,
            kills,
            score,
            coins: totalPurseCoins,
            isRecord,
          });
          setGameState('game_over');
        },
        onReloadStatus: (reloading, progress) => {
          setIsReloading(reloading);
          setReloadProgress(progress);
        },
        onCcChargeChange: (charge) => {
          setCcCharge(charge);
        },
        onDashCooldownChange: (ratio) => {
          setDashCooldownRatio(ratio);
        },
        onKeysChange: (keys) => {
          setKeysCollected(keys);
        },
        onPotionsChange: (potions) => {
          setPotionsRun(potions);
        },
        onDamageReductionChange: (remainingSec) => {
          setDamageReductionTimer(remainingSec);
        },
        onNearSaveShrineChange: (state) => {
          setNearSaveShrine(state);
        },
        onCheckpointRun: (run) => {
          const updated = SaveManager.saveActiveRun(run);
          setSaveData(updated);
          if (auth.currentUser) {
            void persistCloudSaveNow(auth.currentUser.uid, updated);
          }
        },
        onOutOfAmmo: () => {
          setOutOfAmmoAlert(true);
          if (outOfAmmoTimeoutRef.current) window.clearTimeout(outOfAmmoTimeoutRef.current);
          outOfAmmoTimeoutRef.current = window.setTimeout(() => {
            setOutOfAmmoAlert(false);
          }, 1400);
        },
      },
      latestSave.activeSkinId,
      startingWeapon,
      bossPracticeTarget ? bossPracticeTarget.floorNumber : savedRunToRestore ? savedRunToRestore.floorNumber : startingFloor,
      bonus,
      bossPracticeTarget ? null : savedRunToRestore,
      autoAttack,
      heroName,
      runDifficulty,
      magnetBonus,
      latestSave.upgrades,
      bossPracticeTarget
    );

    engine.setDimensions(width, height);
    engineRef.current = engine;
    setActiveWeapon(startingWeapon);
    setHp(engine.stats.hp);
    setMaxHp(engine.stats.maxHp);
    setCurrentClip(engine.currentClip);
    setReserveAmmo(engine.reserveAmmo);
    setKeysCollected(engine.keysCollected);
    setPotionsRun(engine.potionsInRun);
    setDamageReductionTimer(engine.damageReductionTimer);
    setCcCharge(engine.ccCharge);
    setFloorLayout(engine.floor);
    setCurrentRoom(engine.currentRoom);
    setBossEnemy(engine.getBossEnemy());

    engine.start();
    if (isShrineRespawn) {
      engine.notifyShrineRespawn();
    }
    setGameState('playing');
  }, [calculateBonusesFromUpgrades, autoAttack]);

  // Ensure canvas maintains logical arena coordinate resolution across resizes
  useEffect(() => {
    const handleResize = () => {
      if (engineRef.current && canvasRef.current) {
        engineRef.current.setDimensions(880, 560);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Desktop / iPad Trackpad Mouse controls: Aiming, Left Click to shoot, Right Click to slash
  // Filtered to pointerType === 'mouse' so iPad finger touches never hijack virtual joystick aiming!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !engineRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const mouseX = (e.clientX - rect.left) * scaleX + engineRef.current.camX;
      const mouseY = (e.clientY - rect.top) * scaleY + engineRef.current.camY;

      const dx = mouseX - engineRef.current.px;
      const dy = mouseY - engineRef.current.py;
      engineRef.current.aimAngle = Math.atan2(dy, dx);
      engineRef.current.facing = dx >= 0 ? 'right' : 'left';
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !engineRef.current) return;
      if (e.button === 0) {
        engineRef.current.isMouseDown = true;
        engineRef.current.triggerAttack();
      } else if (e.button === 2) {
        e.preventDefault();
        if (engineRef.current.currentWeaponType === 'sword') {
          engineRef.current.triggerMeleeSlash();
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !engineRef.current) return;
      if (e.button === 0) {
        engineRef.current.isMouseDown = false;
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!engineRef.current) return;
      const hotbarMap: Record<string, WeaponType> = {
        Digit1: 'sword',
        Digit2: 'revolver',
        Digit3: 'shotgun',
        Digit4: 'plasma',
        Digit5: 'launcher',
      };
      const requested = hotbarMap[e.code];
      if (requested && saveData.unlockedWeapons.includes(requested)) {
        engineRef.current.switchWeapon(requested);
        setActiveWeapon(requested);
        if (requested === 'sword') soundManager.playSwordSlash();
        else soundManager.playReload();
      } else if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setIsInventoryOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('pointercancel', handlePointerUp);
    canvas.addEventListener('contextmenu', handleContextMenu);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('pointercancel', handlePointerUp);
      canvas.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [saveData.unlockedWeapons]);

  // Floor clear perk selection -> trigger wordless entrance intro into next floor
  const handleSelectPerk = (perk: LevelPerk) => {
    if (!engineRef.current) return;

    // Apply chosen perk
    const updated = perk.apply(
      engineRef.current.stats,
      engineRef.current.currentClip,
      engineRef.current.reserveAmmo
    );
    engineRef.current.stats = updated.stats;
    if (updated.bonusClip || updated.bonusReserve) {
      engineRef.current.applyAmmoBonus(updated.bonusClip || 0, updated.bonusReserve || 0);
    }

    setGameState('floor_intro');
  };

  const handleFinishFloorIntro = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.nextFloor();
    setKeysCollected(engineRef.current.keysCollected);
    setCurrentFloorNum(engineRef.current.floorNumber);
    setGameState('playing');
  }, []);

  const handleRedeemCode = useCallback((rawCode: string): { ok: boolean; message: string } => {
    const code = rawCode.trim();
    if (!code) {
      return { ok: false, message: 'Ingresa un código.' };
    }
    const latest = SaveManager.load();
    const redeemed = Array.isArray(latest.redeemedCodes) ? latest.redeemedCodes : [];

    if (code === '28022011') {
      const updated: SaveData = {
        ...latest,
        coins: latest.coins + 5000,
        redeemedCodes: redeemed.includes('28022011') ? redeemed : [...redeemed, '28022011'],
      };
      SaveManager.save(updated);
      setSaveData(updated);
      if (auth.currentUser) {
        void persistCloudSaveNow(auth.currentUser.uid, updated);
      }
      soundManager.playShopPurchase();
      return { ok: true, message: '¡Código canjeado! +5000 monedas de oro.' };
    }

    soundManager.playError();
    return { ok: false, message: 'Código inválido.' };
  }, []);

  const openBuhoneroShop = useCallback(() => {
    if (isShopOpen || gameState !== 'playing' || currentRoom?.type !== 'shop') return;
    if (engineRef.current) {
      engineRef.current.moveInput = { x: 0, y: 0 };
      engineRef.current.aimInput = { x: 0, y: 0, active: false };
      engineRef.current.isShootHeld = false;
      engineRef.current.isMouseDown = false;
      engineRef.current.stop();
    }
    soundManager.playPickup('coin');
    setIsShopOpen(true);
  }, [isShopOpen, gameState, currentRoom]);

  // Weapon switch cycle
  const handleSwitchWeapon = () => {
    if (!engineRef.current) return;
    const weapons = saveData.unlockedWeapons;
    const currentIndex = weapons.indexOf(engineRef.current.currentWeaponType);
    const nextIndex = (currentIndex + 1) % weapons.length;
    const nextWeapon = weapons[nextIndex];
    engineRef.current.switchWeapon(nextWeapon);
    setActiveWeapon(nextWeapon);
    soundManager.playReload();
  };

  const activeSkinObj = CHARACTER_SKINS.find((s) => s.id === saveData.activeSkinId) || CHARACTER_SKINS[0];
  const activeWeaponObj = WEAPON_DEFS[saveData.activeWeaponId] || WEAPON_DEFS.revolver;

  if (fatalError) {
    throw fatalError;
  }

  if (!authReady || cloudLoading) {
    return (
      <div className="w-screen h-dvh bg-[#07090e] text-slate-100 flex flex-col items-center justify-center p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] font-pixel gap-4">
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
        <span className="text-xs text-slate-300 uppercase tracking-wider text-center">
          {cloudLoading ? 'Sincronizando partida en la nube...' : 'Verificando sesión de Google...'}
        </span>
      </div>
    );
  }

  if (!currentUser) {
    return <GoogleLoginGate />;
  }

  return (
    <div className="w-screen h-dvh bg-[#07090e] text-slate-100 flex flex-col items-center justify-center overflow-hidden font-pixel select-none relative pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {/* 1. START / MAIN MENU SCREEN */}
      {gameState === 'menu' && (
        <MainMenu
          currentUser={currentUser}
          saveData={saveData}
          activeSkinObj={activeSkinObj}
          activeWeaponObj={activeWeaponObj}
          soundEnabled={soundEnabled}
          onSignOut={() => void signOut(auth)}
          onToggleSound={toggleSound}
          onSaveHeroName={handleSaveHeroName}
          onSelectDifficulty={handleSelectDifficulty}
          onContinueRun={() => {
            setActiveBossTarget(null);
            const latest = SaveManager.load().savedRun || saveData.savedRun;
            if (latest) {
              startGame(latest.floorNumber, latest);
            }
          }}
          onStartNewGame={() => {
            setActiveBossTarget(null);
            if (engineRef.current) {
              engineRef.current.stop();
              engineRef.current = null;
            }
            const fresh = SaveManager.resetForNewGame();
            setSaveData(fresh);
            setActiveWeapon(fresh.activeWeaponId);
            if (currentUser) {
              void persistCloudSaveNow(currentUser.uid, fresh);
            }
            setShowNewGameIntro(true);
          }}
          onOpenBossPractice={() => setIsBossSelectorOpen(true)}
          onOpenControlsEditor={() => setIsEditLayoutMode(true)}
          onRedeemCode={handleRedeemCode}
        />
      )}

      {/* 2. GAME HUD BAR + FULL-VIEWPORT NON-OVERLAPPING ARENA CANVAS */}
      <div
        className={`w-full h-full flex flex-col overflow-hidden ${
          gameState === 'menu' ? 'hidden' : 'flex'
        }`}
      >
        {/* Top Non-Overlapping HUD Bar (Stats, Boss Bar, Hotbar & Minimap) */}
        {floorLayout && currentRoom && (
          <GameHUD
            hp={hp}
            maxHp={maxHp}
            currentClip={currentClip}
            reserveAmmo={reserveAmmo}
            coins={saveData.coins}
            keysCollected={keysCollected}
            keysRequired={5}
            floor={floorLayout}
            currentRoom={currentRoom}
            bossEnemy={bossEnemy}
            activeWeapon={activeWeapon}
            unlockedWeapons={saveData.unlockedWeapons}
            isReloading={isReloading}
            reloadProgress={reloadProgress}
            soundEnabled={soundEnabled}
            ccCharge={ccCharge}
            potions={potionsRun}
            damageReductionTimer={damageReductionTimer}
            onCrowdControl={() => {
              if (engineRef.current) engineRef.current.triggerCrowdControl();
            }}
            isEditLayoutMode={isEditLayoutMode}
            onToggleEditLayout={() => setIsEditLayoutMode((prev) => !prev)}
            onToggleSound={toggleSound}
            onPause={() => {
              if (engineRef.current) engineRef.current.stop();
              setGameState('paused');
            }}
            autoAttackEnabled={autoAttack}
            onToggleAutoAttack={toggleAutoAttack}
            onSelectWeapon={(w) => {
              if (engineRef.current) {
                engineRef.current.switchWeapon(w);
                setActiveWeapon(w);
              }
            }}
            onOpenInventory={() => setIsInventoryOpen(true)}
            difficulty={activeDifficulty}
            outOfAmmoAlert={outOfAmmoAlert}
            isBossPractice={Boolean(activeBossTarget)}
          />
        )}

        {/* Playfield Wrapper: Canvas scales uniformly inside remaining viewport so 100% of room stays visible! */}
        <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-2 relative overflow-hidden bg-[#06080d]">
          {gameState === 'playing' && bossEnemy?.isFinalBoss && (
            <FinalBossHealthBar boss={bossEnemy} floorNumber={floorLayout?.floorNumber ?? currentFloorNum} />
          )}

          <canvas
            ref={canvasRef}
            className="pixel-art shadow-2xl rounded-xl border border-slate-800 bg-[#0c0e14] max-w-full max-h-full aspect-[880/560] object-contain cursor-crosshair touch-none"
          />

          {/* Interactive Save Shrine Prompt Overlay (in cleared 3-wave combat rooms with an Altar) */}
          {gameState === 'playing' && nearSaveShrine.visible && (
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                engineRef.current?.interactSaveShrine();
              }}
              onClick={() => engineRef.current?.interactSaveShrine()}
              style={{ touchAction: 'none' }}
              className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl border-2 font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider flex items-center gap-2 shadow-[0_8px_28px_rgba(0,0,0,0.85)] active:scale-95 cursor-pointer transition-all ${
                nearSaveShrine.saved
                  ? 'bg-emerald-950/95 hover:bg-emerald-900 border-emerald-400 text-emerald-200'
                  : 'bg-sky-950/95 hover:bg-sky-900 border-sky-400 text-sky-100 animate-bounce'
              }`}
            >
              {nearSaveShrine.saved ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Progreso Guardado (Tocar para Actualizar)</span>
                </>
              ) : (
                <>
                  <BookmarkCheck className="w-4 h-4 text-sky-300 shrink-0" />
                  <span>[E] Guardar Progreso en Altar</span>
                </>
              )}
            </button>
          )}

          {/* Interactive Buhonero Shop Button (ONLY way to access the Shop!) */}
          {gameState === 'playing' && currentRoom?.type === 'shop' && !isShopOpen && (
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openBuhoneroShop();
              }}
              onClick={openBuhoneroShop}
              style={{ touchAction: 'none' }}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-xl border-2 border-amber-400 bg-amber-950/95 hover:bg-amber-900 text-amber-100 font-pixel text-[9px] sm:text-[10px] uppercase tracking-wider flex items-center gap-2 shadow-[0_8px_28px_rgba(0,0,0,0.85)] active:scale-95 cursor-pointer transition-all animate-bounce"
            >
              <ShoppingBag className="w-4 h-4 text-amber-300 shrink-0" />
              <span>[E] Hablar con el Buhonero (Abrir Tienda)</span>
            </button>
          )}
        </div>

        {/* Multi-Touch Virtual Joysticks & Action Buttons */}
        {gameState === 'playing' && !isShopOpen && (
          <VirtualControls
            onMove={(x, y) => {
              if (engineRef.current) {
                engineRef.current.moveInput = { x, y };
              }
            }}
            onAim={(x, y, active) => {
              if (engineRef.current) {
                engineRef.current.aimInput = { x, y, active };
              }
            }}
            onSlash={() => {
              if (engineRef.current) {
                engineRef.current.triggerMeleeSlash();
              }
            }}
            onShoot={(isHolding) => {
              if (engineRef.current) {
                engineRef.current.isShootHeld = isHolding;
              }
            }}
            onReload={() => {
              if (engineRef.current) {
                engineRef.current.triggerReload();
              }
            }}
            onDash={() => {
              if (engineRef.current) {
                engineRef.current.triggerDash();
              }
            }}
            onSwitchWeapon={handleSwitchWeapon}
            onCrowdControl={() => {
              if (engineRef.current) {
                engineRef.current.triggerCrowdControl();
              }
            }}
            ccCharge={ccCharge}
            dashCooldownRatio={dashCooldownRatio}
            currentWeapon={activeWeapon}
            isReloading={isReloading}
            reloadProgress={reloadProgress}
            currentClip={currentClip}
            autoAttackEnabled={autoAttack}
            onToggleAutoAttack={toggleAutoAttack}
            savedPositions={saveData.controlPositions}
            onSavePositions={(positions) => {
              const updated = SaveManager.saveControlPositions(positions);
              setSaveData(updated);
              soundManager.playLevelClear();
            }}
            isEditLayoutMode={isEditLayoutMode}
            onToggleEditLayout={() => setIsEditLayoutMode((prev) => !prev)}
            canInteractShrine={nearSaveShrine.visible}
            onInteractShrine={() => {
              engineRef.current?.interactSaveShrine();
            }}
            canOpenShop={currentRoom?.type === 'shop'}
            onOpenShop={openBuhoneroShop}
            outOfAmmoAlert={outOfAmmoAlert}
          />
        )}
      </div>

      {/* 3. MODALS */}

      {/* Shop & Customization Modal (ONLY accessible inside Buhonero room!) */}
      {isShopOpen && gameState === 'playing' && currentRoom?.type === 'shop' && (
        <ShopModal
          saveData={saveData}
          onUpdateSave={(newData) => {
            const latestBefore = SaveManager.load();
            const finalSave: SaveData = {
              ...newData,
              savedRun: latestBefore.savedRun ?? null,
            };
            if (engineRef.current) {
              engineRef.current.setSkin(finalSave.activeSkinId);
              engineRef.current.switchWeapon(finalSave.activeWeaponId);
              engineRef.current.syncPermanentUpgrades(finalSave.upgrades);
              setActiveWeapon(finalSave.activeWeaponId);
            }
            SaveManager.save(finalSave);
            setSaveData(finalSave);
          }}
          onClose={() => {
            setIsShopOpen(false);
            if (gameState === 'playing' && engineRef.current) {
              engineRef.current.start();
            }
          }}
          isInDungeon={true}
        />
      )}

      {/* Inventory & Arsenal Modal */}
      {isInventoryOpen && (
        <InventoryModal
          saveData={saveData}
          activeWeapon={activeWeapon}
          currentClip={currentClip}
          reserveAmmo={reserveAmmo}
          potions={potionsRun}
          damageReductionTimer={damageReductionTimer}
          onUsePotion={() => {
            engineRef.current?.usePotion();
          }}
          autoAttackEnabled={autoAttack}
          onToggleAutoAttack={toggleAutoAttack}
          onSelectWeapon={(w) => {
            if (engineRef.current) {
              engineRef.current.switchWeapon(w);
              setActiveWeapon(w);
            }
          }}
          onClose={() => setIsInventoryOpen(false)}
        />
      )}

      {/* Level Up Perk Selection Modal (no skin evolution awarded) */}
      {gameState === 'floor_complete' && (
        <LevelUpModal
          floorNumber={currentFloorNum}
          onSelectPerkAndContinue={handleSelectPerk}
        />
      )}

      {/* Wordless Character Entrance Cutscene into Next Floor */}
      {gameState === 'floor_intro' && (
        <FloorTransitionIntro
          skin={activeSkinObj}
          activeWeapon={activeWeapon}
          floorNumber={currentFloorNum + 1}
          onComplete={handleFinishFloorIntro}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && (
        <PauseModal
          floorNumber={currentFloorNum}
          soundEnabled={soundEnabled}
          bossPracticeName={activeBossTarget?.name ?? null}
          onResume={() => {
            if (engineRef.current) engineRef.current.start();
            setGameState('playing');
          }}
          onToggleSound={toggleSound}
          onReturnToMenu={() => {
            if (engineRef.current) engineRef.current.stop();
            setBossEnemy(null);
            setActiveBossTarget(null);
            setGameState('menu');
          }}
        />
      )}

      {/* Boss Arena Selector Modal */}
      {isBossSelectorOpen && gameState === 'menu' && (
        <BossPracticeModal
          saveData={saveData}
          activeSkinObj={activeSkinObj}
          activeWeaponObj={activeWeaponObj}
          onSelectBoss={(target) => {
            startGame(target.floorNumber, null, false, target);
          }}
          onClose={() => setIsBossSelectorOpen(false)}
        />
      )}

      {/* New Game Prologue Intro Modal */}
      {showNewGameIntro && (
        <NewGameIntroModal
          heroName={saveData.heroName || 'Aventurero'}
          skin={activeSkinObj}
          difficulty={saveData.difficulty || 'normal'}
          onBeginAdventure={() => {
            setShowNewGameIntro(false);
            startGame(1, null);
          }}
        />
      )}

      {/* Game Over Modal */}
      {gameState === 'game_over' && (
        <GameOverModal
          floorNumber={gameOverStats.floor}
          kills={gameOverStats.kills}
          score={gameOverStats.score}
          coinsEarned={gameOverStats.coins}
          isNewRecord={gameOverStats.isRecord}
          heroName={saveData.heroName || 'Aventurero'}
          respawnAltar={respawnAltar}
          bossPracticeName={activeBossTarget?.name ?? null}
          onRestart={() => {
            if (activeBossTarget) {
              startGame(activeBossTarget.floorNumber, null, false, activeBossTarget);
              return;
            }
            const latest = SaveManager.load();
            setSaveData(latest);
            if (latest.savedRun) {
              setActiveWeapon(latest.savedRun.activeWeaponId);
              startGame(latest.savedRun.floorNumber, latest.savedRun, true);
            } else {
              setActiveWeapon(latest.activeWeaponId);
              startGame(1, null);
            }
          }}
          onReturnToMenu={() => {
            setBossEnemy(null);
            setActiveBossTarget(null);
            setGameState('menu');
          }}
        />
      )}

      {/* Main Menu Controls Customizer Overlay */}
      {isEditLayoutMode && gameState === 'menu' && (
        <div className="fixed inset-0 z-50 bg-[#07090e]/95 backdrop-blur-md flex items-center justify-center select-none overflow-hidden animate-in fade-in duration-200">
          {/* Simulated Dungeon Arena Preview Backdrop */}
          <div className="absolute inset-4 sm:inset-10 border-2 border-amber-500/40 rounded-3xl bg-slate-950/80 shadow-2xl flex items-center justify-center overflow-hidden pointer-events-none">
            <div className="absolute inset-0 bg-[radial-gradient(#38bdf820_1px,transparent_1px)] [background-size:24px_24px] opacity-40" />
            <div className="flex flex-col items-center gap-3 opacity-30 select-none">
              <Move className="w-16 h-16 text-amber-400 animate-pulse" />
              <span className="text-sm uppercase font-pixel tracking-widest text-slate-200">
                EDITOR DE CONTROLES
              </span>
              <span className="text-[10px] text-slate-400 font-sans max-w-sm text-center px-4">
                Arrastra cualquier botón o joystick y ajusta su tamaño y opacidad desde la barra superior. Pulsa "Guardar" para conservarlos permanentemente.
              </span>
            </div>
          </div>

          <VirtualControls
            onMove={() => {}}
            onAim={() => {}}
            onSlash={() => {}}
            onShoot={() => {}}
            onReload={() => {}}
            onDash={() => {}}
            onSwitchWeapon={() => {}}
            onCrowdControl={() => {}}
            ccCharge={1}
            currentWeapon={saveData.activeWeaponId}
            isReloading={false}
            reloadProgress={0}
            currentClip={12}
            savedPositions={saveData.controlPositions}
            onSavePositions={(positions) => {
              const updated = SaveManager.saveControlPositions(positions);
              setSaveData(updated);
              soundManager.playLevelClear();
            }}
            isEditLayoutMode={true}
            onToggleEditLayout={() => setIsEditLayoutMode(false)}
          />
        </div>
      )}
    </div>
  );
}
