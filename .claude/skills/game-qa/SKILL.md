---
name: game-qa
description: Automated Vitest physics tests, Playwright browser & mobile verification, and screenshot/runtime audit workflow.
---

# Game QA & Verification Workflow

## Commands
- Unit tests (deterministic simulation, scoring, PRNG, ghost, SDK fallback): `npm run test:unit`
- Typecheck: `npm run typecheck`
- Production build: `npm run build`
- Browser E2E + mobile + screenshots: `npm run test:e2e`

## QA Gates Before Reporting Done
1. Every Vitest suite passes with zero skipped assertions.
2. Playwright verifies desktop (`1280x720`) and mobile (`844x390` & `390x844`) with zero `pageerror` or `console.error` events and zero failed asset requests.
3. Verify screenshots visually via `read_file` for Main Menu, First Gameplay, Active Gameplay, High Combo, Results, and Mobile Gameplay.
4. Never fabricate test numbers, FPS counts, or human playtest feedback.
