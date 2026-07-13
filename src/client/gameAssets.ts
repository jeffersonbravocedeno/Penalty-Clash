export type TeamConfig = {
  id: 'portugal' | 'argentina' | 'brazil' | 'spain' | 'france' | 'germany';
  name: string;
  flagKey: string;
  color: number;
};

const stadiumPenaltyDesktopUrl = new URL('./assets/game/stadium-penalty-desktop.png', import.meta.url).href;
const stadiumPenaltyMobileUrl = new URL('./assets/game/stadium-penalty-mobile.png', import.meta.url).href;
const goalkeeperIdleUrl = new URL('./assets/game/goalkeeper-idle.png', import.meta.url).href;
const goalkeeperLeftUrl = new URL('./assets/game/goalkeeper-left.png', import.meta.url).href;
const goalkeeperRightUrl = new URL('./assets/game/goalkeeper-right.png', import.meta.url).href;
const soccerBallUrl = new URL('./assets/game/soccer-ball.png', import.meta.url).href;
const playerForegroundUrl = new URL('./assets/game/player-foreground.png', import.meta.url).href;
const crosshairUrl = new URL('./assets/game/crosshair.png', import.meta.url).href;
const flagPortugalUrl = new URL('./assets/game/flag-portugal.png', import.meta.url).href;
const flagArgentinaUrl = new URL('./assets/game/flag-argentina.png', import.meta.url).href;
const flagBrazilUrl = new URL('./assets/game/flag-brazil.png', import.meta.url).href;
const flagSpainUrl = new URL('./assets/game/flag-spain.png', import.meta.url).href;
const flagFranceUrl = new URL('./assets/game/flag-france.png', import.meta.url).href;
const flagGermanyUrl = new URL('./assets/game/flag-germany.png', import.meta.url).href;

export const gameAssets = {
  stadiumPenaltyDesktop: { key: 'stadium-penalty-desktop', url: stadiumPenaltyDesktopUrl },
  stadiumPenaltyMobile: { key: 'stadium-penalty-mobile', url: stadiumPenaltyMobileUrl },
  goalkeeperIdle: { key: 'goalkeeper-idle', url: goalkeeperIdleUrl },
  goalkeeperLeft: { key: 'goalkeeper-left', url: goalkeeperLeftUrl },
  goalkeeperRight: { key: 'goalkeeper-right', url: goalkeeperRightUrl },
  soccerBall: { key: 'soccer-ball', url: soccerBallUrl },
  playerForeground: { key: 'player-foreground', url: playerForegroundUrl },
  crosshair: { key: 'crosshair', url: crosshairUrl },
  flagPortugal: { key: 'flag-portugal', url: flagPortugalUrl },
  flagArgentina: { key: 'flag-argentina', url: flagArgentinaUrl },
  flagBrazil: { key: 'flag-brazil', url: flagBrazilUrl },
  flagSpain: { key: 'flag-spain', url: flagSpainUrl },
  flagFrance: { key: 'flag-france', url: flagFranceUrl },
  flagGermany: { key: 'flag-germany', url: flagGermanyUrl },
};

export const teams: TeamConfig[] = [
  { id: 'portugal', name: 'Portugal', flagKey: gameAssets.flagPortugal.key, color: 0x1f9b58 },
  { id: 'argentina', name: 'Argentina', flagKey: gameAssets.flagArgentina.key, color: 0x75c9f1 },
  { id: 'brazil', name: 'Brasil', flagKey: gameAssets.flagBrazil.key, color: 0x2fab63 },
  { id: 'spain', name: 'España', flagKey: gameAssets.flagSpain.key, color: 0xd94545 },
  { id: 'france', name: 'Francia', flagKey: gameAssets.flagFrance.key, color: 0x3159b7 },
  { id: 'germany', name: 'Alemania', flagKey: gameAssets.flagGermany.key, color: 0x2f2f37 },
];

export const defaultTeam: TeamConfig = teams.find((team) => team.id === 'portugal') ?? {
  id: 'portugal',
  name: 'Portugal',
  flagKey: gameAssets.flagPortugal.key,
  color: 0x1f9b58,
};
