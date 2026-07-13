import type { DailyLeaderboardEntry, DailyStatusResponse, SubmitDailyResultRequest, SubmitDailyResultResponse } from '../../shared/api';

export const getDailyStatus = async (): Promise<DailyStatusResponse> => {
  const response = await requestJson('/api/daily/status');
  if (response.ok && isDailyStatus(response.body)) return response.body;
  throw new Error(getMessage(response.body));
};

export const submitDailyResult = async (result: SubmitDailyResultRequest): Promise<SubmitDailyResultResponse> => {
  const response = await requestJson('/api/daily/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  });
  if (isSubmitResponse(response.body)) return response.body;
  throw new Error(getMessage(response.body));
};

const requestJson = async (path: string, init?: RequestInit): Promise<{ ok: boolean; body: unknown }> => {
  const response = await fetch(path, init);
  const body: unknown = await response.json().catch(() => undefined);
  return { ok: response.ok, body };
};

const isDailyStatus = (value: unknown): value is DailyStatusResponse => {
  if (!isRecord(value) || typeof value.loggedIn !== 'boolean' || !isNullableString(value.username) || typeof value.date !== 'string' || typeof value.hasSubmitted !== 'boolean' || !isNullableNumber(value.score) || !isNullableNumber(value.rank)) return false;
  return Array.isArray(value.leaderboard) && value.leaderboard.every(isLeaderboardEntry);
};

const isSubmitResponse = (value: unknown): value is SubmitDailyResultResponse => {
  if (!isRecord(value) || typeof value.accepted !== 'boolean' || typeof value.alreadySubmitted !== 'boolean' || !isNullableNumber(value.score) || !isNullableNumber(value.rank) || typeof value.message !== 'string') return false;
  return Array.isArray(value.leaderboard) && value.leaderboard.every(isLeaderboardEntry);
};

const isLeaderboardEntry = (value: unknown): value is DailyLeaderboardEntry => isRecord(value) && typeof value.rank === 'number' && typeof value.username === 'string' && typeof value.goals === 'number' && typeof value.isCurrentUser === 'boolean';
const isNullableString = (value: unknown): value is string | null => typeof value === 'string' || value === null;
const isNullableNumber = (value: unknown): value is number | null => typeof value === 'number' || value === null;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const getMessage = (value: unknown): string => {
  if (isRecord(value) && typeof value.message === 'string') return value.message;
  return 'La conexión con el reto diario falló.';
};

export const leaderboardLines = (entries: DailyLeaderboardEntry[], count: number): string => {
  const visible = entries.slice(0, count);
  return visible.length === 0 ? 'Aún no hay resultados hoy.' : visible.map((entry) => `#${entry.rank}  u/${entry.username} — ${entry.goals}${entry.isCurrentUser ? '  ← tú' : ''}`).join('\n');
};
