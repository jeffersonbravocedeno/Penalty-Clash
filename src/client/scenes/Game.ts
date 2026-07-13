import { Scene } from 'phaser';
import * as Phaser from 'phaser';

type Direction = 'IZQUIERDA' | 'CENTRO' | 'DERECHA';
type ShotResult = 'goal' | 'saved';

const directions: Direction[] = ['IZQUIERDA', 'CENTRO', 'DERECHA'];

export class Game extends Scene {
  private field!: Phaser.GameObjects.Graphics;
  private goal!: Phaser.GameObjects.Graphics;
  private keeper!: Phaser.GameObjects.Container;
  private ball!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private penaltyText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private historyText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private buttons: Phaser.GameObjects.Container[] = [];
  private shots = 0;
  private goals = 0;
  private results: ShotResult[] = [];
  private locked = false;
  private goalCenter = new Phaser.Math.Vector2();
  private goalWidth = 0;
  private goalHeight = 0;
  private ballStart = new Phaser.Math.Vector2();
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('Game');
  }

  init(): void {
    this.shots = 0;
    this.goals = 0;
    this.results = [];
    this.locked = false;
    this.buttons = [];
  }

  create(): void {
    this.field = this.add.graphics();
    this.goal = this.add.graphics();
    this.keeper = this.createKeeper();
    this.ball = this.createBall();
    this.title = this.createText('CHOQUE DE PENALTIS', 29, '#ffffff');
    this.penaltyText = this.createText('', 20, '#d5f5ff');
    this.scoreText = this.createText('', 20, '#fff4ae');
    this.historyText = this.createText('', 18, '#ffffff');
    this.messageText = this.createText('Elige una zona para disparar', 20, '#e7fbff');
    this.buttons = directions.map((direction) => this.createZoneButton(direction));

    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
    this.updateInterface();
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', stroke: '#062742', strokeThickness: 4 }).setOrigin(0.5);
  }

  private createZoneButton(direction: Direction): Phaser.GameObjects.Container {
    const fill = this.add.rectangle(0, 0, 160, 50, 0x087bb5).setStrokeStyle(2, 0xbceeff);
    const label = this.add.text(0, 0, direction, { fontFamily: 'Arial, sans-serif', fontSize: '16px', fontStyle: 'bold', color: '#ffffff' }).setOrigin(0.5);
    const button = this.add.container(0, 0, [fill, label]).setSize(160, 50).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => { if (!this.locked) fill.setFillStyle(0x149bdb); });
    button.on('pointerout', () => fill.setFillStyle(0x087bb5));
    button.on('pointerdown', () => this.takeShot(direction));
    return button;
  }

  private createKeeper(): Phaser.GameObjects.Container {
    const body = this.add.rectangle(0, 8, 34, 48, 0xffc65a).setStrokeStyle(2, 0x193b5b);
    const head = this.add.circle(0, -26, 16, 0xf2b28d).setStrokeStyle(2, 0x193b5b);
    const arms = this.add.rectangle(0, -2, 70, 10, 0xffc65a).setStrokeStyle(2, 0x193b5b);
    return this.add.container(0, 0, [arms, body, head]);
  }

  private createBall(): Phaser.GameObjects.Container {
    const outer = this.add.circle(0, 0, 16, 0xffffff).setStrokeStyle(2, 0xcad7df);
    const center = this.add.circle(0, 0, 5, 0x163452);
    return this.add.container(0, 0, [outer, center]);
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const compact = height < 600 || width < 600;
    const scale = Math.max(0.65, Math.min(width / 1024, height / 768, 1));
    this.goalWidth = Math.min(width * 0.76, 570);
    this.goalHeight = Math.min(height * 0.29, 205);
    this.goalCenter.set(width / 2, height * (compact ? 0.49 : 0.48));
    this.ballStart.set(width / 2, height * (compact ? 0.72 : 0.71));
    this.drawField(width, height);
    this.drawGoal();
    this.title.setPosition(width / 2, height * 0.07).setScale(scale);
    this.penaltyText.setPosition(width * 0.28, height * 0.14).setScale(scale);
    this.scoreText.setPosition(width * 0.72, height * 0.14).setScale(scale);
    this.historyText.setPosition(width / 2, height * 0.21).setScale(scale);
    this.messageText.setPosition(width / 2, height * (compact ? 0.79 : 0.77)).setScale(scale);
    const buttonY = height * (compact ? 0.9 : 0.87);
    this.buttons.forEach((button, index) => button.setPosition(width * (0.2 + index * 0.3), buttonY).setScale(scale));
    if (!this.locked) this.resetPlayers();
  }

  private drawField(width: number, height: number): void {
    this.field.clear();
    this.field.fillGradientStyle(0x06244c, 0x06244c, 0x13845a, 0x13845a, 1).fillRect(0, 0, width, height);
    this.field.fillStyle(0x07304e, 0.9).fillRect(0, height * 0.25, width, height * 0.12);
    this.field.fillStyle(0x23995a, 1).fillRect(0, height * 0.37, width, height * 0.63);
    this.field.lineStyle(2, 0x9ee8b1, 0.4).strokeCircle(width / 2, height * 0.82, Math.min(width, height) * 0.13);
  }

  private drawGoal(): void {
    const x = this.goalCenter.x - this.goalWidth / 2;
    const y = this.goalCenter.y - this.goalHeight / 2;
    this.goal.clear().fillStyle(0x06223d, 0.22).fillRect(x, y, this.goalWidth, this.goalHeight).lineStyle(6, 0xf4fcff).strokeRect(x, y, this.goalWidth, this.goalHeight);
    this.goal.lineStyle(1, 0xd5f3ff, 0.52);
    for (let column = 1; column < 8; column += 1) this.goal.lineBetween(x + (this.goalWidth / 8) * column, y, x + (this.goalWidth / 8) * column, y + this.goalHeight);
    for (let row = 1; row < 4; row += 1) this.goal.lineBetween(x, y + (this.goalHeight / 4) * row, x + this.goalWidth, y + (this.goalHeight / 4) * row);
  }

  private takeShot(playerDirection: Direction): void {
    if (this.locked || this.shots >= 5) return;
    this.locked = true;
    this.setButtonsEnabled(false);
    const keeperDirection = Phaser.Utils.Array.GetRandom(directions);
    const saved = playerDirection === keeperDirection;
    const target = this.getTarget(playerDirection);
    const keeperTarget = this.getTarget(keeperDirection);
    this.messageText.setText('¡Disparando!');
    this.tweens.add({ targets: this.ball, x: target.x, y: target.y, scaleX: 0.6, scaleY: 0.6, duration: 520, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.keeper, x: keeperTarget.x, duration: 460, ease: 'Quad.easeOut' });
    this.time.delayedCall(560, () => this.finishShot(saved));
  }

  private finishShot(saved: boolean): void {
    this.shots += 1;
    this.results.push(saved ? 'saved' : 'goal');
    if (!saved) this.goals += 1;
    this.messageText.setText(saved ? '¡ATAJADO!' : '¡GOL!').setColor(saved ? '#ffb1a7' : '#b8ffd0');
    this.playResultEffect(saved);
    this.updateInterface();
    this.time.delayedCall(1050, () => {
      if (this.shots === 5) {
        this.scene.start('GameOver', { goals: this.goals, shots: 5, results: this.results });
        return;
      }
      this.resetPlayers();
      this.messageText.setText('Elige una zona para disparar').setColor('#e7fbff');
      this.locked = false;
      this.setButtonsEnabled(true);
    });
  }

  private playResultEffect(saved: boolean): void {
    const color = saved ? 0xef5146 : 0x48e784;
    const flash = this.add.circle(this.ball.x, this.ball.y, saved ? 22 : 16, color, 0.85);
    this.tweens.add({ targets: flash, scaleX: saved ? 3 : 5, scaleY: saved ? 3 : 5, alpha: 0, duration: 480, onComplete: () => flash.destroy() });
    if (saved) this.tweens.add({ targets: this.keeper, angle: { from: -8, to: 8 }, yoyo: true, repeat: 1, duration: 100 });
  }

  private getTarget(direction: Direction): Phaser.Math.Vector2 {
    const offsets: Record<Direction, number> = { IZQUIERDA: -0.29, CENTRO: 0, DERECHA: 0.29 };
    return new Phaser.Math.Vector2(this.goalCenter.x + this.goalWidth * offsets[direction], this.goalCenter.y - this.goalHeight * 0.02);
  }

  private resetPlayers(): void {
    this.ball.setPosition(this.ballStart.x, this.ballStart.y).setScale(1);
    this.keeper.setPosition(this.goalCenter.x, this.goalCenter.y + this.goalHeight * 0.18).setAngle(0);
  }

  private updateInterface(): void {
    this.penaltyText.setText(`Penal ${Math.min(this.shots + 1, 5)} de 5`);
    this.scoreText.setText(`Goles: ${this.goals}`);
    this.historyText.setText(`Historial: ${this.results.map((result) => (result === 'goal' ? '●' : '✕')).join('  ') || '—'}`);
    this.historyText.setColor('#ffffff');
  }

  private setButtonsEnabled(enabled: boolean): void {
    this.buttons.forEach((button) => button.disableInteractive());
    if (enabled) this.buttons.forEach((button) => button.setInteractive({ useHandCursor: true }));
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
