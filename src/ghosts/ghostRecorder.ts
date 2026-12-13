import { GAME_CONFIG } from '../config/gameConfig.ts';
import type { PlayerState, PolarityState } from '../game/entities/types.ts';
import { lerp, lerpAngle } from '../utils/math.ts';

export interface GhostSample {
  tick: number;
  x: number;
  y: number;
  aimAngle: number;
  polarity: PolarityState;
  carried: number;
}

export interface GhostRecording {
  score: number;
  mode: 'standard' | 'daily';
  seed: number;
  recordedAt: number;
  samples: GhostSample[];
}

export class GhostRecorder {
  private readonly intervalTicks: number;
  private readonly samples: GhostSample[] = [];

  constructor(intervalTicks: number = GAME_CONFIG.pools.ghostSampleIntervalTicks) {
    this.intervalTicks = Math.max(1, intervalTicks);
  }

  reset(): void {
    this.samples.length = 0;
  }

  recordTick(tick: number, player: PlayerState): void {
    if (tick % this.intervalTicks !== 0) return;
    this.samples.push({
      tick,
      x: Math.round(player.x * 10) / 10,
      y: Math.round(player.y * 10) / 10,
      aimAngle: Math.round(player.aimAngle * 1000) / 1000,
      polarity: player.polarity,
      carried: player.carriedIds.length,
    });
  }

  finalize(score: number, mode: 'standard' | 'daily', seed: number): GhostRecording {
    return {
      score,
      mode,
      seed,
      recordedAt: Date.now(),
      samples: this.samples.slice(),
    };
  }
}

export function sampleGhostAtTick(
  recording: GhostRecording | null | undefined,
  tick: number,
): GhostSample | null {
  if (!recording || recording.samples.length === 0) return null;
  const samples = recording.samples;
  if (tick <= samples[0].tick) return samples[0];
  const last = samples[samples.length - 1];
  if (tick >= last.tick) return last;

  // Binary search for bounding samples
  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].tick <= tick) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = Math.max(1, b.tick - a.tick);
  const t = (tick - a.tick) / span;

  return {
    tick,
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    aimAngle: lerpAngle(a.aimAngle, b.aimAngle, t),
    polarity: t < 0.5 ? a.polarity : b.polarity,
    carried: t < 0.5 ? a.carried : b.carried,
  };
}
