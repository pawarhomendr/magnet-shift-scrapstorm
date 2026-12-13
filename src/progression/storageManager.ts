import {
  ACHIEVEMENTS,
  COSMETIC_SKINS,
  GAME_CONFIG,
  TRAIL_STYLES,
  type UnlockStatsView,
} from '../config/gameConfig.ts';
import {
  evaluateDailyObjectives,
  getDailyChallengeSpec,
  type DailyChallengeSpec,
} from '../challenges/dailyChallenge.ts';
import type { RunSummary } from '../game/entities/types.ts';
import type { GhostRecording } from '../ghosts/ghostRecorder.ts';
import { platformAdapter } from '../platform/crazygames/CrazyGamesAdapter.ts';
import { getIsoWeekKey, getUtcDateKey } from '../utils/prng.ts';

export interface GameSettings {
  muted: boolean;
  volume: number; // 0..1
  attractMode: 'hold' | 'toggle';
  autoAimFallback: boolean;
  showGhosts: boolean;
  screenShake: boolean;
  tutorialSeen: boolean;
}

export interface PlayerProgressSave {
  version: 1;
  bestScore: number;
  dailyBestScore: Record<string, number>;
  dailyCompletedObjectives: Record<string, string[]>;
  weeklyKey: string;
  weeklyScore: number;
  totalScore: number;
  totalRuns: number;
  totalScrapBanked: number;
  bestCombo: number;
  bestSalvoSize: number;
  dailyCompletedCount: number;
  equippedSkinId: string;
  equippedTrailId: string;
  unlockedSkinIds: string[];
  unlockedTrailIds: string[];
  unlockedAchievementIds: string[];
  history: RunSummary[];
  pbGhost: GhostRecording | null;
  lastGhost: GhostRecording | null;
  settings: GameSettings;
}

export interface RunOutcomeDiff {
  isNewPersonalBest: boolean;
  previousBest: number;
  newlyUnlockedSkins: string[];
  newlyUnlockedTrails: string[];
  newlyUnlockedAchievements: string[];
  newlyCompletedDailyObjectives: string[];
}

export function createDefaultSave(): PlayerProgressSave {
  const now = new Date();
  return {
    version: 1,
    bestScore: 0,
    dailyBestScore: {},
    dailyCompletedObjectives: {},
    weeklyKey: getIsoWeekKey(now),
    weeklyScore: 0,
    totalScore: 0,
    totalRuns: 0,
    totalScrapBanked: 0,
    bestCombo: 1,
    bestSalvoSize: 0,
    dailyCompletedCount: 0,
    equippedSkinId: COSMETIC_SKINS[0].id,
    equippedTrailId: TRAIL_STYLES[0].id,
    unlockedSkinIds: [COSMETIC_SKINS[0].id],
    unlockedTrailIds: [TRAIL_STYLES[0].id],
    unlockedAchievementIds: [],
    history: [],
    pbGhost: null,
    lastGhost: null,
    settings: {
      muted: false,
      volume: 0.75,
      attractMode: 'hold',
      autoAimFallback: true,
      showGhosts: true,
      screenShake: true,
      tutorialSeen: false,
    },
  };
}

export class ProgressionManager {
  private data: PlayerProgressSave;

  constructor() {
    this.data = this.load();
  }

  getData(): PlayerProgressSave {
    return this.data;
  }

  getSettings(): GameSettings {
    return this.data.settings;
  }

  load(): PlayerProgressSave {
    const raw = platformAdapter.readData(GAME_CONFIG.platform.storageKey);
    if (!raw) {
      this.data = createDefaultSave();
      return this.data;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<PlayerProgressSave>;
      const def = createDefaultSave();
      const currentWeek = getIsoWeekKey();
      const sameWeek = parsed.weeklyKey === currentWeek;

      this.data = {
        ...def,
        ...parsed,
        version: 1,
        weeklyKey: currentWeek,
        weeklyScore: sameWeek ? Number(parsed.weeklyScore ?? 0) : 0,
        dailyBestScore: parsed.dailyBestScore ?? {},
        dailyCompletedObjectives: parsed.dailyCompletedObjectives ?? {},
        unlockedSkinIds: Array.isArray(parsed.unlockedSkinIds) && parsed.unlockedSkinIds.length
          ? parsed.unlockedSkinIds
          : def.unlockedSkinIds,
        unlockedTrailIds: Array.isArray(parsed.unlockedTrailIds) && parsed.unlockedTrailIds.length
          ? parsed.unlockedTrailIds
          : def.unlockedTrailIds,
        unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds)
          ? parsed.unlockedAchievementIds
          : [],
        history: Array.isArray(parsed.history) ? parsed.history.slice(0, 25) : [],
        pbGhost: parsed.pbGhost ?? null,
        lastGhost: parsed.lastGhost ?? null,
        settings: {
          ...def.settings,
          ...(parsed.settings ?? {}),
        },
      };
    } catch {
      this.data = createDefaultSave();
    }
    return this.data;
  }

  save(): void {
    try {
      platformAdapter.writeData(GAME_CONFIG.platform.storageKey, JSON.stringify(this.data));
    } catch {
      // safe no-op if storage unavailable
    }
  }

  updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
    return this.data.settings;
  }

  equipSkin(skinId: string): boolean {
    if (!this.data.unlockedSkinIds.includes(skinId)) return false;
    this.data.equippedSkinId = skinId;
    this.save();
    return true;
  }

  equipTrail(trailId: string): boolean {
    if (!this.data.unlockedTrailIds.includes(trailId)) return false;
    this.data.equippedTrailId = trailId;
    this.save();
    return true;
  }

  recordRun(
    summary: RunSummary,
    ghost: GhostRecording,
    dailySpec?: DailyChallengeSpec,
  ): RunOutcomeDiff {
    const previousBest = this.data.bestScore;
    const isNewPersonalBest = summary.score > previousBest;

    if (isNewPersonalBest) {
      this.data.bestScore = summary.score;
      this.data.pbGhost = ghost;
    }
    this.data.lastGhost = ghost;

    // Weekly rollover check
    const currentWeek = getIsoWeekKey();
    if (this.data.weeklyKey !== currentWeek) {
      this.data.weeklyKey = currentWeek;
      this.data.weeklyScore = 0;
    }

    this.data.weeklyScore += summary.score;
    this.data.totalScore += summary.score;
    this.data.totalRuns += 1;
    this.data.totalScrapBanked += summary.scrapBanked;
    this.data.bestCombo = Math.max(this.data.bestCombo, summary.maxCombo);
    this.data.bestSalvoSize = Math.max(this.data.bestSalvoSize, summary.bestSalvoSize);

    let newlyCompletedDailyObjectives: string[] = [];
    if (summary.mode === 'daily') {
      const dateKey = summary.dateKey ?? getUtcDateKey();
      const prevDailyBest = this.data.dailyBestScore[dateKey] ?? 0;
      if (summary.score > prevDailyBest) {
        this.data.dailyBestScore[dateKey] = summary.score;
      }
      this.data.dailyCompletedCount += 1;

      const spec = dailySpec ?? getDailyChallengeSpec();
      const prevCompleted = this.data.dailyCompletedObjectives[dateKey] ?? [];
      const nextCompleted = evaluateDailyObjectives(spec, summary, prevCompleted);
      newlyCompletedDailyObjectives = nextCompleted.filter((id) => !prevCompleted.includes(id));
      this.data.dailyCompletedObjectives[dateKey] = nextCompleted;

      // Prune old daily entries > 14 keys to keep save compact
      const keys = Object.keys(this.data.dailyBestScore).sort();
      while (keys.length > 14) {
        const oldest = keys.shift()!;
        delete this.data.dailyBestScore[oldest];
        delete this.data.dailyCompletedObjectives[oldest];
      }
    }

    this.data.history.unshift(summary);
    if (this.data.history.length > 25) {
      this.data.history.length = 25;
    }

    const statsView: UnlockStatsView = {
      bestScore: this.data.bestScore,
      totalScore: this.data.totalScore,
      totalRuns: this.data.totalRuns,
      totalScrapBanked: this.data.totalScrapBanked,
      bestCombo: this.data.bestCombo,
      bestSalvoSize: this.data.bestSalvoSize,
      dailyCompletedCount: this.data.dailyCompletedCount,
      lastRunScore: summary.score,
      lastRunZeroHazardHits: summary.hazardHits === 0,
    };

    const newlyUnlockedSkins: string[] = [];
    for (const skin of COSMETIC_SKINS) {
      if (!this.data.unlockedSkinIds.includes(skin.id) && skin.checkUnlock(statsView)) {
        this.data.unlockedSkinIds.push(skin.id);
        newlyUnlockedSkins.push(skin.name);
      }
    }

    const newlyUnlockedTrails: string[] = [];
    for (const trail of TRAIL_STYLES) {
      if (!this.data.unlockedTrailIds.includes(trail.id) && trail.checkUnlock(statsView)) {
        this.data.unlockedTrailIds.push(trail.id);
        newlyUnlockedTrails.push(trail.name);
      }
    }

    const newlyUnlockedAchievements: string[] = [];
    for (const ach of ACHIEVEMENTS) {
      if (!this.data.unlockedAchievementIds.includes(ach.id) && ach.checkUnlock(statsView)) {
        this.data.unlockedAchievementIds.push(ach.id);
        newlyUnlockedAchievements.push(ach.title);
      }
    }

    this.save();

    return {
      isNewPersonalBest,
      previousBest,
      newlyUnlockedSkins,
      newlyUnlockedTrails,
      newlyUnlockedAchievements,
      newlyCompletedDailyObjectives,
    };
  }
}

export const progressionManager = new ProgressionManager();
