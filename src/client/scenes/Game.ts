import { Scene } from 'phaser';
import * as Phaser from 'phaser';

type ShotResult = 'goal' | 'saved';
type GameData = { country?: string; uniformColor?: number };

export class Game extends Scene {
  private field!: Phaser.GameObjects.Graphics;
  private goal!: Phaser.GameObjects.Graphics;
  private reticle!: Phaser.GameObjects.Graphics;
  private keeper!: Phaser.GameObjects.Container;
  private ball!: Phaser.GameObjects.Container;
  private title!: Phaser.GameObjects.Text;
  private countryText!: Phaser.GameObjects.Text;
  private penaltyText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private historyText!: Phaser.GameObjects.Text;
  private messageText!: Phaser.GameObjects.Text;
  private shots = 0;
  private goals = 0;
  private results: ShotResult[] = [];
  private locked = false;
  private country = 'Ecuador';
  private uniformColor = 0xf4c542;
  private goalCenter = new Phaser.Math.Vector2();
  private goalWidth = 0;
  private goalHeight = 0;
  private ballStart = new Phaser.Math.Vector2();
  private pointerMoveHandler?: (pointer: Phaser.Input.Pointer) => void;
  private pointerDownHandler?: (pointer: Phaser.Input.Pointer) => void;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() { super('Game'); }

  init(data: GameData): void {
    this.shots = 0;
    this.goals = 0;
    this.results = [];
    this.locked = false;
    this.country = data.country ?? 'Ecuador';
    this.uniformColor = data.uniformColor ?? 0xf4c542;
  }

  create(): void {
    this.field = this.add.graphics();
    this.goal = this.add.graphics();
    this.reticle = this.add.graphics().setVisible(false);
    this.keeper = this.createKeeper();
    this.ball = this.createBall();
    this.title = this.createText('CHOQUE DE PENALTIS', 29, '#ffffff');
    this.countryText = this.createText('Equipo: ' + this.country, 17, '#d5f5ff');
    this.penaltyText = this.createText('', 20, '#d5f5ff');
    this.scoreText = this.createText('', 20, '#fff4ae');
    this.historyText = this.createText('', 18, '#ffffff');
    this.messageText = this.createText('Haz clic o toca la portería para disparar', 19, '#e7fbff');
    this.pointerMoveHandler = (pointer) => this.updateReticle(pointer.x, pointer.y);
    this.pointerDownHandler = (pointer) => this.takeShot(pointer.x, pointer.y);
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
    return this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color, align: 'center', stroke: '#062742', strokeThickness: 4 }).setOrigin(0.5);
  }

  private createKeeper(): Phaser.GameObjects.Container {
    const leftLeg = this.add.rectangle(-11, 37, 13, 34, 0x173a63).setStrokeStyle(2, 0x09203c);
    const rightLeg = this.add.rectangle(11, 37, 13, 34, 0x173a63).setStrokeStyle(2, 0x09203c);
    const leftArm = this.add.rectangle(-31, 5, 35, 12, this.uniformColor).setAngle(-18).setStrokeStyle(2, 0x09203c);
    const rightArm = this.add.rectangle(31, 5, 35, 12, this.uniformColor).setAngle(18).setStrokeStyle(2, 0x09203c);
    const leftGlove = this.add.circle(-48, 11, 9, 0xf0f7ff).setStrokeStyle(2, 0x09203c);
    const rightGlove = this.add.circle(48, 11, 9, 0xf0f7ff).setStrokeStyle(2, 0x09203c);
    const torso = this.add.rectangle(0, 8, 46, 56, this.uniformColor).setStrokeStyle(3, 0x09203c);
    const shorts = this.add.rectangle(0, 33, 44, 15, 0x173a63).setStrokeStyle(2, 0x09203c);
    const head = this.add.circle(0, -35, 19, 0xf2b28d).setStrokeStyle(2, 0x09203c);
    const hair = this.add.arc(0, -41, 18, 190, 350).setStrokeStyle(7, 0x29223a);
    const leftEye = this.add.circle(-7, -35, 2.5, 0x13233e);
    const rightEye = this.add.circle(7, -35, 2.5, 0x13233e);
    const mouth = this.add.line(0, -25, -5, 0, 5, 0, 0x9e4d43).setLineWidth(2);
    return this.add.container(0, 0, [leftLeg, rightLeg, leftArm, rightArm, leftGlove, rightGlove, torso, shorts, head, hair, leftEye, rightEye, mouth]);
  }

  private createBall(): Phaser.GameObjects.Container {
    const shadow = this.add.ellipse(5, 13, 31, 10, 0x00111f, 0.3);
    const outer = this.add.circle(0, 0, 18, 0xffffff).setStrokeStyle(2, 0xcbd8df);
    const centerPatch = this.add.circle(0, 0, 5, 0x18314b);
    const topPatch = this.add.circle(0, -11, 3.5, 0x18314b);
    const leftPatch = this.add.circle(-11, 6, 3.5, 0x18314b);
    const rightPatch = this.add.circle(11, 6, 3.5, 0x18314b);
    const shine = this.add.circle(-6, -7, 4, 0xffffff, 0.65);
    return this.add.container(0, 0, [shadow, outer, centerPatch, topPatch, leftPatch, rightPatch, shine]);
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const compact = height < 600 || width < 600;
    const scale = Math.max(0.62, Math.min(width / 1024, height / 768, 1));
    this.goalWidth = Math.min(width * 0.78, 590);
    this.goalHeight = Math.min(height * 0.34, 235);
    this.goalCenter.set(width / 2, height * (compact ? 0.49 : 0.47));
    this.ballStart.set(width / 2, height * (compact ? 0.75 : 0.73));
    this.drawField(width, height);
    this.drawGoal();
    this.title.setPosition(width / 2, height * 0.065).setScale(scale);
    this.countryText.setPosition(width / 2, height * 0.12).setScale(scale);
    this.penaltyText.setPosition(width * 0.28, height * 0.18).setScale(scale);
    this.scoreText.setPosition(width * 0.72, height * 0.18).setScale(scale);
    this.historyText.setPosition(width / 2, height * 0.24).setScale(scale);
    this.messageText.setPosition(width / 2, height * (compact ? 0.87 : 0.84)).setScale(scale);
    if (!this.locked) this.resetPlayers();
  }

  private drawField(width: number, height: number): void {
    this.field.clear().fillGradientStyle(0x06244c, 0x06244c, 0x13845a, 0x13845a, 1).fillRect(0, 0, width, height);
    this.field.fillStyle(0x07304e, 0.9).fillRect(0, height * 0.26, width, height * 0.12).fillStyle(0x23995a).fillRect(0, height * 0.38, width, height * 0.62);
    this.field.lineStyle(2, 0x9ee8b1, 0.4).strokeCircle(width / 2, height * 0.84, Math.min(width, height) * 0.13);
  }

  private drawGoal(): void {
    const x = this.goalCenter.x - this.goalWidth / 2;
    const y = this.goalCenter.y - this.goalHeight / 2;
    this.goal.clear().fillStyle(0x06223d, 0.25).fillRect(x, y, this.goalWidth, this.goalHeight).lineStyle(6, 0xf4fcff).strokeRect(x, y, this.goalWidth, this.goalHeight);
    this.goal.lineStyle(1, 0xd5f3ff, 0.52);
    for (let column = 1; column < 8; column += 1) this.goal.lineBetween(x + (this.goalWidth / 8) * column, y, x + (this.goalWidth / 8) * column, y + this.goalHeight);
    for (let row = 1; row < 4; row += 1) this.goal.lineBetween(x, y + (this.goalHeight / 4) * row, x + this.goalWidth, y + (this.goalHeight / 4) * row);
  }

  private updateReticle(x: number, y: number): void {
    if (this.locked || !this.isInsideGoal(x, y)) {
      this.reticle.setVisible(false);
      return;
    }
    this.reticle.clear().lineStyle(2, 0xfff3a2, 1).strokeCircle(x, y, 13).lineBetween(x - 19, y, x + 19, y).lineBetween(x, y - 19, x, y + 19).setVisible(true);
  }

  private takeShot(x: number, y: number): void {
    if (this.locked || this.shots >= 5 || !this.isInsideGoal(x, y)) return;
    this.locked = true;
    this.reticle.setVisible(false);
    const target = new Phaser.Math.Vector2(x, y);
    const keeperTarget = this.getKeeperDiveTarget();
    const saved = this.isSaved(target, keeperTarget);
    this.messageText.setText('¡Disparando!');
    this.tweens.add({ targets: this.ball, x: target.x, y: target.y, scaleX: 0.56, scaleY: 0.56, rotation: Math.PI * 3, duration: 560, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.keeper, x: keeperTarget.x, y: keeperTarget.y, angle: keeperTarget.x < this.goalCenter.x ? -24 : 24, duration: 470, ease: 'Cubic.easeOut' });
    this.time.delayedCall(590, () => this.finishShot(saved));
  }

  private getKeeperDiveTarget(): Phaser.Math.Vector2 {
    const x = this.goalCenter.x + Phaser.Math.FloatBetween(-0.3, 0.3) * this.goalWidth;
    const y = this.goalCenter.y + Phaser.Math.FloatBetween(-0.08, 0.2) * this.goalHeight;
    return new Phaser.Math.Vector2(x, y);
  }

  private isSaved(target: Phaser.Math.Vector2, keeperTarget: Phaser.Math.Vector2): boolean {
    const horizontal = (target.x - keeperTarget.x) / (this.goalWidth * 0.22);
    const vertical = (target.y - keeperTarget.y) / (this.goalHeight * 0.38);
    return horizontal * horizontal + vertical * vertical < 1;
  }

  private isInsideGoal(x: number, y: number): boolean {
    const padding = 12;
    return x >= this.goalCenter.x - this.goalWidth / 2 + padding && x <= this.goalCenter.x + this.goalWidth / 2 - padding && y >= this.goalCenter.y - this.goalHeight / 2 + padding && y <= this.goalCenter.y + this.goalHeight / 2 - padding;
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
      this.messageText.setText('Haz clic o toca la portería para disparar').setColor('#e7fbff');
      this.locked = false;
    });
  }

  private playResultEffect(saved: boolean): void {
    const flash = this.add.circle(this.ball.x, this.ball.y, saved ? 22 : 16, saved ? 0xef5146 : 0x48e784, 0.85);
    this.tweens.add({ targets: flash, scaleX: saved ? 3 : 5, scaleY: saved ? 3 : 5, alpha: 0, duration: 480, onComplete: () => flash.destroy() });
    if (saved) this.tweens.add({ targets: this.keeper, angle: { from: -16, to: 16 }, yoyo: true, repeat: 1, duration: 100 });
  }

  private resetPlayers(): void {
    this.ball.setPosition(this.ballStart.x, this.ballStart.y).setScale(1).setRotation(0);
    this.keeper.setPosition(this.goalCenter.x, this.goalCenter.y + this.goalHeight * 0.18).setAngle(0);
  }

  private updateInterface(): void {
    this.penaltyText.setText('Penal ' + Math.min(this.shots + 1, 5) + ' de 5');
    this.scoreText.setText('Goles: ' + this.goals);
    this.historyText.setText('Historial: ' + (this.results.map((result) => result === 'goal' ? '●' : '✕').join('  ') || '—'));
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
