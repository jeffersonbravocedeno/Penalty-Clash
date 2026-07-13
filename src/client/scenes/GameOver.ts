import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { ShotResult } from '../../shared/api';
import { leaderboardLines, submitDailyResult } from '../services/dailyApi';

type GameOverData = { goals: number; shots: number; results: ShotResult[] };
type Button = { container: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text };

export class GameOver extends Scene {
  private goals = 0;
  private shots = 5;
  private results: ShotResult[] = [];
  private submitStarted = false;
  private background!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private score!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private saveStatus!: Phaser.GameObjects.Text;
  private resultIcons: Phaser.GameObjects.Text[] = [];
  private leaderboardPanel!: Phaser.GameObjects.Container;
  private leaderboardText!: Phaser.GameObjects.Text;
  private rankingButton!: Button;
  private playAgain!: Button;
  private mainMenu!: Button;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() { super('GameOver'); }

  init(data: GameOverData): void {
    this.goals = data.goals;
    this.shots = data.shots;
    this.results = data.results;
    this.submitStarted = false;
  }

  create(): void {
    this.background = this.add.graphics();
    this.title = this.createText('RESULTADO FINAL', 38, '#ffffff');
    this.score = this.createText(`${this.goals} / ${this.shots} GOLES`, 42, '#fff29a');
    this.message = this.createText(this.getMessage(), 23, '#dff8ff');
    this.saveStatus = this.createText('Guardando resultado…', 17, '#d9f4ff');
    this.resultIcons = this.results.map((result) => this.createText(result === 'goal' ? '●' : '✕', 36, result === 'goal' ? '#62e889' : '#ff7b70'));
    this.rankingButton = this.createButton('TOP 10', 0x087bb5, () => this.leaderboardPanel.setVisible(!this.leaderboardPanel.visible));
    this.playAgain = this.createButton('JUGAR DE NUEVO', 0x19a866, () => this.scene.start('Game'));
    this.mainMenu = this.createButton('MENÚ PRINCIPAL', 0x087bb5, () => this.scene.start('MainMenu'));
    this.leaderboardPanel = this.createLeaderboardPanel();
    this.leaderboardText = this.createText('La clasificación se mostrará al guardar.', 15, '#ffffff');
    this.leaderboardPanel.add(this.leaderboardText);
    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
    void this.registerResult();
  }

  private async registerResult(): Promise<void> {
    if (this.submitStarted) return;
    this.submitStarted = true;
    try {
      const response = await submitDailyResult({ goals: this.goals, shots: 5, results: this.results });
      this.leaderboardText.setText(leaderboardLines(response.leaderboard, 10));
      if (response.accepted) {
        this.saveStatus.setText(`RESULTADO REGISTRADO${response.rank ? `\nEstás en la posición #${response.rank}` : ''}`).setColor('#a7ffd0');
      } else if (response.alreadySubmitted) {
        this.saveStatus.setText('MODO PRÁCTICA\nTu resultado diario ya fue registrado').setColor('#fff0a6');
      } else {
        this.saveStatus.setText('RESULTADO NO GUARDADO\nInicia sesión para participar en la clasificación').setColor('#ffb9ae');
      }
    } catch (error) {
      console.warn('No se pudo guardar el resultado diario', error);
      this.saveStatus.setText('NO SE PUDO GUARDAR\nPuedes seguir jugando').setColor('#ffb9ae');
    }
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', stroke: '#062742', strokeThickness: 4 }).setOrigin(0.5);
  }

  private createButton(label: string, color: number, action: () => void): Button {
    const rectangle = this.add.rectangle(0, 0, 250, 48, color).setStrokeStyle(2, 0xdaf7ff);
    const text = this.createText(label, 18, '#ffffff');
    const container = this.add.container(0, 0, [rectangle, text]).setSize(250, 48).setInteractive({ useHandCursor: true });
    container.on('pointerover', () => rectangle.setAlpha(0.82));
    container.on('pointerout', () => rectangle.setAlpha(1));
    container.on('pointerdown', action);
    return { container, label: text };
  }

  private createLeaderboardPanel(): Phaser.GameObjects.Container {
    const rectangle = this.add.rectangle(0, 0, 330, 275, 0x062742, 0.96).setStrokeStyle(2, 0x91ddff);
    const heading = this.createText('CLASIFICACIÓN DIARIA', 18, '#b9f4ff').setPosition(0, -112);
    return this.add.container(0, 0, [rectangle, heading]).setVisible(false);
  }

  private getMessage(): string {
    if (this.goals <= 1) return 'Sigue entrenando';
    if (this.goals <= 3) return 'Buen intento';
    if (this.goals === 4) return 'Gran definición';
    return '¡Imparable!';
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const scale = Math.max(0.58, Math.min(width / 1024, height / 850, 1));
    this.drawBackground(width, height);
    this.title.setPosition(width / 2, height * 0.11).setScale(scale);
    this.score.setPosition(width / 2, height * 0.21).setScale(scale);
    this.message.setPosition(width / 2, height * 0.3).setScale(scale);
    const iconGap = Math.min(58, width / 7);
    const start = width / 2 - ((this.resultIcons.length - 1) * iconGap) / 2;
    this.resultIcons.forEach((icon, index) => icon.setPosition(start + index * iconGap, height * 0.39).setScale(scale));
    this.saveStatus.setPosition(width / 2, height * 0.49).setScale(scale);
    this.rankingButton.container.setPosition(width / 2, height * 0.6).setScale(scale);
    this.playAgain.container.setPosition(width / 2, height * 0.7).setScale(scale);
    this.mainMenu.container.setPosition(width / 2, height * 0.8).setScale(scale);
    this.leaderboardPanel.setPosition(width / 2, height * 0.48).setScale(scale);
    this.leaderboardText.setPosition(0, 18);
  }

  private drawBackground(width: number, height: number): void {
    this.background.clear().fillGradientStyle(0x061d3b, 0x061d3b, 0x16875c, 0x16875c, 1).fillRect(0, 0, width, height);
    this.background.fillStyle(0xffffff, 0.1).fillCircle(width * 0.14, height * 0.12, 55).fillCircle(width * 0.86, height * 0.12, 55);
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
