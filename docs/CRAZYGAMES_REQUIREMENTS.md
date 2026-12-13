# CrazyGames Platform Requirements & Compliance Specification

**Project:** MAGNET SHIFT: SCRAPSTORM  
**Date Verified:** 2026-12-13  
**Sources Consulted:**
- CrazyGames Documentation Hub: https://docs.crazygames.com/
- Technical Requirements: https://docs.crazygames.com/requirements/technical/
- Gameplay Requirements: https://docs.crazygames.com/requirements/gameplay/
- Quality Guidelines: https://docs.crazygames.com/requirements/quality/
- Advertisement Requirements: https://docs.crazygames.com/requirements/advertisement/
- Account Integration: https://docs.crazygames.com/requirements/account/
- Multiplayer Requirements: https://docs.crazygames.com/requirements/multiplayer/
- Cover & Media Requirements: https://docs.crazygames.com/requirements/covers/
- HTML5 SDK v3 Documentation: https://docs.crazygames.com/sdk/html5-v3/intro/
- Leaderboards Documentation: https://docs.crazygames.com/leaderboards/
- Resources & QA Tool: https://docs.crazygames.com/resources/

---

## 1. Launch Stage Strategy: Basic Launch vs. Full Launch

CrazyGames uses a two-stage publishing pipeline:

1. **Basic Launch (Soft Launch / KPI Validation)**
   - Runs for 7–21 days with a limited audience to measure playtime, Day-1 retention, conversion, and CTR.
   - CrazyGames monetization/ads are disabled; no third-party or external ad networks are permitted.
   - SDK integration is optional for Basic Implementation, though integrating lifecycle events cleanly prepares the build for Full Launch.
   - Must still meet all Technical, Gameplay, Content (PEGI 12), and Quality requirements.

2. **Full Launch (Global Release)**
   - Requires Full Implementation of the **CrazyGames HTML5 SDK v3** (`crazygames-sdk-v3.js`).
   - Requires `init()`, `game.loadingStart()`, `game.loadingStop()`, `game.gameplayStart()`, `game.gameplayStop()`, `game.settings` (`muteAudio` listener), `data` module (when Progress Save is enabled), and SDK-managed ads (`ad.requestAd` for `midgame` / `rewarded`) if monetized.
   - Undergoes full CrazyGames QA review via the Developer Portal Preview / QA Tool (`crazygames.com/preview`).

**Target for this Build:**
- Fully satisfies **Basic Launch** out of the box (no external ads, no forced accounts, runs standalone on localhost and offline, no progression gated by ads).
- Implements the **HTML5 SDK v3 Adapter** (`src/platform/crazygames/CrazyGamesAdapter.ts`) ready for **Full Launch** activation without inventing SDK APIs.

---

## 2. Technical Requirements Checklist

| Requirement | CrazyGames Limit / Rule | Our Target & Implementation |
|---|---|---|
| Initial Download Size | ≤ 50 MB (general), **≤ 20 MB for Mobile Homepage eligibility** | **< 2 MB** total production bundle using procedural Canvas/WebGL textures & Web Audio synthesis |
| Total Build Size | ≤ 250 MB (≤ 50 MB if no SDK) | **< 5 MB** total |
| File Count | ≤ 1,500 files | **< 30 files** in `dist/` |
| Time to First Gameplay | ≤ 20 seconds (QA limit for externally loaded files) | **< 2 seconds** on broadband desktop |
| Refresh Rate Independence | Physics consistent at 60Hz, 120Hz, 144Hz, 165Hz | Fixed-timestep `60 Hz` (`1/60s`) physics accumulator with `dt` clamping |
| Browser Compatibility | Modern desktop & mobile browsers (Chrome, Edge, Firefox, Safari) | Phaser 3 WebGL with Canvas fallback, responsive `Phaser.Scale.RESIZE` / `FIT` |
| Input Safety | Prevent accidental page scroll & unwanted right-click context menu | Prevent default on `Space`, `Arrow*`, `wheel`, and canvas `contextmenu` |
| Adblocker Resilience | Game must not crash or soft-lock if ad scripts are blocked | Non-blocking SDK `<script async>`, `try/catch` + timeout on `SDK.init()`, safe fallback |

---

## 3. Gameplay & Quality Guidelines Checklist

- **Immediate Onboarding:** Player can press **PLAY** from a clean main menu and enter active 90-second gameplay in one click; first-time visual control overlay is concise, non-blocking, and dismissible on first move/action.
- **Readability:** High-contrast neon cyan (`#00F0FF`) vs. warm orange (`#FF6B1A`) on deep navy (`#080D1A`) ensures crisp silhouettes across desktop iframes and mobile viewports.
- **No Deceptive UI:** All buttons have clear labels, generous hitboxes, zero fake close buttons, and zero accidental ad triggers.
- **PEGI 12 Compliance:** Non-violent futuristic industrial salvage theme.
- **English Default:** Complete English UI with clear terminology.

---

## 4. HTML5 SDK v3 Methods Used (Verified Against Docs)

1. **Initialization:**
   - `await window.CrazyGames.SDK.init()`
   - `window.CrazyGames.SDK.environment` (`'local' | 'crazygames' | 'disabled'`)
2. **Game Module (`SDK.game`):**
   - `loadingStart()` / `loadingStop()`
   - `gameplayStart()` / `gameplayStop()`
   - `happytime()` (triggered sparingly on Personal Best or Daily Anomaly clear)
   - `settings.muteAudio` & `addSettingsChangeListener(cb)` / `removeSettingsChangeListener(cb)` (platform `muteAudio` overrides internal toggle; testable via `?muteAudio=true`)
3. **Data Module (`SDK.data`):**
   - `setItem(key, value)`, `getItem(key)`, `removeItem(key)`, `clear()` (1 MB total limit; mirrored with `localStorage` fallback when SDK unavailable or disabled)
4. **User Module (`SDK.user`):**
   - `isUserAccountAvailable()`, `getUser()` (optional display of CrazyGames username/avatar when logged in; never blocks guest play)
5. **Ad Module (`SDK.ad`):**
   - `hasAdblock()`, `requestAd('midgame' | 'rewarded', callbacks)` — kept disabled during Basic Launch mode (`enableAds: false` in platform config) and never triggered during active gameplay.

---

## 5. Cover & Store Media Specifications

- **Landscape Cover (16:9):** `1920 x 1080` px
- **Portrait Cover (2:3):** `800 x 1200` px
- **Square Cover (1:1):** `800 x 800` px
- **Preview Video / Trailer:** Concise gameplay showcase (≤ 20s, ≤ 50 MB, muted).
