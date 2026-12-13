import { beforeEach, describe, expect, it } from 'vitest';
import { evaluateDailyObjectives, getDailyChallengeSpec } from '../../src/challenges/dailyChallenge.ts';
import { GhostRecorder, sampleGhostAtTick } from '../../src/ghosts/ghostRecorder.ts';
import { InputController } from '../../src/input/InputManager.ts';
import { CrazyGamesAdapter } from '../../src/platform/crazygames/CrazyGamesAdapter.ts';
import { ProgressionManager } from '../../src/progression/storageManager.ts';
import type { PlayerState, RunSummary } from '../../src/game/entities/types.ts';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as unknown as { window?: { localStorage: typeof mockStorage }; localStorage?: typeof mockStorage }).window = {
    localStorage: mockStorage,
  };
  (globalThis as unknown as { localStorage?: typeof mockStorage }).localStorage = mockStorage;
}

describe('Daily Challenges, Ghost Replay, Input, Progression & CrazyGames Fallback', () => {
  beforeEach(() => {
    installMemoryLocalStorage();
  });

  it('generates deterministic daily seeds and mutators for the same UTC date', () => {
    const d1 = new Date('2026-12-13T02:00:00Z');
    const d2 = new Date('2026-12-13T22:59:59Z');
    const d3 = new Date('2026-12-14T00:05:00Z');

    const spec1 = getDailyChallengeSpec(d1);
    const spec2 = getDailyChallengeSpec(d2);
    const spec3 = getDailyChallengeSpec(d3);

    expect(spec1.dateKey).toBe('2026-12-13');
    expect(spec1.seed).toBe(spec2.seed);
    expect(spec1.mutator.id).toBe(spec2.mutator.id);
    expect(spec1.objectives).toEqual(spec2.objectives);
    expect(spec3.seed).not.toBe(spec1.seed);
  });

  it('records and smoothly interpolates ghost samples', () => {
    const recorder = new GhostRecorder(3);
    const player: PlayerState = {
      x: 100,
      y: 200,
      vx: 0,
      vy: 0,
      aimAngle: 0,
      radius: 22,
      maxCapacity: 10,
      carriedIds: [],
      polarity: 'attract',
      invulnTimer: 0,
      repelCooldown: 0,
    };

    recorder.recordTick(0, player);
    player.x = 130;
    player.y = 260;
    recorder.recordTick(3, player);

    const recording = recorder.finalize(1200, 'standard', 123);
    expect(recording.samples).toHaveLength(2);

    const mid = sampleGhostAtTick(recording, 1.5);
    expect(mid).not.toBeNull();
    expect(mid!.x).toBeCloseTo(115, 1);
    expect(mid!.y).toBeCloseTo(230, 1);
  });

  it('persists progression, personal best, cosmetics, and settings cleanly', () => {
    const mgr = new ProgressionManager();
    const summary: RunSummary = {
      mode: 'daily',
      seed: 999,
      dateKey: '2026-12-13',
      score: 5200,
      grade: 'A',
      maxCombo: 9,
      scrapBanked: 45,
      scrapLaunched: 50,
      bestSalvoSize: 5,
      hazardHits: 0,
      hotGateBanks: 10,
      durationSec: 90,
      timestamp: Date.now(),
    };
    const ghost = new GhostRecorder().finalize(5200, 'daily', 999);
    const spec = getDailyChallengeSpec(new Date('2026-12-13T12:00:00Z'));

    const diff = mgr.recordRun(summary, ghost, spec);
    expect(diff.isNewPersonalBest).toBe(true);
    expect(diff.newlyUnlockedSkins.length).toBeGreaterThan(0);
    expect(diff.newlyUnlockedAchievements).toContain('Magnetic Ignition');

    mgr.updateSettings({ muted: true, attractMode: 'toggle' });

    // Reload from storage
    const mgr2 = new ProgressionManager();
    expect(mgr2.getData().bestScore).toBe(5200);
    expect(mgr2.getData().settings.muted).toBe(true);
    expect(mgr2.getData().settings.attractMode).toBe('toggle');
    expect(evaluateDailyObjectives(spec, summary, []).length).toBeGreaterThanOrEqual(2);
  });

  it('normalizes diagonal movement and supports toggle attract mode in InputController', () => {
    const input = new InputController();
    input.onKeyDown('KeyW');
    input.onKeyDown('KeyD');
    input.onKeyDown('Space');

    const s1 = input.sample(500, 500, 'toggle', true);
    expect(Math.hypot(s1.moveX, s1.moveY)).toBeCloseTo(1.0, 5);
    expect(s1.attract).toBe(true);

    // Release space, toggle remains active until pressed again or repel fired
    input.onKeyUp('Space');
    const s2 = input.sample(500, 500, 'toggle', true);
    expect(s2.attract).toBe(true);

    input.onKeyDown('ShiftLeft');
    const s3 = input.sample(500, 500, 'toggle', true);
    expect(s3.repelPressed).toBe(true);
    expect(s3.attract).toBe(false);
  });

  it('initializes CrazyGamesAdapter safely in standalone mode when SDK is absent', async () => {
    const adapter = new CrazyGamesAdapter();
    await adapter.init();
    expect(adapter.isSdkAvailable()).toBe(false);
    expect(adapter.getEnvironment()).toBe('standalone');
    expect(() => {
      adapter.loadingStart();
      adapter.loadingStop();
      adapter.gameplayStart();
      adapter.gameplayStop();
      adapter.happytime();
      adapter.writeData('test_k', '123');
    }).not.toThrow();
    expect(adapter.readData('test_k')).toBe('123');
    adapter.dispose();
  });
});
