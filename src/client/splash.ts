import { requestExpandedMode } from '@devvit/web/client';

const startButton = document.getElementById('start-button');

if (!(startButton instanceof HTMLButtonElement)) {
  throw new Error('No se encontró el botón para abrir Penalty Clash.');
}

startButton.addEventListener('click', (event) => {
  requestExpandedMode(event, 'game');
});
