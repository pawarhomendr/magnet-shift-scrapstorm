import { GAME_CONFIG } from '../../config/gameConfig.ts';
import type { PlayerState, ScoringGate, ScrapEntity } from '../entities/types.ts';

/**
 * Applies distance-falloff magnetic pull to free scrap inside attractRadius.
 */
export function applyMagneticAttraction(
  player: PlayerState,
  scrap: ScrapEntity,
  dt: number,
  attractForceMult: number,
): boolean {
  if (!scrap.active || scrap.state !== 'free') return false;

  const dx = player.x - scrap.x;
  const dy = player.y - scrap.y;
  const distSqVal = dx * dx + dy * dy;
  const maxR = GAME_CONFIG.magnet.attractRadius;

  if (distSqVal > maxR * maxR || distSqVal < 1e-4) {
    return false;
  }

  const dist = Math.sqrt(distSqVal);
  const nx = dx / dist;
  const ny = dy / dist;

  // Inverse-quadratic falloff scaled by scrap mass
  const falloff = 1 + Math.pow(dist / GAME_CONFIG.magnet.attractFalloffScale, 2);
  const force = (GAME_CONFIG.magnet.attractStrength * attractForceMult) / falloff;
  const accel = force / Math.max(scrap.mass, 0.5);

  scrap.vx += nx * accel * dt;
  scrap.vy += ny * accel * dt;

  // Mild orbital swirl when close so incoming scrap curves gracefully into orbit
  if (dist < 130) {
    const swirl = (GAME_CONFIG.magnet.attractSwirlStrength * (1 - dist / 130)) / scrap.mass;
    scrap.vx += -ny * swirl * dt;
    scrap.vy += nx * swirl * dt;
  }

  return true;
}

/**
 * Updates orbiting scrap positions cleanly around the player hull.
 */
export function updateOrbitingScrap(
  player: PlayerState,
  scrap: ScrapEntity,
  slotIndex: number,
  totalCarried: number,
  elapsedSec: number,
  dt: number,
): void {
  const count = Math.max(totalCarried, 1);
  const baseAngle =
    elapsedSec * GAME_CONFIG.magnet.orbitAngularSpeed + (slotIndex * Math.PI * 2) / count;
  const ringRadius = GAME_CONFIG.magnet.orbitBaseRadius + (count > 6 ? (slotIndex % 2) * 14 : 0);

  const targetX = player.x + Math.cos(baseAngle) * ringRadius;
  const targetY = player.y + Math.sin(baseAngle) * ringRadius;

  const blend = Math.min(1, GAME_CONFIG.magnet.orbitSpring * dt);
  scrap.x += (targetX - scrap.x) * blend;
  scrap.y += (targetY - scrap.y) * blend;
  scrap.vx = player.vx;
  scrap.vy = player.vy;
}

/**
 * Launches all carried scrap along aimAngle and emits a radial shockwave on free scrap.
 */
export function executeRepelPulse(
  player: PlayerState,
  scraps: ScrapEntity[],
  scrapById: Map<number, ScrapEntity>,
  salvoId: number,
  repelSpeedMult: number,
): { launchedCount: number } {
  const carriedCount = player.carriedIds.length;
  const baseSpeed = GAME_CONFIG.magnet.repelLaunchSpeed * repelSpeedMult;
  const spread = GAME_CONFIG.magnet.repelSpreadRad;
  let launchedCount = 0;

  for (let i = 0; i < carriedCount; i++) {
    const id = player.carriedIds[i];
    const scrap = scrapById.get(id);
    if (!scrap || !scrap.active) continue;

    const centeredIdx = carriedCount > 1 ? i / (carriedCount - 1) - 0.5 : 0;
    const angle = player.aimAngle + centeredIdx * spread;
    const speed = baseSpeed / Math.pow(scrap.mass, 0.22);

    // Place slightly ahead of hull in launch direction so visual ejection is crisp
    scrap.x = player.x + Math.cos(angle) * (player.radius + 14);
    scrap.y = player.y + Math.sin(angle) * (player.radius + 14);
    scrap.vx = Math.cos(angle) * speed + player.vx * 0.25;
    scrap.vy = Math.sin(angle) * speed + player.vy * 0.25;
    scrap.state = 'launched';
    scrap.scored = false;
    scrap.salvoId = salvoId;
    scrap.launchedTimer = GAME_CONFIG.scrap.launchedLifeSec;
    launchedCount++;
  }

  player.carriedIds.length = 0;

  // Radial repulsion shockwave pushes nearby free scrap outward
  const shockR = GAME_CONFIG.magnet.repelShockwaveRadius;
  const shockR2 = shockR * shockR;
  for (let i = 0; i < scraps.length; i++) {
    const s = scraps[i];
    if (!s.active || s.state !== 'free') continue;
    const dx = s.x - player.x;
    const dy = s.y - player.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > shockR2 || d2 < 1e-4) continue;
    const d = Math.sqrt(d2);
    const falloff = 1 - d / shockR;
    const impulse = (GAME_CONFIG.magnet.repelShockwaveForce * falloff) / Math.max(s.mass, 0.6);
    s.vx += (dx / d) * impulse;
    s.vy += (dy / d) * impulse;
  }

  return { launchedCount };
}

/**
 * Applies gentle gate-mouth magnetic funneling to launched scrap approaching a Scoring Gate.
 */
export function applyGateFunnelPull(scrap: ScrapEntity, gates: ScoringGate[], dt: number): void {
  if (!scrap.active || scrap.state !== 'launched' || scrap.scored) return;

  const pullR = GAME_CONFIG.gates.funnelPullRadius;
  const pullR2 = pullR * pullR;

  for (let i = 0; i < gates.length; i++) {
    const gate = gates[i];
    const dx = gate.x - scrap.x;
    const dy = gate.y - scrap.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > pullR2 || d2 < 1e-4) continue;
    const d = Math.sqrt(d2);
    const strength = GAME_CONFIG.gates.funnelPullForce * (1 - d / pullR);
    scrap.vx += (dx / d) * strength * dt;
    scrap.vy += (dy / d) * strength * dt;
    break;
  }
}

export function clampVelocity(body: { vx: number; vy: number }, maxSpeed: number): void {
  const speedSq = body.vx * body.vx + body.vy * body.vy;
  if (speedSq > maxSpeed * maxSpeed) {
    const scale = maxSpeed / Math.sqrt(speedSq);
    body.vx *= scale;
    body.vy *= scale;
  }
}
