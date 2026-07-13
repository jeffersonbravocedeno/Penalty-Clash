import { Scene } from 'phaser';
import * as Phaser from 'phaser';

type ShotResult = 'goal' | 'saved';
type GameOverData = { goals: number; shots: number; results: ShotResult[] };

export class GameOver extends Scene {
  private goals = 0;
  private shots = 5;
  private results: ShotResult[] = [];
  private background!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private score!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private resultIcons: Phaser.GameObjects.Text[] = [];
  private playAgain!: Phaser.GameObjects.Container;
  private mainMenu!: Phaser.GameObjects.Container;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() {
    super('GameOver');
  }

  init(data: GameOverData): void {
    this.goals = data.goals;
    this.shots = data.shots;
    this.results = data.results;
  }

  create(): void {
    this.background = this.add.graphics();
    this.title = this.createText('RESULTADO FINAL', 38, '#ffffff');
    this.score = this.createText(`${this.goals} / ${this.shots} GOLES`, 42, '#fff29a');
    this.message = this.createText(this.getMessage(), 23, '#dff8ff');
    this.resultIcons = this.results.map((result) => this.createText(result === 'goal' ? '●' : '✕', 36, result === 'goal' ? '#62e889' : '#ff7b70'));
    this.playAgain = this.createButton('JUGAR DE NUEVO', 0x19a866, () => this.scene.start('Game'));
    this.mainMenu = this.createButton('MENÚ PRINCIPAL', 0x087bb5, () => this.scene.start('MainMenu'));
    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', stroke: '#062742', strokeThickness: 4 }).setOrigin(0.5);
  }

  private createButton(label: string, color: number, action: () => void): Phaser.GameObjects.Container {
    const rectangle = this.add.rectangle(0, 0, 250, 56, color).setStrokeStyle(2, 0xdaf7ff);
    const text = this.createText(label, 19, '#ffffff');
    const button = this.add.container(0, 0, [rectangle, text]).setSize(250, 56).setInteractive({ useHandCursor: true });
    button.on('pointerover', () => rectangle.setAlpha(0.82));
    button.on('pointerout', () => rectangle.setAlpha(1));
    button.on('pointerdown', action);
    return button;
  }

  private getMessage(): string {
    if (this.goals <= 1) return 'Sigue entrenando';
    if (this.goals <= 3) return 'Buen intento';
    if (this.goals === 4) return 'Gran definición';
    return '¡Imparable!';
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const scale = Math.max(0.65, Math.min(width / 1024, height / 768, 1));
    this.drawBackground(width, height);
    this.title.setPosition(width / 2, height * 0.19).setScale(scale);
    this.score.setPosition(width / 2, height * 0.31).setScale(scale);
    this.message.setPosition(width / 2, height * 0.41).setScale(scale);
    const iconGap = Math.min(58, width / 7);
    const start = width / 2 - ((this.resultIcons.length - 1) * iconGap) / 2;
    this.resultIcons.forEach((icon, index) => icon.setPosition(start + index * iconGap, height * 0.52).setScale(scale));
    this.playAgain.setPosition(width / 2, height * 0.67).setScale(scale);
    this.mainMenu.setPosition(width / 2, height * 0.79).setScale(scale);
  }

  private drawBackground(width: number, height: number): void {
    this.background.clear();
    this.background.fillGradientStyle(0x061d3b, 0x061d3b, 0x16875c, 0x16875c, 1).fillRect(0, 0, width, height);
    this.background.fillStyle(0xffffff, 0.1).fillCircle(width * 0.14, height * 0.18, 55).fillCircle(width * 0.86, height * 0.18, 55);
    this.background.lineStyle(2, 0xb2f3c1, 0.32).strokeCircle(width / 2, height * 0.82, Math.min(width, height) * 0.2);
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
