import Phaser from 'phaser';
import { ACHIEVEMENTS, COSMETIC_SKINS, TRAIL_STYLES } from '../../config/gameConfig.ts';
import { progressionManager } from '../../progression/storageManager.ts';
import { UI_FONT, createActionButton, createPanel } from '../components/UiPrimitives.ts';

type HangarTab = 'skins' | 'trails' | 'achievements' | 'history';

export class CollectionScene extends Phaser.Scene {
  private rootContainer!: Phaser.GameObjects.Container;
  private activeTab: HangarTab = 'skins';

  constructor() {
    super('CollectionScene');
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
    const isCompact = width < 760 || height < 520;
    const panelW = Math.min(820, width - 24);
    const panelH = Math.min(590, height - 24);
    const cy = height * 0.5;

    const panel = createPanel(this, cx, cy, panelW, panelH, 0x264170, 0.95);
    this.rootContainer.add(panel);

    const header = this.add
      .text(cx, cy - panelH / 2 + 28, 'SALVAGE HANGAR & TELEMETRY', {
        fontFamily: UI_FONT,
        fontSize: isCompact ? '18px' : '24px',
        fontStyle: 'bold',
        color: '#00f0ff',
      })
      .setOrigin(0.5);
    this.rootContainer.add(header);

    // Tab bar
    const tabs: Array<{ id: HangarTab; label: string }> = [
      { id: 'skins', label: 'CHASSIS' },
      { id: 'trails', label: 'TRAILS' },
      { id: 'achievements', label: 'MEDALS' },
      { id: 'history', label: 'HISTORY' },
    ];
    const tabW = Math.min(155, (panelW - 48) / 4);
    const tabY = cy - panelH / 2 + 72;
    const startX = cx - ((tabs.length - 1) * (tabW + 8)) / 2;

    tabs.forEach((t, i) => {
      const btn = createActionButton(
        this,
        startX + i * (tabW + 8),
        tabY,
        tabW,
        36,
        t.label,
        this.activeTab === t.id ? 'primary' : 'secondary',
        () => {
          this.activeTab = t.id;
          this.buildLayout(this.scale.width, this.scale.height);
        },
        isCompact ? 12 : 14,
      );
      this.rootContainer.add(btn.container);
    });

    const data = progressionManager.getData();
    const contentTop = tabY + 38;

    if (this.activeTab === 'skins') {
      const cols = isCompact ? 1 : 2;
      const itemW = cols === 1 ? panelW - 44 : (panelW - 60) / 2;
      const itemH = isCompact ? 56 : 86;

      COSMETIC_SKINS.forEach((skin, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ix = cols === 1 ? cx : cx + (col === 0 ? -itemW / 2 - 8 : itemW / 2 + 8);
        const iy = contentTop + itemH / 2 + row * (itemH + 10);
        if (iy + itemH / 2 > cy + panelH / 2 - 58) return;

        const unlocked = data.unlockedSkinIds.includes(skin.id);
        const equipped = data.equippedSkinId === skin.id;
        const itemPanel = createPanel(
          this,
          ix,
          iy,
          itemW,
          itemH,
          equipped ? 0x00f0ff : unlocked ? 0x3b598a : 0x1e293b,
          0.9,
        );

        const preview = this.add.image(-itemW / 2 + 34, 0, `rig_${skin.id}`).setScale(isCompact ? 0.65 : 0.85);
        if (!unlocked) preview.setTint(0x334155);

        const title = this.add
          .text(-itemW / 2 + 68, -14, skin.name, {
            fontFamily: UI_FONT,
            fontSize: isCompact ? '13px' : '15px',
            fontStyle: 'bold',
            color: unlocked ? '#eef6ff' : '#64748b',
          })
          .setOrigin(0, 0.5);

        const sub = this.add
          .text(
            -itemW / 2 + 68,
            10,
            equipped ? 'EQUIPPED' : unlocked ? 'CLICK TO EQUIP' : `LOCKED: ${skin.unlockRequirementText}`,
            {
              fontFamily: UI_FONT,
              fontSize: '11px',
              color: equipped ? '#00f0ff' : unlocked ? '#ffd166' : '#64748b',
            },
          )
          .setOrigin(0, 0.5);

        itemPanel.add([preview, title, sub]);
        if (unlocked && !equipped) {
          itemPanel.setSize(itemW, itemH).setInteractive({ useHandCursor: true });
          itemPanel.on('pointerup', () => {
            progressionManager.equipSkin(skin.id);
            this.buildLayout(this.scale.width, this.scale.height);
          });
        }
        this.rootContainer.add(itemPanel);
      });
    } else if (this.activeTab === 'trails') {
      TRAIL_STYLES.forEach((trail, idx) => {
        const itemW = panelW - 56;
        const itemH = 74;
        const iy = contentTop + itemH / 2 + idx * (itemH + 12);
        const unlocked = data.unlockedTrailIds.includes(trail.id);
        const equipped = data.equippedTrailId === trail.id;
        const itemPanel = createPanel(
          this,
          cx,
          iy,
          itemW,
          itemH,
          equipped ? 0x00f0ff : unlocked ? 0x3b598a : 0x1e293b,
          0.9,
        );

        const swatch = this.add.graphics();
        swatch.fillStyle(unlocked ? trail.color : 0x334155, 1);
        swatch.fillCircle(-itemW / 2 + 34, 0, 14);
        swatch.lineStyle(2, unlocked ? trail.secondaryColor : 0x475569, 1);
        swatch.strokeCircle(-itemW / 2 + 34, 0, 18);

        const title = this.add
          .text(-itemW / 2 + 70, -12, `${trail.name} — ${trail.description}`, {
            fontFamily: UI_FONT,
            fontSize: isCompact ? '12px' : '15px',
            fontStyle: 'bold',
            color: unlocked ? '#eef6ff' : '#64748b',
          })
          .setOrigin(0, 0.5);

        const sub = this.add
          .text(
            -itemW / 2 + 70,
            12,
            equipped ? 'EQUIPPED' : unlocked ? 'CLICK TO EQUIP' : `LOCKED: ${trail.unlockRequirementText}`,
            {
              fontFamily: UI_FONT,
              fontSize: '12px',
              color: equipped ? '#00f0ff' : unlocked ? '#ffd166' : '#64748b',
            },
          )
          .setOrigin(0, 0.5);

        itemPanel.add([swatch, title, sub]);
        if (unlocked && !equipped) {
          itemPanel.setSize(itemW, itemH).setInteractive({ useHandCursor: true });
          itemPanel.on('pointerup', () => {
            progressionManager.equipTrail(trail.id);
            this.buildLayout(this.scale.width, this.scale.height);
          });
        }
        this.rootContainer.add(itemPanel);
      });
    } else if (this.activeTab === 'achievements') {
      const cols = isCompact ? 1 : 2;
      const itemW = cols === 1 ? panelW - 44 : (panelW - 60) / 2;
      const itemH = 54;
      ACHIEVEMENTS.forEach((ach, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const ix = cols === 1 ? cx : cx + (col === 0 ? -itemW / 2 - 8 : itemW / 2 + 8);
        const iy = contentTop + itemH / 2 + row * (itemH + 8);
        if (iy + itemH / 2 > cy + panelH / 2 - 58) return;

        const unlocked = data.unlockedAchievementIds.includes(ach.id);
        const p = createPanel(this, ix, iy, itemW, itemH, unlocked ? 0xffd166 : 0x1e293b, 0.88);
        const txt = this.add
          .text(
            -itemW / 2 + 16,
            0,
            `${unlocked ? '[UNLOCKED]' : '[LOCKED]'}  ${ach.title}\n${ach.description}`,
            {
              fontFamily: UI_FONT,
              fontSize: '11px',
              color: unlocked ? '#ffd166' : '#64748b',
              lineSpacing: 3,
            },
          )
          .setOrigin(0, 0.5);
        p.add(txt);
        this.rootContainer.add(p);
      });
    } else {
      const rows = data.history.slice(0, 9);
      const historyBody =
        rows.length === 0
          ? 'No completed shifts yet. Play a 90s Scrapstorm round to record telemetry!'
          : rows
              .map(
                (r, i) =>
                  `#${String(i + 1).padStart(2, '0')}  [${r.grade}]  ${String(r.score).padStart(6, ' ')} pts  |  ${r.maxCombo}x Max  |  ${r.scrapBanked} Scrap  |  ${r.mode.toUpperCase()}`,
              )
              .join('\n');

      const txt = this.add
        .text(cx, contentTop + 145, historyBody, {
          fontFamily: 'monospace',
          fontSize: isCompact ? '11px' : '14px',
          color: '#dce8ff',
          lineSpacing: 10,
          align: 'left',
        })
        .setOrigin(0.5);
      this.rootContainer.add(txt);
    }

    const backBtn = createActionButton(
      this,
      cx,
      cy + panelH / 2 - 34,
      180,
      40,
      'BACK TO MENU',
      'secondary',
      () => {
        this.scene.start('MenuScene');
      },
      15,
    );
    this.rootContainer.add(backBtn.container);
  }
}
