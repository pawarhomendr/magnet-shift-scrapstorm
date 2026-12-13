# QA & Playtesting Plan — MAGNET SHIFT: SCRAPSTORM

**Date:** 2026-12-13

---

## 1. Automated Unit Test Matrix (Vitest)

All simulation and platform-fallback tests run deterministically in Node (`vitest run`):
1. **Magnetic Attraction:** Scrap within `attractRadius` accelerates toward player; heavier scrap (`Titan Plate`) accelerates slower than light scrap (`Ferro Bolt`); out-of-range scrap receives zero pull.
2. **Repulsion & Directional Aim:** Triggering Repel launches orbiting scrap along `aimAngle` at `repelSpeed`, clears carried slots, and imparts outward shockwave to nearby free scrap.
3. **Collision & Chamfered Walls:** Scrap and player stay strictly inside arena boundaries; corner bevels reflect velocity inward without NaN or stuck positions.
4. **Scrap Collection & Capacity:** Approaching scrap while attracting enters `orbit` up to `maxCapacity`; excess scrap remains free.
5. **Scoring Gates & Anti-Exploit:** Launched scrap entering a gate scores exactly once (`scored = true`), multiplies by combo and Hot Gate (`2x`), and grants Salvo Chain Bonus for 3+ simultaneous hits.
6. **Combo Multiplier & Decay:** Collecting increments combo; banking refreshes grace window; hazard hit drops combo to `1x` and scatters partial cargo; idle timeout resets combo.
7. **90s Timer & Round Completion:** Fixed-step ticking reaches `0` at `90 * 60` ticks, fires `roundComplete`, freezes physics scoring, and computes final grade.
8. **Round Restart:** Resetting simulation restores timer, score, combo, entities, and deterministic seed cleanly with zero state leakage.
9. **Daily Seed Consistency:** Same date (`YYYY-MM-DD`) always yields identical seed, mutator, and initial scrap spawns; different dates yield different seeds.
10. **Ghost Recording & Interpolation:** Records player frames at fixed intervals and interpolates smoothly at arbitrary playback ticks.
11. **Progression Persistence:** Save/load round-trips PB, score history, stats, unlocks, and settings via storage adapter.
12. **Input Handling:** Keyboard, mouse aim fallback, and virtual joystick inputs normalize correctly without >1.0 diagonal magnitude.
13. **Pause / Resume & Audio Mute:** Pause halts simulation ticks; mute setting persists and respects platform `muteAudio` override.
14. **CrazyGames SDK Unavailable Fallback:** Adapter initializes cleanly in `standalone` mode without `window.CrazyGames`, never throws, and reports `sdkAvailable: false`.

---

## 2. Automated Browser E2E Matrix (Playwright)

Tested against production-like Vite preview/dev build across Desktop (`1280x720`) and Mobile (`844x390` landscape & `390x844` portrait):
1. Boot & Main Menu render with zero console/page errors and zero failed network/asset requests.
2. Start game -> First gameplay state renders HUD, arena, rig, scrap, gates, and dismissible hint.
3. Movement, Attract (`Space` / mouse), Repel (`Shift` / right click) visibly move the rig and interact with scrap.
4. High-combo & scoring verification (both live input and deterministic accelerated round verification).
5. Round completion -> Results screen renders score breakdown, grade, and instant Restart works.
6. Settings persistence across reload (Audio mute, Ghost toggle, Control mode).
7. Mobile viewport usability (touch controls visible and responsive, no HUD overlap/clipping).
8. Screenshots captured for: Main Menu, First Gameplay State, Active Gameplay, High Combo, Results Screen, Mobile Gameplay.

---

## 3. Performance Measurement Protocol

Measured in headless Chromium via Playwright `performance.now()` / `requestAnimationFrame` delta sampling and heap usage (`performance.memory` where exposed) plus Vite production bundle audit:
- Bundle size check (`dist/` total MB and file count).
- First playable frame timing (`navigationStart` to Menu interactive, and Play click to first gameplay frame).
- Active 30s gameplay frame time distribution (Average FPS, 1% low frame time, max frame spike, entity/particle pool counts).

---

## 4. Real Player Playtesting Checklist (Human Validation Template)

> **Integrity Rule:** Do NOT fabricate human playtest results. Use this structured checklist during live human playtesting sessions.

| Observation Metric | Target | Observed Value | Notes / Friction Points |
|---|---|---|---|
| Time to first movement/attract | < 4 seconds | *Pending human playtest* | |
| Understood Attract vs. Repel without help | Yes | *Pending human playtest* | |
| Scored first gate within 15 seconds | Yes | *Pending human playtest* | |
| Completed full 90-second round | Yes | *Pending human playtest* | |
| Voluntarily clicked "Play Again" | > 50% | *Pending human playtest* | |
| Understood why combo dropped on hazard hit | Yes | *Pending human playtest* | |
| Main source of confusion/frustration | None major | *Pending human playtest* | |
