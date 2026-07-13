import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { DailyLeaderboardEntry, DailyStatusResponse } from '../../shared/api';
import { getDailyStatus } from '../services/dailyApi';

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
  private leaderboardOverlay?: Phaser.GameObjects.Rectangle;
  private leaderboardCard?: Phaser.GameObjects.Rectangle;
  private leaderboardTitle?: Phaser.GameObjects.Text;
  private leaderboardDate?: Phaser.GameObjects.Text;
  private leaderboardRows: Phaser.GameObjects.Text[] = [];
  private leaderboardCloseButton?: MenuButton;
  private leaderboardEntries: DailyLeaderboardEntry[] = [];
  private leaderboardError = false;
  private leaderboardOpen = false;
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
    this.leaderboardButton = this.createButton('CLASIFICACIÓN', 0x087bb5, () => this.openLeaderboard());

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
      this.leaderboardError = true;
      this.statusText.setText('Reto diario no disponible. Puedes jugar igualmente.');
    }
  }

  private updateDailyText(): void {
    const status = this.status;
    if (!status) return;
    this.leaderboardEntries = status.leaderboard;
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

  private openLeaderboard(): void {
    if (this.leaderboardOpen) return;
    this.leaderboardOpen = true;
    this.playButton.container.disableInteractive();
    this.leaderboardButton.container.disableInteractive();

    const { width, height } = this.scale;
    this.leaderboardOverlay = this.add.rectangle(0, 0, width, height, 0x020b1a, 0.78).setOrigin(0).setInteractive();
    this.leaderboardOverlay.on('pointerdown', () => this.closeLeaderboard());
    this.leaderboardCard = this.add.rectangle(0, 0, 360, 430, 0x062742, 1).setStrokeStyle(3, 0x9be8ff).setInteractive();
    this.leaderboardCard.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => event.stopPropagation());
    this.leaderboardTitle = this.createText('CLASIFICACIÓN DE HOY', 23, '#ffffff');
    this.leaderboardDate = this.createText('RETO DIARIO', 16, '#a9e5ff');
    this.leaderboardRows = this.createLeaderboardRows();
    this.leaderboardCloseButton = this.createButton('CERRAR', 0x087bb5, () => this.closeLeaderboard());
    this.layoutLeaderboard(width, height);
  }

  private createLeaderboardRows(): Phaser.GameObjects.Text[] {
    if (this.leaderboardError) return [this.createText('No se pudo cargar la clasificación', 17, '#ffffff')];
    if (this.leaderboardEntries.length === 0) {
      return [this.createText('Todavía no hay resultados hoy\n¡Sé el primero en jugar!', 17, '#ffffff')];
    }
    return this.leaderboardEntries.slice(0, 5).map((entry) => {
      const goalsLabel = entry.goals === 1 ? '1 gol' : String(entry.goals) + ' goles';
      const currentLabel = entry.isCurrentUser ? '  TÚ' : '';
      const row = '#' + entry.rank + '  u/' + entry.username + '     ' + goalsLabel + currentLabel;
      return this.createText(row, 17, entry.isCurrentUser ? '#b9ffd0' : '#ffffff').setOrigin(0.5);
    });
  }

  private closeLeaderboard(): void {
    if (!this.leaderboardOpen) return;
    this.leaderboardOpen = false;
    this.leaderboardOverlay?.destroy();
    this.leaderboardCard?.destroy();
    this.leaderboardTitle?.destroy();
    this.leaderboardDate?.destroy();
    this.leaderboardRows.forEach((row) => row.destroy());
    this.leaderboardCloseButton?.container.destroy();
    delete this.leaderboardOverlay;
    delete this.leaderboardCard;
    delete this.leaderboardTitle;
    delete this.leaderboardDate;
    delete this.leaderboardCloseButton;
    this.leaderboardRows = [];
    this.playButton.container.setInteractive({ useHandCursor: true });
    this.leaderboardButton.container.setInteractive({ useHandCursor: true });
  }

  private layoutLeaderboard(width: number, height: number): void {
    if (!this.leaderboardOpen || !this.leaderboardOverlay || !this.leaderboardCard || !this.leaderboardTitle || !this.leaderboardDate || !this.leaderboardCloseButton) return;
    const scale = Math.max(0.65, Math.min(width / 520, height / 620, 1));
    this.leaderboardOverlay.setDisplaySize(width, height);
    this.leaderboardCard.setPosition(width / 2, height / 2).setScale(scale);
    this.leaderboardTitle.setPosition(width / 2, height * 0.27).setScale(scale);
    this.leaderboardDate.setPosition(width / 2, height * 0.32).setScale(scale);
    const rowStart = height * 0.39;
    const rowGap = Math.min(45, height * 0.065);
    this.leaderboardRows.forEach((row, index) => row.setPosition(width / 2, rowStart + index * rowGap).setScale(scale));
    this.leaderboardCloseButton.container.setPosition(width / 2, height * 0.72).setScale(scale);
  }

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
    this.layoutLeaderboard(width, height);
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
