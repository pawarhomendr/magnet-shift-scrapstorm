# Technical Architecture — MAGNET SHIFT: SCRAPSTORM

**Date:** 2026-12-13  
**Stack:** TypeScript + Phaser 3 (`3.90.x`) + Vite + Vitest + Playwright

---

## 1. Architectural Principles

1. **Simulation-Rendering Separation:** All physics, magnetic forces, orbit math, scoring, combo decay, hazards, and round state live in pure TypeScript under `src/game/` with **zero Phaser dependencies**. This enables 100% deterministic unit testing in Vitest and identical behavior across refresh rates.
2. **Fixed-Timestep Simulation (`60 Hz`):** `SimulationRunner` accumulates real frame `dt` (clamped to `<= 0.05s` to prevent spiral-of-death on tab switches) and steps the `GameSimulation` in exact `1/60s` (`0.0166667s`) increments.
3. **Central Tuning Configuration (`src/config/gameConfig.ts`):** All physics constants, force curves, scrap definitions, event timings, and progression unlock criteria reside in one typed configuration module.
4. **Object Pooling:** Scrap entities, particles, floating combat/score text, and shockwave rings are pooled or bounded to prevent GC spikes and memory leaks on 4 GB Chromebook hardware.
5. **Procedural Vector Atlas / Texture Baking:** At boot (`BootScene`), crisp high-DPI textures for the Mag-Rig chassis variants, scrap types, gates, hazards, and particles are drawn once to Phaser `RenderTexture` / `Graphics.generateTexture()` caches—eliminating external image latency and keeping initial bundle size under 2 MB.
6. **Platform Abstraction (`src/platform/crazygames/`):** Clean `PlatformAdapter` interface decouples game scenes from `window.CrazyGames.SDK`, providing seamless local/offline fallback and Basic/Full Launch configuration.

---

## 2. Directory Structure

```text
src/
  app/              # Game bootstrap, Phaser config, lifecycle coordinator
  config/           # Central physics, scrap, arena, cosmetic, and challenge tuning
  core/             # Fixed-timestep loop, event bus, state machine types
  game/
    entities/       # Pure simulation state interfaces (Player, Scrap, Gate, Hazard)
    physics/        # Deterministic magnetic force, collision, orbit, damping, anti-stuck math
    systems/        # Spawner, ArenaEvents, Scoring & Combo, Hazard pulse systems
    arena/          # Arena geometry, corner chamfers, gate sensors
    modes/          # ScrapstormSimulation (90s standard & Daily Anomaly mutators)
  input/            # Unified Desktop (Keyboard+Mouse) & Mobile (Virtual Joystick + Buttons) input
  audio/            # Web Audio API procedural synthesizer + ambience + visibility/mute controller
  progression/      # Persistent save manager, cosmetics, achievements, stats, score history
  challenges/       # Deterministic Daily Anomaly seed generator & Weekly Challenge tracker
  ghosts/           # 20Hz compressed ghost recorder & interpolated playback
  platform/
    crazygames/     # CrazyGames HTML5 SDK v3 adapter & safe local fallback
  ui/
    scenes/         # BootScene, MenuScene, GameScene, HudScene, PauseModal, ResultsScene, CollectionScene, DailyScene, SettingsScene
    components/     # Styled industrial UI buttons, panels, toast banners
    hud/            # Timer, Score, Combo meter, Capacity pips, Polarity indicator, Tutorial overlay
  assets/           # Procedural texture generator (chassis, scrap, gates, hazards, particles)
  utils/            # Mulberry32 PRNG, FNV-1a date hash, math helpers, object pool
tests/
  unit/             # Vitest deterministic physics, scoring, daily seed, ghost, SDK fallback tests
  e2e/              # Playwright desktop & mobile gameplay, performance, screenshot tests
```

---

## 3. Physics Equations & Stability Guarantees

- **Magnetic Attraction Force:**
  For scrap $i$ within `attractRadius` ($R_a = 235$ px) when player is attracting:
  $$d = \max(\|\mathbf{p} - \mathbf{s}_i\|, 16), \quad F = \frac{F_{\text{base}}}{1 + (d / D_0)^2}, \quad \mathbf{a}_i = \frac{F}{m_i} \hat{\mathbf{u}}$$
  Plus a mild tangential swirl stabilization when $d < 110$ px so scrap funnels smoothly into orbit instead of oscillating past the center.
- **Velocity Damping & Speed Cap:**
  Each fixed tick applies exponential damping (`vx *= damping`, `vy *= damping`) and clamps speed to `maxScrapSpeed` (`780 px/s` when launched, `460 px/s` when attracted/free), eliminating runaway slingshots and tunneling.
- **Chamfered Arena Bounds:**
  Four 45-degree corner bevels plus axis walls bounce entities cleanly inward with restitution (`0.65`) and push-out projection, guaranteeing no scrap can ever get wedged in a corner.
- **Anti-Exploit Gate Scoring:**
  Each `ScrapEntity` carries `id: number` and `scored: boolean`. Gate collision only triggers if `scrap.state === 'launched' && !scrap.scored`, immediately setting `scrap.scored = true` and `scrap.active = false` in the same tick.
