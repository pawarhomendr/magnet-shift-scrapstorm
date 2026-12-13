# Asset License & Source Record — MAGNET SHIFT: SCRAPSTORM

**Date:** 2026-12-13

All visual, audio, and UI assets in **MAGNET SHIFT: SCRAPSTORM** are **100% original and procedurally generated at runtime** in TypeScript/Phaser 3/Web Audio API. Zero third-party image, sprite, font, or audio binaries are bundled or fetched from external CDNs.

| Asset Category | Source / Generator | License / Ownership | Notes |
|---|---|---|---|
| Arena Deck, Walls & Gates | `src/assets/ProceduralTextures.ts` (`generateArenaFloor`) | Original project code | Baked once at boot to Phaser texture `arena_floor` (`1280x760`) |
| Mag-Rig Chassis Skins (6 variants) | `src/assets/ProceduralTextures.ts` (`generatePlayerSkins`) | Original project code | Vector-drawn octagonal industrial chassis textures (`rig_<skinId>`) |
| Scrap Types (Bolt, Coil, Plate, Plasma) | `src/assets/ProceduralTextures.ts` (`generateScrapTextures`) | Original project code | Distinct silhouettes & colors (`scrap_bolt`, `scrap_coil`, `scrap_plate`, `scrap_plasma`) |
| Hazard Pylon & Particle Sparks | `src/assets/ProceduralTextures.ts` | Original project code | `hazard_pylon`, `particle_spark` |
| Sound Effects & Ambient Synth | `src/audio/SoundManager.ts` | Original project code | Web Audio API procedural synthesis (zero `.mp3`/`.ogg`/`.wav` downloads) |
| Typography | System sans-serif & monospace fallback stack (`UI_FONT`) | System/OS fonts | Removed external font CDN requests for offline & strict CSP reliability |
| Platform SDK Script | `https://sdk.crazygames.com/crazygames-sdk-v3.js` | CrazyGames SDK (external `<script async>`) | Loaded asynchronously; non-blocking fallback when offline/local |
