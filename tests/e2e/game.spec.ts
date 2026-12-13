import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'screenshots');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

let server: http.Server;
let baseUrl = '';

test.beforeAll(async () => {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  server = http.createServer((req, res) => {
    const cleanUrl = (req.url ?? '/').split('?')[0];
    const relPath = cleanUrl === '/' ? 'index.html' : cleanUrl.replace(/^\/+/, '');
    const filePath = path.resolve(DIST_DIR, relPath);
    if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] ?? 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

test.afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

async function waitForScene(page: import('@playwright/test').Page, targetScene: string, timeoutMs = 15000) {
  await page.waitForFunction(
    (expected) => {
      const qa = (window as unknown as Record<string, { scene?: string }>).__MAGNET_SHIFT_QA__;
      return qa?.scene === expected;
    },
    targetScene,
    { timeout: timeoutMs },
  );
}

test.describe('MAGNET SHIFT: SCRAPSTORM — Full Browser QA', () => {
  test('desktop full loop: menu, move, attract, repel, score, round end, results, restart, settings persist', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    const failedLocalRequests: string[] = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const locUrl = msg.location()?.url ?? '';
        // External CrazyGames SDK CDN may be unreachable offline; local app/assets must have 0 errors
        if (!locUrl.includes('sdk.crazygames.com')) {
          consoleErrors.push(`${msg.text()} (${locUrl})`);
        }
      }
    });
    page.on('requestfailed', (req) => {
      const url = req.url();
      if (url.startsWith(baseUrl)) {
        failedLocalRequests.push(`${url} (${req.failure()?.errorText ?? 'failed'})`);
      }
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${baseUrl}/?qaDuration=10`, { waitUntil: 'domcontentloaded' });

    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 15000 });
    await waitForScene(page, 'MenuScene');
    await page.waitForTimeout(350);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-main-menu.png') });

    // Toggle Audio OFF on MenuScene (top-right button at 1212, 28) and verify persistence
    await page.mouse.click(1212, 28);
    await page.waitForTimeout(200);
    const savedMuted = await page.evaluate(() => {
      const raw = localStorage.getItem('magnet_shift_scrapstorm_save_v1');
      return raw ? JSON.parse(raw).settings.muted : false;
    });
    expect(savedMuted).toBe(true);

    // Reload to verify settings persist across reload
    await page.reload({ waitUntil: 'domcontentloaded' });
    await waitForScene(page, 'MenuScene');
    const persistedMuted = await page.evaluate(() => {
      const raw = localStorage.getItem('magnet_shift_scrapstorm_save_v1');
      return raw ? JSON.parse(raw).settings.muted : false;
    });
    expect(persistedMuted).toBe(true);

    // Click PLAY SCRAPSTORM (90s) button
    await page.mouse.click(678, 295);
    await waitForScene(page, 'GameScene');
    await page.waitForTimeout(250);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-first-gameplay.png') });

    const initialSnap = (await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__MAGNET_SHIFT_QA__,
    )) as { player: { x: number; y: number }; tick: number };

    // Move & Attract scrap
    await page.keyboard.down('Space');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(550);
    await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(450);
    await page.keyboard.up('KeyW');
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(450);
    await page.keyboard.up('KeyA');

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-active-gameplay.png') });

    const movedSnap = (await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__MAGNET_SHIFT_QA__,
    )) as { player: { x: number; y: number }; carriedCount: number; combo: number; tick: number };

    expect(movedSnap.tick).toBeGreaterThan(initialSnap.tick);
    expect(
      Math.hypot(movedSnap.player.x - initialSnap.player.x, movedSnap.player.y - initialSnap.player.y),
    ).toBeGreaterThan(20);

    // Aim toward right gate and Repel to score
    await page.keyboard.up('Space');
    await page.mouse.move(1180, 360);
    await page.keyboard.press('ShiftLeft');
    await page.waitForTimeout(450);

    // Second sweep around center to build combo & capture high-combo action shot
    await page.keyboard.down('Space');
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyS');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyD');
    await page.mouse.move(640, 80);
    await page.keyboard.press('ShiftLeft');
    await page.keyboard.up('Space');
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-high-combo.png') });

    // Wait for the 10-second QA round to complete and reach ResultsScene
    await waitForScene(page, 'ResultsScene', 15000);
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-results-screen.png') });

    // Test instant restart via 'R'
    await page.keyboard.press('KeyR');
    await waitForScene(page, 'GameScene', 10000);
    await page.waitForTimeout(250);

    const restartedSnap = (await page.evaluate(
      () => (window as unknown as Record<string, unknown>).__MAGNET_SHIFT_QA__,
    )) as { score: number; isComplete: boolean; tick: number };
    expect(restartedSnap.score).toBe(0);
    expect(restartedSnap.isComplete).toBe(false);
    expect(restartedSnap.tick).toBeGreaterThan(0);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(failedLocalRequests).toEqual([]);
  });

  test('mobile portrait viewport renders touch controls cleanly with zero errors', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/?qaDuration=15`);
    await waitForScene(page, 'MenuScene');
    await page.waitForTimeout(250);

    await page.tap('canvas', { position: { x: 195, y: 281 } });
    await waitForScene(page, 'GameScene');
    await page.waitForTimeout(350);

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-mobile-gameplay.png') });
    expect(pageErrors).toEqual([]);
    await context.close();
  });

  test('CrazyGames SDK v3 mock integration lifecycle and muteAudio override', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as Record<string, unknown>).__CG_CALLS__ = calls;
      (window as unknown as Record<string, unknown>).CrazyGames = {
        SDK: {
          environment: 'crazygames',
          init: async () => {
            calls.push('init');
          },
          game: {
            loadingStart: () => calls.push('loadingStart'),
            loadingStop: () => calls.push('loadingStop'),
            gameplayStart: () => calls.push('gameplayStart'),
            gameplayStop: () => calls.push('gameplayStop'),
            happytime: () => calls.push('happytime'),
            settings: { muteAudio: true },
            addSettingsChangeListener: () => calls.push('addSettingsChangeListener'),
            removeSettingsChangeListener: () => calls.push('removeSettingsChangeListener'),
          },
          user: {
            isUserAccountAvailable: async () => true,
            getUser: async () => ({ username: 'TestPilot' }),
          },
          data: {
            getItem: (k: string) => localStorage.getItem(k),
            setItem: (k: string, v: string) => localStorage.setItem(k, v),
            removeItem: (k: string) => localStorage.removeItem(k),
            clear: () => localStorage.clear(),
          },
        },
      };
    });

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`${baseUrl}/?qaDuration=15`);
    await waitForScene(page, 'MenuScene');
    await page.mouse.click(678, 295);
    await waitForScene(page, 'GameScene');
    await page.waitForTimeout(200);

    // Pause via Escape -> triggers gameplayStop
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);

    const calls = await page.evaluate(() => (window as unknown as Record<string, string[]>).__CG_CALLS__);
    expect(calls).toContain('init');
    expect(calls).toContain('loadingStart');
    expect(calls).toContain('loadingStop');
    expect(calls).toContain('gameplayStart');
    expect(calls).toContain('gameplayStop');
  });

  test('performance benchmark: measures frame pacing & load time during active gameplay', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    const navStart = Date.now();
    await page.goto(baseUrl);
    await waitForScene(page, 'MenuScene');
    const timeToMenuMs = Date.now() - navStart;

    await page.mouse.click(678, 295);
    await waitForScene(page, 'GameScene');

    // Start real wall-clock RAF frame-time sampling in browser
    await page.evaluate(() => {
      const samples: number[] = [];
      let last = performance.now();
      (window as unknown as Record<string, unknown>).__RAF_STOP__ = false;
      (window as unknown as Record<string, unknown>).__RAF_SAMPLES__ = samples;
      function tickRaf(now: number) {
        samples.push(now - last);
        last = now;
        if (!(window as unknown as Record<string, boolean>).__RAF_STOP__) {
          requestAnimationFrame(tickRaf);
        }
      }
      requestAnimationFrame(tickRaf);
    });

    const startTick = await page.evaluate(
      () => ((window as unknown as Record<string, { tick?: number }>).__MAGNET_SHIFT_QA__?.tick ?? 0),
    );

    await page.keyboard.down('Space');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyD');
    await page.keyboard.down('KeyA');
    await page.waitForTimeout(1500);
    await page.keyboard.up('KeyA');
    await page.keyboard.up('Space');

    const metrics = await page.evaluate(() => {
      (window as unknown as Record<string, boolean>).__RAF_STOP__ = true;
      const samples = ((window as unknown as Record<string, number[]>).__RAF_SAMPLES__ ?? []).slice(1);
      const avgMs = samples.length > 0 ? samples.reduce((a, b) => a + b, 0) / samples.length : 0;
      const sorted = [...samples].sort((a, b) => a - b);
      const p95Ms = sorted.length > 0 ? sorted[Math.floor(sorted.length * 0.95)] : 0;
      const qa = (window as unknown as Record<string, { tick?: number }>).__MAGNET_SHIFT_QA__;
      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      return {
        rafFrames: samples.length,
        realAvgFps: avgMs > 0 ? Math.round((1000 / avgMs) * 10) / 10 : 0,
        avgFrameMs: Math.round(avgMs * 10) / 10,
        p95FrameMs: Math.round(p95Ms * 10) / 10,
        tick: qa?.tick ?? 0,
        usedHeapMb: mem ? Math.round((mem.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null,
      };
    });

    console.log(
      `PERF_REPORT timeToMenuMs=${timeToMenuMs} realAvgFps=${metrics.realAvgFps} avgFrameMs=${metrics.avgFrameMs} p95FrameMs=${metrics.p95FrameMs} rafFrames=${metrics.rafFrames} simTicksDelta=${metrics.tick - startTick} usedHeapMb=${metrics.usedHeapMb}`,
    );
    expect(timeToMenuMs).toBeLessThan(5000);
    expect(metrics.tick - startTick).toBeGreaterThan(45);
    expect(metrics.realAvgFps).toBeGreaterThan(15);
  });
});
