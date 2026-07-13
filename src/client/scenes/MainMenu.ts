import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { DailyStatusResponse } from '../../shared/api';
import { getDailyStatus, leaderboardLines } from '../services/dailyApi';

type MenuButton = { container: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text };

export class MainMenu extends Scene {
  private stadium!: Phaser.GameObjects.Graphics;
  private goal!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private description!: Phaser.GameObjects.Text;
  private details!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private playButton!: MenuButton;
  private leaderboardButton!: MenuButton;
  private leaderboardPanel!: Phaser.GameObjects.Container;
  private leaderboardText!: Phaser.GameObjects.Text;
  private status?: DailyStatusResponse;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;

  constructor() { super('MainMenu'); }

  create(): void {
    this.stadium = this.add.graphics();
    this.goal = this.add.graphics();
    this.ball = this.add.graphics();
    this.title = this.createText('CHOQUE DE PENALTIS', 42, '#ffffff');
    this.subtitle = this.createText('Reto diario de Reddit', 21, '#a9e5ff');
    this.description = this.createText('Marca todos los goles que puedas en 5 disparos', 19, '#e4f7ff');
    this.details = this.createText('5 penales  •  3 zonas de disparo  •  Una oportunidad diaria', 16, '#c7f3d2');
    this.statusText = this.createText('Cargando reto diario…', 16, '#d9f4ff');
    this.playButton = this.createButton('JUGAR', 0x19a866, () => this.scene.start('Game'));
    this.leaderboardButton = this.createButton('CLASIFICACIÓN', 0x087bb5, () => this.toggleLeaderboard());
    this.leaderboardPanel = this.createLeaderboardPanel();
    this.leaderboardText = this.createText('Cargando clasificación…', 15, '#ffffff');
    this.leaderboardPanel.add(this.leaderboardText);

    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
    void this.loadDailyStatus();
  }

  private async loadDailyStatus(): Promise<void> {
    try {
      this.status = await getDailyStatus();
      this.updateDailyText();
    } catch (error) {
      console.warn('No se pudo cargar el reto diario', error);
      this.statusText.setText('Reto diario no disponible. Puedes jugar igualmente.');
      this.leaderboardText.setText('La clasificación no está disponible ahora.');
    }
  }

  private updateDailyText(): void {
    const status = this.status;
    if (!status) return;
    this.leaderboardText.setText(leaderboardLines(status.leaderboard, 5));
    if (!status.loggedIn) {
      this.statusText.setText('Juega como invitado\nInicia sesión para guardar tu resultado');
      this.playButton.label.setText('JUGAR');
      return;
    }
    const username = status.username ?? 'jugador';
    if (status.hasSubmitted) {
      this.statusText.setText(`u/${username}\nResultado de hoy: ${status.score} / 5${status.rank ? `  •  Posición: #${status.rank}` : ''}`);
      this.playButton.label.setText('PRACTICAR');
      return;
    }
    this.statusText.setText(`u/${username}\nReto de hoy pendiente\nPrimer resultado válido para la clasificación`);
    this.playButton.label.setText('JUGAR RETO');
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: `${size}px`, fontStyle: 'bold', color, align: 'center', stroke: '#063153', strokeThickness: 4 }).setOrigin(0.5);
  }

  private createButton(label: string, color: number, action: () => void): MenuButton {
    const background = this.add.rectangle(0, 0, 230, 54, color).setStrokeStyle(2, 0xd7ffe6);
    const text = this.createText(label, 20, '#ffffff');
    const container = this.add.container(0, 0, [background, text]).setSize(230, 54).setInteractive({ useHandCursor: true });
    container.on('pointerover', () => background.setAlpha(0.82));
    container.on('pointerout', () => background.setAlpha(1));
    container.on('pointerdown', action);
    return { container, label: text };
  }

  private createLeaderboardPanel(): Phaser.GameObjects.Container {
    const background = this.add.rectangle(0, 0, 310, 170, 0x062742, 0.94).setStrokeStyle(2, 0x91ddff);
    const heading = this.createText('TOP 5 DE HOY', 18, '#b9f4ff').setPosition(0, -62);
    return this.add.container(0, 0, [background, heading]).setVisible(false);
  }

  private toggleLeaderboard(): void { this.leaderboardPanel.setVisible(!this.leaderboardPanel.visible); }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    const compact = height < 650 || width < 600;
    const scale = Math.max(0.62, Math.min(width / 1024, height / 820, 1));
    const goalWidth = Math.min(width * 0.72, 560);
    const goalHeight = Math.min(height * 0.21, 160);
    const goalY = height * (compact ? 0.8 : 0.78);
    this.drawStadium(width, height);
    this.drawGoal(width / 2, goalY, goalWidth, goalHeight);
    this.drawBall(width / 2, goalY + goalHeight * 0.68, Math.max(16, 24 * scale));
    this.title.setPosition(width / 2, height * 0.1).setScale(scale);
    this.subtitle.setPosition(width / 2, height * 0.18).setScale(scale);
    this.description.setPosition(width / 2, height * 0.245).setScale(scale);
    this.playButton.container.setPosition(width / 2, height * 0.34).setScale(scale);
    this.statusText.setPosition(width / 2, height * 0.45).setScale(scale);
    this.leaderboardButton.container.setPosition(width / 2, height * 0.56).setScale(scale);
    this.details.setPosition(width / 2, height * 0.64).setScale(scale);
    this.leaderboardPanel.setPosition(width / 2, height * 0.46).setScale(scale);
    this.leaderboardText.setPosition(0, 15);
  }

  private drawStadium(width: number, height: number): void {
    this.stadium.clear().fillGradientStyle(0x061d3b, 0x061d3b, 0x0b6b78, 0x0b6b78, 1).fillRect(0, 0, width, height);
    this.stadium.fillStyle(0x123657, 0.9).fillRect(0, height * 0.6, width, height * 0.1).fillStyle(0x31a45d).fillRect(0, height * 0.7, width, height * 0.3);
    this.stadium.fillStyle(0xffffff, 0.16).fillCircle(width * 0.16, height * 0.14, 42).fillCircle(width * 0.84, height * 0.14, 42);
  }

  private drawGoal(x: number, y: number, width: number, height: number): void {
    this.goal.clear().lineStyle(7, 0xf3fbff).strokeRect(x - width / 2, y - height / 2, width, height).lineStyle(1, 0xd5f3ff, 0.55);
    for (let column = 1; column < 8; column += 1) this.goal.lineBetween(x - width / 2 + (width / 8) * column, y - height / 2, x - width / 2 + (width / 8) * column, y + height / 2);
    for (let row = 1; row < 4; row += 1) this.goal.lineBetween(x - width / 2, y - height / 2 + (height / 4) * row, x + width / 2, y - height / 2 + (height / 4) * row);
  }

  private drawBall(x: number, y: number, radius: number): void {
    this.ball.clear().fillStyle(0xffffff).fillCircle(x, y, radius).fillStyle(0x17304a).fillCircle(x, y, radius * 0.32).lineStyle(2, 0xd9e7ef).strokeCircle(x, y, radius);
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
