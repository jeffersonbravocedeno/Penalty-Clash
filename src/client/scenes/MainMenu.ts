import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { DailyLeaderboardEntry, DailyStatusResponse } from '../../shared/api';
import { getDailyStatus } from '../services/dailyApi';
import { defaultTeam, teams, type TeamConfig } from '../gameAssets';
import { applyTextResolution, DEVICE_PIXEL_RATIO } from '../renderQuality';

type MenuButton = { container: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text };
type CountryChoice = { country: TeamConfig; container: Phaser.GameObjects.Container; background: Phaser.GameObjects.Rectangle };

export class MainMenu extends Scene {
  private stadium!: Phaser.GameObjects.Graphics;
  private goal!: Phaser.GameObjects.Graphics;
  private ball!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private subtitle!: Phaser.GameObjects.Text;
  private description!: Phaser.GameObjects.Text;
  private countryTitle!: Phaser.GameObjects.Text;
  private details!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private playButton!: MenuButton;
  private leaderboardButton!: MenuButton;
  private countryChoices: CountryChoice[] = [];
  private selectedCountry: TeamConfig = defaultTeam;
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
  private renderDebugText?: Phaser.GameObjects.Text;

  constructor() { super('MainMenu'); }

  create(): void {
    this.stadium = this.add.graphics();
    this.goal = this.add.graphics();
    this.ball = this.add.graphics();
    this.title = this.createText('CHOQUE DE PENALTIS', 42, '#ffffff');
    this.subtitle = this.createText('Reto diario de Reddit', 21, '#a9e5ff');
    this.description = this.createText('Marca todos los goles que puedas en 5 disparos', 18, '#e4f7ff');
    this.countryTitle = this.createText('ELIGE TU PAÍS', 18, '#fff4ae');
    this.details = this.createText('5 penales  •  Apunta libremente  •  Una oportunidad diaria', 15, '#c7f3d2');
    this.statusText = this.createText('Cargando reto diario…', 15, '#d9f4ff');
    this.countryChoices = teams.map((country) => this.createCountryChoice(country));
    this.playButton = this.createButton('JUGAR', 0x19a866, () => this.startGame());
    this.leaderboardButton = this.createButton('CLASIFICACIÓN', 0x087bb5, () => this.openLeaderboard());
    this.createRenderDebug();
    this.updateCountrySelection();
    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.removeResizeListener, this);
    this.events.once('destroy', this.removeResizeListener, this);
    this.layout(this.scale.width, this.scale.height);
    void this.loadDailyStatus();
  }

  private startGame(): void {
    this.scene.start('Game', {
      countryId: this.selectedCountry.id,
      countryName: this.selectedCountry.name,
      flagKey: this.selectedCountry.flagKey,
      teamColor: this.selectedCountry.color,
    });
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
      const rank = status.rank ? '  •  Posición: #' + status.rank : '';
      this.statusText.setText('u/' + username + '\nResultado de hoy: ' + status.score + ' / 5' + rank);
      this.playButton.label.setText('PRACTICAR');
      return;
    }
    this.statusText.setText('u/' + username + '\nReto de hoy pendiente\nPrimer resultado válido para la clasificación');
    this.playButton.label.setText('JUGAR RETO');
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return applyTextResolution(this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color, align: 'center', stroke: '#063153', strokeThickness: 4 }).setOrigin(0.5));
  }

  private createButton(label: string, color: number, action: () => void): MenuButton {
    const background = this.add.rectangle(0, 0, 230, 50, color).setStrokeStyle(2, 0xd7ffe6);
    const text = this.createText(label, 19, '#ffffff');
    const container = this.add.container(0, 0, [background, text]).setSize(230, 50).setInteractive({ useHandCursor: true });
    container.on('pointerover', () => background.setAlpha(0.82));
    container.on('pointerout', () => background.setAlpha(1));
    container.on('pointerdown', action);
    return { container, label: text };
  }

  private createCountryChoice(country: TeamConfig): CountryChoice {
    const background = this.add.rectangle(0, 0, 154, 44, 0x0b4164).setStrokeStyle(2, 0x5bb7df);
    const flag = this.textures.exists(country.flagKey)
      ? this.add.image(-52, 0, country.flagKey).setDisplaySize(56, 35)
      : this.add.rectangle(-52, 0, 56, 35, country.color).setStrokeStyle(1, 0xffffff);
    const label = this.createText(country.name, 14, '#ffffff').setPosition(18, 0);
    const container = this.add.container(0, 0, [background, flag, label]).setSize(154, 44).setInteractive({ useHandCursor: true });
    container.on('pointerdown', () => {
      this.selectedCountry = country;
      this.updateCountrySelection();
    });
    return { country, container, background };
  }

  private updateCountrySelection(): void {
    this.countryChoices.forEach((choice) => {
      const active = choice.country.name === this.selectedCountry.name;
      choice.background.setFillStyle(active ? 0x1b8c66 : 0x0b4164).setStrokeStyle(active ? 3 : 2, active ? 0xffef9b : 0x5bb7df);
    });
  }

  private openLeaderboard(): void {
    if (this.leaderboardOpen) return;
    this.leaderboardOpen = true;
    this.setMenuInteractive(false);
    const width = this.scale.width;
    const height = this.scale.height;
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
    if (this.leaderboardEntries.length === 0) return [this.createText('Todavía no hay resultados hoy\n¡Sé el primero en jugar!', 17, '#ffffff')];
    return this.leaderboardEntries.slice(0, 5).map((entry) => {
      const goals = entry.goals === 1 ? '1 gol' : entry.goals + ' goles';
      const current = entry.isCurrentUser ? '  TÚ' : '';
      return this.createText('#' + entry.rank + '  u/' + entry.username + '     ' + goals + current, 17, entry.isCurrentUser ? '#b9ffd0' : '#ffffff');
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
    this.setMenuInteractive(true);
  }

  private setMenuInteractive(enabled: boolean): void {
    const items = [this.playButton.container, this.leaderboardButton.container, ...this.countryChoices.map((choice) => choice.container)];
    items.forEach((item) => {
      if (enabled) item.setInteractive({ useHandCursor: true });
      else item.disableInteractive();
    });
  }

  private layoutLeaderboard(width: number, height: number): void {
    if (!this.leaderboardOpen || !this.leaderboardOverlay || !this.leaderboardCard || !this.leaderboardTitle || !this.leaderboardDate || !this.leaderboardCloseButton) return;
    const portrait = height > width;
    const baseScale = Math.max(0.55, Math.min((width - 24) / 420, (height - 24) / 520, 1));
    const scale = portrait ? baseScale * 1.25 : baseScale;
    this.leaderboardOverlay.setDisplaySize(width, height);
    this.leaderboardCard.setPosition(width / 2, height / 2);
    if (portrait) this.leaderboardCard.setDisplaySize(Math.min(width - 40, 650), Math.min(height - 80, 900));
    else this.leaderboardCard.setScale(scale);
    this.leaderboardTitle.setPosition(width / 2, height * (portrait ? 0.21 : 0.26)).setScale(scale);
    this.leaderboardDate.setPosition(width / 2, height * (portrait ? 0.26 : 0.31)).setScale(scale);
    const rowStart = height * (portrait ? 0.34 : 0.39);
    const rowGap = portrait ? Math.min(58, height * 0.055) : Math.min(42, height * 0.06);
    this.leaderboardRows.forEach((row, index) => row.setPosition(width / 2, rowStart + index * rowGap).setScale(scale));
    this.leaderboardCloseButton.container.setPosition(width / 2, height * (portrait ? 0.78 : 0.72)).setScale(scale);
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    this.cameras.main.setZoom(1).setScroll(0, 0);
    const portrait = height > width;
    const compact = height < 650 || width < 600;
    const scale = portrait ? 1.3 : Math.max(0.56, Math.min(width / 1024, height / 860, 1));
    const goalWidth = Math.min(width * 0.7, 540);
    const goalHeight = Math.min(height * 0.18, 140);
    const goalY = height * (compact ? 0.89 : 0.88);
    this.drawStadium(width, height);
    this.drawGoal(width / 2, goalY, goalWidth, goalHeight);
    this.drawBall(width / 2, goalY + goalHeight * 0.63, Math.max(14, 22 * scale));
    this.title.setPosition(width / 2, height * 0.07).setScale(scale);
    this.subtitle.setPosition(width / 2, height * 0.13).setScale(scale);
    this.description.setPosition(width / 2, height * 0.19).setScale(scale);
    this.countryTitle.setPosition(width / 2, height * 0.26).setScale(scale);
    this.countryChoices.forEach((choice, index) => {
      const column = index % 3;
      const row = Math.floor(index / 3);
      choice.container.setPosition(width * (0.22 + column * 0.28), height * (0.33 + row * 0.08)).setScale(scale);
    });
    this.playButton.container.setPosition(width / 2, height * 0.51).setScale(scale);
    this.statusText.setPosition(width / 2, height * 0.61).setScale(scale);
    this.leaderboardButton.container.setPosition(width / 2, height * 0.72).setScale(scale);
    this.details.setPosition(width / 2, height * 0.79).setScale(scale);
    this.layoutLeaderboard(width, height);
    this.updateRenderDebug(width, height);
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

  private drawStadium(width: number, height: number): void {
    this.stadium.clear().fillGradientStyle(0x061d3b, 0x061d3b, 0x0b6b78, 0x0b6b78, 1).fillRect(0, 0, width, height);
    this.stadium.fillStyle(0x123657, 0.9).fillRect(0, height * 0.68, width, height * 0.08).fillStyle(0x31a45d).fillRect(0, height * 0.76, width, height * 0.24);
    this.stadium.fillStyle(0xffffff, 0.16).fillCircle(width * 0.16, height * 0.11, 42).fillCircle(width * 0.84, height * 0.11, 42);
  }

  private drawGoal(x: number, y: number, width: number, height: number): void {
    this.goal.clear().lineStyle(6, 0xf3fbff).strokeRect(x - width / 2, y - height / 2, width, height).lineStyle(1, 0xd5f3ff, 0.55);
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
