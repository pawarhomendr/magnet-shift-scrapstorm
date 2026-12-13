# Performance Report — MAGNET SHIFT: SCRAPSTORM

**Date:** 2026-12-13  
**Build Tested:** Production Vite 8 build (`dist/`)

---

## 1. Production Bundle Audit (`dist/`)

Measured directly from `vite build` output:

| File | Uncompressed Size | Gzip Size |
|---|---|---|
| `dist/index.html` | `1.12 kB` | `0.54 kB` |
| `dist/assets/index-3EQcAZtF.css` | `1.75 kB` | `0.82 kB` |
| `dist/assets/rolldown-runtime-Dl_DZoUm.js` | `0.59 kB` | `0.35 kB` |
| `dist/assets/index-V6Mm8alc.js` (App + Sim + UI + Audio) | `87.19 kB` | `27.20 kB` |
| `dist/assets/phaser-DHk36GKt.js` (Phaser 3.90.0) | `1,194.25 kB` | `318.35 kB` |
| **TOTAL (5 files)** | **`1,284.90 kB` (~1.25 MB)** | **`347.26 kB` (~0.34 MB)** |

- **CrazyGames Mobile Homepage Limit (≤ 20 MB):** **PASS** (1.25 MB uncompressed / 0.34 MB gzipped — < 7% of budget)
- **CrazyGames File Count Limit (≤ 1,500 files):** **PASS** (5 files)

---

## 2. Browser Runtime & Frame-Pacing Measurements

Measured via Playwright (`tests/e2e/game.spec.ts`) in headless Chromium against the local static production server (`127.0.0.1`, viewport `1280x720`, software-rasterized headless WebGL environment):

- **Time to Playable Menu (`navigation` -> `MenuScene` ready):** **`973 ms`** (Target: `< 5,000 ms`)
- **JS Heap Usage (`performance.memory.usedJSHeapSize` during active gameplay):** **`20.7 MB`** (well within 4 GB Chromebook constraints)
- **Active Gameplay `requestAnimationFrame` Sampling (3,000 ms movement + attraction):**
  - **Measured Avg FPS (Headless Software WebGL):** `19.3 FPS` (`avgFrameMs = 51.8 ms`, `p95FrameMs = 66.7 ms`, `rafFrames = 64`, `simTicksDelta = 64`)
  - **Note on Test Condition:** Headless Chromium in this automated test environment runs without hardware GPU compositing (software WebGL rasterization), which limits raw headless compositing throughput to ~19–20 FPS while fixed-timestep physics (`FixedTimestepRunner`, `maxFrameDt = 0.05s`) keeps simulation behavior deterministic. Hardware-accelerated 60 FPS desktop/mobile browser profiling on physical devices was not separately executed in this session.

---

## 3. Memory & Hot-Loop Optimizations Implemented

- Pre-allocated `particlePool` (`MAX_PARTICLES = 180`), `ringPool` (`MAX_RINGS = 18`), and `floatTextPool` (`MAX_FLOATING_TEXTS = 28`).
- Pooled scrap entity slots inside `ScrapstormSimulation` (`maxActive = 48`).
- Pre-rendered static `1280x760` arena floor texture once at boot (`arena_floor`).
- Dirty-checked `gateGfx` redraws only when Hot Gate or flash state changes.
- `visibilitychange` listener automatically suspends `AudioContext`, stops attract hum, and pauses simulation when tab is hidden.
