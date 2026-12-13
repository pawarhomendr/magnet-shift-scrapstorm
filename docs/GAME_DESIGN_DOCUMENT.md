# Game Design Document — MAGNET SHIFT: SCRAPSTORM

**Tagline:** ATTRACT. COLLECT. COMBO. REPEL. DOMINATE.  
**Genre:** Top-Down Magnetic Physics Arcade Score-Attack  
**Target Round Duration:** 90 Seconds  
**Date:** 2026-12-13

---

## 1. High Concept & Core Fantasy

You pilot a compact industrial magnetic salvage rig (**Mag-Rig**) inside a high-voltage futuristic salvage arena. Loose metallic scrap drifts across the magnetic floor. Pull scrap into a controlled orbit around your chassis, build a high-risk combo, line up your angle, and blast the entire payload into **Scoring Gates** before hazards shatter your cargo.

### The Core Strategic Dilemma
> **"Do I bank my current 5x payload safely right now, or risk weaving past an Arc Pylon to grab that Plasma Core for a 9x mega-salvo?"**

---

## 2. Controls & Accessibility

### Desktop Controls
- **Move:** `WASD` or `Arrow Keys`
- **Aim:** Mouse cursor position (automatically falls back to movement vector if keyboard-only!)
- **Attract (Pull & Orbit):** `Space` or `Left Mouse Button` (hold)
- **Repel (Directional Launch + Shockwave):** `Shift` or `Right Mouse Button` (tap or hold)
- **Pause / Resume:** `Escape` or `P`
- **Quick Restart (Results / Pause):** `R`

### Mobile / Touch Controls
- **Left Zone:** Dynamic virtual movement joystick
- **Right Zone:** Large **ATTRACT** (Cyan) and **REPEL** (Orange) thumb buttons with visual charge feedback
- Responsive scaling for landscape-first play and playable portrait layout.

### Control Options (Settings)
- Configurable toggle vs. hold Attract mode (default: Hold; optional Toggle Assist).
- Mouse aim sensitivity / auto-aim assist toggle for keyboard-only or mobile play.

---

## 3. Core Gameplay Loop

1. **ATTRACT:** Hold Attract to project a cyan magnetic field (`radius: 230 px`). Force scales inversely with distance squared and scrap mass.
2. **COLLECT:** Scrap entering the inner capture ring (`radius: 54 px`) locks into a glowing orbital ring around your rig (up to `maxCapacity: 10`). Each item collected increments your **Combo Multiplier** (`+1x` per scrap, `+2x` for Plasma Cores, capped at `12x` base or `15x` in Overdrive) and refreshes the **Combo Timer** (`4.0s`).
3. **AIM:** Position your rig and orient your orange aim chevron toward one of the 4 perimeter **Scoring Gates**.
4. **REPEL:** Trigger Repel to launch all orbiting scrap forward in a tight, high-velocity directional fan while unleashing a shockwave ring that knocks away nearby free scrap and nudges drifting hazards.
5. **SCORE:** Each launched scrap entering a gate scores `BaseValue * ComboMultiplier * GateMultiplier * SalvoBonus`. Banking 3+ scraps in a single salvo grants a **SALVO CHAIN BONUS** (`+15%` per extra scrap) and extends the Combo Grace Window (`3.0s`) so you can immediately attract your next cluster without losing your multiplier!
6. **SURVIVE:** Contacting an active **Arc Pylon** or **Pulse Mine** deals a cargo shock—scattering 40% of carried scrap outward, resetting combo to `1x`, and granting `1.3s` of shield invulnerability frames (never an unfair instant game-over).
7. **REPLAY:** At `00:00`, the arena enters a crisp 1.5s **Round Complete** slowdown tally, reveals your rank, score breakdown, PB/Ghost delta, Daily Anomaly progress, and unlocked cosmetics—with an instant **PLAY AGAIN** button.

---

## 4. Entities & Arena Design

### Arena Layout (`1280 x 760` logical world coordinates)
- **Perimeter Walls:** Chamfered industrial steel corners so scrap never gets pinned in dead 90-degree corners.
- **4 Scoring Gates:** Positioned at Top, Bottom, Left, and Right mid-walls with angled magnetic funnel lips (`170 px` wide mouth).
  - **Standard Gate:** `1.0x` multiplier (Cyan-Steel rim).
  - **HOT GATE (Overdrive):** `2.0x` multiplier (Blazing Orange beacons, shifts every 15s after `t = 20s`).

### Scrap Types
| Type | Visual | Mass | Base Value | Behavior |
|---|---|---|---|---|
| **Ferro Bolt** | Silver-Cyan Hex Nut | `1.0` | `15` | Light, snappy pull, abundant |
| **Copper Coil** | Bronze-Amber Spool | `1.5` | `35` | Medium inertia, steady spawn |
| **Titan Plate** | Heavy Steel Octagon | `2.5` | `75` | Heavy pull, high impact, spawns after 15s |
| **Plasma Core** | Glowing Cyan-Gold Orb | `1.1` | `150` | Rare event/surge spawn, awards `+2x` combo |

### Hazards
- **Arc Pylons (Static/Slow Orbiting Coils):** 2–4 industrial Tesla pylons with visible danger radius rings.
- **Pulse Rings (Telegraphed):** Every 12s after `t = 35s`, a pylon charges for `1.6s` (shrinking warning ring) before emitting a short-range EMP shockwave (`135 px` radius).

---

## 5. 90-Second Pacing & Arena Events

| Time Window | Phase | Arena Changes |
|---|---|---|
| **00s – 20s** | **Ignition** | Bolts & Coils spawn; 2 static pylons; gentle onboarding hints |
| **20s – 40s** | **Hot Gate Protocol** | One gate becomes **2x HOT GATE** (rotates every 15s); Titan Plates enter |
| **40s – 60s** | **Magnetic Storm** | Swirling magnetic flux current pushes free scrap along a visible spiral; **Plasma Cores** burst in the center |
| **60s – 75s** | **Hazard Surge** | Pylons begin telegraphed EMP pulse cycles; moving scrap clusters spawn |
| **75s – 90s** | **SCRAPSTORM FINALE** | **1.5x All-Gate Surge**, rapid scrap drops, two simultaneous Hot Gates (`2x`), high-intensity climax |

---

## 6. Progression, Replayability & Fairness

1. **Personal Best & Score History:** Last 25 runs stored with date, mode, score, max combo, accuracy, and grade (`S`, `A`, `B`, `C`).
2. **Ghost Replay:** Both **Personal Best Ghost** and **Previous Run Ghost** rendered as semi-transparent holographic rigs in the arena (toggleable in Settings).
3. **Daily Anomaly:** Deterministic daily seed (`YYYY-MM-DD`) generates a daily arena mutator (e.g., *Overcharged Magnets*, *Heavy Metal Foundry*, *Twin Hot Gates*, *Plasma Surge*) plus 3 daily objectives (e.g., *"Score 4,500+ in Daily Anomaly"*, *"Bank a 5-Scrap Salvo"*, *"Reach 8x Combo"*).
4. **Weekly Challenge:** Deterministic weekly target (`YYYY-Www`) tracking cumulative salvage points across runs.
5. **Cosmetic Machine Collection (6 Chassis + 4 Trails):** Unlocked purely via skill milestones and cumulative salvage (zero pay-to-win, zero ads required).
6. **Achievements (10 Milestones):** Clear gameplay milestones with toast notifications.
