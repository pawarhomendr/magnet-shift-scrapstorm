import { GAME_CONFIG } from '../config/gameConfig.ts';

/**
 * Refresh-rate-independent fixed-timestep accumulator.
 * Guarantees identical simulation behavior on 60Hz, 120Hz, 144Hz, and 165Hz displays.
 */
export class FixedTimestepRunner {
  private accumulator = 0;
  readonly fixedDt: number;
  readonly maxFrameDt: number;

  constructor(
    fixedDt: number = GAME_CONFIG.simulation.fixedDt,
    maxFrameDt: number = GAME_CONFIG.simulation.maxFrameDt,
  ) {
    this.fixedDt = fixedDt;
    this.maxFrameDt = maxFrameDt;
  }

  reset(): void {
    this.accumulator = 0;
  }

  advance(rawDtSec: number, onStep: (dt: number) => void): number {
    const clampedDt = rawDtSec > this.maxFrameDt ? this.maxFrameDt : rawDtSec < 0 ? 0 : rawDtSec;
    this.accumulator += clampedDt;
    let steps = 0;
    while (this.accumulator >= this.fixedDt) {
      onStep(this.fixedDt);
      this.accumulator -= this.fixedDt;
      steps++;
    }
    return steps;
  }

  getAlpha(): number {
    return this.accumulator / this.fixedDt;
  }
}
