import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { defaultTeam, gameAssets, type TeamConfig } from '../gameAssets';
import { applyTextResolution, DEVICE_PIXEL_RATIO } from '../renderQuality';

type ShotResult = 'goal' | 'saved';
type HorizontalZone = 'left' | 'center' | 'right';
type VerticalZone = 'high' | 'mid' | 'low';
type ShotZone = { horizontal: HorizontalZone; vertical: VerticalZone };
type PenaltyBackgroundLayout = {
  textureKey: string;
  goalCenterX: number;
  goalCenterY: number;
  goalWidthRatio: number;
  goalHeightRatio: number;
  ballStartX: number;
  ballStartY: number;
};

const desktopPenaltyBackground: PenaltyBackgroundLayout = {
  textureKey: gameAssets.stadiumPenaltyDesktop.key,
  goalCenterX: 0.5,
  goalCenterY: 0.475,
  goalWidthRatio: 0.416,
  goalHeightRatio: 0.247,
  ballStartX: 0.5,
  ballStartY: 0.853,
};

const mobilePenaltyBackground: PenaltyBackgroundLayout = {
  textureKey: gameAssets.stadiumPenaltyMobile.key,
  goalCenterX: 0.5,
  goalCenterY: 0.43,
  goalWidthRatio: 0.82,
  goalHeightRatio: 0.196,
  ballStartX: 0.5,
  ballStartY: 0.709,
};

const legacyPenaltyBackground: PenaltyBackgroundLayout = {
  textureKey: 'stadium-background',
  goalCenterX: 0.5,
  goalCenterY: 554 / 1080,
  goalWidthRatio: 252 / 1920,
  goalHeightRatio: 126 / 1080,
  ballStartX: 0.5,
  ballStartY: 837 / 1080,
};
export type GameData = {
  countryId?: TeamConfig['id'];
  countryName?: string;
  flagKey?: string;
  teamColor?: number;
};

export class Game extends Scene {
  private stadium!: Phaser.GameObjects.Image;
  private hudShade!: Phaser.GameObjects.Rectangle;
  private reticle!: Phaser.GameObjects.Graphics;
  private keeper!: Phaser.GameObjects.Image;
  private ball!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Ellipse;
  private title!: Phaser.GameObjects.Text;
  private flag!: Phaser.GameObjects.Image;
  private penaltyText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private historyText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private shots = 0;
  private goals = 0;
  private results: ShotResult[] = [];
  private locked = false;
  private team: TeamConfig = defaultTeam;
  private flagKey = defaultTeam.flagKey;
  private stadiumTextureKey = gameAssets.stadiumPenaltyDesktop.key;
  private penaltyBackground = desktopPenaltyBackground;
  private keeperIdleTextureKey = gameAssets.goalkeeperIdle.key;
  private ballTextureKey = gameAssets.soccerBall.key;
  private flagTextureKey = defaultTeam.flagKey;
  private goalCenter = new Phaser.Math.Vector2();
  private goalWidth = 0;
  private goalHeight = 0;
  private reticleRadius = 26;
  private ballStart = new Phaser.Math.Vector2();
  private pointerPosition = new Phaser.Math.Vector2();
  private pointerMoveHandler?: (pointer: Phaser.Input.Pointer) => void;
  private pointerDownHandler?: (pointer: Phaser.Input.Pointer) => void;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;
  private renderDebugText?: Phaser.GameObjects.Text;

  constructor() { super('Game'); }

  init(data: GameData): void {
    this.shots = 0;
    this.goals = 0;
    this.results = [];
    this.locked = false;
    this.team = {
      id: data.countryId ?? defaultTeam.id,
      name: data.countryName ?? defaultTeam.name,
      flagKey: data.flagKey ?? defaultTeam.flagKey,
      color: data.teamColor ?? defaultTeam.color,
    };
    this.flagKey = this.team.flagKey;
  }

  create(): void {
    this.prepareTextureKeys();
    this.stadium = this.add.image(0, 0, this.stadiumTextureKey).setDepth(0);
    this.hudShade = this.add.rectangle(0, 0, 1, 1, 0x03162f, 0.64).setOrigin(0).setDepth(1);
    this.keeper = this.add.image(0, 0, this.keeperIdleTextureKey).setDepth(3);
    this.reticle = this.add.graphics().setDepth(4).setVisible(false);
    this.ballShadow = this.add.ellipse(0, 0, 78, 18, 0x00111f, 0.36).setDepth(5);
    this.ball = this.add.image(0, 0, this.ballTextureKey).setDepth(6);
    this.title = this.createText('', 24, '#ffffff').setDepth(8);
    this.flag = this.add.image(0, 0, this.flagTextureKey).setDepth(8);
    this.penaltyText = this.createText('', 19, '#d5f5ff').setDepth(8);
    this.scoreText = this.createText('', 19, '#fff4ae').setDepth(8);
    this.historyText = this.createText('', 17, '#ffffff').setDepth(8);
    this.messageText = this.createText('Haz clic o toca la portería para disparar', 18, '#e7fbff').setDepth(10);
    this.createRenderDebug();
    this.pointerMoveHandler = (pointer) => {
      pointer.positionToCamera(this.cameras.main, this.pointerPosition);
      this.updateReticle(this.pointerPosition.x, this.pointerPosition.y);
    };
    this.pointerDownHandler = (pointer) => {
      pointer.positionToCamera(this.cameras.main, this.pointerPosition);
      this.takeShot(this.pointerPosition.x, this.pointerPosition.y);
    };
    this.input.on('pointermove', this.pointerMoveHandler);
    this.input.on('pointerdown', this.pointerDownHandler);
    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);
    this.layout(this.scale.width, this.scale.height);
    this.updateInterface();
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return applyTextResolution(this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color, align: 'center', stroke: '#03162f', strokeThickness: 4 }).setOrigin(0.5));
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    this.cameras.main.setZoom(1).setScroll(0, 0);
    const portrait = height > width;
    const hudScale = portrait ? 1.35 : Math.max(0.58, Math.min(width / 1024, height / 768, 1));
    this.layoutBackground(width, height);
    this.layoutShotZone();
    this.layoutGoalkeeper();
    this.layoutBall();
    this.reticleRadius = Phaser.Math.Clamp(Math.min(this.goalWidth, this.goalHeight) * 0.18, 14, 22);
    this.hudShade.setSize(width, Math.max(104, height * 0.22));
    this.title.setPosition(width / 2, height * 0.05).setScale(hudScale).setText('PENALTY CLASH: TEAM ' + this.team.name.toUpperCase()).setColor(this.getTeamHudColor());
    const flagWidth = Phaser.Math.Clamp(58 * hudScale, 44, portrait ? 92 : 58);
    this.flag.setPosition(width * 0.16, height * 0.105).setDisplaySize(flagWidth, flagWidth * 0.625);
    this.penaltyText.setPosition(width * 0.37, height * 0.115).setScale(hudScale).setColor(this.getTeamHudColor());
    this.scoreText.setPosition(width * 0.68, height * 0.115).setScale(hudScale).setColor(this.team.id === 'portugal' ? '#ff7581' : this.getTeamHudColor());
    this.historyText.setPosition(width / 2, height * 0.17).setScale(hudScale);
    this.messageText.setPosition(width / 2, height * 0.93).setScale(hudScale);
    if (!this.locked) this.resetPlayers();
    this.updateRenderDebug(width, height);
  }

  private layoutBackground(width: number, height: number): void {
    const background = this.selectPenaltyBackground(width, height);
    this.penaltyBackground = background;
    if (background.textureKey !== this.stadiumTextureKey) {
      this.stadiumTextureKey = background.textureKey;
      this.stadium.setTexture(background.textureKey);
    }
    const coverScale = Math.max(width / this.stadium.width, height / this.stadium.height);
    this.stadium.setPosition(width / 2, height / 2).setScale(coverScale);
  }

  private selectPenaltyBackground(width: number, height: number): PenaltyBackgroundLayout {
    const preferredKey = width / height < 0.9
      ? gameAssets.stadiumPenaltyMobile.key
      : gameAssets.stadiumPenaltyDesktop.key;
    const preferred = preferredKey === gameAssets.stadiumPenaltyMobile.key
      ? mobilePenaltyBackground
      : desktopPenaltyBackground;
    const alternative = preferred === mobilePenaltyBackground
      ? desktopPenaltyBackground
      : mobilePenaltyBackground;
    if (this.textures.exists(preferred.textureKey)) return preferred;
    if (this.textures.exists(alternative.textureKey)) return alternative;
    if (this.textures.exists(legacyPenaltyBackground.textureKey)) return legacyPenaltyBackground;
    const fallbackKey = 'stadium-penalty-procedural';
    this.createFallbackTexture(fallbackKey, 960, 540, (graphics) => {
      graphics.fillGradientStyle(0x03152e, 0x03152e, 0x08735e, 0x08735e).fillRect(0, 0, 960, 540);
      graphics.fillStyle(0x1c894f).fillRect(0, 360, 960, 180);
    });
    return { ...preferred, textureKey: fallbackKey };
  }

  private layoutShotZone(): void {
    const scale = this.stadium.scaleX;
    const backgroundLeft = this.stadium.x - (this.stadium.width * scale) / 2;
    const backgroundTop = this.stadium.y - (this.stadium.height * scale) / 2;
    this.goalCenter.set(
      backgroundLeft + this.stadium.width * this.penaltyBackground.goalCenterX * scale,
      backgroundTop + this.stadium.height * this.penaltyBackground.goalCenterY * scale,
    );
    this.goalWidth = this.stadium.width * this.penaltyBackground.goalWidthRatio * scale;
    this.goalHeight = this.stadium.height * this.penaltyBackground.goalHeightRatio * scale;
    this.ballStart.set(
      backgroundLeft + this.stadium.width * this.penaltyBackground.ballStartX * scale,
      backgroundTop + this.stadium.height * this.penaltyBackground.ballStartY * scale,
    );
  }

  private layoutGoalkeeper(): void {
    const visibleHeightRatio = 0.88;
    const scale = (this.goalHeight * 1.03) / (this.keeper.height * visibleHeightRatio);
    this.keeper.setScale(scale);
    if (!this.locked) this.keeper.setPosition(this.goalCenter.x, this.goalCenter.y + this.goalHeight * 0.22);
  }

  private layoutBall(): void {
    const logicalWidth = this.scale.width;
    const logicalHeight = this.scale.height;
    const canvasSize = Phaser.Math.Clamp(Math.min(logicalWidth * 0.11, logicalHeight * 0.135), 92, 120);
    const scale = canvasSize / this.ball.width;
    this.ball.setScale(scale);
    this.ballShadow.setDisplaySize(canvasSize * 0.62, canvasSize * 0.14);
    if (!this.locked) {
      this.ball.setPosition(this.ballStart.x, this.ballStart.y);
      this.ballShadow.setPosition(this.ballStart.x + 5, this.ballStart.y + canvasSize * 0.34).setAlpha(0.36);
    }
  }

  private updateReticle(x: number, y: number): void {
    if (this.locked || !this.isInsideGoal(x, y)) {
      this.reticle.setVisible(false);
      return;
    }
    this.drawReticle(x, y);
  }

  private takeShot(x: number, y: number): void {
    if (this.locked || this.shots >= 5 || !this.isInsideGoal(x, y)) return;
    this.locked = true;
    this.reticle.setVisible(false);
    const target = new Phaser.Math.Vector2(x, y);
    const shotZone = this.getShotZone(target);
    const keeperTarget = this.getKeeperDiveTarget(target, shotZone);
    const saved = this.isSaved(target, keeperTarget, shotZone);
    this.messageText.setText('¡Disparando!');
    this.animateGoalkeeperReaction(keeperTarget, shotZone);
    this.tweens.add({ targets: this.ball, x: target.x, y: target.y, scaleX: this.ball.scaleX * 0.42, scaleY: this.ball.scaleY * 0.42, rotation: Math.PI * 3, duration: 560, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.ballShadow, alpha: 0, scaleX: this.ballShadow.scaleX * 0.5, scaleY: this.ballShadow.scaleY * 0.5, duration: 360 });
    this.time.delayedCall(590, () => this.finishShot(saved));
  }

  private getShotZone(target: Phaser.Math.Vector2): ShotZone {
    const goalLeft = this.goalCenter.x - this.goalWidth / 2;
    const goalTop = this.goalCenter.y - this.goalHeight / 2;
    const horizontalPosition = (target.x - goalLeft) / this.goalWidth;
    const verticalPosition = (target.y - goalTop) / this.goalHeight;
    const horizontal: HorizontalZone = horizontalPosition < 1 / 3 ? 'left' : horizontalPosition > 2 / 3 ? 'right' : 'center';
    const vertical: VerticalZone = verticalPosition < 1 / 3 ? 'high' : verticalPosition > 2 / 3 ? 'low' : 'mid';
    return { horizontal, vertical };
  }

  private getKeeperDiveTarget(target: Phaser.Math.Vector2, zone: ShotZone): Phaser.Math.Vector2 {
    const horizontalOffset = zone.horizontal === 'left' ? -0.24 : zone.horizontal === 'right' ? 0.24 : 0;
    const verticalOffset = zone.vertical === 'high' ? -0.36 : zone.vertical === 'low' ? 0.22 : -0.04;
    const anchorX = this.goalCenter.x + horizontalOffset * this.goalWidth;
    const anchorY = this.goalCenter.y + this.goalHeight * 0.22 + verticalOffset * this.goalHeight;
    const x = Phaser.Math.Linear(anchorX, target.x, 0.35) + Phaser.Math.FloatBetween(-0.17, 0.17) * this.goalWidth;
    const y = Phaser.Math.Linear(anchorY, target.y, 0.35) + Phaser.Math.FloatBetween(-0.14, 0.14) * this.goalHeight;
    return new Phaser.Math.Vector2(
      Phaser.Math.Clamp(x, this.goalCenter.x - this.goalWidth * 0.38, this.goalCenter.x + this.goalWidth * 0.38),
      Phaser.Math.Clamp(y, this.goalCenter.y - this.goalHeight * 0.42, this.goalCenter.y + this.goalHeight * 0.52),
    );
  }

  private animateGoalkeeperReaction(target: Phaser.Math.Vector2, zone: ShotZone): void {
    const direction = zone.horizontal === 'left' ? -1 : zone.horizontal === 'right' ? 1 : 0;
    const targetScaleX = this.keeper.scaleX * (direction === 0 ? 0.98 : 1.08);
    const targetScaleY = this.keeper.scaleY * (zone.vertical === 'high' ? 1.1 : zone.vertical === 'low' ? 0.86 : 1.02);
    const angle = direction * (zone.vertical === 'low' ? 16 : zone.vertical === 'high' ? 10 : 13);
    this.tweens.add({
      targets: this.keeper,
      x: target.x,
      y: target.y,
      angle,
      scaleX: targetScaleX,
      scaleY: targetScaleY,
      duration: 470,
      ease: 'Cubic.easeOut',
    });
  }

  private isSaved(target: Phaser.Math.Vector2, keeperTarget: Phaser.Math.Vector2, zone: ShotZone): boolean {
    const horizontalReach = zone.horizontal === 'center' ? 0.17 : 0.21;
    const verticalReach = zone.vertical === 'high' ? 0.25 : zone.vertical === 'low' ? 0.28 : 0.33;
    const horizontal = (target.x - keeperTarget.x) / (this.goalWidth * horizontalReach);
    const vertical = (target.y - keeperTarget.y) / (this.goalHeight * verticalReach);
    return horizontal * horizontal + vertical * vertical < 1;
  }

  private drawReticle(x: number, y: number): void {
    const radius = this.reticleRadius;
    this.reticle.clear()
      .lineStyle(3, 0xc6fbff, 0.96).strokeCircle(x, y, radius)
      .lineStyle(2, 0x1ecfe2, 0.9).strokeCircle(x, y, radius * 0.62)
      .lineBetween(x - radius - 9, y, x - radius * 0.28, y)
      .lineBetween(x + radius * 0.28, y, x + radius + 9, y)
      .lineBetween(x, y - radius - 9, x, y - radius * 0.28)
      .lineBetween(x, y + radius * 0.28, x, y + radius + 9)
      .fillStyle(0xffffff, 0.95).fillCircle(x, y, 3)
      .setVisible(true);
  }

  private isInsideGoal(x: number, y: number): boolean {
    const padding = 10;
    return x >= this.goalCenter.x - this.goalWidth / 2 + padding && x <= this.goalCenter.x + this.goalWidth / 2 - padding && y >= this.goalCenter.y - this.goalHeight / 2 + padding && y <= this.goalCenter.y + this.goalHeight / 2 - padding;
  }

  private finishShot(saved: boolean): void {
    this.shots += 1;
    this.results.push(saved ? 'saved' : 'goal');
    if (!saved) this.goals += 1;
    this.reticle.setVisible(false);
    this.messageText.setText(saved ? '¡ATAJADO!' : '¡GOL!').setColor(saved ? '#ffb1a7' : '#b8ffd0');
    this.playResultEffect(saved);
    this.updateInterface();
    this.time.delayedCall(1050, () => {
      if (this.shots === 5) {
        this.scene.start('GameOver', {
          goals: this.goals,
          shots: 5,
          results: this.results,
          countryId: this.team.id,
          countryName: this.team.name,
          flagKey: this.team.flagKey,
          teamColor: this.team.color,
        });
        return;
      }
      this.resetPlayers();
      this.messageText.setText('Haz clic o toca la portería para disparar').setColor('#e7fbff');
      this.locked = false;
    });
  }

  private playResultEffect(saved: boolean): void {
    const flash = this.add.circle(this.ball.x, this.ball.y, saved ? 22 : 16, saved ? 0xef5146 : 0x48e784, 0.85).setDepth(11);
    this.tweens.add({ targets: flash, scaleX: saved ? 3 : 5, scaleY: saved ? 3 : 5, alpha: 0, duration: 480, onComplete: () => flash.destroy() });
    if (saved) this.tweens.add({ targets: this.keeper, scaleX: this.keeper.scaleX * 1.05, scaleY: this.keeper.scaleY * 1.05, yoyo: true, duration: 110 });
  }

  private resetPlayers(): void {
    this.resetGoalkeeperPose();
    this.ball.setPosition(this.ballStart.x, this.ballStart.y).setRotation(0);
    this.layoutBall();
  }

  private resetGoalkeeperPose(): void {
    this.keeper.setTexture(this.keeperIdleTextureKey);
    this.layoutGoalkeeper();
    this.keeper.setPosition(this.goalCenter.x, this.goalCenter.y + this.goalHeight * 0.22).setAngle(0);
  }

  private prepareTextureKeys(): void {
    this.penaltyBackground = this.selectPenaltyBackground(this.scale.width, this.scale.height);
    this.stadiumTextureKey = this.penaltyBackground.textureKey;
    this.keeperIdleTextureKey = this.resolveKeeperTexture(gameAssets.goalkeeperIdle.key, 0);
    this.ballTextureKey = this.resolveTexture(gameAssets.soccerBall.key, 256, 256, (graphics) => {
      graphics.fillStyle(0xffffff).fillCircle(128, 128, 102);
      graphics.fillStyle(0x17202b).fillCircle(128, 128, 34);
      graphics.lineStyle(5, 0x17202b).strokeCircle(128, 128, 102);
    });
    this.flagTextureKey = this.resolveTexture(this.flagKey, 320, 200, (graphics) => {
      graphics.fillStyle(this.team.color).fillRect(8, 8, 304, 184);
      graphics.lineStyle(8, 0xffffff, 0.9).strokeRect(8, 8, 304, 184);
    });
  }

  private resolveKeeperTexture(key: string, direction: -1 | 0 | 1): string {
    return this.resolveTexture(key, 256, 256, (graphics) => {
      const centerX = 128 + direction * 36;
      const centerY = direction === 0 ? 104 : 132;
      graphics.fillStyle(0xf2bd91).fillCircle(centerX, centerY - 52, 22);
      graphics.fillStyle(0xf28c28).fillRoundedRect(centerX - 38, centerY - 30, 76, 76, 18);
      graphics.lineStyle(18, 0xf28c28).lineBetween(centerX - 24, centerY - 10, centerX - 76, centerY + direction * 20);
      graphics.lineBetween(centerX + 24, centerY - 10, centerX + 76, centerY - direction * 20);
      graphics.lineStyle(16, 0x173d60).lineBetween(centerX - 18, centerY + 42, centerX - 45, centerY + 108);
      graphics.lineBetween(centerX + 18, centerY + 42, centerX + 45, centerY + 108);
      graphics.fillStyle(0xeefbff).fillCircle(centerX - 78, centerY + direction * 20, 13);
      graphics.fillCircle(centerX + 78, centerY - direction * 20, 13);
    });
  }

  private resolveTexture(
    key: string,
    width: number,
    height: number,
    draw: (graphics: Phaser.GameObjects.Graphics) => void,
  ): string {
    if (this.textures.exists(key)) return key;
    const fallbackKey = key + '-fallback';
    this.createFallbackTexture(fallbackKey, width, height, draw);
    return fallbackKey;
  }

  private createFallbackTexture(
    key: string,
    width: number,
    height: number,
    draw: (graphics: Phaser.GameObjects.Graphics) => void,
  ): void {
    if (this.textures.exists(key)) return;
    const graphics = this.add.graphics();
    draw(graphics);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  }

  private updateInterface(): void {
    this.penaltyText.setText('PENAL ' + Math.min(this.shots + 1, 5) + ' DE 5');
    this.scoreText.setText('GOLES: ' + this.goals);
    this.historyText.setText('HISTORIAL: ' + (this.results.map((result) => result === 'goal' ? '●' : '✕').join('  ') || '—'));
  }

  private createRenderDebug(): void {
    if (new URLSearchParams(window.location.search).get('renderdebug') !== '1') return;
    this.renderDebugText = this.createText('', 16, '#ffffff')
      .setOrigin(0)
      .setPadding(8)
      .setBackgroundColor('rgba(2, 11, 26, 0.9)')
      .setDepth(1000);
  }

  private updateRenderDebug(width: number, height: number): void {
    if (!this.renderDebugText) return;
    const bounds = this.game.canvas.getBoundingClientRect();
    const ratioX = bounds.width > 0 ? this.game.canvas.width / bounds.width : 0;
    const ratioY = bounds.height > 0 ? this.game.canvas.height / bounds.height : 0;
    const renderer = this.game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas';
    this.renderDebugText.setPosition(10, 10).setText([
      'DPR dispositivo: ' + window.devicePixelRatio,
      'Resolución canvas: 1',
      'Resolución texto: ' + DEVICE_PIXEL_RATIO,
      'Lógico: ' + width + ' × ' + height,
      'Buffer: ' + this.game.canvas.width + ' × ' + this.game.canvas.height,
      'CSS: ' + Math.round(bounds.width) + ' × ' + Math.round(bounds.height),
      'Ratio X: ' + ratioX.toFixed(2),
      'Ratio Y: ' + ratioY.toFixed(2),
      'Renderer: ' + renderer,
      'Cámara: ' + this.cameras.main.width + ' × ' + this.cameras.main.height,
      'Scale: ' + this.scale.width + ' × ' + this.scale.height,
      'Orientación: ' + (height > width ? 'portrait' : 'landscape'),
    ]);
  }

  private getTeamHudColor(): string {
    if (this.team.id === 'portugal') return '#7dffb3';
    return '#' + this.team.color.toString(16).padStart(6, '0');
  }

  private cleanup(): void {
    if (this.pointerMoveHandler) this.input.off('pointermove', this.pointerMoveHandler);
    if (this.pointerDownHandler) this.input.off('pointerdown', this.pointerDownHandler);
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.pointerMoveHandler;
    delete this.pointerDownHandler;
    delete this.resizeHandler;
  }
}
