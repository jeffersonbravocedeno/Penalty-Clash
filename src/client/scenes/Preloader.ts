import { Scene } from 'phaser';
import * as Phaser from 'phaser';
import { gameAssets } from '../gameAssets';

export class Preloader extends Scene {
  private loadCompleted = false;
  private transitionStarted = false;
  private progressHandler?: (progress: number) => void;
  private loadErrorHandler?: (file: Phaser.Loader.File) => void;

  constructor() {
    super('Preloader');
  }

  init() {
    this.loadCompleted = false;
    this.transitionStarted = false;
    //  We loaded this image in our Boot Scene, so we can display it here
    this.add.image(512, 384, 'background');

    //  A simple progress bar. This is the outline of the bar.
    this.add.rectangle(512, 384, 468, 32).setStrokeStyle(1, 0xffffff);

    //  This is the progress bar itself. It will increase in size from the left based on the % of progress.
    const bar = this.add.rectangle(512 - 230, 384, 4, 28, 0xffffff);

    //  Use the 'progress' event emitted by the LoaderPlugin to update the loading bar
    this.progressHandler = (progress: number) => {
      //  Update the progress bar (our bar is 464px wide, so 100% = 464px)
      bar.width = 4 + 460 * progress;
    };
    this.load.on('progress', this.progressHandler);
  }

  preload() {
    this.load.once('complete', this.handleLoadComplete, this);
    this.loadErrorHandler = (file) => console.error('[assets] failed', file.key, file.src);
    this.load.on('loaderror', this.loadErrorHandler);

    this.load.image('logo', '../assets/logo.png');
    this.loadStadiumBackgrounds();
    Object.values(gameAssets)
      .filter((asset) => asset.key !== gameAssets.stadiumPenaltyDesktop.key && asset.key !== gameAssets.stadiumPenaltyMobile.key)
      .forEach((asset) => {
      console.info('[assets] loading', asset.key, asset.url);
      this.load.image(asset.key, asset.url);
      });
  }

  create() {
    if (!this.loadCompleted) {
      console.error('[assets] Preloader create reached before complete');
      return;
    }
    this.startMainMenu();
  }

  private handleLoadComplete(): void {
    this.loadCompleted = true;
    console.info('[assets] complete');
    this.removeLoaderListeners();
    console.info('[assets] stadium desktop:', this.textures.exists(gameAssets.stadiumPenaltyDesktop.key));
    console.info('[assets] stadium mobile:', this.textures.exists(gameAssets.stadiumPenaltyMobile.key));
    const essentialKeys = [
      gameAssets.stadiumPenaltyDesktop.key,
      gameAssets.stadiumPenaltyMobile.key,
      gameAssets.goalkeeperIdle.key,
      gameAssets.soccerBall.key,
      gameAssets.crosshair.key,
      gameAssets.flagPortugal.key,
    ];
    essentialKeys.forEach((key) => {
      if (!this.textures.exists(key)) console.error('[assets] missing texture', key);
    });
  }

  private startMainMenu(): void {
    if (this.transitionStarted) return;
    this.transitionStarted = true;
    this.scene.start('MainMenu');
  }

  private loadStadiumBackgrounds(): void {
    const stadiumAssets = [gameAssets.stadiumPenaltyDesktop, gameAssets.stadiumPenaltyMobile];
    stadiumAssets.forEach((asset) => {
      console.info('[assets] loading', asset.key, asset.url);
      this.load.image(asset.key, asset.url);
    });
  }

  private removeLoaderListeners(): void {
    if (this.progressHandler) this.load.off('progress', this.progressHandler);
    if (this.loadErrorHandler) this.load.off('loaderror', this.loadErrorHandler);
    delete this.progressHandler;
    delete this.loadErrorHandler;
  }
}
