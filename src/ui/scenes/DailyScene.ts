import Phaser from 'phaser';
import { getDailyChallengeSpec } from '../../challenges/dailyChallenge.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel } from '../components/UiPrimitives.ts';

export class DailyScene extends Phaser.Scene {
  private rootContainer!: Phaser.GameObjects.Container;

  constructor() {
    super('DailyScene');
  }

  create(): void {
    this.rootContainer = this.add.container(0, 0);
    this.buildLayout(this.scale.width, this.scale.height);
    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });
  }

  private handleResize(size: Phaser.Structs.Size): void {
    if (this.scene.isActive()) this.buildLayout(size.width, size.height);
  }

  private buildLayout(width: number, height: number): void {
    this.rootContainer.removeAll(true);
    const cx = width * 0.5;
    const cy = height * 0.5;
    const isCompact = width < 720 || height < 520;

    const spec = getDailyChallengeSpec();
    const data = progressionManager.getData();
    const dailyBest = data.dailyBestScore[spec.dateKey] ?? 0;
    const doneIds = data.dailyCompletedObjectives[spec.dateKey] ?? [];

    const panelW = Math.min(640, width - 32);
    const panelH = Math.min(520, height - 32);
    const panel = createPanel(this, cx, cy, panelW, panelH, 0xff6b1a, 0.94);

    const header = this.add
      .text(0, -panelH * 0.4, `DAILY ANOMALY  •  ${spec.dateKey}`, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '18px' : '24px',
        fontStyle: 'bold',
        color: '#ff6b1a',
      })
      .setOrigin(0.5);

    const seedLabel = this.add
      .text(0, -panelH * 0.31, `DETERMINISTIC SEED #${spec.seed.toString(16).toUpperCase()}  |  LOCAL CHALLENGE`, {
        fontFamily: UI_FONT,
        fontSize: '12px',
        color: '#8aa0c2',
      })
      .setOrigin(0.5);

    const mutatorTitle = this.add
      .text(0, -panelH * 0.19, `MUTATOR: ${spec.mutator.title.toUpperCase()}`, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '16px' : '20px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);

    const mutatorDesc = this.add
      .text(0, -panelH * 0.11, spec.mutator.description, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '12px' : '14px',
        color: '#dce8ff',
        wordWrap: { width: panelW - 56 },
        align: 'center',
      })
      .setOrigin(0.5);

    const objLines = spec.objectives
      .map((o) => {
        const done = doneIds.includes(o.id);
        return `${done ? '[DONE]' : '[    ]'}  ${o.description}`;
      })
      .join('\n');

    const objText = this.add
      .text(0, panelH * 0.06, `DAILY OBJECTIVES:\n${objLines}`, {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '13px' : '15px',
        color: '#ffd166',
        lineSpacing: 8,
        align: 'left',
      })
      .setOrigin(0.5);

    const summaryText = this.add
      .text(
        0,
        panelH * 0.24,
        `TODAY'S BEST: ${dailyBest.toLocaleString()}   |   WEEKLY (${spec.weeklyKey}): ${data.weeklyScore.toLocaleString()} / ${spec.weeklyTargetScore.toLocaleString()}`,
        {
          fontFamily: UI_FONT,
          fontSize: isCompact ? '11px' : '13px',
          color: '#9db4d8',
        },
      )
      .setOrigin(0.5);

    panel.add([header, seedLabel, mutatorTitle, mutatorDesc, objText, summaryText]);
    this.rootContainer.add(panel);

    const launchBtn = createActionButton(
      this,
      cx + (isCompact ? 0 : 95),
      cy + panelH * 0.38,
      isCompact ? 200 : 230,
      46,
      'LAUNCH ANOMALY',
      'accent',
      () => {
        this.scene.start('GameScene', { mode: 'daily' });
      },
      16,
    );

    const backBtn = createActionButton(
      this,
      cx - (isCompact ? 0 : 145),
      cy + (isCompact ? panelH * 0.49 : panelH * 0.38),
      150,
      44,
      'BACK',
      'secondary',
      () => {
        this.scene.start('MenuScene');
      },
      15,
    );

    this.rootContainer.add([launchBtn.container, backBtn.container]);
  }
}
