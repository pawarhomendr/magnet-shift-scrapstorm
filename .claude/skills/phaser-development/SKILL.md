---
name: phaser-development
description: Phaser 3.90 + TypeScript architecture rules, simulation separation, procedural texture baking, and input handling for MAGNET SHIFT: SCRAPSTORM.
---

# Phaser 3 Development Guide (MAGNET SHIFT: SCRAPSTORM)

## Strict Simulation Separation
- Pure gameplay logic lives in `src/game/` with **zero imports from `phaser`**.
- `GameScene` owns a `FixedTimestepRunner` (`1/60s` step, `dt` clamped to `<= 0.05s`) and reads snapshots from `ScrapstormSimulation` to sync Phaser sprites, trails, and particles.
- All tuning numbers must live in `src/config/gameConfig.ts` (never magic numbers inside scenes).

## Procedural Vector Textures
- Generate all game sprites at startup in `src/assets/ProceduralTextures.ts` using `Phaser.GameObjects.Graphics` -> `generateTexture(key, w, h)` so the bundle stays < 2 MB with zero network texture dependencies.
- Always clean up temporary `Graphics` objects after `generateTexture`.

## Input & Browser Safety
- Prevent default browser scrolling on `Space`, `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, and `wheel` during active gameplay.
- Disable right-click `contextmenu` on the game canvas so Right Mouse Button works cleanly for Repel.
- Desktop keyboard-only fallback: if the mouse cursor has not moved recently or user enables auto-aim, aim vector tracks player movement direction smoothly.
