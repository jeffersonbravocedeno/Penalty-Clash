import * as Phaser from 'phaser';

export const DEVICE_PIXEL_RATIO = Math.min(Math.max(window.devicePixelRatio || 1, 1), 2);

export const applyTextResolution = (text: Phaser.GameObjects.Text): Phaser.GameObjects.Text =>
  text.setResolution(DEVICE_PIXEL_RATIO);
