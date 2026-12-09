import {
  Scene,
  GameObjects,
  Math as PhaserMath,
  Input as PhaserInput,
  Geom,
  Types,
} from 'phaser';
import {
  HEX_DIRECTIONS,
  HEX_DIRECTION_ARROWS,
  HEX_DIRECTION_VECTORS,
  hexToPixel,
  vectorToHexDirection,
} from '../../shared/hex.ts';
import {
  applyHexMove,
  initHexGameState,
  undoHexMove,
} from '../../shared/hexEngine.ts';
import { HEX_LEVELS } from '../../shared/hexLevels.ts';
import { generateEndlessHexPuzzle } from '../../shared/hexGenerator.ts';
import { soundManager } from '../audio.ts';
import {
  loadPlayerData,
  recordLevelCompletion,
  recordEndlessStreak,
  getTotalStars,
  generateShareText,
  type PlayerSaveData,
} from '../../shared/hexStorage.ts';
import { getColorGlyph } from '../../shared/hexAccessibility.ts';
import type {
  HexBlock,
  HexCoord,
  HexDirection,
  HexGameState,
  HexPuzzle,
  HexSlideResult,
} from '../../shared/hexTypes.ts';
import type { LeaderboardResponse } from '../../shared/api.ts';

type BlockRenderContainer = {
  container: GameObjects.Container;
  block: HexBlock;
  selectionRing: GameObjects.Graphics;
  glyphText?: GameObjects.Text | undefined;
};

type HudButton = {
  container: GameObjects.Container;
  bg: GameObjects.Graphics;
  txt: GameObjects.Text;
  colorNum: number;
  label: string;
};

export class Game extends Scene {
  private gameMode: 'campaign' | 'endless' = 'campaign';
  private currentLevelIndex = 0;
  private endlessIndex = 0;
  private endlessPuzzles: HexPuzzle[] = [];
  private gameState: HexGameState | null = null;
  private isAnimating = false;
  private selectedBlockId: string | null = null;
  private playerData: PlayerSaveData = loadPlayerData();
  private showGlyphs = false;

  // Board layout
  private boardCenterX = 512;
  private boardCenterY = 400;
  private hexRadius = 40;

  // Visual layers
  private boardContainer!: GameObjects.Container;
  private gridGraphics!: GameObjects.Graphics;
  private targetsGraphics!: GameObjects.Graphics;
  private portalsGraphics!: GameObjects.Graphics;
  private wallsGraphics!: GameObjects.Graphics;
  private guideGraphics!: GameObjects.Graphics;
  private fxGraphics!: GameObjects.Graphics;
  private blockObjects = new Map<string, BlockRenderContainer>();
  private dpadButtons: GameObjects.Container[] = [];

  // Top Nav & Badges
  private hudContainer!: GameObjects.Container;
  private levelTitleText!: GameObjects.Text;
  private levelBadgeText!: GameObjects.Text;
  private movesText!: GameObjects.Text;
  private parText!: GameObjects.Text;
  private starsSummaryText!: GameObjects.Text;

  // Quick Action Buttons
  private stagesBtn!: HudButton;
  private rankBtn!: HudButton;
  private soundBtn!: HudButton;
  private glyphsBtn!: HudButton;
  private helpBtn!: HudButton;

  // Bottom Controls
  private undoBtn!: HudButton;
  private resetBtn!: HudButton;
  private prevBtn!: HudButton;
  private nextBtn!: HudButton;

  // Modals
  private victoryModal!: GameObjects.Container;
  private winStatsText!: GameObjects.Text;
  private winStarsText!: GameObjects.Text;
  private winShareToast!: GameObjects.Text;
  private nextBtnModal!: HudButton;

  private levelSelectModal!: GameObjects.Container;
  private leaderboardModal!: GameObjects.Container;
  private guideModal!: GameObjects.Container;

  // Drag interaction
  private dragStartX = 0;
  private dragStartY = 0;
  private activeDragBlockId: string | null = null;
  private isPointerDown = false;

  constructor() {
    super('Game');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#090d16');
    this.playerData = loadPlayerData();
    this.showGlyphs = this.playerData.colorblindMode;

    // Read game mode from storage
    try {
      const savedMode =
        sessionStorage.getItem('hex_mode') || localStorage.getItem('hex_mode');
      if (savedMode === 'endless') {
        this.gameMode = 'endless';
      } else {
        this.gameMode = 'campaign';
      }
    } catch {
      this.gameMode = 'campaign';
    }

    this.boardContainer = this.add.container(0, 0);
    this.gridGraphics = this.add.graphics();
    this.targetsGraphics = this.add.graphics();
    this.portalsGraphics = this.add.graphics();
    this.wallsGraphics = this.add.graphics();
    this.guideGraphics = this.add.graphics();
    this.fxGraphics = this.add.graphics();
    this.fxGraphics.setDepth(50);

    this.boardContainer.add([
      this.gridGraphics,
      this.targetsGraphics,
      this.portalsGraphics,
      this.wallsGraphics,
      this.guideGraphics,
      this.fxGraphics,
    ]);

    this.createHud();
    this.createVictoryModal();
    this.createLevelSelectModal();
    this.createLeaderboardModal();
    this.createGuideModal();
    this.setupInputListeners();

    if (this.gameMode === 'endless') {
      this.loadEndlessPuzzle(0);
    } else {
      this.loadLevel(this.currentLevelIndex);
    }

    this.updateLayout(this.scale.width, this.scale.height);
    this.scale.on('resize', (gameSize: Types.Core.GameConfig) => {
      const width = typeof gameSize.width === 'number' ? gameSize.width : this.scale.width;
      const height = typeof gameSize.height === 'number' ? gameSize.height : this.scale.height;
      this.updateLayout(width, height);
    });
  }

  private loadLevel(index: number): void {
    this.gameMode = 'campaign';
    this.tweens.killAll();
    this.isAnimating = false;
    this.activeDragBlockId = null;
    this.isPointerDown = false;
    this.guideGraphics?.clear();
    this.fxGraphics?.clear();

    this.currentLevelIndex = Math.max(0, Math.min(index, HEX_LEVELS.length - 1));
    const puzzle = HEX_LEVELS[this.currentLevelIndex] ?? HEX_LEVELS[0];
    if (!puzzle) return;

    this.gameState = initHexGameState(puzzle);
    this.selectedBlockId = null;

    this.closeAllModals();

    this.computeResponsiveHexRadius(this.scale.width, this.scale.height);
    this.renderBoard();
    this.updateHud();
  }

  private loadEndlessPuzzle(index: number): void {
    this.gameMode = 'endless';
    this.tweens.killAll();
    this.isAnimating = false;
    this.activeDragBlockId = null;
    this.isPointerDown = false;
    this.guideGraphics?.clear();
    this.fxGraphics?.clear();

    this.endlessIndex = Math.max(0, index);

    if (!this.endlessPuzzles[this.endlessIndex]) {
      const newPuzzle = generateEndlessHexPuzzle({
        puzzleIndex: this.endlessIndex + 1,
        radius: 4, // 9 blocks across large hex grid
      });
      this.endlessPuzzles[this.endlessIndex] = newPuzzle;
    }

    const puzzle = this.endlessPuzzles[this.endlessIndex] ?? this.endlessPuzzles[0];
    if (!puzzle) return;

    this.gameState = initHexGameState(puzzle);
    this.selectedBlockId = null;

    this.closeAllModals();

    this.computeResponsiveHexRadius(this.scale.width, this.scale.height);
    this.renderBoard();
    this.updateHud();
  }

  private toggleGameMode(): void {
    soundManager.playClick();
    const nextMode = this.gameMode === 'campaign' ? 'endless' : 'campaign';
    this.gameMode = nextMode;
    try {
      localStorage.setItem('hex_mode', nextMode);
      sessionStorage.setItem('hex_mode', nextMode);
    } catch {
      // Ignore
    }

    if (this.gameMode === 'endless') {
      this.loadEndlessPuzzle(this.endlessIndex);
    } else {
      this.loadLevel(this.currentLevelIndex);
    }
  }

  private toggleGlyphs(): void {
    this.showGlyphs = !this.showGlyphs;
    this.playerData = { ...this.playerData, colorblindMode: this.showGlyphs };
    soundManager.playClick();
    if (this.glyphsBtn?.txt) {
      this.glyphsBtn.txt.setText(this.showGlyphs ? '♿ Glyphs: ON' : '♿ Glyphs: OFF');
    }
    this.renderBoard();
  }

  private toggleSound(): void {
    const isEnabled = soundManager.toggle();
    if (this.soundBtn?.txt) {
      this.soundBtn.txt.setText(isEnabled ? '🔊 Sound: ON' : '🔇 Sound: OFF');
    }
  }

  private closeAllModals(): void {
    this.victoryModal?.setVisible(false);
    this.levelSelectModal?.setVisible(false);
    this.leaderboardModal?.setVisible(false);
    this.guideModal?.setVisible(false);
  }

  private computeResponsiveHexRadius(width: number, height: number): void {
    const puzzle = this.gameState?.puzzle ?? HEX_LEVELS[this.currentLevelIndex] ?? HEX_LEVELS[0];
    const R = puzzle?.radius ?? 2;

    const isMobile = width < 480;
    const topHudHeight = isMobile ? 112 : 124;
    const bottomBarHeight = isMobile ? 54 : 64;
    const availableHeight = height - topHudHeight - bottomBarHeight - 16;
    const availableWidth = width - 24;

    const widthRatio = 3 * R + 2;
    const heightRatio = (2 * R + 1) * Math.sqrt(3);

    const maxRadiusX = availableWidth / widthRatio;
    const maxRadiusY = availableHeight / heightRatio;

    this.hexRadius = Math.max(20, Math.min(46, Math.floor(Math.min(maxRadiusX, maxRadiusY))));
    this.boardCenterX = width / 2;
    this.boardCenterY = topHudHeight + availableHeight / 2;
  }

  private renderBoard(): void {
    if (!this.gameState) return;
    const { puzzle, blocks } = this.gameState;

    this.gridGraphics.clear();
    this.targetsGraphics.clear();
    this.portalsGraphics.clear();
    this.wallsGraphics.clear();
    this.guideGraphics.clear();

    // Clear old block objects
    for (const [, item] of this.blockObjects) {
      this.tweens.killTweensOf(item.container);
      this.tweens.killTweensOf(item.selectionRing);
      item.container.destroy();
    }
    this.blockObjects.clear();
    this.clearDpad();

    // Draw base hex grid floor
    const allCoords = this.getBoardCoords(puzzle.radius);
    for (const coord of allCoords) {
      const pos = hexToPixel(coord, this.hexRadius);
      const cx = this.boardCenterX + pos.x;
      const cy = this.boardCenterY + pos.y;

      // Dark glass floor tile
      this.drawHexagon(
        this.gridGraphics,
        cx,
        cy,
        this.hexRadius - 2,
        0x131d31,
        0.95,
        0x1e293b,
        2
      );

      // Center dot
      this.gridGraphics.fillStyle(0x334155, 0.45);
      this.gridGraphics.fillCircle(cx, cy, 2);
    }

    // Draw Target Zones
    for (const target of puzzle.targets) {
      const pos = hexToPixel(target.coord, this.hexRadius);
      const cx = this.boardCenterX + pos.x;
      const cy = this.boardCenterY + pos.y;
      const colorNum = Number.parseInt(target.color.replace('#', '0x'), 16);

      // Outer glow
      this.drawHexagon(
        this.targetsGraphics,
        cx,
        cy,
        this.hexRadius - 3,
        colorNum,
        0.2,
        colorNum,
        2.5
      );

      // Target center
      this.targetsGraphics.fillStyle(colorNum, 0.85);
      this.targetsGraphics.fillCircle(cx, cy, this.hexRadius * 0.35);

      this.targetsGraphics.lineStyle(2, 0xffffff, 0.9);
      this.targetsGraphics.strokeCircle(cx, cy, this.hexRadius * 0.2);
    }

    // Draw Obstacle Walls
    for (const wall of puzzle.walls) {
      const pos = hexToPixel(wall, this.hexRadius);
      const cx = this.boardCenterX + pos.x;
      const cy = this.boardCenterY + pos.y;

      // Drop shadow
      this.drawHexagon(this.wallsGraphics, cx, cy + 4, this.hexRadius - 2, 0x020617, 0.6);

      // Main obstacle base
      this.drawHexagon(this.wallsGraphics, cx, cy, this.hexRadius - 2, 0x334155, 1, 0x64748b, 2);

      // Top cap
      this.drawHexagon(this.wallsGraphics, cx, cy - 2, this.hexRadius - 7, 0x475569, 1, 0x94a3b8, 1);
    }

    // Draw Portals if defined
    if (puzzle.portals) {
      for (const portal of puzzle.portals) {
        const pos = hexToPixel(portal.coord, this.hexRadius);
        const cx = this.boardCenterX + pos.x;
        const cy = this.boardCenterY + pos.y;
        const colorNum = Number.parseInt(portal.color.replace('#', '0x'), 16);

        this.portalsGraphics.fillStyle(colorNum, 0.35);
        this.portalsGraphics.fillCircle(cx, cy, this.hexRadius * 0.7);
        this.portalsGraphics.lineStyle(3, 0xffffff, 0.9);
        this.portalsGraphics.strokeCircle(cx, cy, this.hexRadius * 0.5);
      }
    }

    // Create Movable Block GameObjects
    for (const block of blocks) {
      this.createBlockObject(block);
    }
  }

  private createBlockObject(block: HexBlock): void {
    const pos = hexToPixel(block.coord, this.hexRadius);
    const colorNum = Number.parseInt(block.color.replace('#', '0x'), 16);

    const container = this.add.container(
      this.boardCenterX + pos.x,
      this.boardCenterY + pos.y
    );

    // Selection pulse ring
    const selectionRing = this.add.graphics();
    this.drawHexagon(
      selectionRing,
      0,
      0,
      this.hexRadius + 4,
      0x000000,
      0,
      0x38bdf8,
      3
    );
    selectionRing.setVisible(this.selectedBlockId === block.id);

    const blockGfx = this.add.graphics();

    // Drop shadow
    this.drawHexagon(blockGfx, 0, 4, this.hexRadius - 5, 0x000000, 0.5);

    // Main jewel body
    this.drawHexagon(blockGfx, 0, 0, this.hexRadius - 5, colorNum, 1, 0xffffff, 2);

    // Top shine highlight
    this.drawHexagon(blockGfx, 0, -2, this.hexRadius - 12, 0xffffff, 0.35);

    // Center jewel core
    blockGfx.fillStyle(0xffffff, 0.7);
    blockGfx.fillCircle(0, 0, this.hexRadius * 0.18);

    container.add([selectionRing, blockGfx]);

    let glyphText: GameObjects.Text | undefined;
    if (this.showGlyphs) {
      glyphText = this.add
        .text(0, 0, getColorGlyph(block.color), {
          fontFamily: 'system-ui, sans-serif',
          fontSize: `${Math.floor(this.hexRadius * 0.55)}px`,
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5);
      container.add(glyphText);
    }

    container.setInteractive(
      new Geom.Circle(0, 0, this.hexRadius),
      Geom.Circle.Contains
    );

    container.on('pointerdown', (pointer: PhaserInput.Pointer) => {
      if (this.isAnimating || this.gameState?.isSolved) return;
      soundManager.playClick();
      this.selectBlock(block.id);
      this.activeDragBlockId = block.id;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
      this.isPointerDown = true;
      this.showDpad(block.id);
    });

    this.boardContainer.add(container);
    this.blockObjects.set(block.id, { container, block, selectionRing, glyphText });
  }

  private selectBlock(blockId: string): void {
    this.selectedBlockId = blockId;
    for (const [id, item] of this.blockObjects) {
      this.tweens.killTweensOf(item.selectionRing);
      const isSelected = id === blockId;
      item.selectionRing.setVisible(isSelected);
      item.selectionRing.setAlpha(1);
      if (isSelected) {
        this.tweens.add({
          targets: item.selectionRing,
          alpha: { from: 0.3, to: 1 },
          duration: 400,
          yoyo: true,
          repeat: -1,
        });
      }
    }
  }

  private drawHexagon(
    graphics: GameObjects.Graphics,
    centerX: number,
    centerY: number,
    size: number,
    fillColor: number,
    fillAlpha = 1,
    strokeColor?: number,
    strokeWidth = 2
  ): void {
    const points: PhaserMath.Vector2[] = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i;
      points.push(
        new PhaserMath.Vector2(
          centerX + size * Math.cos(angle),
          centerY + size * Math.sin(angle)
        )
      );
    }

    if (fillColor !== undefined) {
      graphics.fillStyle(fillColor, fillAlpha);
      graphics.fillPoints(points, true);
    }

    if (strokeColor !== undefined && strokeWidth > 0) {
      graphics.lineStyle(strokeWidth, strokeColor, 1);
      graphics.strokePoints(points, true);
    }
  }

  private getBoardCoords(radius: number): readonly HexCoord[] {
    const coords: HexCoord[] = [];
    for (let q = -radius; q <= radius; q++) {
      const r1 = Math.max(-radius, -q - radius);
      const r2 = Math.min(radius, -q + radius);
      for (let r = r1; r <= r2; r++) {
        coords.push({ q, r, s: -q - r });
      }
    }
    return coords;
  }

  private setupInputListeners(): void {
    this.input.on('pointermove', (pointer: PhaserInput.Pointer) => {
      if (!this.isPointerDown || !this.activeDragBlockId || this.isAnimating) return;

      const dx = pointer.x - this.dragStartX;
      const dy = pointer.y - this.dragStartY;
      const dist = Math.hypot(dx, dy);

      this.guideGraphics.clear();
      if (dist > 12) {
        const dir = vectorToHexDirection(dx, dy);
        this.drawDirectionGuide(this.activeDragBlockId, dir);
      }
    });

    this.input.on('pointerup', (pointer: PhaserInput.Pointer) => {
      if (!this.isPointerDown || !this.activeDragBlockId || this.isAnimating) {
        this.isPointerDown = false;
        this.activeDragBlockId = null;
        this.guideGraphics.clear();
        return;
      }

      const dx = pointer.x - this.dragStartX;
      const dy = pointer.y - this.dragStartY;
      const dist = Math.hypot(dx, dy);

      this.guideGraphics.clear();
      this.isPointerDown = false;

      if (dist >= 20) {
        const dir = vectorToHexDirection(dx, dy);
        this.triggerMove(this.activeDragBlockId, dir);
      }
      this.activeDragBlockId = null;
    });
  }

  private drawDirectionGuide(blockId: string, dir: HexDirection): void {
    const item = this.blockObjects.get(blockId);
    if (!item || !item.container || !this.gameState) return;

    const startX = item.container.x;
    const startY = item.container.y;

    const dirVec = HEX_DIRECTION_VECTORS[dir];
    const rayLength = this.hexRadius * 2.5;
    const endX = startX + dirVec.q * rayLength * 1.5;
    const endY = startY + (dirVec.q * 0.5 + dirVec.r) * rayLength * Math.sqrt(3);

    this.guideGraphics.lineStyle(3, 0x38bdf8, 0.85);
    this.guideGraphics.lineBetween(startX, startY, endX, endY);
  }

  private showDpad(blockId: string): void {
    this.clearDpad();

    const item = this.blockObjects.get(blockId);
    if (!item || !item.container) return;

    const originX = item.container.x;
    const originY = item.container.y;
    const dpadDist = this.hexRadius * 1.55;

    for (const dir of HEX_DIRECTIONS) {
      const angle = this.getDirectionAngle(dir);
      const btnX = originX + dpadDist * Math.cos(angle);
      const btnY = originY + dpadDist * Math.sin(angle);

      const btnContainer = this.add.container(btnX, btnY);
      btnContainer.setDepth(40);

      const bg = this.add.graphics();
      bg.fillStyle(0x0f172a, 0.95);
      bg.lineStyle(2, 0x38bdf8, 1);
      bg.fillCircle(0, 0, 16);
      bg.strokeCircle(0, 0, 16);

      const arrow = this.add
        .text(0, 0, HEX_DIRECTION_ARROWS[dir], {
          fontFamily: 'Arial',
          fontSize: '15px',
          color: '#38bdf8',
        })
        .setOrigin(0.5);

      btnContainer.add([bg, arrow]);
      btnContainer.setInteractive(new Geom.Circle(0, 0, 16), Geom.Circle.Contains);

      btnContainer.on('pointerdown', (e: PhaserInput.Pointer) => {
        e.event.stopPropagation();
        this.triggerMove(blockId, dir);
      });

      this.dpadButtons.push(btnContainer);
    }
  }

  private clearDpad(): void {
    for (const btn of this.dpadButtons) {
      btn.destroy();
    }
    this.dpadButtons = [];
  }

  private getDirectionAngle(dir: HexDirection): number {
    switch (dir) {
      case 'DOWN_RIGHT':
        return Math.PI / 6;
      case 'DOWN':
        return Math.PI / 2;
      case 'DOWN_LEFT':
        return (5 * Math.PI) / 6;
      case 'UP_LEFT':
        return (7 * Math.PI) / 6;
      case 'UP':
        return (3 * Math.PI) / 2;
      case 'UP_RIGHT':
        return (11 * Math.PI) / 6;
    }
  }

  private triggerMove(blockId: string, dir: HexDirection): void {
    if (this.isAnimating || !this.gameState || this.gameState.isSolved) return;

    this.clearDpad();
    const { nextState, slideResult } = applyHexMove(this.gameState, blockId, dir);

    if (!slideResult.moved) {
      soundManager.playThud();
      const item = this.blockObjects.get(blockId);
      if (item && item.container) {
        this.tweens.add({
          targets: item.container,
          scaleX: 1.08,
          scaleY: 1.08,
          yoyo: true,
          duration: 90,
        });
      }
      return;
    }

    soundManager.playSlide();
    this.gameState = nextState;
    this.animateSlide(slideResult, () => {
      this.updateHud();
      if (this.gameState?.isSolved) {
        this.onLevelComplete();
      }
    });
  }

  private animateSlide(result: HexSlideResult, onComplete: () => void): void {
    const item = this.blockObjects.get(result.blockId);
    if (!item || !item.container || !item.container.active) {
      this.isAnimating = false;
      onComplete();
      return;
    }

    this.isAnimating = true;
    const finalPos = hexToPixel(result.finalCoord, this.hexRadius);
    const targetX = this.boardCenterX + finalPos.x;
    const targetY = this.boardCenterY + finalPos.y;

    this.tweens.killTweensOf(item.container);

    this.tweens.add({
      targets: item.container,
      x: targetX,
      y: targetY,
      duration: 200,
      ease: PhaserMath.Easing.Cubic.Out,
      onComplete: () => {
        soundManager.playThud();
        this.spawnImpactParticles(targetX, targetY, item.block.color);
        item.block = { ...item.block, coord: result.finalCoord };

        if (!item.container || !item.container.active) {
          this.isAnimating = false;
          onComplete();
          return;
        }

        // Check if block reached target zone
        const isMatched = this.gameState?.puzzle.targets.some(
          (t) =>
            t.color === item.block.color &&
            t.coord.q === result.finalCoord.q &&
            t.coord.r === result.finalCoord.r
        );
        if (isMatched) {
          soundManager.playTargetMatch(0);
        }

        this.tweens.add({
          targets: item.container,
          scaleX: 1.12,
          scaleY: 0.88,
          duration: 65,
          yoyo: true,
          onComplete: () => {
            this.isAnimating = false;
            onComplete();
          },
        });
      },
    });
  }

  private spawnImpactParticles(x: number, y: number, colorHex: string): void {
    const colorNum = Number.parseInt(colorHex.replace('#', '0x'), 16);
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
      const speed = Math.random() * 35 + 20;
      const spark = this.add.circle(x, y, 3, colorNum);
      spark.setDepth(60);

      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * speed,
        y: y + Math.sin(angle) * speed,
        alpha: 0,
        scale: 0.2,
        duration: 240,
        onComplete: () => spark.destroy(),
      });
    }
  }

  private spawnVictoryConfetti(): void {
    const { width, height } = this.scale;
    const colors = [0x38bdf8, 0xfbbf24, 0x4ade80, 0xf472b6, 0xa78bfa];

    for (let i = 0; i < 40; i++) {
      const x = width / 2 + (Math.random() - 0.5) * 200;
      const y = height / 2 + (Math.random() - 0.5) * 100;
      const color = colors[Math.floor(Math.random() * colors.length)] ?? 0x38bdf8;
      const confetti = this.add.rectangle(x, y, 8, 8, color);
      confetti.setDepth(120);

      const destX = x + (Math.random() - 0.5) * width * 0.8;
      const destY = y + (Math.random() - 0.5) * height * 0.8;

      this.tweens.add({
        targets: confetti,
        x: destX,
        y: destY,
        angle: Math.random() * 720,
        alpha: 0,
        scale: 0.3,
        duration: 900 + Math.random() * 400,
        ease: PhaserMath.Easing.Cubic.Out,
        onComplete: () => confetti.destroy(),
      });
    }
  }

  private createHud(): void {
    this.hudContainer = this.add.container(0, 0);

    // Level Title & Badge
    this.levelTitleText = this.add
      .text(512, 18, 'Level 1: First Slide', {
        fontFamily: 'Arial Black, system-ui',
        fontSize: '22px',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    this.levelBadgeText = this.add
      .text(512, 40, '🏆 CAMPAIGN (TAP TO SWITCH)', {
        fontFamily: 'system-ui',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#38bdf8',
        letterSpacing: 1,
      })
      .setOrigin(0.5);

    this.levelBadgeText.setInteractive({ useHandCursor: true });
    this.levelBadgeText.on('pointerdown', () => this.toggleGameMode());

    // Moves & Par Text
    this.movesText = this.add
      .text(440, 62, 'Moves: 0', {
        fontFamily: 'Arial Black, system-ui',
        fontSize: '14px',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    this.parText = this.add
      .text(584, 62, 'Par: 1', {
        fontFamily: 'Arial Black, system-ui',
        fontSize: '14px',
        color: '#fbbf24',
      })
      .setOrigin(0.5);

    this.starsSummaryText = this.add
      .text(512, 80, `⭐ ${getTotalStars(this.playerData)}/30 Stars`, {
        fontFamily: 'system-ui',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fbbf24',
      })
      .setOrigin(0.5);

    // Top Utility Buttons
    this.stagesBtn = this.createHudButton('🗺️ Stages', '#38bdf8', () => {
      soundManager.playClick();
      this.openLevelSelectModal();
    });

    this.rankBtn = this.createHudButton('🏆 Rank', '#fbbf24', () => {
      soundManager.playClick();
      this.openLeaderboardModal();
    });

    this.soundBtn = this.createHudButton(
      soundManager.isEnabled() ? '🔊 SFX' : '🔇 SFX',
      '#94a3b8',
      () => this.toggleSound()
    );

    this.glyphsBtn = this.createHudButton(
      this.showGlyphs ? '♿ Glyphs' : '♿ Glyphs',
      '#c084fc',
      () => this.toggleGlyphs()
    );

    this.helpBtn = this.createHudButton('❓ Rules', '#4ade80', () => {
      soundManager.playClick();
      this.openGuideModal();
    });

    // Bottom Action Buttons
    this.undoBtn = this.createHudButton('↩ Undo', '#38bdf8', () => this.handleUndo());
    this.resetBtn = this.createHudButton('↺ Reset', '#f87171', () => this.handleReset());
    this.prevBtn = this.createHudButton('◀ Prev', '#94a3b8', () => this.handlePrev());
    this.nextBtn = this.createHudButton('Next ▶', '#4ade80', () => this.handleNext());

    this.hudContainer.add([
      this.levelTitleText,
      this.levelBadgeText,
      this.movesText,
      this.parText,
      this.starsSummaryText,
      this.stagesBtn.container,
      this.rankBtn.container,
      this.soundBtn.container,
      this.glyphsBtn.container,
      this.helpBtn.container,
      this.undoBtn.container,
      this.resetBtn.container,
      this.prevBtn.container,
      this.nextBtn.container,
    ]);
  }

  private handlePrev(): void {
    soundManager.playClick();
    if (this.gameMode === 'endless') {
      this.loadEndlessPuzzle(Math.max(0, this.endlessIndex - 1));
    } else {
      this.loadLevel(this.currentLevelIndex - 1);
    }
  }

  private handleNext(): void {
    soundManager.playClick();
    if (this.gameMode === 'endless') {
      this.loadEndlessPuzzle(this.endlessIndex + 1);
    } else {
      this.loadLevel(this.currentLevelIndex + 1);
    }
  }

  private handleUndo(): void {
    if (this.isAnimating || !this.gameState || this.gameState.moveHistory.length === 0) return;
    soundManager.playUndo();
    this.gameState = undoHexMove(this.gameState);
    this.renderBoard();
    this.updateHud();
  }

  private handleReset(): void {
    soundManager.playClick();
    if (this.gameMode === 'endless') {
      this.loadEndlessPuzzle(this.endlessIndex);
    } else {
      this.loadLevel(this.currentLevelIndex);
    }
  }

  private createHudButton(
    label: string,
    color: string,
    onClick: () => void
  ): HudButton {
    const container = this.add.container(0, 0);
    const colorNum = Number.parseInt(color.replace('#', '0x'), 16);

    const bg = this.add.graphics();
    const txt = this.add
      .text(0, 0, label, {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: color,
      })
      .setOrigin(0.5);

    container.add([bg, txt]);

    const hudBtn: HudButton = {
      container,
      bg,
      txt,
      colorNum,
      label,
    };

    container.on('pointerover', () => {
      container.setScale(1.05);
    });

    container.on('pointerout', () => {
      container.setScale(1);
    });

    container.on('pointerdown', onClick);
    return hudBtn;
  }

  private layoutHudButton(
    btn: HudButton,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    btn.container.setPosition(x, y);

    btn.bg.clear();
    btn.bg.fillStyle(0x1e293b, 0.95);
    btn.bg.lineStyle(2, btn.colorNum, 1);
    btn.bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
    btn.bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);

    btn.container.setInteractive(
      new Geom.Rectangle(-w / 2, -h / 2, w, h),
      Geom.Rectangle.Contains
    );
  }

  private updateHud(): void {
    if (!this.gameState) return;
    const { puzzle, moveCount } = this.gameState;

    this.playerData = loadPlayerData();
    this.starsSummaryText.setText(`⭐ ${getTotalStars(this.playerData)}/30 Stars`);

    if (this.gameMode === 'endless') {
      this.levelTitleText.setText(`Endless #${this.endlessIndex + 1}`);
      this.levelBadgeText.setText(
        `♾️ ENDLESS 9-WIDE (STREAK: ${this.playerData.endlessHighScore}) ▾`
      );
      this.levelBadgeText.setColor('#c084fc');
    } else {
      this.levelTitleText.setText(`Stage ${this.currentLevelIndex + 1}: ${puzzle.name}`);
      this.levelBadgeText.setText(
        `🏆 CAMPAIGN (${this.currentLevelIndex + 1}/${HEX_LEVELS.length}) ▾`
      );
      this.levelBadgeText.setColor('#38bdf8');
    }

    this.movesText.setText(`Moves: ${moveCount}`);
    this.parText.setText(`Par: ${puzzle.par ?? '-'}`);
  }

  private createVictoryModal(): void {
    this.victoryModal = this.add.container(512, 400);
    this.victoryModal.setDepth(100);

    const overlayBg = this.add.graphics();
    overlayBg.fillStyle(0x020617, 0.88);
    overlayBg.fillRect(-1000, -1000, 2000, 2000);

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 1);
    panel.lineStyle(3, 0x38bdf8, 1);
    panel.fillRoundedRect(-160, -130, 320, 260, 16);
    panel.strokeRoundedRect(-160, -130, 320, 260, 16);

    const winTitle = this.add
      .text(0, -92, '🎉 SOLVED!', {
        fontFamily: 'Arial Black, system-ui',
        fontSize: '26px',
        color: '#fbbf24',
      })
      .setOrigin(0.5);

    this.winStarsText = this.add
      .text(0, -56, '⭐⭐⭐', {
        fontSize: '24px',
      })
      .setOrigin(0.5);

    this.winStatsText = this.add
      .text(0, -18, 'Moves: 0 / Par: 1', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '14px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.winShareToast = this.add
      .text(0, 12, '📋 Score Copied to Clipboard!', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        color: '#4ade80',
      })
      .setOrigin(0.5);
    this.winShareToast.setVisible(false);

    const shareBtn = this.createHudButton('📋 Share Score', '#38bdf8', () => {
      this.handleShareScore();
    });
    this.layoutHudButton(shareBtn, -68, 56, 120, 38);

    this.nextBtnModal = this.createHudButton('Next ▶', '#4ade80', () => {
      this.victoryModal.setVisible(false);
      this.handleNext();
    });
    this.layoutHudButton(this.nextBtnModal, 68, 56, 120, 38);

    this.victoryModal.add([
      overlayBg,
      panel,
      winTitle,
      this.winStarsText,
      this.winStatsText,
      this.winShareToast,
      shareBtn.container,
      this.nextBtnModal.container,
    ]);
    this.victoryModal.setVisible(false);
  }

  private handleShareScore(): void {
    if (!this.gameState) return;
    const { puzzle, moveCount } = this.gameState;
    const par = puzzle.par ?? moveCount;
    let stars = 3;
    if (moveCount > par + 2) stars = 1;
    else if (moveCount > par) stars = 2;

    const text = generateShareText(puzzle.name, moveCount, par, stars);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }

    soundManager.playClick();
    this.winShareToast.setVisible(true);
    this.tweens.add({
      targets: this.winShareToast,
      alpha: { from: 1, to: 0 },
      duration: 1500,
      delay: 500,
      onComplete: () => this.winShareToast.setVisible(false),
    });
  }

  private onLevelComplete(): void {
    if (!this.victoryModal || !this.gameState) return;
    const { moveCount, puzzle } = this.gameState;
    const par = puzzle.par ?? moveCount;

    soundManager.playVictory();
    this.spawnVictoryConfetti();

    // Record persistence & stars
    if (this.gameMode === 'campaign') {
      const { starsEarned } = recordLevelCompletion(puzzle.id, moveCount, par);
      let stars = '⭐⭐⭐';
      if (starsEarned === 1) stars = '★☆☆';
      else if (starsEarned === 2) stars = '⭐⭐☆';
      this.winStarsText.setText(stars);
      this.winStatsText.setText(`Moves: ${moveCount}  •  Par: ${par}`);

      // Sync score to server
      this.syncScoreToServer('campaign', getTotalStars(loadPlayerData()));
    } else {
      recordEndlessStreak(this.endlessIndex + 1);
      this.winStarsText.setText(`Streak: #${this.endlessIndex + 1} ♾️`);
      this.winStatsText.setText(`Moves: ${moveCount}  •  Par: ${par}`);

      // Sync endless score to server
      this.syncScoreToServer('endless', this.endlessIndex + 1);
    }

    if (this.nextBtnModal?.txt) {
      this.nextBtnModal.txt.setText(
        this.gameMode === 'endless' ? 'Next Puzzle ▶' : 'Next Level ▶'
      );
    }

    this.victoryModal.setVisible(true);
    this.victoryModal.setScale(0.7);
    this.tweens.add({
      targets: this.victoryModal,
      scale: 1,
      duration: 260,
      ease: PhaserMath.Easing.Back.Out,
    });
  }

  private syncScoreToServer(mode: 'campaign' | 'endless', score: number): void {
    fetch('/api/submit-score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, score }),
    }).catch(() => {
      // Ignore background sync errors
    });
  }

  // --- Modals: Level Select, Leaderboard, Guide ---

  private createLevelSelectModal(): void {
    this.levelSelectModal = this.add.container(512, 400);
    this.levelSelectModal.setDepth(100);

    const overlay = this.add.graphics();
    overlay.fillStyle(0x020617, 0.9);
    overlay.fillRect(-1000, -1000, 2000, 2000);

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 1);
    panel.lineStyle(2, 0x38bdf8, 1);
    panel.fillRoundedRect(-180, -180, 360, 360, 16);
    panel.strokeRoundedRect(-180, -180, 360, 360, 16);

    const title = this.add
      .text(0, -145, '🗺️ SELECT STAGE', {
        fontFamily: 'Arial Black',
        fontSize: '20px',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    const closeBtn = this.createHudButton('✕ Close', '#f87171', () => {
      soundManager.playClick();
      this.levelSelectModal.setVisible(false);
    });
    this.layoutHudButton(closeBtn, 0, 145, 120, 32);

    this.levelSelectModal.add([overlay, panel, title, closeBtn.container]);
    this.levelSelectModal.setVisible(false);
  }

  private openLevelSelectModal(): void {
    this.closeAllModals();
    this.playerData = loadPlayerData();

    // Rebuild stage cards
    const cardContainers = this.levelSelectModal.list.filter(
      (item) => item.name === 'stage_card'
    );
    cardContainers.forEach((c) => c.destroy());

    const cols = 5;
    const cardW = 58;
    const cardH = 80;
    const gapX = 10;
    const gapY = 12;
    const startX = -((cols * (cardW + gapX) - gapX) / 2) + cardW / 2;
    const startY = -60;

    HEX_LEVELS.forEach((lvl, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);

      const card = this.add.container(cx, cy);
      card.setName('stage_card');

      const prog = this.playerData.levels[lvl.id];
      const stars = prog?.stars ?? 0;
      const isCurrent = i === this.currentLevelIndex;

      const bg = this.add.graphics();
      bg.fillStyle(isCurrent ? 0x0284c7 : 0x1e293b, 1);
      bg.lineStyle(1.5, isCurrent ? 0x38bdf8 : 0x475569, 1);
      bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8);
      bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 8);

      const numTxt = this.add
        .text(0, -22, `${i + 1}`, {
          fontFamily: 'Arial Black',
          fontSize: '18px',
          color: '#ffffff',
        })
        .setOrigin(0.5);

      const starsTxt = this.add
        .text(0, 4, stars > 0 ? '⭐'.repeat(stars) : '☆☆☆', {
          fontSize: '10px',
        })
        .setOrigin(0.5);

      const bestTxt = this.add
        .text(0, 24, prog ? `${prog.bestMoves}m` : `par ${lvl.par}`, {
          fontFamily: 'system-ui',
          fontSize: '10px',
          color: prog ? '#4ade80' : '#94a3b8',
        })
        .setOrigin(0.5);

      card.add([bg, numTxt, starsTxt, bestTxt]);
      card.setInteractive(
        new Geom.Rectangle(-cardW / 2, -cardH / 2, cardW, cardH),
        Geom.Rectangle.Contains
      );

      card.on('pointerdown', () => {
        soundManager.playClick();
        this.levelSelectModal.setVisible(false);
        this.loadLevel(i);
      });

      this.levelSelectModal.add(card);
    });

    this.levelSelectModal.setVisible(true);
  }

  private createLeaderboardModal(): void {
    this.leaderboardModal = this.add.container(512, 400);
    this.leaderboardModal.setDepth(100);

    const overlay = this.add.graphics();
    overlay.fillStyle(0x020617, 0.9);
    overlay.fillRect(-1000, -1000, 2000, 2000);

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 1);
    panel.lineStyle(2, 0xfbbf24, 1);
    panel.fillRoundedRect(-180, -190, 360, 380, 16);
    panel.strokeRoundedRect(-180, -190, 360, 380, 16);

    const title = this.add
      .text(0, -155, '🏆 LEADERBOARD', {
        fontFamily: 'Arial Black',
        fontSize: '20px',
        color: '#fbbf24',
      })
      .setOrigin(0.5);

    const closeBtn = this.createHudButton('✕ Close', '#f87171', () => {
      soundManager.playClick();
      this.leaderboardModal.setVisible(false);
    });
    this.layoutHudButton(closeBtn, 0, 155, 120, 32);

    this.leaderboardModal.add([overlay, panel, title, closeBtn.container]);
    this.leaderboardModal.setVisible(false);
  }

  private openLeaderboardModal(): void {
    this.closeAllModals();
    this.leaderboardModal.setVisible(true);

    const oldEntries = this.leaderboardModal.list.filter(
      (item) => item.name === 'lb_entry'
    );
    oldEntries.forEach((e) => e.destroy());

    const loadingTxt = this.add
      .text(0, -20, 'Loading Top Scores...', {
        fontFamily: 'system-ui',
        fontSize: '14px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);
    loadingTxt.setName('lb_entry');
    this.leaderboardModal.add(loadingTxt);

    fetch('/api/leaderboard')
      .then((res) => res.json() as Promise<LeaderboardResponse>)
      .then((data) => {
        loadingTxt.destroy();
        const list = this.gameMode === 'endless' ? data.endless : data.campaign;

        if (!list || list.length === 0) {
          const emptyTxt = this.add
            .text(0, -20, 'No scores yet. Set the first record!', {
              fontFamily: 'system-ui',
              fontSize: '13px',
              color: '#94a3b8',
            })
            .setOrigin(0.5);
          emptyTxt.setName('lb_entry');
          this.leaderboardModal.add(emptyTxt);
          return;
        }

        list.slice(0, 7).forEach((entry, idx) => {
          const y = -100 + idx * 32;
          const entryCont = this.add.container(0, y);
          entryCont.setName('lb_entry');

          const rankEmoji =
            idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${entry.rank}`;
          const rankTxt = this.add
            .text(-140, 0, rankEmoji, {
              fontFamily: 'system-ui',
              fontSize: '14px',
              color: '#fbbf24',
            })
            .setOrigin(0, 0.5);

          const userTxt = this.add
            .text(-80, 0, `u/${entry.username}`, {
              fontFamily: 'system-ui',
              fontSize: '13px',
              color: '#ffffff',
            })
            .setOrigin(0, 0.5);

          const scoreTxt = this.add
            .text(
              140,
              0,
              this.gameMode === 'endless' ? `${entry.score} streak` : `${entry.score} ⭐`,
              {
                fontFamily: 'Arial Black',
                fontSize: '13px',
                color: '#38bdf8',
              }
            )
            .setOrigin(1, 0.5);

          entryCont.add([rankTxt, userTxt, scoreTxt]);
          this.leaderboardModal.add(entryCont);
        });
      })
      .catch(() => {
        loadingTxt.setText('Leaderboard offline. Playing locally!');
      });
  }

  private createGuideModal(): void {
    this.guideModal = this.add.container(512, 400);
    this.guideModal.setDepth(100);

    const overlay = this.add.graphics();
    overlay.fillStyle(0x020617, 0.9);
    overlay.fillRect(-1000, -1000, 2000, 2000);

    const panel = this.add.graphics();
    panel.fillStyle(0x0f172a, 1);
    panel.lineStyle(2, 0x4ade80, 1);
    panel.fillRoundedRect(-180, -190, 360, 380, 16);
    panel.strokeRoundedRect(-180, -190, 360, 380, 16);

    const title = this.add
      .text(0, -155, '💡 HOW TO PLAY', {
        fontFamily: 'Arial Black',
        fontSize: '20px',
        color: '#4ade80',
      })
      .setOrigin(0.5);

    const instructions = [
      '⬡ 6 Directions: Swipe blocks along 6 hex diagonals (↑, ↗, ↘, ↓, ↙, ↖).',
      '🛑 Stop Condition: Blocks slide continuously until hitting a wall, another block, or board boundary.',
      '🎯 Goals: Slide each colored block onto its matching target zone.',
      '⭐ Par Ratings: Beat each stage in minimum moves to earn 3 Stars!',
      '♾️ Endless Mode: Solve infinite procedural puzzles on the large 9-hex grid.',
    ];

    instructions.forEach((line, i) => {
      const txt = this.add
        .text(-150, -110 + i * 48, line, {
          fontFamily: 'system-ui',
          fontSize: '12px',
          color: '#cbd5e1',
          wordWrap: { width: 300 },
        })
        .setOrigin(0, 0);
      this.guideModal.add(txt);
    });

    const closeBtn = this.createHudButton('Got It!', '#4ade80', () => {
      soundManager.playClick();
      this.guideModal.setVisible(false);
    });
    this.layoutHudButton(closeBtn, 0, 155, 120, 34);

    this.guideModal.add([overlay, panel, title, closeBtn.container]);
    this.guideModal.setVisible(false);
  }

  private openGuideModal(): void {
    this.closeAllModals();
    this.guideModal.setVisible(true);
  }

  private updateLayout(width: number, height: number): void {
    this.cameras.main.setViewport(0, 0, width, height);

    this.computeResponsiveHexRadius(width, height);
    this.renderBoard();

    const isMobile = width < 480;

    if (this.hudContainer) {
      // Top Level Header
      this.levelTitleText.setPosition(width / 2, isMobile ? 18 : 22);
      this.levelTitleText.setFontSize(isMobile ? '18px' : '22px');

      this.levelBadgeText.setPosition(width / 2, isMobile ? 38 : 46);
      this.levelBadgeText.setFontSize(isMobile ? '10px' : '11px');

      this.movesText.setPosition(width / 2 - 65, isMobile ? 58 : 68);
      this.parText.setPosition(width / 2 + 65, isMobile ? 58 : 68);
      this.starsSummaryText.setPosition(width / 2, isMobile ? 76 : 88);

      // Top Toolbar: 5 utility buttons
      const utilY = isMobile ? 96 : 108;
      const utilH = isMobile ? 26 : 28;
      const utilBtns = [
        this.stagesBtn,
        this.rankBtn,
        this.soundBtn,
        this.glyphsBtn,
        this.helpBtn,
      ];
      const uGap = isMobile ? 4 : 8;
      const uSidePad = 8;
      const uWidth = Math.min(68, Math.floor((width - 2 * uSidePad - 4 * uGap) / 5));
      const uTotalW = 5 * uWidth + 4 * uGap;
      const uStartX = width / 2 - uTotalW / 2 + uWidth / 2;

      utilBtns.forEach((btn, i) => {
        const ux = uStartX + i * (uWidth + uGap);
        this.layoutHudButton(btn, ux, utilY, uWidth, utilH);
        btn.txt.setFontSize(isMobile ? '10px' : '11px');
      });

      // Bottom Toolbar: Undo, Reset, Prev, Next
      const bottomY = isMobile ? height - 28 : height - 34;
      const btnHeight = isMobile ? 36 : 40;
      const buttons = [this.undoBtn, this.resetBtn, this.prevBtn, this.nextBtn];

      if (isMobile) {
        const sidePad = 10;
        const gap = 6;
        const btnWidth = Math.floor((width - 2 * sidePad - 3 * gap) / 4);
        buttons.forEach((btn, i) => {
          const btnX = sidePad + btnWidth / 2 + i * (btnWidth + gap);
          this.layoutHudButton(btn, btnX, bottomY, btnWidth, btnHeight);
          btn.txt.setFontSize(btnWidth < 74 ? '11px' : '12px');
        });
      } else {
        const btnWidth = 92;
        const gap = 12;
        const totalW = 4 * btnWidth + 3 * gap;
        const startX = width / 2 - totalW / 2 + btnWidth / 2;
        buttons.forEach((btn, i) => {
          const btnX = startX + i * (btnWidth + gap);
          this.layoutHudButton(btn, btnX, bottomY, btnWidth, btnHeight);
          btn.txt.setFontSize('13px');
        });
      }
    }

    if (this.victoryModal) {
      this.victoryModal.setPosition(width / 2, height / 2);
    }
    if (this.levelSelectModal) {
      this.levelSelectModal.setPosition(width / 2, height / 2);
    }
    if (this.leaderboardModal) {
      this.leaderboardModal.setPosition(width / 2, height / 2);
    }
    if (this.guideModal) {
      this.guideModal.setPosition(width / 2, height / 2);
    }
  }
}
