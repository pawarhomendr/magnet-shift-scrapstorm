---
name: crazygames-integration
description: CrazyGames HTML5 SDK v3 integration rules, Basic vs Full Launch compliance, audio/visibility sync, and standalone fallbacks.
---

# CrazyGames HTML5 SDK v3 Integration

## Non-Negotiable SDK Rules
- Load `<script async src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` in `index.html` so localhost/offline never stalls.
- Wrap all SDK calls inside `src/platform/crazygames/CrazyGamesAdapter.ts`. Never call `window.CrazyGames` directly from scenes.
- Never invent SDK methods; only use verified v3 APIs:
  - `SDK.init()`
  - `SDK.environment` (`'local' | 'crazygames' | 'disabled'`)
  - `SDK.game.loadingStart()`, `SDK.game.loadingStop()`
  - `SDK.game.gameplayStart()`, `SDK.game.gameplayStop()`
  - `SDK.game.happytime()`
  - `SDK.game.settings.muteAudio`, `SDK.game.addSettingsChangeListener`
  - `SDK.data.getItem / setItem / removeItem / clear`
  - `SDK.user.isUserAccountAvailable / getUser`
  - `SDK.ad.hasAdblock / requestAd` (disabled in Basic Launch config)

## Lifecycle & Audio Compliance
- Call `gameplayStart()` ONLY when entering active round gameplay or resuming from pause.
- Call `gameplayStop()` immediately on pause, returning to main menu, or round end.
- Platform `settings.muteAudio === true` overrides the user's local audio toggle.
- Never show ads during active gameplay or gate progression behind ads.
