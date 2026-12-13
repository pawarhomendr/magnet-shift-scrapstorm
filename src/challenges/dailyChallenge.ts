import { DAILY_MUTATORS, type DailyMutator } from '../config/gameConfig.ts';
import type { RunSummary } from '../game/entities/types.ts';
import { SeededRNG, getIsoWeekKey, getUtcDateKey, hashStringFNV1a } from '../utils/prng.ts';

export interface DailyObjective {
  id: string;
  description: string;
  target: number;
  metric: 'score' | 'salvo' | 'combo' | 'hotBanks' | 'scrapBanked';
}

export interface DailyChallengeSpec {
  dateKey: string;
  seed: number;
  mutator: DailyMutator;
  objectives: DailyObjective[];
  weeklyKey: string;
  weeklyTargetScore: number;
}

export function getDailyChallengeSpec(date: Date = new Date()): DailyChallengeSpec {
  const dateKey = getUtcDateKey(date);
  const weeklyKey = getIsoWeekKey(date);
  const seed = hashStringFNV1a(`magnet-shift-daily:${dateKey}`);
  const rng = new SeededRNG(seed);

  const mutator = rng.pick(DAILY_MUTATORS);

  const scoreTarget = rng.pick([3500, 4200, 5000, 5800]);
  const salvoTarget = rng.pick([4, 5, 6]);
  const comboTarget = rng.pick([7, 8, 9]);

  const objectives: DailyObjective[] = [
    {
      id: 'daily_score',
      description: `Score ${scoreTarget.toLocaleString()}+ in Daily Anomaly`,
      target: scoreTarget,
      metric: 'score',
    },
    {
      id: 'daily_salvo',
      description: `Bank a ${salvoTarget}+ Scrap Salvo in one Repel`,
      target: salvoTarget,
      metric: 'salvo',
    },
    {
      id: 'daily_combo',
      description: `Reach a ${comboTarget}x Combo Multiplier`,
      target: comboTarget,
      metric: 'combo',
    },
  ];

  return {
    dateKey,
    seed,
    mutator,
    objectives,
    weeklyKey,
    weeklyTargetScore: 25000,
  };
}

export function evaluateDailyObjectives(
  spec: DailyChallengeSpec,
  summary: RunSummary,
  alreadyCompletedIds: readonly string[],
): string[] {
  const completed = new Set(alreadyCompletedIds);
  for (const obj of spec.objectives) {
    if (obj.metric === 'score' && summary.score >= obj.target) completed.add(obj.id);
    if (obj.metric === 'salvo' && summary.bestSalvoSize >= obj.target) completed.add(obj.id);
    if (obj.metric === 'combo' && summary.maxCombo >= obj.target) completed.add(obj.id);
    if (obj.metric === 'hotBanks' && summary.hotGateBanks >= obj.target) completed.add(obj.id);
    if (obj.metric === 'scrapBanked' && summary.scrapBanked >= obj.target) completed.add(obj.id);
  }
  return Array.from(completed);
}
