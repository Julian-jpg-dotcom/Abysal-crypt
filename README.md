# Abyssal Crypt

> A pixel-art roguelike dungeon crawler built with TypeScript, React, and Vite.

## ✨ Features

- **Procedural Dungeon Generation:** Dynamic floor generation (`dungeonGenerator.ts`) with floor transitions (`FloorTransitionIntro.tsx`) and intro sequences (`NewGameIntroModal.tsx`).
- **Custom Pixel Art & Animations:** Handcrafted pixel primitives, sprites, enemy designs, and UI icons (`pixelPrimitives.ts`, `pixelSprites.ts`, `pixelEnemies.ts`, `PixelIcons.tsx`, `PixelPreview.tsx`).
- **Core Roguelike Loop:** Real-time game engine (`engine.ts`), progression/level-ups (`LevelUpModal.tsx`), inventory management (`InventoryBar.tsx`, `InventoryModal.tsx`), and an in-run shop (`ShopModal.tsx`).
- **Boss Practice Mode:** Dedicated mode (`BossPracticeModal.tsx`) to practice encounters against bosses.
- **Controls & HUD:** Responsive HUD (`GameHUD.tsx`), pause menu (`PauseModal.tsx`), game-over summary (`GameOverModal.tsx`), and an on-screen virtual joystick (`VirtualJoystick.tsx`) for touch/mobile play.
- **Audio System:** Custom sound and music manager (`soundManager.ts`).
- **Local & Cloud Saves + Auth:** Local save support (`saveManager.ts`) paired with Firebase authentication and cloud persistence (`firebase.ts`, `GoogleLoginGate.tsx`, `cloudSave.ts`, `firestore.rules`, `firebase-blueprint.json`).

---

## 🗂️ Project Structure

```text
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── eslint.config.mjs
├── firebase-applet-config.json
├── firebase-blueprint.json
├── firestore.rules
├── security_spec.md
├── public/
│   └── assets/
└── src/
    ├── App.tsx
    ├── main.tsx
    ├── index.css
    ├── firebase.ts
    ├── audio/
    │   └── soundManager.ts
    ├── components/
    │   ├── BossPracticeModal.tsx
    │   ├── ErrorBoundary.tsx
    │   ├── FloorTransitionIntro.tsx
    │   ├── GameHUD.tsx
    │   ├── GameOverModal.tsx
    │   ├── InventoryBar.tsx
    │   ├── InventoryModal.tsx
    │   ├── LevelUpModal.tsx
    │   ├── MainMenu.tsx
    │   ├── NewGameIntroModal.tsx
    │   ├── PauseModal.tsx
    │   ├── PixelIcons.tsx
    │   ├── PixelPreview.tsx
    │   ├── ShopModal.tsx
    │   └── VirtualJoystick.tsx
    ├── game/
    │   ├── cloudSave.ts
    │   ├── constants.ts
    │   ├── dungeonGenerator.ts
    │   ├── engine.ts
    │   ├── pixelEnemies.ts
    │   ├── pixelPrimitives.ts
    │   ├── pixelSprites.ts
    │   └── saveManager.ts
    └── types/
        └── game.ts
