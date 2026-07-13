import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import type { DailyLeaderboardEntry, ShotResult } from '../../shared/api';
import { submitDailyResult } from '../services/dailyApi';
import { applyTextResolution, DEVICE_PIXEL_RATIO } from '../renderQuality';
import type { GameData } from './Game';

type GameOverData = { goals: number; shots: number; results: ShotResult[] } & GameData;
type Button = { container: Phaser.GameObjects.Container; label: Phaser.GameObjects.Text };
type SaveState = 'pending' | 'accepted' | 'practice' | 'guest' | 'error';

export class GameOver extends Scene {
  private goals = 0;
  private shots = 5;
  private results: ShotResult[] = [];
  private submitStarted = false;
  private saveState: SaveState = 'pending';
  private dailyScore: number | null = null;
  private dailyRank: number | null = null;
  private leaderboardEntries: DailyLeaderboardEntry[] = [];
  private leaderboardError = false;
  private background!: Phaser.GameObjects.Graphics;
  private title!: Phaser.GameObjects.Text;
  private score!: Phaser.GameObjects.Text;
  private message!: Phaser.GameObjects.Text;
  private saveStatus!: Phaser.GameObjects.Text;
  private copyStatus!: Phaser.GameObjects.Text;
  private resultIcons: Phaser.GameObjects.Text[] = [];
  private rankingButton!: Button;
  private copyButton!: Button;
  private playAgain!: Button;
  private mainMenu!: Button;
  private leaderboardOverlay?: Phaser.GameObjects.Rectangle;
  private leaderboardCard?: Phaser.GameObjects.Rectangle;
  private leaderboardTitle?: Phaser.GameObjects.Text;
  private leaderboardDate?: Phaser.GameObjects.Text;
  private leaderboardRows: Phaser.GameObjects.Text[] = [];
  private leaderboardCloseButton?: Button;
  private leaderboardOpen = false;
  private copyInProgress = false;
  private copyMessageTimer?: Phaser.Time.TimerEvent;
  private temporaryTextarea?: HTMLTextAreaElement;
  private resizeHandler?: (gameSize: Phaser.Structs.Size) => void;
  private renderDebugText?: Phaser.GameObjects.Text;
  private gameData: GameData = {};

  constructor() { super('GameOver'); }

  init(data: GameOverData): void {
    this.goals = data.goals;
    this.shots = data.shots;
    this.results = data.results;
    this.submitStarted = false;
    this.saveState = 'pending';
    this.dailyScore = null;
    this.dailyRank = null;
    this.leaderboardEntries = [];
    this.leaderboardError = false;
    this.copyInProgress = false;
    this.gameData = this.getGameData(data);
  }

  create(): void {
    this.background = this.add.graphics();
    this.title = this.createText('RESULTADO FINAL', 38, '#ffffff');
    this.score = this.createText(this.goals + ' / ' + this.shots + ' GOLES', 42, '#fff29a');
    this.message = this.createText(this.getMessage(), 23, '#dff8ff');
    this.saveStatus = this.createText('Guardando resultado…', 17, '#d9f4ff');
    this.copyStatus = this.createText('', 16, '#d9f4ff');
    this.resultIcons = this.results.map((result) => this.createText(result === 'goal' ? '●' : '✕', 36, result === 'goal' ? '#62e889' : '#ff7b70'));
    this.rankingButton = this.createButton('TOP 10', 0x087bb5, () => this.openLeaderboard());
    this.copyButton = this.createButton('COPIAR RESULTADO', 0x16875c, () => { void this.copyResult(); });
    this.playAgain = this.createButton('JUGAR DE NUEVO', 0x19a866, () => this.scene.start('Game', this.gameData));
    this.mainMenu = this.createButton('MENÚ PRINCIPAL', 0x087bb5, () => this.scene.start('MainMenu'));
    this.updateCopyButton();
    this.createRenderDebug();
    this.resizeHandler = (gameSize) => this.layout(gameSize.width, gameSize.height);
    this.scale.on('resize', this.resizeHandler);
    this.events.once('shutdown', this.cleanup, this);
    this.events.once('destroy', this.cleanup, this);
    this.layout(this.scale.width, this.scale.height);
    void this.registerResult();
  }

  private async registerResult(): Promise<void> {
    if (this.submitStarted) return;
    this.submitStarted = true;
    try {
      const response = await submitDailyResult({ goals: this.goals, shots: 5, results: this.results });
      this.leaderboardEntries = response.leaderboard;
      this.leaderboardError = false;
      this.refreshLeaderboardRows();
      if (response.accepted) {
        this.saveState = 'accepted';
        this.dailyScore = response.score;
        this.dailyRank = response.rank;
        this.saveStatus.setText('RESULTADO REGISTRADO' + (response.rank ? '\nEstás en la posición #' + response.rank : '')).setColor('#a7ffd0');
      } else if (response.alreadySubmitted) {
        this.saveState = 'practice';
        this.dailyScore = response.score;
        this.dailyRank = response.rank;
        this.saveStatus.setText('MODO PRÁCTICA\nTu resultado diario ya fue registrado').setColor('#fff0a6');
      } else {
        this.saveState = 'guest';
        this.saveStatus.setText('RESULTADO NO GUARDADO\nInicia sesión para participar en la clasificación').setColor('#ffb9ae');
      }
    } catch (error) {
      console.warn('No se pudo guardar el resultado diario', error);
      this.saveState = 'error';
      this.leaderboardError = true;
      this.refreshLeaderboardRows();
      this.saveStatus.setText('NO SE PUDO GUARDAR\nPuedes seguir jugando').setColor('#ffb9ae');
    }
    this.updateCopyButton();
  }

  private createText(text: string, size: number, color: string): Phaser.GameObjects.Text {
    return applyTextResolution(this.add.text(0, 0, text, { fontFamily: 'Arial, sans-serif', fontSize: size + 'px', fontStyle: 'bold', color, align: 'center', stroke: '#062742', strokeThickness: 4 }).setOrigin(0.5));
  }

  private getGameData(data: GameOverData): GameData {
    const gameData: GameData = {};
    if (data.countryId !== undefined) gameData.countryId = data.countryId;
    if (data.countryName !== undefined) gameData.countryName = data.countryName;
    if (data.flagKey !== undefined) gameData.flagKey = data.flagKey;
    if (data.teamColor !== undefined) gameData.teamColor = data.teamColor;
    return gameData;
  }

  private createButton(label: string, color: number, action: () => void): Button {
    const rectangle = this.add.rectangle(0, 0, 260, 46, color).setStrokeStyle(2, 0xdaf7ff);
    const text = this.createText(label, 17, '#ffffff');
    const container = this.add.container(0, 0, [rectangle, text]).setSize(260, 46).setInteractive({ useHandCursor: true });
    container.on('pointerover', () => rectangle.setAlpha(0.82));
    container.on('pointerout', () => rectangle.setAlpha(1));
    container.on('pointerdown', action);
    return { container, label: text };
  }

  private openLeaderboard(): void {
    if (this.leaderboardOpen) return;
    this.leaderboardOpen = true;
    this.setMenuButtonsEnabled(false);
    const width = this.scale.width;
    const height = this.scale.height;
    this.leaderboardOverlay = this.add.rectangle(0, 0, width, height, 0x020b1a, 0.8).setOrigin(0).setInteractive();
    this.leaderboardOverlay.on('pointerdown', () => this.closeLeaderboard());
    this.leaderboardCard = this.add.rectangle(0, 0, 440, 580, 0x062742, 1).setStrokeStyle(3, 0x9be8ff).setInteractive();
    this.leaderboardCard.on('pointerdown', (_pointer: Phaser.Input.Pointer, _localX: number, _localY: number, event: Phaser.Types.Input.EventData) => event.stopPropagation());
    this.leaderboardTitle = this.createText('CLASIFICACIÓN DIARIA', 23, '#ffffff');
    this.leaderboardDate = this.createText('RETO DE HOY', 16, '#a9e5ff');
    this.leaderboardRows = this.createLeaderboardRows();
    this.leaderboardCloseButton = this.createButton('CERRAR', 0x087bb5, () => this.closeLeaderboard());
    this.layoutLeaderboard(width, height);
  }

  private createLeaderboardRows(): Phaser.GameObjects.Text[] {
    if (this.leaderboardError) {
      return [this.createText('No se pudo cargar la clasificación', 17, '#ffffff')];
    }
    if (this.leaderboardEntries.length === 0) {
      return [this.createText('Todavía no hay resultados hoy\n¡Sé el primero en jugar!', 17, '#ffffff')];
    }
    return this.leaderboardEntries.slice(0, 10).map((entry) => {
      const goalsLabel = entry.goals === 1 ? '1 gol' : entry.goals + ' goles';
      const currentLabel = entry.isCurrentUser ? '  TÚ' : '';
      const row = '#' + entry.rank + '   u/' + entry.username + '     ' + goalsLabel + currentLabel;
      return this.createText(row, 17, entry.isCurrentUser ? '#b9ffd0' : '#ffffff');
    });
  }

  private refreshLeaderboardRows(): void {
    if (!this.leaderboardOpen) return;
    this.leaderboardRows.forEach((row) => row.destroy());
    this.leaderboardRows = this.createLeaderboardRows();
    this.layoutLeaderboard(this.scale.width, this.scale.height);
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
    this.setMenuButtonsEnabled(true);
  }

  private setMenuButtonsEnabled(enabled: boolean): void {
    const buttons = [this.rankingButton, this.playAgain, this.mainMenu];
    buttons.forEach((button) => {
      if (enabled) button.container.setInteractive({ useHandCursor: true });
      else button.container.disableInteractive();
    });
    this.updateCopyButton();
  }

  private updateCopyButton(): void {
    const enabled = this.saveState !== 'pending' && !this.copyInProgress && !this.leaderboardOpen;
    if (enabled) this.copyButton.container.setInteractive({ useHandCursor: true });
    else this.copyButton.container.disableInteractive();
  }

  private buildShareText(): string {
    const indicators = this.results.map((result) => result === 'goal' ? '🟢' : '🔴').join(' ');
    const lines = ['⚽ CHOQUE DE PENALTIS'];
    if (this.saveState === 'practice') {
      lines.push('Práctica: ' + this.goals + '/' + this.shots, '', indicators);
      if (this.dailyScore !== null) lines.push('', 'Mi resultado diario: ' + this.dailyScore + '/' + this.shots);
      else lines.push('', 'Modo práctica');
    } else if (this.saveState === 'guest') {
      lines.push('Resultado: ' + this.goals + '/' + this.shots, '', indicators, '', 'Juega el reto diario en Reddit.');
    } else {
      lines.push('Resultado: ' + this.goals + '/' + this.shots, '', indicators);
      if (this.dailyRank !== null) lines.push('', 'Posición diaria: #' + this.dailyRank);
    }
    lines.push('¿Puedes superarme?');
    return lines.join('\n');
  }

  private async copyResult(): Promise<void> {
    if (this.copyInProgress || this.saveState === 'pending') return;
    this.copyInProgress = true;
    this.copyButton.container.disableInteractive();
    const text = this.buildShareText();
    let copied = false;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch (error) {
      void error;
    }
    if (!copied) copied = this.copyWithTextarea(text);
    this.showCopyMessage(copied);
    this.copyInProgress = false;
    this.updateCopyButton();
  }

  private copyWithTextarea(text: string): boolean {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-10000px';
    textarea.style.top = '0';
    this.temporaryTextarea = textarea;
    document.body.appendChild(textarea);
    textarea.select();
    const copied = (() => {
      try {
        return document.execCommand('copy');
      } catch (error) {
        void error;
        return false;
      }
    })();
    textarea.remove();
    delete this.temporaryTextarea;
    return copied;
  }

  private showCopyMessage(copied: boolean): void {
    this.copyMessageTimer?.remove(false);
    delete this.copyMessageTimer;
    this.copyStatus.setText(copied ? 'RESULTADO COPIADO\nPégalo en los comentarios de Reddit' : 'NO SE PUDO COPIAR\nCopia tu resultado manualmente').setColor(copied ? '#a7ffd0' : '#ffb9ae');
    this.copyMessageTimer = this.time.delayedCall(2000, () => this.copyStatus.setText(''));
  }

  private getMessage(): string {
    if (this.goals <= 1) return 'Sigue entrenando';
    if (this.goals <= 3) return 'Buen intento';
    if (this.goals === 4) return 'Gran definición';
    return '¡Imparable!';
  }

  private layout(width: number, height: number): void {
    this.cameras.resize(width, height);
    this.cameras.main.setZoom(1).setScroll(0, 0);
    const scale = height > width ? 1.35 : Math.max(0.55, Math.min(width / 1024, height / 900, 1));
    this.drawBackground(width, height);
    this.title.setPosition(width / 2, height * 0.08).setScale(scale);
    this.score.setPosition(width / 2, height * 0.16).setScale(scale);
    this.message.setPosition(width / 2, height * 0.24).setScale(scale);
    const iconGap = Math.min(58, width / 7);
    const start = width / 2 - ((this.resultIcons.length - 1) * iconGap) / 2;
    this.resultIcons.forEach((icon, index) => icon.setPosition(start + index * iconGap, height * 0.31).setScale(scale));
    this.saveStatus.setPosition(width / 2, height * 0.4).setScale(scale);
    this.copyStatus.setPosition(width / 2, height * 0.51).setScale(scale);
    const buttonY = [0.59, 0.69, 0.79, 0.89];
    [this.rankingButton, this.copyButton, this.playAgain, this.mainMenu].forEach((button, index) => button.container.setPosition(width / 2, height * (buttonY[index] ?? 0.89)).setScale(scale));
    this.layoutLeaderboard(width, height);
    this.updateRenderDebug(width, height);
  }

  private layoutLeaderboard(width: number, height: number): void {
    if (!this.leaderboardOpen || !this.leaderboardOverlay || !this.leaderboardCard || !this.leaderboardTitle || !this.leaderboardDate || !this.leaderboardCloseButton) return;
    const portrait = height > width;
    const baseScale = Math.max(0.4, Math.min((width - 28) / 440, (height - 24) / 620, 1));
    const scale = portrait ? baseScale * 1.25 : baseScale;
    this.leaderboardOverlay.setDisplaySize(width, height);
    this.leaderboardCard.setPosition(width / 2, height / 2);
    if (portrait) this.leaderboardCard.setDisplaySize(Math.min(width - 40, 650), height - 64);
    else this.leaderboardCard.setScale(scale);
    this.leaderboardTitle.setPosition(width / 2, height * (portrait ? 0.1 : 0.13)).setScale(scale);
    this.leaderboardDate.setPosition(width / 2, height * (portrait ? 0.15 : 0.18)).setScale(scale);
    const rowStart = height * (portrait ? 0.22 : 0.25);
    const rowGap = portrait ? Math.min(64, height * 0.055) : Math.min(42, height * 0.058);
    this.leaderboardRows.forEach((row, index) => row.setPosition(width / 2, rowStart + index * rowGap).setScale(scale));
    this.leaderboardCloseButton.container.setPosition(width / 2, height * (portrait ? 0.91 : 0.87)).setScale(scale);
  }

  private drawBackground(width: number, height: number): void {
    this.background.clear().fillGradientStyle(0x061d3b, 0x061d3b, 0x16875c, 0x16875c, 1).fillRect(0, 0, width, height);
    this.background.fillStyle(0xffffff, 0.1).fillCircle(width * 0.14, height * 0.1, 55).fillCircle(width * 0.86, height * 0.1, 55);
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

  private cleanup(): void {
    this.closeLeaderboard();
    this.copyMessageTimer?.remove(false);
    delete this.copyMessageTimer;
    this.temporaryTextarea?.remove();
    delete this.temporaryTextarea;
    this.copyInProgress = false;
    this.removeResizeListener();
  }

  private removeResizeListener(): void {
    if (this.resizeHandler) this.scale.off('resize', this.resizeHandler);
    delete this.resizeHandler;
  }
}
