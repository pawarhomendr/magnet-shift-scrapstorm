---
name: performance-optimization
description: Frame-budget rules, object pooling, particle caps, and bundle size targets (<20 MB / <2 MB actual) for Chromebook & mobile browsers.
---

# Performance Optimization Guide

## Hard Targets
- Initial download size: `< 20 MB` (target `< 2 MB` gzipped via procedural textures + Web Audio).
- Total files in `dist/`: `< 1,500` (target `< 30`).
- Frame pacing: `60 FPS` on desktop, smooth playability on 4 GB RAM Chromebooks.

## Hot-Loop Rules (`GameScene.update` & `ScrapstormSimulation.step`)
- Zero per-frame object allocations inside `step()` or sprite sync loops where avoidable: reuse pre-allocated scrap slots, particle pools, and floating-text pools.
- Cap active particle count (`MAX_PARTICLES = 180`) and shockwave ring pool (`MAX_RINGS = 16`).
- Redraw static arena background once into a cached texture/container; only redraw dynamic field lines/arc beams on a single reusable `Phaser.GameObjects.Graphics` layer per frame (`clear()` + draw).
- Pause Web Audio & simulation cleanly on `visibilitychange` (`document.hidden`) and window blur.
