import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Check,
  Lock,
  Coins,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  MessageSquare,
} from 'lucide-react';
import { CharacterSkin, PermanentUpgrades, SaveData, WeaponType } from '../types/game';
import { CHARACTER_SKINS, WEAPON_DEFS } from '../game/constants';
import { SaveManager } from '../game/saveManager';
import { soundManager } from '../audio/soundManager';
import { HeroPreviewCanvas, WeaponPreviewCanvas } from './PixelPreview';

interface ShopModalProps {
  saveData: SaveData;
  onUpdateSave: (newData: SaveData) => void;
  onClose: () => void;
  isInDungeon?: boolean;
}

type MerchantMood = 'idle' | 'happy' | 'impressed' | 'grumpy' | 'maxed';
type ShopTab = 'upgrades' | 'weapons' | 'skins';

/* Bespoke 16x16 pixel-art relic icons for each permanent upgrade on the shelf */
const UpgradePixelIcon: React.FC<{ upgradeKey: keyof PermanentUpgrades; className?: string }> = ({
  upgradeKey,
  className = 'w-9 h-9',
}) => {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`pixel-art shrink-0 ${className}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {upgradeKey === 'maxHpLevel' && (
        <>
          {/* Iron & Ruby Chestplate Relic */}
          <rect x="3" y="2" width="10" height="12" fill="#0f172a" />
          <rect x="3" y="2" width="3" height="3" fill="#64748b" />
          <rect x="10" y="2" width="3" height="3" fill="#475569" />
          <rect x="4" y="4" width="8" height="9" fill="#94a3b8" />
          <rect x="8" y="4" width="4" height="9" fill="#64748b" />
          <rect x="5" y="5" width="6" height="1" fill="#cbd5e1" />
          <rect x="6" y="7" width="4" height="4" fill="#991b1b" />
          <rect x="7" y="8" width="2" height="2" fill="#ef4444" />
          <rect x="7" y="8" width="1" height="1" fill="#fca5a5" />
          <rect x="4" y="12" width="8" height="1" fill="#b45309" />
        </>
      )}

      {upgradeKey === 'meleeDamageLevel' && (
        <>
          {/* Whetstone & Crimson-Honed Blade */}
          <rect x="2" y="10" width="9" height="4" fill="#475569" />
          <rect x="3" y="9" width="7" height="2" fill="#94a3b8" />
          <rect x="10" y="2" width="3" height="3" fill="#e2e8f0" />
          <rect x="8" y="4" width="3" height="3" fill="#cbd5e1" />
          <rect x="6" y="6" width="3" height="3" fill="#94a3b8" />
          <rect x="11" y="2" width="2" height="2" fill="#f87171" />
          <rect x="4" y="8" width="4" height="2" fill="#f59e0b" />
          <rect x="2" y="10" width="2" height="2" fill="#78350f" />
        </>
      )}

      {upgradeKey === 'meleeRangeLevel' && (
        <>
          {/* Extended Greatsword + Cyan Slash Wave */}
          <rect x="2" y="2" width="4" height="1" fill="#22d3ee" />
          <rect x="1" y="3" width="2" height="5" fill="#06b6d4" />
          <rect x="12" y="2" width="2" height="2" fill="#f8fafc" />
          <rect x="10" y="4" width="2" height="2" fill="#e2e8f0" />
          <rect x="8" y="6" width="2" height="2" fill="#cbd5e1" />
          <rect x="6" y="8" width="2" height="2" fill="#94a3b8" />
          <rect x="4" y="9" width="5" height="2" fill="#fbbf24" />
          <rect x="3" y="11" width="2" height="3" fill="#78350f" />
        </>
      )}

      {upgradeKey === 'gunDamageLevel' && (
        <>
          {/* Brass Powder Horn & Heavy Cartridge */}
          <rect x="3" y="4" width="3" height="6" fill="#92400e" />
          <rect x="4" y="8" width="5" height="5" fill="#b45309" />
          <rect x="7" y="9" width="5" height="4" fill="#d97706" />
          <rect x="11" y="10" width="2" height="3" fill="#fbbf24" />
          <rect x="3" y="3" width="3" height="2" fill="#fde047" />
          <rect x="10" y="3" width="3" height="5" fill="#f59e0b" />
          <rect x="10" y="2" width="3" height="2" fill="#ef4444" />
        </>
      )}

      {upgradeKey === 'reloadSpeedLevel' && (
        <>
          {/* Brass Revolver Cylinder & Spark */}
          <rect x="4" y="4" width="8" height="8" fill="#475569" />
          <rect x="5" y="3" width="6" height="10" fill="#64748b" />
          <rect x="3" y="5" width="10" height="6" fill="#94a3b8" />
          <rect x="7" y="7" width="2" height="2" fill="#0f172a" />
          <rect x="5" y="5" width="2" height="2" fill="#fbbf24" />
          <rect x="9" y="5" width="2" height="2" fill="#fbbf24" />
          <rect x="5" y="9" width="2" height="2" fill="#fbbf24" />
          <rect x="9" y="9" width="2" height="2" fill="#fbbf24" />
          <rect x="12" y="2" width="2" height="2" fill="#c084fc" />
        </>
      )}

      {upgradeKey === 'speedLevel' && (
        <>
          {/* Winged Leather Crypt Boots */}
          <rect x="4" y="3" width="5" height="7" fill="#047857" />
          <rect x="5" y="4" width="3" height="5" fill="#10b981" />
          <rect x="4" y="10" width="9" height="3" fill="#065f46" />
          <rect x="4" y="13" width="9" height="1" fill="#1e293b" />
          <rect x="9" y="5" width="4" height="2" fill="#a7f3d0" />
          <rect x="10" y="7" width="3" height="1" fill="#6ee7b7" />
        </>
      )}

      {upgradeKey === 'ammoCapLevel' && (
        <>
          {/* Leather Ammo Pouch & Brass Shells */}
          <rect x="3" y="5" width="10" height="8" fill="#78350f" />
          <rect x="4" y="6" width="8" height="6" fill="#92400e" />
          <rect x="4" y="3" width="2" height="4" fill="#fbbf24" />
          <rect x="7" y="3" width="2" height="4" fill="#fbbf24" />
          <rect x="10" y="3" width="2" height="4" fill="#fbbf24" />
          <rect x="4" y="2" width="2" height="1" fill="#dc2626" />
          <rect x="7" y="2" width="2" height="1" fill="#dc2626" />
          <rect x="10" y="2" width="2" height="1" fill="#dc2626" />
          <rect x="7" y="9" width="2" height="2" fill="#fde047" />
        </>
      )}

      {upgradeKey === 'magnetRangeLevel' && (
        <>
          {/* Arcane Horseshoe Lodestone */}
          <rect x="3" y="4" width="3" height="8" fill="#dc2626" />
          <rect x="10" y="4" width="3" height="8" fill="#dc2626" />
          <rect x="4" y="10" width="8" height="3" fill="#b91c1c" />
          <rect x="3" y="3" width="3" height="2" fill="#e2e8f0" />
          <rect x="10" y="3" width="3" height="2" fill="#e2e8f0" />
          <rect x="7" y="2" width="2" height="2" fill="#fbbf24" />
          <rect x="7" y="6" width="2" height="2" fill="#fde047" />
        </>
      )}
    </svg>
  );
};

/* Large Expressive Waist-Up Pixel-Art Mordecai behind the Oak Counter */
const MordecaiCounterSprite: React.FC<{ mood: MerchantMood; isTalking: boolean }> = ({
  mood,
  isTalking,
}) => {
  const eyeColor =
    mood === 'grumpy'
      ? '#ef4444'
      : mood === 'impressed'
      ? '#22d3ee'
      : mood === 'maxed'
      ? '#c084fc'
      : mood === 'happy'
      ? '#4ade80'
      : '#fbbf24';

  return (
    <div className={`relative select-none ${isTalking ? 'animate-mordecai-bob' : ''}`}>
      <svg
        viewBox="0 0 64 56"
        className="w-28 h-24 sm:w-36 sm:h-32 pixel-art drop-shadow-[0_6px_12px_rgba(0,0,0,0.9)]"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {/* Outer Dark Silhouette Outline */}
        <rect x="26" y="1" width="12" height="3" fill="#090512" />
        <rect x="21" y="3" width="22" height="5" fill="#090512" />
        <rect x="17" y="7" width="30" height="8" fill="#090512" />
        <rect x="14" y="14" width="36" height="17" fill="#090512" />
        <rect x="10" y="31" width="44" height="25" fill="#090512" />

        {/* Pointed Hood Folds & Violet Fabric Shading */}
        <rect x="27" y="2" width="10" height="3" fill="#3b0764" />
        <rect x="29" y="2" width="4" height="2" fill="#5b21b6" />
        <rect x="22" y="4" width="20" height="5" fill="#4c1d95" />
        <rect x="24" y="5" width="7" height="3" fill="#6d28d9" />
        <rect x="18" y="8" width="28" height="8" fill="#5b21b6" />
        <rect x="20" y="9" width="10" height="5" fill="#7c3aed" />
        <rect x="38" y="10" width="6" height="5" fill="#3b0764" />
        {/* Hood Gold Embroidered Rim & Emerald-Brass Pin */}
        <rect x="16" y="15" width="32" height="2" fill="#b45309" />
        <rect x="18" y="15" width="28" height="1" fill="#fbbf24" />
        <rect x="30" y="9" width="4" height="4" fill="#d97706" />
        <rect x="31" y="10" width="2" height="2" fill="#10b981" />

        {/* Deep Shadowed Face Inside Cowl */}
        <rect x="19" y="17" width="26" height="14" fill="#07040e" />
        <rect x="21" y="18" width="22" height="12" fill="#11091f" />

        {/* Left & Right Expressive Eyes by Mood */}
        {mood === 'grumpy' ? (
          <>
            {/* Furrowed Scowl Brows */}
            <rect x="22" y="20" width="6" height="2" fill="#991b1b" />
            <rect x="24" y="21" width="5" height="1" fill="#ef4444" />
            <rect x="36" y="20" width="6" height="2" fill="#991b1b" />
            <rect x="35" y="21" width="5" height="1" fill="#ef4444" />
            <rect x="23" y="22" width="5" height="3" fill={eyeColor} />
            <rect x="36" y="22" width="5" height="3" fill={eyeColor} />
            <rect x="25" y="22" width="2" height="1" fill="#fecaca" />
            <rect x="37" y="22" width="2" height="1" fill="#fecaca" />
          </>
        ) : mood === 'happy' ? (
          <>
            {/* Raised Cheerful Brows & Crescent Happy Eyes */}
            <rect x="22" y="19" width="6" height="1" fill="#cbd5e1" />
            <rect x="36" y="19" width="6" height="1" fill="#cbd5e1" />
            <rect x="22" y="21" width="6" height="2" fill={eyeColor} />
            <rect x="23" y="22" width="4" height="1" fill="#ffffff" />
            <rect x="36" y="21" width="6" height="2" fill={eyeColor} />
            <rect x="37" y="22" width="4" height="1" fill="#ffffff" />
          </>
        ) : (
          <>
            <rect x="22" y="19" width="6" height="1" fill="#94a3b8" />
            <rect x="36" y="19" width="6" height="1" fill="#94a3b8" />
            <rect x="22" y="21" width="6" height="4" fill={eyeColor} />
            <rect x="25" y="21" width="2" height="2" fill="#ffffff" />
            <rect x="36" y="21" width="6" height="4" fill={eyeColor} />
            <rect x="39" y="21" width="2" height="2" fill="#ffffff" />
          </>
        )}

        {/* Jeweler's Brass Monocle & Hanging Chain over Right Eye */}
        <rect x="35" y="19" width="8" height="1" fill="#f59e0b" />
        <rect x="35" y="25" width="8" height="1" fill="#d97706" />
        <rect x="34" y="20" width="1" height="5" fill="#f59e0b" />
        <rect x="43" y="20" width="1" height="5" fill="#d97706" />
        <rect x="36" y="20" width="6" height="1" fill="rgba(56, 189, 248, 0.35)" />
        <rect x="42" y="21" width="1" height="1" fill="#e0f2fe" />
        <rect x="43" y="26" width="1" height="4" fill="#b45309" />

        {/* Roguish Silver-Grey Mustache / Beard Tuft + Expressive Mouth */}
        <rect x="24" y="27" width="4" height="2" fill="#64748b" />
        <rect x="36" y="27" width="4" height="2" fill="#64748b" />
        <rect x="28" y="28" width="8" height="2" fill={isTalking ? '#fca5a5' : '#334155'} />
        <rect x="29" y="30" width="6" height="2" fill="#94a3b8" />

        {/* Layered Crimson Merchant Scarf with Fabric Folds */}
        <rect x="15" y="31" width="34" height="5" fill="#7c2d12" />
        <rect x="17" y="32" width="30" height="3" fill="#9a3412" />
        <rect x="19" y="32" width="12" height="2" fill="#c2410c" />
        <rect x="42" y="34" width="4" height="6" fill="#9a3412" />
        <rect x="43" y="36" width="2" height="4" fill="#c2410c" />

        {/* Indigo Tunic Shoulders & Sleeves */}
        <rect x="11" y="36" width="42" height="20" fill="#1e1b4b" />
        <rect x="13" y="37" width="38" height="19" fill="#312e81" />
        <rect x="18" y="37" width="28" height="19" fill="#3730a3" />

        {/* Heavy Stitched Leather Shopkeeper Apron */}
        <rect x="20" y="38" width="24" height="18" fill="#451a03" />
        <rect x="22" y="39" width="20" height="17" fill="#78350f" />
        <rect x="23" y="40" width="9" height="15" fill="#92400e" />
        {/* Brass Bandolier Straps + Rivets */}
        <rect x="21" y="36" width="3" height="20" fill="#b45309" />
        <rect x="40" y="36" width="3" height="20" fill="#b45309" />
        <rect x="22" y="41" width="1" height="1" fill="#fde047" />
        <rect x="41" y="41" width="1" height="1" fill="#fde047" />
        {/* Belt, Gold Buckle & Hanging Coin Pouch + Key */}
        <rect x="19" y="47" width="26" height="3" fill="#1e293b" />
        <rect x="29" y="46" width="6" height="5" fill="#f59e0b" />
        <rect x="31" y="48" width="2" height="1" fill="#78350f" />
        <rect x="24" y="49" width="4" height="5" fill="#b45309" />
        <rect x="25" y="50" width="2" height="3" fill="#d97706" />
        <rect x="37" y="49" width="2" height="4" fill="#cbd5e1" />

        {/* Stacked Gold Coins on Counter to Mordecai's Left */}
        <rect x="12" y="52" width="5" height="4" fill="#b45309" />
        <rect x="12" y="51" width="5" height="2" fill="#fbbf24" />
        <rect x="13" y="49" width="4" height="2" fill="#fde047" />

        {/* Left Arm, Brass Bracer & Hand resting on Counter */}
        <rect x="12" y="46" width="8" height="4" fill="#4338ca" />
        <rect x="11" y="49" width="6" height="2" fill="#d97706" />
        <rect x="12" y="50" width="8" height="5" fill="#94a3b8" />
        <rect x="13" y="51" width="5" height="3" fill="#cbd5e1" />
        <rect x="18" y="52" width="2" height="3" fill="#64748b" />

        {/* Right Arm & Hand Expressive Pose by Mood */}
        {mood === 'happy' || mood === 'impressed' ? (
          <>
            <rect x="45" y="40" width="8" height="6" fill="#4338ca" />
            <rect x="46" y="38" width="6" height="2" fill="#d97706" />
            <rect x="46" y="33" width="7" height="6" fill="#94a3b8" />
            <rect x="47" y="34" width="4" height="4" fill="#cbd5e1" />
            {/* Gleaming Faceted Gold Coin held aloft */}
            <rect x="47" y="25" width="7" height="7" fill="#d97706" />
            <rect x="48" y="26" width="5" height="5" fill="#fbbf24" />
            <rect x="49" y="27" width="3" height="2" fill="#fef08a" />
            <rect x="50" y="22" width="1" height="2" fill="#fef08a" />
            <rect x="55" y="28" width="2" height="1" fill="#fef08a" />
          </>
        ) : mood === 'maxed' ? (
          <>
            <rect x="45" y="40" width="8" height="6" fill="#4338ca" />
            <rect x="46" y="38" width="6" height="2" fill="#d97706" />
            <rect x="46" y="33" width="7" height="6" fill="#94a3b8" />
            <rect x="47" y="34" width="4" height="4" fill="#cbd5e1" />
            {/* Glowing Abyssal Violet Orb */}
            <rect x="47" y="25" width="7" height="7" fill="#7e22ce" />
            <rect x="48" y="26" width="5" height="5" fill="#c084fc" />
            <rect x="49" y="27" width="2" height="2" fill="#faf5ff" />
          </>
        ) : (
          <>
            <rect x="44" y="46" width="8" height="4" fill="#4338ca" />
            <rect x="46" y="49" width="6" height="2" fill="#d97706" />
            <rect x="44" y="50" width="8" height="5" fill="#94a3b8" />
            <rect x="45" y="51" width="5" height="3" fill="#cbd5e1" />
          </>
        )}
      </svg>
    </div>
  );
};

export const ShopModal: React.FC<ShopModalProps> = ({
  saveData,
  onUpdateSave,
  onClose,
  isInDungeon = false,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>('upgrades');
  const [selectedUpgradeKey, setSelectedUpgradeKey] = useState<keyof PermanentUpgrades>('maxHpLevel');
  const [selectedWeaponId, setSelectedWeaponId] = useState<WeaponType>(saveData.activeWeaponId);
  const [selectedSkinId, setSelectedSkinId] = useState<string>(saveData.activeSkinId);

  const getInitialGreeting = (): { text: string; mood: MerchantMood } => {
    if (isInDungeon) {
      return {
        text: '¿Negociando en plena cripta? Señala en el mostrador lo que necesites antes de seguir.',
        mood: 'idle',
      };
    }
    if (saveData.coins < 60) {
      return {
        text: 'Bolsillos ligeros, viajero... Aquí el acero y la pólvora se pagan con oro contante.',
        mood: 'grumpy',
      };
    }
    if (saveData.highestFloor >= 3) {
      return {
        text: `¡Ah, el superviviente del Piso ${saveData.highestFloor}! Echa un vistazo al mostrador.`,
        mood: 'happy',
      };
    }
    return {
      text: 'Bienvenido a mi armería, viajero. Toca cualquier pieza del mostrador para examinarla.',
      mood: 'idle',
    };
  };

  const initial = getInitialGreeting();
  const [merchantText, setMerchantText] = useState<string>(initial.text);
  const [displayedText, setDisplayedText] = useState<string>('');
  const [merchantMood, setMerchantMood] = useState<MerchantMood>(initial.mood);
  const [isTalking, setIsTalking] = useState<boolean>(true);
  const [dialogueShake, setDialogueShake] = useState<boolean>(false);
  const [purchaseFx, setPurchaseFx] = useState<{
    id: number;
    label: string;
    deltaText?: string;
  } | null>(null);
  const [lastPurchasedKey, setLastPurchasedKey] = useState<string | null>(null);
  const fxTimeoutRef = useRef<number | null>(null);
  const chatIndexRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (fxTimeoutRef.current) window.clearTimeout(fxTimeoutRef.current);
    };
  }, []);

  const triggerShopFx = (itemKey: string, label: string, deltaText?: string) => {
    if (fxTimeoutRef.current) window.clearTimeout(fxTimeoutRef.current);
    setPurchaseFx({ id: Date.now(), label, deltaText });
    setLastPurchasedKey(itemKey);
    fxTimeoutRef.current = window.setTimeout(() => {
      setPurchaseFx(null);
      setLastPurchasedKey(null);
    }, 950);
  };

  useEffect(() => {
    setDisplayedText('');
    setIsTalking(true);
    let idx = 0;
    const interval = setInterval(() => {
      idx++;
      setDisplayedText(merchantText.slice(0, idx));
      if (idx >= merchantText.length) {
        clearInterval(interval);
        setIsTalking(false);
      }
    }, 15);
    return () => clearInterval(interval);
  }, [merchantText]);

  const speak = (
    text: string,
    mood: MerchantMood = 'idle',
    soundMood: 'normal' | 'happy' | 'grumpy' = 'normal',
    shake = false
  ) => {
    setMerchantText(text);
    setMerchantMood(mood);
    soundManager.playMerchantTalk(soundMood);
    if (shake) {
      setDialogueShake(true);
      setTimeout(() => setDialogueShake(false), 350);
    }
  };

  const upgradeConfigs: {
    key: keyof PermanentUpgrades;
    name: string;
    shortName: string;
    description: string;
    inspectPitch: string;
    statLabel: (lvl: number) => string;
    basePrice: number;
    maxLevel: number;
  }[] = useMemo(
    () => [
      {
        key: 'maxHpLevel',
        name: 'Coraza Vital',
        shortName: 'Coraza',
        description: '+20 de Vida Máxima permanente en cada incursión.',
        inspectPitch: 'Placas remachadas con rubí abisal. Cada nivel suma +20 HP permanentes.',
        statLabel: (lvl) => `${100 + lvl * 20} HP base`,
        basePrice: 75,
        maxLevel: 5,
      },
      {
        key: 'meleeDamageLevel',
        name: 'Afilado Sangriento',
        shortName: 'Afilado',
        description: '+4 daño base en los tajos de tu espada.',
        inspectPitch: 'Piedra de amolar maldita. Sube el golpe directo de tu hoja en +4.',
        statLabel: (lvl) => `${25 + lvl * 4} daño tajo`,
        basePrice: 85,
        maxLevel: 5,
      },
      {
        key: 'meleeRangeLevel',
        name: 'Alcance de Hoja',
        shortName: 'Alcance',
        description: '+5 px de radio de tajo para barrer proyectiles.',
        inspectPitch: 'Extiende el arco de tu espada para cortar amenazas y bloquear disparos.',
        statLabel: (lvl) => `${60 + lvl * 5} px radio`,
        basePrice: 75,
        maxLevel: 5,
      },
      {
        key: 'gunDamageLevel',
        name: 'Pólvora Perforante',
        shortName: 'Pólvora',
        description: '+12% daño total y +3% de golpe crítico.',
        inspectPitch: 'Grano negro de las profundidades. Más pegada en cada disparo.',
        statLabel: (lvl) => `+${lvl * 12}% daño`,
        basePrice: 95,
        maxLevel: 5,
      },
      {
        key: 'reloadSpeedLevel',
        name: 'Manos Rápidas',
        shortName: 'Recarga',
        description: 'Reduce el tiempo de recarga en 12% acumulado.',
        inspectPitch: 'Engranaje de tambor aceitado para recargar antes de que cierren paso.',
        statLabel: (lvl) => `-${lvl * 12}% recarga`,
        basePrice: 65,
        maxLevel: 5,
      },
      {
        key: 'speedLevel',
        name: 'Botas del Viento',
        shortName: 'Botas',
        description: '+16 velocidad de movimiento para esquivar oleadas.',
        inspectPitch: 'Suelas silenciosas y ligeras para bailar entre lluvias de balas.',
        statLabel: (lvl) => `${195 + lvl * 16} vel.`,
        basePrice: 60,
        maxLevel: 5,
      },
      {
        key: 'ammoCapLevel',
        name: 'Cartuchera de Élite',
        shortName: 'Cartuchera',
        description: '+20% probabilidad de hallar munición al derrotar.',
        inspectPitch: 'Saca más cartuchos de los enemigos caídos antes de quedarte seco.',
        statLabel: (lvl) => `+${lvl * 20}% botín`,
        basePrice: 70,
        maxLevel: 5,
      },
      {
        key: 'magnetRangeLevel',
        name: 'Imán de Tesoros',
        shortName: 'Imán',
        description: '+24 px de atracción para oro, balas y llaves.',
        inspectPitch: 'Piedra imán encantada que atrae monedas y llaves a tus botas.',
        statLabel: (lvl) => `+${lvl * 24} px imán`,
        basePrice: 65,
        maxLevel: 5,
      },
    ],
    []
  );

  const weaponList = useMemo(() => Object.values(WEAPON_DEFS), []);

  const getUpgradeReaction = (key: keyof PermanentUpgrades, newLevel: number, isNowMax: boolean): string => {
    if (isNowMax) {
      return '¡Nivel máximo alcanzado! Ya no queda ni una gota de poder que exprimirle a esa pieza.';
    }
    switch (key) {
      case 'maxHpLevel':
        return newLevel >= 3
          ? '¡Más duro que los muros de la cripta! Ahora aguantarás otra oleada más.'
          : 'Buena coraza. Ha detenido golpes de horrores peores que los de abajo.';
      case 'meleeDamageLevel':
        return 'He pasado tu filo por piedra abisal. Ahora cada corte deja huella.';
      case 'meleeRangeLevel':
        return 'Un arco más amplio marca la diferencia entre recibir una bala o bloquearla.';
      case 'gunDamageLevel':
        return '¡Pólvora maldita de primera! Tus disparos harán temblar a los guardianes.';
      case 'reloadSpeedLevel':
        return 'Recargar lento en la oscuridad es fatal. Tus manos volarán ahora.';
      case 'speedLevel':
        return 'Ligeras como la bruma. Ideales para rodar entre lluvias de proyectiles.';
      case 'ammoCapLevel':
        return 'Más munición de los caídos. No hay peor sonido que un cargador vacío.';
      case 'magnetRangeLevel':
        return 'Un buen explorador nunca deja monedas atrás. El oro vendrá directo a ti.';
      default:
        return '¡Trato hecho! Que te sirva bien en la oscuridad.';
    }
  };

  const handleBuyUpgrade = (key: keyof PermanentUpgrades, price: number, maxLevel: number) => {
    const currentLvl = saveData.upgrades[key];
    if (currentLvl >= maxLevel) {
      speak('Eso ya está al límite de su poder. Elige otra pieza del mostrador.', 'maxed', 'normal');
      return;
    }
    if (saveData.coins < price) {
      soundManager.playError();
      speak(
        `¡Eh, quieto! Te faltan ${price - saveData.coins} monedas de oro. ¡Ve a saquear primero!`,
        'grumpy',
        'grumpy',
        true
      );
      return;
    }
    const nextLevel = currentLvl + 1;
    const newSave: SaveData = {
      ...saveData,
      coins: saveData.coins - price,
      upgrades: {
        ...saveData.upgrades,
        [key]: nextLevel,
      },
    };
    SaveManager.save(newSave);
    onUpdateSave(newSave);
    soundManager.playShopPurchase();
    triggerShopFx(key, `Nv. ${nextLevel}`, `-${price}`);

    const isNowMax = nextLevel >= maxLevel;
    speak(getUpgradeReaction(key, nextLevel, isNowMax), isNowMax ? 'maxed' : 'happy', 'happy');
  };

  const handleEquipSkin = (skin: CharacterSkin) => {
    const isUnlocked = saveData.unlockedSkins.includes(skin.id);
    if (isUnlocked) {
      if (saveData.activeSkinId === skin.id) {
        speak(`Ya llevas puesto el atuendo "${skin.name}". Te sienta imponente.`, 'idle', 'normal');
        return;
      }
      const newSave = { ...saveData, activeSkinId: skin.id };
      SaveManager.save(newSave);
      onUpdateSave(newSave);
      soundManager.playPickup('key');
      speak(`¡Buen cambio! Con "${skin.name}" infundirás respeto en cada sala.`, 'happy', 'normal');
      return;
    }

    if (saveData.coins < skin.price) {
      soundManager.playError();
      speak(
        `"${skin.name}" cuesta ${skin.price} de oro. Vuelve cuando tus bolsillos pesen más.`,
        'grumpy',
        'grumpy',
        true
      );
      return;
    }

    const newSave: SaveData = {
      ...saveData,
      coins: saveData.coins - skin.price,
      unlockedSkins: [...saveData.unlockedSkins, skin.id],
      activeSkinId: skin.id,
    };
    SaveManager.save(newSave);
    onUpdateSave(newSave);
    soundManager.playShopPurchase();
    triggerShopFx(skin.id, skin.name, `-${skin.price}`);

    const skinReactions: Record<string, string> = {
      crimson_knight: '¡Vaya porte! Ese manto carmesí intimidará hasta a los esqueletos.',
      shadow_stalker: 'Te fundes con la penumbra del abismo... hasta a mí me das escalofríos.',
      celestial_slayer: 'Demasiada luz dorada para mis ojos, pero reconozco que impone respeto.',
      crypt_god: '¡¿El atuendo del Dios de la Cripta?! Mis respetos, leyenda viviente.',
      academy_ace: '¡Qué estilazo! Esa chaqueta universitaria y el pelo alborotado imponen presencia.',
    };
    speak(
      skinReactions[skin.id] || `¡Excelente compra! Luce ese nuevo atuendo de ${skin.name}.`,
      skin.id === 'crypt_god' || skin.id === 'academy_ace' ? 'impressed' : 'happy',
      'happy'
    );
  };

  const handleEquipWeapon = (weaponId: WeaponType) => {
    const isUnlocked = saveData.unlockedWeapons.includes(weaponId);
    if (isUnlocked) {
      if (saveData.activeWeaponId === weaponId) {
        speak(`Ya empuñas "${WEAPON_DEFS[weaponId].name}". ¡Sal ahí y pruébala!`, 'idle', 'normal');
        return;
      }
      const newSave = { ...saveData, activeWeaponId: weaponId };
      SaveManager.save(newSave);
      onUpdateSave(newSave);
      soundManager.playReload();

      const equipLines: Record<WeaponType, string> = {
        sword: 'Acero puro y bloqueo de balas. Ideal para duelos cercanos.',
        revolver: 'El clásico Cañón de Mano. Preciso y limpio a cualquier distancia.',
        shotgun: 'El Trabuco de Hueso barre pasillos a distancia media con cinco perdigones.',
        plasma: 'Energía del vacío lista. Sus rayos atraviesan filas enteras.',
        launcher: '¡Cuidado donde apuntas con el Lanzabombas, que aquí hay mercancía frágil!',
      };
      speak(equipLines[weaponId], 'happy', 'normal');
      return;
    }

    const price = weaponId === 'plasma' ? 180 : 320;
    if (saveData.coins < price) {
      soundManager.playError();
      speak(
        `¡Ni lo sueñes! "${WEAPON_DEFS[weaponId].name}" vale ${price} monedas de oro.`,
        'grumpy',
        'grumpy',
        true
      );
      return;
    }

    const newSave: SaveData = {
      ...saveData,
      coins: saveData.coins - price,
      unlockedWeapons: [...saveData.unlockedWeapons, weaponId],
      activeWeaponId: weaponId,
    };
    SaveManager.save(newSave);
    onUpdateSave(newSave);
    soundManager.playShopPurchase();
    triggerShopFx(weaponId, WEAPON_DEFS[weaponId].name, `-${price}`);

    if (weaponId === 'plasma') {
      speak('¡La Vara Arcana del Vacío! Sus disparos atraviesan carne y piedra.', 'impressed', 'happy');
    } else if (weaponId === 'launcher') {
      speak('¡El Lanzabombas de Sangre! Haz que tiemble toda la sala.', 'impressed', 'happy');
    } else {
      speak(`¡Has desbloqueado ${WEAPON_DEFS[weaponId].name}! Úsala con sabiduría.`, 'happy', 'happy');
    }
  };

  const handleChatClick = () => {
    const chatter: { text: string; mood: MerchantMood }[] = [
      {
        text: 'Consejo gratis: la escopeta brilla a corta y media distancia; la espada bloquea balas.',
        mood: 'idle',
      },
      {
        text: 'En Difícil los monstruos pegan más duro, pero sueltan 50% más oro para mi mostrador.',
        mood: 'impressed',
      },
      {
        text: `Llevas ${saveData.totalKills} bajas acumuladas. ¡Cada monstruo caído trae oro fresco!`,
        mood: 'happy',
      },
      {
        text: 'Usa la voltereta justo cuando un jefe lance su anillo expansivo para atravesar el peligro.',
        mood: 'idle',
      },
      {
        text: '¿Que de dónde saco estas armas? Digamos que sus dueños anteriores ya no vuelven.',
        mood: 'grumpy',
      },
    ];
    const entry = chatter[chatIndexRef.current % chatter.length];
    chatIndexRef.current++;
    speak(entry.text, entry.mood, 'normal');
  };

  const handleHeroInspect = () => {
    const currentSkinObj = CHARACTER_SKINS.find((s) => s.id === saveData.activeSkinId) || CHARACTER_SKINS[0];
    const currentWepObj = WEAPON_DEFS[saveData.activeWeaponId];
    speak(
      `Llevas puesto "${currentSkinObj.name}" y empuñas "${currentWepObj.name}". Buena combinación, viajero.`,
      'impressed',
      'normal'
    );
  };

  const handleTabSwitch = (tab: ShopTab) => {
    setActiveTab(tab);
    if (tab === 'upgrades') {
      speak('Reliquias de forja sobre el mostrador. Fortalecen cuerpo y equipo para siempre.', 'idle', 'normal');
    } else if (tab === 'skins') {
      speak('Armaduras y atuendos en exhibición. Cambian tu porte y el filo de tu hoja.', 'idle', 'normal');
    } else {
      speak('Mi armero personal. Elige un arma del mostrador para compararla o equiparla.', 'happy', 'normal');
    }
  };

  const selectUpgrade = (cfg: (typeof upgradeConfigs)[number]) => {
    setSelectedUpgradeKey(cfg.key);
    speak(cfg.inspectPitch, 'idle', 'normal');
  };

  const selectWeapon = (wId: WeaponType) => {
    setSelectedWeaponId(wId);
    const w = WEAPON_DEFS[wId];
    const price = wId === 'plasma' ? 180 : 320;
    const unlocked = saveData.unlockedWeapons.includes(wId);
    if (unlocked) {
      speak(`${w.name}: ${w.description}`, 'happy', 'normal');
    } else {
      speak(`${w.name} cuesta ${price} monedas de oro. ${w.description}`, 'idle', 'normal');
    }
  };

  const selectSkin = (skin: CharacterSkin) => {
    setSelectedSkinId(skin.id);
    const unlocked = saveData.unlockedSkins.includes(skin.id);
    if (unlocked) {
      speak(`"${skin.name}" — Hoja ${skin.swordName}. Lista para equipar cuando quieras.`, 'happy', 'normal');
    } else {
      speak(
        `"${skin.name}": disponible en tienda por ${skin.price} monedas de oro.`,
        'idle',
        'normal'
      );
    }
  };

  const stepSelection = (dir: -1 | 1) => {
    if (activeTab === 'upgrades') {
      const idx = upgradeConfigs.findIndex((u) => u.key === selectedUpgradeKey);
      const next = upgradeConfigs[(idx + dir + upgradeConfigs.length) % upgradeConfigs.length];
      selectUpgrade(next);
    } else if (activeTab === 'weapons') {
      const idx = weaponList.findIndex((w) => w.id === selectedWeaponId);
      const next = weaponList[(idx + dir + weaponList.length) % weaponList.length];
      selectWeapon(next.id);
    } else {
      const idx = CHARACTER_SKINS.findIndex((s) => s.id === selectedSkinId);
      const next = CHARACTER_SKINS[(idx + dir + CHARACTER_SKINS.length) % CHARACTER_SKINS.length];
      selectSkin(next);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepSelection(-1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepSelection(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const activeSkin = CHARACTER_SKINS.find((s) => s.id === saveData.activeSkinId) || CHARACTER_SKINS[0];

  /* Active inspected item details for the bottom counter ledger */
  const inspectedUpgrade =
    upgradeConfigs.find((u) => u.key === selectedUpgradeKey) || upgradeConfigs[0];
  const inspectedUpgradeLvl = saveData.upgrades[inspectedUpgrade.key];
  const inspectedUpgradeMax = inspectedUpgradeLvl >= inspectedUpgrade.maxLevel;
  const inspectedUpgradeCost = Math.round(
    inspectedUpgrade.basePrice * Math.pow(1.65, inspectedUpgradeLvl)
  );
  const canAffordUpgrade = saveData.coins >= inspectedUpgradeCost && !inspectedUpgradeMax;

  const inspectedWeapon = WEAPON_DEFS[selectedWeaponId] || weaponList[0];
  const weaponUnlocked = saveData.unlockedWeapons.includes(inspectedWeapon.id);
  const weaponEquipped = saveData.activeWeaponId === inspectedWeapon.id;
  const weaponPrice = inspectedWeapon.id === 'plasma' ? 180 : 320;
  const canAffordWeapon = saveData.coins >= weaponPrice;
  const weaponTotalDmg = inspectedWeapon.damage * inspectedWeapon.pellets;

  const inspectedSkin =
    CHARACTER_SKINS.find((s) => s.id === selectedSkinId) || CHARACTER_SKINS[0];
  const skinUnlocked = saveData.unlockedSkins.includes(inspectedSkin.id);
  const skinEquipped = saveData.activeSkinId === inspectedSkin.id;
  const canAffordSkin = saveData.coins >= inspectedSkin.price;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040508]/90 backdrop-blur-md p-2.5 sm:p-4 pt-[max(0.65rem,env(safe-area-inset-top))] pb-[max(0.65rem,env(safe-area-inset-bottom))] animate-in fade-in duration-150">
      {/* Cuphead-inspired Physical Pixel-Art Shop Diorama Frame */}
      <div className="relative bg-[#151110] border-[3px] border-[#6b4728] border-b-[6px] border-b-[#0a0705] rounded-xl w-full max-w-4xl max-h-[94dvh] flex flex-col shadow-[0_28px_80px_rgba(0,0,0,0.95)] overflow-hidden">
        {/* 1. Timber Roof Header + Gold Pouch + Close Door */}
        <div
          className="relative z-20 flex flex-wrap sm:flex-nowrap justify-between items-center gap-2 px-3.5 sm:px-5 py-2.5 border-b-4 border-[#2b1a0e] bg-[#2a1a10]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 2px, transparent 2px, transparent 42px)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <svg viewBox="0 0 12 14" className="w-6 h-7 pixel-art shrink-0" shapeRendering="crispEdges" aria-hidden="true">
              <rect x="5" y="0" width="2" height="2" fill="#78716c" />
              <rect x="3" y="2" width="6" height="2" fill="#92400e" />
              <rect x="3" y="4" width="6" height="6" fill="#f59e0b" />
              <rect x="4" y="5" width="4" height="4" fill="#fef08a" />
              <rect x="3" y="10" width="6" height="2" fill="#78350f" />
            </svg>
            <h2 className="font-pixel text-[11px] sm:text-sm text-amber-100 uppercase tracking-wide truncate">
              {isInDungeon ? 'Bazar de la Cripta' : 'Armería de Mordecai'}
            </h2>
          </div>

          {/* Hanging Wooden Signboard Shelf Tabs */}
          <div className="order-3 sm:order-2 w-full sm:w-auto flex items-center gap-1.5 bg-[#120b07] p-1 rounded-lg border border-[#4e321b]">
            <button
              type="button"
              onClick={() => handleTabSwitch('upgrades')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded font-pixel text-[8px] sm:text-[9px] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'upgrades'
                  ? 'bg-amber-500 text-slate-950 font-bold border-b-2 border-amber-800'
                  : 'text-amber-100/70 hover:text-white hover:bg-[#2a1c12]'
              }`}
            >
              Forja
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('weapons')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded font-pixel text-[8px] sm:text-[9px] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'weapons'
                  ? 'bg-sky-400 text-slate-950 font-bold border-b-2 border-sky-800'
                  : 'text-amber-100/70 hover:text-white hover:bg-[#2a1c12]'
              }`}
            >
              Armero ({saveData.unlockedWeapons.length}/5)
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('skins')}
              className={`flex-1 sm:flex-initial px-3 py-1.5 rounded font-pixel text-[8px] sm:text-[9px] uppercase transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'skins'
                  ? 'bg-purple-500 text-white font-bold border-b-2 border-purple-900'
                  : 'text-amber-100/70 hover:text-white hover:bg-[#2a1c12]'
              }`}
            >
              Atuendos ({saveData.unlockedSkins.length}/{CHARACTER_SKINS.length})
            </button>
          </div>

          <div className="order-2 sm:order-3 flex items-center gap-2 shrink-0 relative">
            {purchaseFx && (
              <div
                key={purchaseFx.id}
                className="pointer-events-none absolute -top-2 right-12 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#18120c] border-2 border-amber-400 shadow-[0_6px_18px_rgba(0,0,0,0.85)] animate-shop-burst"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-pixel text-[8px] text-amber-200 uppercase">
                  {purchaseFx.label}
                </span>
                {purchaseFx.deltaText && (
                  <span className="font-mono text-xs text-rose-400 font-bold">
                    {purchaseFx.deltaText}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 bg-[#120d09] border-2 border-[#8c6443] border-b-2 border-b-black px-2.5 py-1 rounded-lg shadow-inner">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="font-mono text-sm text-amber-300 font-bold tabular-nums">
                {saveData.coins}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-amber-100/80 hover:text-white p-2 rounded-lg bg-[#1d120c] hover:bg-[#3a2315] border border-[#6b4728] border-b-2 border-b-black cursor-pointer active:translate-y-[1px] transition-colors"
              aria-label="Cerrar tienda"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* 2. Scrollable Physical Shop Interior Stage */}
        <div className="flex-1 overflow-y-auto flex flex-col justify-between bg-[#141113]">
          {/* A. UPPER CUPHEAD-STYLE SHOP ROOM BACKDROP (Wall + Props + Mordecai + Speech Bubble + Hero) */}
          <div
            className="relative px-3 sm:px-5 pt-4 pb-0 overflow-hidden border-b-2 border-[#3b2413]"
            style={{
              backgroundColor: '#171316',
              backgroundImage:
                'radial-gradient(circle at 18% 22%, rgba(245,158,11,0.22) 0%, transparent 40%), radial-gradient(circle at 86% 24%, rgba(245,158,11,0.18) 0%, transparent 38%), repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, transparent 2px, transparent 24px), repeating-linear-gradient(90deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 48px)',
            }}
          >
            {/* Left & Right Vertical Timber Support Pillars */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-3 sm:w-4 bg-[#2e1c0f] border-r-2 border-[#160d07]" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-3 sm:w-4 bg-[#2e1c0f] border-l-2 border-[#160d07]" />

            {/* Hanging Swaying Brass Lanterns */}
            <div className="pointer-events-none absolute top-0 left-6 sm:left-10 animate-lantern-sway opacity-90">
              <svg viewBox="0 0 12 20" className="w-5 h-9 pixel-art" shapeRendering="crispEdges">
                <rect x="5" y="0" width="2" height="5" fill="#475569" />
                <rect x="3" y="5" width="6" height="2" fill="#78350f" />
                <rect x="3" y="7" width="6" height="7" fill="#f59e0b" />
                <rect x="4" y="8" width="4" height="5" fill="#fef08a" />
                <rect x="3" y="14" width="6" height="2" fill="#78350f" />
              </svg>
            </div>
            <div className="pointer-events-none absolute top-0 right-6 sm:right-10 animate-lantern-sway opacity-90">
              <svg viewBox="0 0 12 20" className="w-5 h-9 pixel-art" shapeRendering="crispEdges">
                <rect x="5" y="0" width="2" height="5" fill="#475569" />
                <rect x="3" y="5" width="6" height="2" fill="#78350f" />
                <rect x="3" y="7" width="6" height="7" fill="#f59e0b" />
                <rect x="4" y="8" width="4" height="5" fill="#fef08a" />
                <rect x="3" y="14" width="6" height="2" fill="#78350f" />
              </svg>
            </div>

            {/* Decorative Back-Wall Wooden Props Shelf behind Mordecai & Speech Bubble */}
            <div className="pointer-events-none relative mx-auto max-w-2xl hidden sm:flex items-end justify-between px-12 pb-1 opacity-75">
              {/* Left wall shelf with bottles & scroll */}
              <div className="flex flex-col items-start">
                <div className="flex items-end gap-2 px-2">
                  <svg viewBox="0 0 8 10" className="w-4 h-5 pixel-art" shapeRendering="crispEdges">
                    <rect x="3" y="0" width="2" height="2" fill="#d97706" />
                    <rect x="2" y="2" width="4" height="7" fill="#dc2626" />
                    <rect x="3" y="4" width="1" height="3" fill="#fca5a5" />
                  </svg>
                  <svg viewBox="0 0 8 10" className="w-4 h-5 pixel-art" shapeRendering="crispEdges">
                    <rect x="3" y="1" width="2" height="2" fill="#94a3b8" />
                    <rect x="2" y="3" width="4" height="6" fill="#0ea5e9" />
                    <rect x="3" y="4" width="1" height="3" fill="#bae6fd" />
                  </svg>
                  <svg viewBox="0 0 12 8" className="w-5 h-3.5 pixel-art" shapeRendering="crispEdges">
                    <rect x="1" y="2" width="10" height="5" fill="#d6b88d" />
                    <rect x="0" y="1" width="2" height="7" fill="#b48a5a" />
                    <rect x="10" y="1" width="2" height="7" fill="#b48a5a" />
                  </svg>
                </div>
                <div className="w-24 h-1.5 bg-[#5a3619] border-b-2 border-[#29170a]" />
              </div>

              {/* Center wall plaque with crossed pixel daggers */}
              <svg viewBox="0 0 24 14" className="w-12 h-7 pixel-art" shapeRendering="crispEdges">
                <rect x="4" y="2" width="16" height="10" fill="#452814" />
                <rect x="5" y="3" width="14" height="8" fill="#5e371b" />
                <rect x="7" y="4" width="2" height="6" fill="#cbd5e1" />
                <rect x="15" y="4" width="2" height="6" fill="#cbd5e1" />
                <rect x="10" y="5" width="4" height="4" fill="#fbbf24" />
              </svg>

              {/* Right wall shelf with emerald flask & gold bars */}
              <div className="flex flex-col items-end">
                <div className="flex items-end gap-2 px-2">
                  <svg viewBox="0 0 10 8" className="w-4 h-3.5 pixel-art" shapeRendering="crispEdges">
                    <rect x="1" y="4" width="4" height="3" fill="#eab308" />
                    <rect x="5" y="4" width="4" height="3" fill="#ca8a04" />
                    <rect x="3" y="1" width="4" height="3" fill="#fde047" />
                  </svg>
                  <svg viewBox="0 0 8 10" className="w-4 h-5 pixel-art" shapeRendering="crispEdges">
                    <rect x="3" y="0" width="2" height="2" fill="#92400e" />
                    <rect x="2" y="2" width="4" height="7" fill="#10b981" />
                    <rect x="3" y="4" width="1" height="3" fill="#a7f3d0" />
                  </svg>
                </div>
                <div className="w-24 h-1.5 bg-[#5a3619] border-b-2 border-[#29170a]" />
              </div>
            </div>

            {/* Interactive Character Row: Mordecai behind Counter + Parchment Speech Bubble + Hero Standing Beside Counter */}
            <div className="relative z-10 flex items-end justify-between gap-2 sm:gap-4 px-2 sm:px-4 pt-1">
              {/* Mordecai Waist-Up Standing Behind Counter */}
              <button
                type="button"
                onClick={handleChatClick}
                className="group relative flex flex-col items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 active:scale-[0.97] transition-transform"
                title="Hablar con Mordecai"
              >
                <MordecaiCounterSprite mood={merchantMood} isTalking={isTalking} />
              </button>

              {/* Cuphead-Style Cream Parchment Speech Bubble */}
              <button
                type="button"
                onClick={() => {
                  if (isTalking) {
                    setDisplayedText(merchantText);
                    setIsTalking(false);
                  } else {
                    handleChatClick();
                  }
                }}
                className={`relative flex-1 mb-2.5 sm:mb-3 text-left rounded-lg border-2 border-b-4 px-3 py-2 sm:px-4 sm:py-2.5 cursor-pointer transition-colors shadow-[0_6px_16px_rgba(0,0,0,0.65)] ${
                  dialogueShake
                    ? 'bg-[#fee2e2] border-red-700 border-b-red-950 text-red-950'
                    : 'bg-[#efe2c6] border-[#6b4423] border-b-[#3b220e] text-[#22150c] hover:bg-[#f6ebd3]'
                }`}
              >
                {/* Pixel Speech Tail pointing left to Mordecai */}
                <span
                  aria-hidden="true"
                  className={`hidden sm:block absolute -left-2.5 bottom-3 w-3 h-3 rotate-45 border-l-2 border-b-2 ${
                    dialogueShake
                      ? 'bg-[#fee2e2] border-red-700'
                      : 'bg-[#efe2c6] border-[#6b4423]'
                  }`}
                />
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="font-pixel text-[8px] uppercase tracking-wider text-[#6e3f19]">
                    Mordecai
                  </span>
                  <span className="text-[10px] font-sans font-semibold text-[#7a4b24] flex items-center gap-1">
                    <MessageSquare className="w-3 h-3" />
                    {isTalking ? 'Saltar' : 'Charlar'}
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] font-sans font-medium leading-snug min-h-[34px]">
                  “{displayedText}”
                </p>
              </button>

              {/* Your Hero Standing in Front/Right of the Shop Counter */}
              <button
                type="button"
                onClick={handleHeroInspect}
                className="hidden sm:flex flex-col items-center shrink-0 mb-0.5 cursor-pointer group focus-visible:outline-2 focus-visible:outline-amber-400 active:scale-[0.97] transition-transform"
                title="Tu personaje equipado"
              >
                <div className="relative bg-[#100d0f]/75 border-2 border-[#4b3828] rounded-t-lg px-1.5 pt-1 shadow-inner">
                  <HeroPreviewCanvas
                    skin={activeSkin}
                    weapon={saveData.activeWeaponId}
                    size={72}
                    animateWalk={true}
                  />
                </div>
                <div className="w-full text-center bg-[#2b2017] border border-t-0 border-[#5c432d] rounded-b px-1.5 py-0.5">
                  <span className="font-pixel text-[7px] text-amber-200 uppercase block truncate max-w-[78px]">
                    Tú
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* B. THE PHYSICAL OAK SHOP COUNTER & MERCHANDISE SHELF */}
          <div
            className="relative px-3 sm:px-5 pt-3 pb-3.5 border-b-[6px] border-[#1f1208]"
            style={{
              background:
                'linear-gradient(180deg, #8b5426 0%, #6f401a 52%, #4a2910 53%, #361d0b 100%)',
              boxShadow: 'inset 0 2px 0 rgba(255, 214, 153, 0.3)',
            }}
          >
            {/* Brass Corner Nails on Counter Edge */}
            <span aria-hidden="true" className="hidden sm:block absolute top-2 left-2.5 w-2 h-2 rounded-full bg-amber-400/80 border border-black" />
            <span aria-hidden="true" className="hidden sm:block absolute top-2 right-2.5 w-2 h-2 rounded-full bg-amber-400/80 border border-black" />

            {/* COUNTER MERCHANDISE: UPGRADES (8 Forge Relics) */}
            {activeTab === 'upgrades' && (
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {upgradeConfigs.map((cfg) => {
                  const lvl = saveData.upgrades[cfg.key];
                  const isMax = lvl >= cfg.maxLevel;
                  const cost = Math.round(cfg.basePrice * Math.pow(1.65, lvl));
                  const isSelected = selectedUpgradeKey === cfg.key;
                  const justBought = lastPurchasedKey === cfg.key;

                  return (
                    <button
                      key={cfg.key}
                      type="button"
                      onClick={() => selectUpgrade(cfg)}
                      className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-amber-300 ${
                        isSelected ? '-translate-y-1.5 scale-[1.03]' : 'hover:-translate-y-0.5'
                      }`}
                    >
                      {/* Velvet Display Pad + Relic */}
                      <div
                        className={`w-full rounded-t-lg border-2 px-1.5 pt-2 pb-1.5 flex flex-col items-center justify-center relative transition-colors ${
                          justBought
                            ? 'bg-[#3d2614] border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                            : isSelected
                            ? 'bg-[#36161d] border-amber-400 shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                            : 'bg-[#261217] border-[#5b3b22] group-hover:border-[#9e6f45]'
                        }`}
                      >
                        <UpgradePixelIcon upgradeKey={cfg.key} className="w-9 h-9 sm:w-10 sm:h-10" />
                        {/* 5 Tiny Brass Level Rivets */}
                        <div className="flex gap-0.5 mt-1">
                          {Array.from({ length: cfg.maxLevel }).map((_, i) => (
                            <span
                              key={i}
                              className={`w-1.5 h-1.5 rounded-xs ${
                                i < lvl ? 'bg-amber-400' : 'bg-black/60 border border-[#5e4430]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Hanging Parchment Price Tag Clipped to Counter Front */}
                      <div
                        className={`w-[92%] -mt-0.5 rounded-b border border-b-2 px-1 py-1 text-center shadow-md ${
                          isMax
                            ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                            : isSelected
                            ? 'bg-[#f6e8cb] border-[#6b4423] text-[#2a1608]'
                            : 'bg-[#dfd0b1] border-[#4b2f16] text-[#2a1608]'
                        }`}
                      >
                        <span className="block font-sans text-[10px] font-bold truncate leading-tight">
                          {cfg.shortName}
                        </span>
                        <span className="font-mono text-[10px] font-extrabold leading-none flex items-center justify-center gap-0.5 mt-0.5">
                          {isMax ? (
                            'MAX'
                          ) : (
                            <>
                              <Coins className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                              {cost}
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* COUNTER MERCHANDISE: WEAPONS (5 Arsenal Trays) */}
            {activeTab === 'weapons' && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                {weaponList.map((w) => {
                  const unlocked = saveData.unlockedWeapons.includes(w.id);
                  const equipped = saveData.activeWeaponId === w.id;
                  const price = w.id === 'plasma' ? 180 : 320;
                  const isSelected = selectedWeaponId === w.id;
                  const justBought = lastPurchasedKey === w.id;

                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => selectWeapon(w.id)}
                      className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-sky-300 ${
                        isSelected ? '-translate-y-1.5 scale-[1.03]' : 'hover:-translate-y-0.5'
                      }`}
                    >
                      <div
                        className={`w-full rounded-t-lg border-2 px-2 py-2 flex flex-col items-center justify-center relative min-h-[62px] ${
                          justBought
                            ? 'bg-[#1c3244] border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                            : isSelected
                            ? 'bg-[#36161d] border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.4)]'
                            : equipped
                            ? 'bg-[#172838] border-sky-500/75'
                            : 'bg-[#261217] border-[#5b3b22] group-hover:border-[#9e6f45]'
                        }`}
                      >
                        {!unlocked && (
                          <Lock className="w-3 h-3 text-amber-300/90 absolute top-1.5 right-1.5" />
                        )}
                        <WeaponPreviewCanvas
                          weapon={w.id}
                          swordColor={activeSkin.swordColor}
                          skinId={activeSkin.id}
                          width={74}
                          height={40}
                        />
                      </div>

                      <div
                        className={`w-[94%] -mt-0.5 rounded-b border border-b-2 px-1.5 py-1 text-center shadow-md ${
                          equipped
                            ? 'bg-sky-950 border-sky-400 text-sky-200'
                            : unlocked
                            ? 'bg-[#e6d7b8] border-[#4b2f16] text-[#26160a]'
                            : isSelected
                            ? 'bg-[#f6e8cb] border-[#6b4423] text-[#2a1608]'
                            : 'bg-[#d8c6a2] border-[#4b2f16] text-[#2a1608]'
                        }`}
                      >
                        <span className="block font-sans text-[10px] sm:text-[11px] font-bold truncate leading-tight">
                          {w.name}
                        </span>
                        <span className="font-mono text-[10px] font-extrabold leading-none flex items-center justify-center gap-0.5 mt-0.5">
                          {equipped ? (
                            'EN USO'
                          ) : unlocked ? (
                            'EN ARMERO'
                          ) : (
                            <>
                              <Coins className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                              {price}
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* COUNTER MERCHANDISE: SKINS (6 Mannequin Busts) */}
            {activeTab === 'skins' && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {CHARACTER_SKINS.map((skin) => {
                  const unlocked = saveData.unlockedSkins.includes(skin.id);
                  const equipped = saveData.activeSkinId === skin.id;
                  const isSelected = selectedSkinId === skin.id;
                  const justBought = lastPurchasedKey === skin.id;

                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => selectSkin(skin)}
                      className={`group relative flex flex-col items-center cursor-pointer transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-purple-300 ${
                        isSelected ? '-translate-y-1.5 scale-[1.03]' : 'hover:-translate-y-0.5'
                      }`}
                    >
                      <div
                        className={`w-full rounded-t-lg border-2 px-2 py-1.5 flex flex-col items-center justify-center relative min-h-[68px] ${
                          justBought
                            ? 'bg-[#361c47] border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.55)]'
                            : isSelected
                            ? 'bg-[#281b35] border-purple-400 shadow-[0_0_14px_rgba(192,132,252,0.4)]'
                            : equipped
                            ? 'bg-[#1f162c] border-purple-500/75'
                            : 'bg-[#16151c] border-[#5b3b22] group-hover:border-[#9e6f45]'
                        }`}
                      >
                        {!unlocked && (
                          <Lock className="w-3 h-3 text-amber-300/90 absolute top-1.5 right-1.5" />
                        )}
                        <HeroPreviewCanvas
                          skin={skin}
                          weapon={saveData.activeWeaponId}
                          size={54}
                          animateWalk={isSelected || equipped}
                        />
                      </div>

                      <div
                        className={`w-[94%] -mt-0.5 rounded-b border border-b-2 px-1.5 py-1 text-center shadow-md ${
                          equipped
                            ? 'bg-purple-950 border-purple-400 text-purple-200'
                            : unlocked
                            ? 'bg-[#e6d7b8] border-[#4b2f16] text-[#26160a]'
                            : isSelected
                            ? 'bg-[#f6e8cb] border-[#6b4423] text-[#2a1608]'
                            : 'bg-[#d8c6a2] border-[#4b2f16] text-[#2a160a]'
                        }`}
                      >
                        <span className="block font-sans text-[10px] sm:text-[11px] font-bold truncate leading-tight">
                          {skin.name}
                        </span>
                        <span className="font-mono text-[10px] font-extrabold leading-none flex items-center justify-center gap-0.5 mt-0.5">
                          {equipped ? (
                            'EN USO'
                          ) : unlocked ? (
                            'LISTO'
                          ) : (
                            <>
                              <Coins className="w-2.5 h-2.5 text-amber-700 shrink-0" />
                              {skin.price}
                            </>
                          )}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* C. BOTTOM COUNTERTOP LEDGER / ITEM INSPECTION & PURCHASE DOCK */}
          <div className="bg-[#11131a] px-3.5 sm:px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
            {/* Step Left + Inspected Item Details + Step Right */}
            <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => stepSelection(-1)}
                className="w-10 h-11 rounded-lg bg-[#1d202b] hover:bg-[#2a2f3f] border border-slate-700 border-b-2 border-b-black flex items-center justify-center text-amber-200 shrink-0 cursor-pointer active:translate-y-[1px]"
                aria-label="Objeto anterior en el mostrador"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Selected Item Visual + Stats */}
              {activeTab === 'upgrades' && (
                <div className="flex items-center gap-3 min-w-0 flex-1 bg-[#181b24] border border-slate-700/80 rounded-lg p-2.5 sm:p-3">
                  <div className="w-14 h-14 rounded-lg bg-[#241216] border-2 border-[#6b4728] flex items-center justify-center shrink-0 shadow-inner">
                    <UpgradePixelIcon upgradeKey={inspectedUpgrade.key} className="w-11 h-11" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-pixel text-[10px] sm:text-xs text-amber-100 uppercase truncate">
                        {inspectedUpgrade.name}
                      </h3>
                      <span className="font-mono text-xs text-amber-300 font-bold whitespace-nowrap">
                        {inspectedUpgrade.statLabel(inspectedUpgradeLvl)} · Nv. {inspectedUpgradeLvl}/
                        {inspectedUpgrade.maxLevel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-sans mt-1 leading-snug">
                      {inspectedUpgrade.description}
                    </p>
                    <div className="grid grid-cols-5 gap-1.5 mt-2 max-w-[200px]">
                      {Array.from({ length: inspectedUpgrade.maxLevel }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-1.5 rounded-sm ${
                            i < inspectedUpgradeLvl
                              ? 'bg-amber-400 shadow-[0_0_6px_rgba(245,158,11,0.5)]'
                              : 'bg-slate-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'weapons' && (
                <div className="flex items-center gap-3 min-w-0 flex-1 bg-[#181b24] border border-slate-700/80 rounded-lg p-2.5 sm:p-3">
                  <div className="w-20 h-14 rounded-lg bg-[#241216] border-2 border-[#6b4728] flex items-center justify-center shrink-0 shadow-inner">
                    <WeaponPreviewCanvas
                      weapon={inspectedWeapon.id}
                      swordColor={activeSkin.swordColor}
                      skinId={activeSkin.id}
                      width={74}
                      height={42}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-pixel text-[10px] sm:text-xs text-sky-100 uppercase truncate">
                        {inspectedWeapon.name}
                      </h3>
                      <span className="font-mono text-[11px] text-slate-300 whitespace-nowrap">
                        Impacto <strong className="text-rose-400">{weaponTotalDmg}</strong> · Cadencia{' '}
                        <strong className="text-emerald-400">{inspectedWeapon.fireRate}/s</strong>
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-sans mt-1 leading-snug">
                      {inspectedWeapon.description}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-400 mt-1.5">
                      <span>
                        Alcance:{' '}
                        <strong className="text-slate-200">
                          {inspectedWeapon.isMelee
                            ? 'Cuerpo a cuerpo'
                            : inspectedWeapon.bulletLife
                            ? 'Medio'
                            : 'Largo'}
                        </strong>
                      </span>
                      <span>
                        Cargador:{' '}
                        <strong className="text-sky-300">
                          {inspectedWeapon.isMelee ? '∞' : inspectedWeapon.clipSize}
                        </strong>
                      </span>
                      <span>
                        Recarga:{' '}
                        <strong className="text-amber-300">
                          {inspectedWeapon.isMelee ? '0s' : `${inspectedWeapon.reloadTime}s`}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'skins' && (
                <div className="flex items-center gap-3 min-w-0 flex-1 bg-[#181b24] border border-slate-700/80 rounded-lg p-2.5 sm:p-3">
                  <div className="w-16 h-14 rounded-lg bg-[#0d0f15] border-2 border-[#6b4728] flex items-center justify-center shrink-0 overflow-hidden shadow-inner">
                    <HeroPreviewCanvas
                      skin={inspectedSkin}
                      weapon={saveData.activeWeaponId}
                      size={54}
                      animateWalk={true}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-pixel text-[10px] sm:text-xs text-purple-100 uppercase truncate">
                        {inspectedSkin.name}
                      </h3>
                      <span className="font-sans text-[11px] text-amber-300 font-semibold whitespace-nowrap">
                        Hoja: {inspectedSkin.swordName}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-sans mt-1 leading-snug">
                      {inspectedSkin.description}
                    </p>
                    <span className="block text-[11px] font-sans text-slate-400 mt-1">
                      {skinEquipped
                        ? 'Equipado actualmente'
                        : skinUnlocked
                        ? 'Desbloqueado en tu guardarropa'
                        : `Disponible en tienda · ${inspectedSkin.price} oro`}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => stepSelection(1)}
                className="w-10 h-11 rounded-lg bg-[#1d202b] hover:bg-[#2a2f3f] border border-slate-700 border-b-2 border-b-black flex items-center justify-center text-amber-200 shrink-0 cursor-pointer active:translate-y-[1px]"
                aria-label="Siguiente objeto en el mostrador"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Single Dominant Primary Purchase / Equip CTA */}
            <div className="shrink-0 md:w-56">
              {activeTab === 'upgrades' && (
                <button
                  type="button"
                  onClick={() =>
                    handleBuyUpgrade(
                      inspectedUpgrade.key,
                      inspectedUpgradeCost,
                      inspectedUpgrade.maxLevel
                    )
                  }
                  className={`w-full min-h-[48px] py-2.5 px-4 rounded-lg font-pixel text-[10px] uppercase flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap border-b-4 active:translate-y-[2px] ${
                    inspectedUpgradeMax
                      ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-500/60 border-b-black'
                      : canAffordUpgrade
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-300 border-b-amber-800 shadow-[0_6px_18px_rgba(245,158,11,0.3)]'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700 border-b-black'
                  }`}
                >
                  {inspectedUpgradeMax ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Nivel Máximo</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {canAffordUpgrade
                          ? `Mejorar Nv. ${inspectedUpgradeLvl + 1}`
                          : `Faltan ${inspectedUpgradeCost - saveData.coins}`}
                      </span>
                      <span
                        className={`font-mono text-xs flex items-center gap-1 ${
                          canAffordUpgrade ? 'text-slate-950' : 'text-amber-400'
                        }`}
                      >
                        <Coins className="w-3.5 h-3.5" />
                        {inspectedUpgradeCost}
                      </span>
                    </>
                  )}
                </button>
              )}

              {activeTab === 'weapons' && (
                <button
                  type="button"
                  onClick={() => handleEquipWeapon(inspectedWeapon.id)}
                  className={`w-full min-h-[48px] py-2.5 px-4 rounded-lg font-pixel text-[10px] uppercase flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap border-b-4 active:translate-y-[2px] ${
                    weaponEquipped
                      ? 'bg-sky-900/50 text-sky-200 border border-sky-400/60 border-b-black'
                      : weaponUnlocked
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold border border-sky-300 border-b-sky-800'
                      : canAffordWeapon
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-300 border-b-amber-800 shadow-[0_6px_18px_rgba(245,158,11,0.3)]'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700 border-b-black'
                  }`}
                >
                  {weaponEquipped ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Equipada</span>
                    </>
                  ) : weaponUnlocked ? (
                    <span>Equipar Arma</span>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {canAffordWeapon ? 'Comprar' : `Faltan ${weaponPrice - saveData.coins}`}
                      </span>
                      <span className="font-mono text-xs flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />
                        {weaponPrice}
                      </span>
                    </>
                  )}
                </button>
              )}

              {activeTab === 'skins' && (
                <button
                  type="button"
                  onClick={() => handleEquipSkin(inspectedSkin)}
                  className={`w-full min-h-[48px] py-2.5 px-4 rounded-lg font-pixel text-[10px] uppercase flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap border-b-4 active:translate-y-[2px] ${
                    skinEquipped
                      ? 'bg-purple-900/50 text-purple-200 border border-purple-400/60 border-b-black'
                      : skinUnlocked
                      ? 'bg-purple-500 hover:bg-purple-400 text-white font-bold border border-purple-300 border-b-purple-900'
                      : canAffordSkin
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold border border-amber-300 border-b-amber-800 shadow-[0_6px_18px_rgba(245,158,11,0.3)]'
                      : 'bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-700 border-b-black'
                  }`}
                >
                  {skinEquipped ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>En Uso</span>
                    </>
                  ) : skinUnlocked ? (
                    <span>Equipar Atuendo</span>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {canAffordSkin ? 'Comprar' : `Faltan ${inspectedSkin.price - saveData.coins}`}
                      </span>
                      <span className="font-mono text-xs flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />
                        {inspectedSkin.price}
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
