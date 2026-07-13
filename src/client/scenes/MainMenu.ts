import { Scene } from 'phaser';
import * as Phaser from 'phaser';

export class MainMenu extends Scene {
  private stadium!: Phaser.GameObjects.Graphics;
  private goal!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private description!: Phaser.GameObjects.Text;
  private details!: Phaser.GameObjects.Text;
  private playButton!: Phaser.GameObjects.Container;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('MainMenu');
  }

  create(): void {
    this.stadium = this.add.graphics();
    this.goal = this.add.graphics();
    this.ball = this.add.graphics();
    this.title = this.createText('CHOQUE DE PENALTIS', 42, '#ffffff');
    this.subtitle = this.createText('Reto diario de Reddit', 21, '#a9e5ff');
    this.description = this.createText('Marca todos los goles que puedas en 5 disparos', 19, '#e4f7ff');
    this.details = this.createText('5 penales  •  3 zonas de disparo  •  Una oportunidad diaria', 16, '#c7f3d2');
    this.playButton = this.createPlayButton();

    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add
      .text(0, 0, text, {
        fontFamily: 'Arial, sans-serif',
        fontSize: `${size}px`,
        fontStyle: 'bold',
        color,
        align: 'center',
        stroke: '#063153',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
  }

  private createPlayButton(): Phaser.GameObjects.Container {
    const background = this.add.rectangle(0, 0, 230, 62, 0x19a866).setStrokeStyle(3, 0xd7ffe6);
    const label = this.add
      .text(0, 0, 'JUGAR', {
        fontFamily: 'Arial, sans-serif',
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    const button = this.add.container(0, 0, [background, label]).setSize(230, 62).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => background.setFillStyle(0x23c477));
    button.on('pointerout', () => background.setFillStyle(0x19a866));
    button.on('pointerdown', () => this.scene.start('Game'));
    return button;
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const compact = height < 600 || width < 600;
    const scale = Math.max(0.65, Math.min(width / 1024, height / 768, 1));
    const goalWidth = Math.min(width * 0.72, 560);
    const goalHeight = Math.min(height * 0.26, 190);
    const goalY = height * (compact ? 0.72 : 0.69);

    this.drawStadium(width, height);
    this.drawGoal(width / 2, goalY, goalWidth, goalHeight);
    this.drawBall(width / 2, goalY + goalHeight * 0.68, Math.max(18, 26 * scale));

    this.title.setPosition(width / 2, height * 0.16).setScale(scale);
    this.subtitle.setPosition(width / 2, height * 0.25).setScale(scale);
    this.description.setPosition(width / 2, height * 0.32).setScale(scale);
    this.playButton.setPosition(width / 2, height * (compact ? 0.45 : 0.43)).setScale(scale);
    this.details.setPosition(width / 2, height * (compact ? 0.56 : 0.53)).setScale(scale);
  }

  private drawStadium(width: number, height: number): void {
    this.stadium.clear();
    this.stadium.fillGradientStyle(0x061d3b, 0x061d3b, 0x0b6b78, 0x0b6b78, 1);
    this.stadium.fillRect(0, 0, width, height);
    this.stadium.fillStyle(0x123657, 0.9).fillRect(0, height * 0.5, width, height * 0.13);
    this.stadium.fillStyle(0x31a45d, 1).fillRect(0, height * 0.63, width, height * 0.37);
    this.stadium.lineStyle(2, 0x8ce8a6, 0.35);
    for (let y = height * 0.68; y < height; y += Math.max(36, height * 0.08)) this.stadium.lineBetween(0, y, width, y);
    this.stadium.fillStyle(0xffffff, 0.16).fillCircle(width * 0.16, height * 0.16, 42).fillCircle(width * 0.84, height * 0.16, 42);
  }

  private drawGoal(x: number, y: number, width: number, height: number): void {
    this.goal.clear();
    this.goal.lineStyle(7, 0xf3fbff, 1).strokeRect(x - width / 2, y - height / 2, width, height);
    this.goal.lineStyle(1, 0xd5f3ff, 0.55);
    const columns = 8;
    const rows = 4;
    for (let column = 1; column < columns; column += 1) {
      const lineX = x - width / 2 + (width / columns) * column;
      this.goal.lineBetween(lineX, y - height / 2, lineX, y + height / 2);
    }
    for (let row = 1; row < rows; row += 1) {
      const lineY = y - height / 2 + (height / rows) * row;
      this.goal.lineBetween(x - width / 2, lineY, x + width / 2, lineY);
    }
  }

  private drawBall(x: number, y: number, radius: number): void {
    this.ball.clear();
    this.ball.fillStyle(0xffffff).fillCircle(x, y, radius);
    this.ball.fillStyle(0x17304a).fillCircle(x, y, radius * 0.32);
    this.ball.lineStyle(2, 0xd9e7ef).strokeCircle(x, y, radius);
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
