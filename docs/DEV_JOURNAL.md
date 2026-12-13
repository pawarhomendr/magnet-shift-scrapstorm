# Development Journal & Known Issues — MAGNET SHIFT: SCRAPSTORM

## Journal

### 2026-12-13 — Phase 0: Environment Audit & Research
- Audited local environment: Windows, Node `v22.23.0`, npm `10.9.8`, Git `2.56.1`, Playwright CLI `1.65.2` (with cached `chromium-1255`, `firefox-1572`, `webkit-2388`), Chrome & Edge available.
- Verified CrazyGames official documentation (`docs.crazygames.com`) for Technical, Gameplay, Quality, Advertisement, Account, Cover, and HTML5 SDK v3 requirements (`init`, `environment`, `game.loadingStart/Stop`, `game.gameplayStart/Stop`, `game.happytime`, `game.settings`, `data`, `user`, `ad`).
- Note on tooling: Running inside Antigravity IDE environment (not Claude Code CLI). Project-local `.claude/skills/*/SKILL.md` files created for project-specific architecture, design, CrazyGames, QA, and performance standards. Global Claude Code plugin CLI installation is not applicable in this host environment and is accurately noted rather than falsely claimed.
- Created Phase 0 design & architecture documentation under `docs/`.

### 2026-12-13 — Phases 1–4: Foundation, Physics, Audio & Progression
- Configured TypeScript 5.9.3, Phaser 3.90.0, Vite 8.4.2, Vitest 5.1.2, and Playwright 1.65.2.
- Built deterministic fixed-timestep (`60 Hz`) `ScrapstormSimulation` separated from Phaser rendering, including inverse-quadratic magnetic pull, mass scaling, orbital cargo slots, directional salvo repel with radial shockwave, chamfered corner walls, 4 perimeter scoring gates + rotating `2x` Hot Gates, Arc Pylons with `1.6s` telegraphed EMP pulses, and 90-second phase pacing.
- Built procedural Web Audio `SoundManager`, `InputController` (Desktop + Mobile Touch), `GhostRecorder` (20 Hz interpolated PB & Previous-Run ghosts), `dailyChallenge` (deterministic UTC date seed + weekly key), and `ProgressionManager` (6 skins, 4 trails, 10 medals, 25-run history).
- Verified 12/12 Vitest unit tests passing.

### 2026-12-13 — Phases 5–8: UI Polish, SDK v3, QA & Fixes
- Built responsive `BootScene`, `MenuScene`, `GameScene` (dual World/HUD camera split), `ResultsScene`, `CollectionScene`, `DailyScene`, and `SettingsScene`.
- Fixed two real issues caught by Playwright E2E testing and screenshot inspection:
  1. Reordered `BootScene` so `platformAdapter.init()` runs before `platformAdapter.loadingStart()` per CrazyGames SDK v3 requirement.
  2. Refined `GameScene` narrow portrait (`390x844`) HUD to a 2-row layout and mobile-specific wrapped tutorial text so timer, combo, cargo, and hints never overlap or clip.
- Added `gateVisualKey` dirty check in `GameScene` to skip redundant gate geometry redraws.
- Re-verified `npm run verify` + all 4 Playwright E2E tests passing with 6 captured screenshots verified visually.

---

## Known Issues Tracker

| ID | Severity | Status | Description |
|---|---|---|---|
| KI-001 | Info | Open | Human playtest validation checklist in `docs/QA_PLAN.md` awaits live human testers outside automated agent QA. |
| KI-002 | Info | Open | CrazyGames Developer Portal live Preview Tool (`crazygames.com/preview`) requires developer account upload; verified locally via standalone fallback and mocked `window.CrazyGames.SDK` E2E harness. |
| KI-003 | Low | Open | Headless Chromium in automated CI runs software WebGL (~19.3 FPS); hardware-accelerated 60 FPS validation on physical desktop/mobile/Chromebook devices is recommended before Full Launch. |
| KI-004 | Info | Open | Storefront cover images (`1920x1080`, `800x1200`, `800x800`) and ≤20s trailer have production briefs (`docs/COVER_AND_TRAILER_BRIEF.md`) and still need marketing artwork/video export prior to portal submission. |
