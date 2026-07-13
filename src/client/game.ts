import { Boot } from './scenes/Boot';
import { GameOver } from './scenes/GameOver';
import { Game as MainGame } from './scenes/Game';
import { MainMenu } from './scenes/MainMenu';
import * as Phaser from 'phaser';
import { AUTO, Game } from 'phaser';
import { Preloader } from './scenes/Preloader';
import { DEVICE_PIXEL_RATIO } from './renderQuality';

const PORTRAIT_LOGICAL_SIZE = { width: 720, height: 1280 };
const LANDSCAPE_LOGICAL_SIZE = { width: 1280, height: 720 };

const isPortraitViewport = (): boolean => window.innerHeight > window.innerWidth;

const getLogicalSize = (portrait: boolean): { width: number; height: number } =>
  portrait ? PORTRAIT_LOGICAL_SIZE : LANDSCAPE_LOGICAL_SIZE;

const initialPortrait = isPortraitViewport();
const initialLogicalSize = getLogicalSize(initialPortrait);

//  Find out more information about the Game Config at:
//  https://docs.phaser.io/api-documentation/typedef/types-core#gameconfig
const config: Phaser.Types.Core.GameConfig = {
  type: AUTO,
  parent: 'game-container',
  backgroundColor: '#028af8',
  render: {
    antialias: true,
    antialiasGL: true,
    pixelArt: false,
    roundPixels: false,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: initialLogicalSize.width,
    height: initialLogicalSize.height,
  },
  scene: [Boot, Preloader, MainMenu, MainGame, GameOver],
};

const StartGame = (parent: string) => {
  const game = new Game({ ...config, parent });
  let portrait = initialPortrait;
  const updateOrientation = (): void => {
    const nextPortrait = isPortraitViewport();
    if (nextPortrait === portrait) return;
    portrait = nextPortrait;
    const logicalSize = getLogicalSize(portrait);
    game.scale.setGameSize(logicalSize.width, logicalSize.height);
  };
  window.addEventListener('resize', updateOrientation);
  game.events.once(Phaser.Core.Events.DESTROY, () => window.removeEventListener('resize', updateOrientation));

  if (new URLSearchParams(window.location.search).get('renderdebug') === '1') {
    game.events.once(Phaser.Core.Events.READY, () => {
      window.requestAnimationFrame(() => {
        const bounds = game.canvas.getBoundingClientRect();
        const ratioX = bounds.width > 0 ? game.canvas.width / bounds.width : 0;
        const ratioY = bounds.height > 0 ? game.canvas.height / bounds.height : 0;
        const activeScenes = game.scene.getScenes(true);
        const activeScene = activeScenes[activeScenes.length - 1];
        const camera = activeScene?.cameras.main;
        console.info('[render-debug]', {
          devicePixelRatio: window.devicePixelRatio,
          canvasResolution: 1,
          textResolution: DEVICE_PIXEL_RATIO,
          logicalWidth: game.scale.width,
          logicalHeight: game.scale.height,
          bufferWidth: game.canvas.width,
          bufferHeight: game.canvas.height,
          cssWidth: bounds.width,
          cssHeight: bounds.height,
          ratioX,
          ratioY,
          renderer: game.renderer.type === Phaser.WEBGL ? 'WebGL' : 'Canvas',
          cameraWidth: camera?.width ?? null,
          cameraHeight: camera?.height ?? null,
          scaleWidth: game.scale.width,
          scaleHeight: game.scale.height,
          orientation: portrait ? 'portrait' : 'landscape',
        });
      });
    });
  }
  return game;
};

document.addEventListener('DOMContentLoaded', () => {
  StartGame('game-container');
});
