import { GAME_CONFIG } from '../../config/gameConfig.ts';
import type { ScoringGate } from '../entities/types.ts';

export interface MovableCircle {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Clamps and reflects a circular body against the rectangular arena walls
 * and four 45-degree corner chamfer bevels so nothing ever wedges in a corner.
 */
export function resolveArenaBounds(body: MovableCircle, radius: number, restitution: number): boolean {
  const { width, height, wallPadding, cornerChamfer } = GAME_CONFIG.world;
  const minX = wallPadding + radius;
  const maxX = width - wallPadding - radius;
  const minY = wallPadding + radius;
  const maxY = height - wallPadding - radius;
  let bounced = false;

  if (body.x < minX) {
    body.x = minX;
    if (body.vx < 0) {
      body.vx = -body.vx * restitution;
      bounced = true;
    }
  } else if (body.x > maxX) {
    body.x = maxX;
    if (body.vx > 0) {
      body.vx = -body.vx * restitution;
      bounced = true;
    }
  }

  if (body.y < minY) {
    body.y = minY;
    if (body.vy < 0) {
      body.vy = -body.vy * restitution;
      bounced = true;
    }
  } else if (body.y > maxY) {
    body.y = maxY;
    if (body.vy > 0) {
      body.vy = -body.vy * restitution;
      bounced = true;
    }
  }

  // Four 45-degree corner chamfers
  const innerLeft = wallPadding;
  const innerRight = width - wallPadding;
  const innerTop = wallPadding;
  const innerBottom = height - wallPadding;
  const invSqrt2 = Math.SQRT1_2;
  const bevelLimit = cornerChamfer * invSqrt2 - radius;

  // Top-Left corner normal (+1/sqrt2, +1/sqrt2)
  const tlDist = (body.x - innerLeft) * invSqrt2 + (body.y - innerTop) * invSqrt2;
  if (tlDist < bevelLimit) {
    const push = bevelLimit - tlDist;
    body.x += push * invSqrt2;
    body.y += push * invSqrt2;
    const vn = body.vx * invSqrt2 + body.vy * invSqrt2;
    if (vn < 0) {
      body.vx -= (1 + restitution) * vn * invSqrt2;
      body.vy -= (1 + restitution) * vn * invSqrt2;
      bounced = true;
    }
  }

  // Top-Right corner normal (-1/sqrt2, +1/sqrt2)
  const trDist = (innerRight - body.x) * invSqrt2 + (body.y - innerTop) * invSqrt2;
  if (trDist < bevelLimit) {
    const push = bevelLimit - trDist;
    body.x -= push * invSqrt2;
    body.y += push * invSqrt2;
    const vn = -body.vx * invSqrt2 + body.vy * invSqrt2;
    if (vn < 0) {
      body.vx += (1 + restitution) * vn * invSqrt2;
      body.vy -= (1 + restitution) * vn * invSqrt2;
      bounced = true;
    }
  }

  // Bottom-Left corner normal (+1/sqrt2, -1/sqrt2)
  const blDist = (body.x - innerLeft) * invSqrt2 + (innerBottom - body.y) * invSqrt2;
  if (blDist < bevelLimit) {
    const push = bevelLimit - blDist;
    body.x += push * invSqrt2;
    body.y -= push * invSqrt2;
    const vn = body.vx * invSqrt2 - body.vy * invSqrt2;
    if (vn < 0) {
      body.vx -= (1 + restitution) * vn * invSqrt2;
      body.vy += (1 + restitution) * vn * invSqrt2;
      bounced = true;
    }
  }

  // Bottom-Right corner normal (-1/sqrt2, -1/sqrt2)
  const brDist = (innerRight - body.x) * invSqrt2 + (innerBottom - body.y) * invSqrt2;
  if (brDist < bevelLimit) {
    const push = bevelLimit - brDist;
    body.x -= push * invSqrt2;
    body.y -= push * invSqrt2;
    const vn = -body.vx * invSqrt2 - body.vy * invSqrt2;
    if (vn < 0) {
      body.vx += (1 + restitution) * vn * invSqrt2;
      body.vy += (1 + restitution) * vn * invSqrt2;
      bounced = true;
    }
  }

  return bounced;
}

export function createInitialGates(): ScoringGate[] {
  const { width, height, wallPadding } = GAME_CONFIG.world;
  const mouthWidth = GAME_CONFIG.gates.mouthWidth;
  const depth = GAME_CONFIG.gates.captureDepth;
  const cx = width * 0.5;
  const cy = height * 0.5;

  return [
    {
      id: 0,
      side: 'top',
      x: cx,
      y: wallPadding + depth * 0.3,
      normalX: 0,
      normalY: 1,
      width: mouthWidth,
      depth,
      isHot: false,
      multiplier: GAME_CONFIG.gates.standardMultiplier,
      flashTimer: 0,
    },
    {
      id: 1,
      side: 'right',
      x: width - wallPadding - depth * 0.3,
      y: cy,
      normalX: -1,
      normalY: 0,
      width: mouthWidth,
      depth,
      isHot: false,
      multiplier: GAME_CONFIG.gates.standardMultiplier,
      flashTimer: 0,
    },
    {
      id: 2,
      side: 'bottom',
      x: cx,
      y: height - wallPadding - depth * 0.3,
      normalX: 0,
      normalY: -1,
      width: mouthWidth,
      depth,
      isHot: false,
      multiplier: GAME_CONFIG.gates.standardMultiplier,
      flashTimer: 0,
    },
    {
      id: 3,
      side: 'left',
      x: wallPadding + depth * 0.3,
      y: cy,
      normalX: 1,
      normalY: 0,
      width: mouthWidth,
      depth,
      isHot: false,
      multiplier: GAME_CONFIG.gates.standardMultiplier,
      flashTimer: 0,
    },
  ];
}

/**
 * Checks whether a launched scrap intersects a gate's scoring sensor volume.
 */
export function isInsideGateSensor(x: number, y: number, radius: number, gate: ScoringGate): boolean {
  const halfSpan = gate.width * 0.5 + radius * 0.45;
  const halfDepth = gate.depth * 0.6 + radius * 0.5;

  if (gate.side === 'top' || gate.side === 'bottom') {
    return Math.abs(x - gate.x) <= halfSpan && Math.abs(y - gate.y) <= halfDepth;
  }
  return Math.abs(y - gate.y) <= halfSpan && Math.abs(x - gate.x) <= halfDepth;
}
