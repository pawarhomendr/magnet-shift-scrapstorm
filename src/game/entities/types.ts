import type { DailyMutator, ScrapKind } from '../../config/gameConfig.ts';

export type GameModeId = 'standard' | 'daily';

export type PolarityState = 'neutral' | 'attract' | 'repel';

export type ScrapState = 'free' | 'orbit' | 'launched' | 'consumed';

export type ArenaPhase = 'ignition' | 'hot_gate' | 'magnetic_storm' | 'hazard_surge' | 'finale';

export interface SimInput {
  moveX: number; // [-1, 1]
  moveY: number; // [-1, 1]
  aimAngle: number; // radians
  hasExplicitAim: boolean;
  attract: boolean;
  repelPressed: boolean; // rising edge or active press
  repelHeld: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  aimAngle: number;
  radius: number;
  maxCapacity: number;
  carriedIds: number[];
  polarity: PolarityState;
  invulnTimer: number;
  repelCooldown: number;
}

export interface ScrapEntity {
  id: number;
  kind: ScrapKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  baseValue: number;
  comboGain: number;
  state: ScrapState;
  active: boolean;
  scored: boolean;
  salvoId: number;
  launchedTimer: number;
  spawnAge: number;
}

export type GateSide = 'top' | 'bottom' | 'left' | 'right';

export interface ScoringGate {
  id: number;
  side: GateSide;
  x: number;
  y: number;
  normalX: number;
  normalY: number;
  width: number;
  depth: number;
  isHot: boolean;
  multiplier: number;
  flashTimer: number;
}

export interface HazardPylon {
  id: number;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  dangerRadius: number;
  orbitAmp: number;
  orbitSpeed: number;
  phaseOffset: number;
  empChargeTimer: number;
  empCooldownTimer: number;
  empBlastFlash: number;
}

export interface SalvoBatch {
  salvoId: number;
  launchedCount: number;
  bankedCount: number;
  totalPoints: number;
  ageSec: number;
}

export interface RunSummary {
  mode: GameModeId;
  seed: number;
  dateKey?: string;
  mutatorId?: string;
  score: number;
  grade: 'S' | 'A' | 'B' | 'C';
  maxCombo: number;
  scrapBanked: number;
  scrapLaunched: number;
  bestSalvoSize: number;
  hazardHits: number;
  hotGateBanks: number;
  durationSec: number;
  timestamp: number;
}

export type SimEvent =
  | { type: 'collect'; scrapId: number; kind: ScrapKind; x: number; y: number; combo: number; carriedCount: number }
  | { type: 'repel'; x: number; y: number; aimAngle: number; launchedCount: number; salvoId: number }
  | {
      type: 'score';
      gateId: number;
      x: number;
      y: number;
      points: number;
      salvoCount: number;
      combo: number;
      isHotGate: boolean;
      kind: ScrapKind;
    }
  | { type: 'hazard_hit'; x: number; y: number; droppedCount: number }
  | { type: 'emp_charge'; pylonId: number; x: number; y: number }
  | { type: 'emp_blast'; pylonId: number; x: number; y: number; radius: number }
  | { type: 'arena_event'; phase: ArenaPhase; label: string }
  | { type: 'round_complete'; summary: RunSummary };

export interface SimulationOptions {
  mode?: GameModeId;
  seed?: number;
  dateKey?: string;
  mutator?: DailyMutator;
  roundDurationSec?: number;
}
