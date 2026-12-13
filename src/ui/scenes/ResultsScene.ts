import Phaser from 'phaser';
import type { RunSummary } from '../../game/entities/types.ts';
import type { RunOutcomeDiff } from '../../progression/storageManager.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel } from '../components/UiPrimitives.ts';

export interface ResultsSceneData {
  summary: RunSummary;
  diff: RunOutcomeDiff;
}

export class ResultsScene extends Phaser.Scene {
  private payload!: ResultsSceneData;
  private rootContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('ResultsScene');
  }

  init(data: ResultsSceneData): void {
    this.payload = data;
  }

  create(): void {
    this.rootContainer = this.add.container(0, 0);
    this.buildLayout(this.scale.width, this.scale.height);

    this.input.keyboard?.on('keydown-R', this.handleQuickRestart, this);
    this.scale.on('resize', this.handleResize, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown-R', this.handleQuickRestart, this);
      this.scale.off('resize', this.handleResize, this);
    });
  }

  private handleQuickRestart(): void {
    this.scene.start('GameScene', { mode: this.payload.summary.mode });
  }

  private handleResize(size: Phaser.Structs.Size): void {
    if (this.scene.isActive()) this.buildLayout(size.width, size.height);
  }

  private buildLayout(width: number, height: number): void {
    this.rootContainer.removeAll(true);
    const { summary, diff } = this.payload;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const isCompact = width < 720 || height < 520;

    const panelW = Math.min(640, width - 24);
    const panelH = Math.min(540, height - 24);
    const panel = createPanel(
      this,
      cx,
      cy,
      panelW,
      panelH,
      diff.isNewPersonalBest ? 0xffd166 : 0x00f0ff,
      0.95,
    );
    this.rootContainer.add(panel);

    const headerTitle =
      summary.mode === 'daily' ? 'DAILY ANOMALY COMPLETE' : 'SHIFT COMPLETE — SCRAPSTORM';
    const header = this.add
      .text(cx, cy - panelH * 0.41, headerTitle, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '15px' : '22px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);

    const scoreTxt = this.add
      .text(cx, cy - panelH * 0.28, summary.score.toLocaleString(), {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '32px' : '54px',
        fontStyle: 'bold',
        color: diff.isNewPersonalBest ? '#ffd166' : '#eef6ff',
      })
      .setOrigin(0.5);

    const pbLine = diff.isNewPersonalBest
      ? `NEW PERSONAL BEST! (+${(summary.score - diff.previousBest).toLocaleString()})   |   RANK ${summary.grade}`
      : `PERSONAL BEST: ${progressionManager.getData().bestScore.toLocaleString()}   |   RANK ${summary.grade}`;

    const pbTxt = this.add
      .text(cx, cy - panelH * 0.15, pbLine, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '11px' : '15px',
        fontStyle: 'bold',
        color: diff.isNewPersonalBest ? '#ffd166' : '#ff6b1a',
      })
      .setOrigin(0.5);

    const statsGrid = [
      `MAX COMBO:       ${summary.maxCombo}x`,
      `SCRAP BANKED:    ${summary.scrapBanked}`,
      `BEST SALVO:      ${summary.bestSalvoSize} scraps`,
      `HOT GATE BANKS:  ${summary.hotGateBanks}`,
      `HAZARD HITS:     ${summary.hazardHits}`,
    ].join('\n');

    const statsTxt = this.add
      .text(cx, cy + panelH * 0.02, statsGrid, {
        fontFamily: 'monospace',
        fontSize: isCompact ? '11px' : '16px',
        color: '#dce8ff',
        lineSpacing: isCompact ? 4 : 8,
        align: 'left',
      })
      .setOrigin(0.5);

    const unlocks: string[] = [
      ...diff.newlyUnlockedSkins.map((s) => `CHASSIS UNLOCKED: ${s}`),
      ...diff.newlyUnlockedTrails.map((t) => `TRAIL UNLOCKED: ${t}`),
      ...diff.newlyUnlockedAchievements.map((a) => `MEDAL: ${a}`),
    ];
    if (diff.newlyCompletedDailyObjectives.length > 0) {
      unlocks.push(`DAILY OBJECTIVES CLEARED: +${diff.newlyCompletedDailyObjectives.length}`);
    }

    const unlockTxt = this.add
      .text(
        cx,
        cy + panelH * 0.19,
        unlocks.length > 0 ? unlocks.slice(0, 3).join('  •  ') : 'TIP: Bank 3+ scraps together for Salvo Chain multipliers!',
        {
          fontFamily: UI_FONT,
          fontSize: isCompact ? '10px' : '13px',
          color: unlocks.length > 0 ? '#34d399' : '#8aa0c2',
          wordWrap: { width: panelW - 48 },
          align: 'center',
        },
      )
      .setOrigin(0.5);

    this.rootContainer.add([header, scoreTxt, pbTxt, statsTxt, unlockTxt]);

    const btnY = cy + panelH * 0.34;
    const playAgainBtn = createActionButton(
      this,
      cx,
      btnY - (isCompact ? 18 : 24),
      Math.min(280, panelW - 48),
      isCompact ? 38 : 46,
      'PLAY AGAIN (R)',
      'primary',
      () => {
        this.handleQuickRestart();
      },
      isCompact ? 15 : 17,
    );

    const subW = Math.min(132, (panelW - 60) / 2);
    const hangarBtn = createActionButton(
      this,
      cx - subW / 2 - 8,
      btnY + (isCompact ? 26 : 30),
      subW,
      isCompact ? 34 : 38,
      'HANGAR',
      'secondary',
      () => {
        this.scene.start('CollectionScene');
      },
      isCompact ? 12 : 14,
    );

    const menuBtn = createActionButton(
      this,
      cx + subW / 2 + 8,
      btnY + (isCompact ? 26 : 30),
      subW,
      isCompact ? 34 : 38,
      'MAIN MENU',
      'secondary',
      () => {
        this.scene.start('MenuScene');
      },
      isCompact ? 12 : 14,
    );

    this.rootContainer.add([playAgainBtn.container, hangarBtn.container, menuBtn.container]);
  }
}
