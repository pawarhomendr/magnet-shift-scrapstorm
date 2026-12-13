# CrazyGames Submission Metadata — MAGNET SHIFT: SCRAPSTORM

## Listing Copy
- **Title:** MAGNET SHIFT: SCRAPSTORM
- **Tagline:** ATTRACT. COLLECT. COMBO. REPEL. DOMINATE.
- **Primary Genre:** Arcade / Physics / Action
- **Sub-Tags:** Physics, Magnet, High Score, Sci-Fi, Casual, Singleplayer
- **Session Length:** 90 seconds per shift (instant replay)
- **Age Rating Target:** PEGI 12 / Everyone (non-violent futuristic industrial salvage)
- **Supported Platforms:** Desktop Browser, Mobile Web (Touch Joystick + Buttons)

## Short Description
Pilot an industrial magnetic salvage rig inside Sector 7G! Pull loose scrap into orbit, chain massive combos, line up your angle, and blast salvos into 2X Overdrive Scoring Gates before Arc Pylons shatter your payload.

## Full Description
**MAGNET SHIFT: SCRAPSTORM** is a fast, skill-based magnetic physics arcade game built around one addictive risk-reward choice: bank your combo safely now, or risk weaving past pulsing Arc Pylons to grab a Plasma Core for a massive multi-scrap salvo?

- **True Magnetic Physics:** Distance-falloff attraction, mass differences (light Ferro Bolts vs. heavy Titan Plates), orbital cargo rings, and directional repulsion shockwaves.
- **90-Second Escalation:** Battle through Hot Gate shifts, swirling Magnetic Storms, EMP Pylon Surges, and the 1.5x Scrapstorm Finale.
- **Ghost Racers & Daily Anomalies:** Race against your Personal Best and Previous-Run ghosts, or take on the deterministic Daily Anomaly mutator and Weekly Salvage Goal.
- **Unlockable Hangar:** Earn 6 Mag-Rig chassis skins, 4 thruster trails, and 10 medals purely through gameplay skill.

## Controls Reference (For Store Listing)
- **Move:** `WASD` or `Arrow Keys` (Mobile: Left Virtual Joystick)
- **Aim:** Mouse Cursor (auto-aims along movement for keyboard/mobile)
- **Attract:** Hold `Space` or `Left Mouse Button` (Mobile: `PULL` button)
- **Repel / Launch:** `Shift` or `Right Mouse Button` (Mobile: `FIRE` button)
- **Pause:** `Escape` or `P`

## Submission Pre-Flight Checklist
- [x] Runs cleanly without external ads (Basic Launch compliant)
- [x] CrazyGames HTML5 SDK v3 integrated via non-blocking `CrazyGamesAdapter`
- [x] `gameplayStart()` / `gameplayStop()` lifecycle wired to round start, pause, and round end
- [x] Platform `settings.muteAudio` listener & `?muteAudio=true` supported
- [x] Fixed-timestep 60Hz simulation (identical physics on 60Hz/120Hz/144Hz/165Hz)
- [x] Page scroll & canvas right-click context menu suppressed
- [x] Initial download size well below 20 MB mobile homepage threshold
- [ ] Upload `dist/` build to CrazyGames Developer Portal Preview Tool (`crazygames.com/preview`)
- [ ] Upload 16:9 (`1920x1080`), 2:3 (`800x1200`), 1:1 (`800x800`) covers and ≤20s trailer
