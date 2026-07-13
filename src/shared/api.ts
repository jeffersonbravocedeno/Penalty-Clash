export type ShotResult = 'goal' | 'saved';

export type DailyLeaderboardEntry = {
  rank: number;
  username: string;
  goals: number;
  isCurrentUser: boolean;
};

export type DailyStatusResponse = {
  loggedIn: boolean;
  username: string | null;
  date: string;
  hasSubmitted: boolean;
  score: number | null;
  rank: number | null;
  leaderboard: DailyLeaderboardEntry[];
};

export type SubmitDailyResultRequest = {
  goals: number;
  shots: 5;
  results: ShotResult[];
};

export type SubmitDailyResultResponse = {
  accepted: boolean;
  alreadySubmitted: boolean;
  score: number | null;
  rank: number | null;
  leaderboard: DailyLeaderboardEntry[];
  message: string;
};
