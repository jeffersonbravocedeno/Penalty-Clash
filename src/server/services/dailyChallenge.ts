import { redis } from '@devvit/web/server';
import type { DailyLeaderboardEntry, ShotResult } from '../../shared/api';

type StoredAttempt = {
  score: number;
  results: ShotResult[];
  username: string;
  submittedAt: string;
};

type DailyKeys = {
  leaderboard: string;
  attempts: string;
};

type DailySnapshot = {
  score: number | null;
  rank: number | null;
  leaderboard: DailyLeaderboardEntry[];
};

type SubmissionOutcome = DailySnapshot & {
  accepted: boolean;
  alreadySubmitted: boolean;
};

const KEY_PREFIX = 'penalty:daily';
const LEGACY_USERNAMES_KEY = 'penalty:usernames';
const RETENTION_DAYS = 30;
const RETENTION_SECONDS = RETENTION_DAYS * 24 * 60 * 60;
const MAX_TRANSACTION_ATTEMPTS = 3;

const getDailyKeys = (date: string): DailyKeys => ({
  leaderboard: `${KEY_PREFIX}:${date}:leaderboard`,
  attempts: `${KEY_PREFIX}:${date}:attempts`,
});

export const getUtcDate = (): string => new Date().toISOString().slice(0, 10);

export const getDailySnapshot = async (date: string, currentUserId?: string): Promise<DailySnapshot> => {
  const keys = getDailyKeys(date);
  const [rawAttempt, leaderboard] = await Promise.all([
    currentUserId ? redis.hGet(keys.attempts, currentUserId) : Promise.resolve(undefined),
    getLeaderboard(keys, currentUserId),
  ]);
  const attempt = rawAttempt ? parseStoredAttempt(rawAttempt) : undefined;
  const rank = currentUserId ? await getRank(keys.leaderboard, currentUserId) : null;
  return { score: attempt?.score ?? null, rank, leaderboard };
};

export const submitDailyAttempt = async (params: {
  date: string;
  userId: string;
  username: string;
  score: number;
  results: ShotResult[];
}): Promise<SubmissionOutcome> => {
  const keys = getDailyKeys(params.date);
  const attempt: StoredAttempt = {
    score: params.score,
    results: params.results,
    username: params.username,
    submittedAt: new Date().toISOString(),
  };

  for (let retry = 0; retry < MAX_TRANSACTION_ATTEMPTS; retry += 1) {
    const transaction = await redis.watch(keys.attempts);
    const existing = await redis.hGet(keys.attempts, params.userId);
    if (existing) {
      await transaction.unwatch();
      const snapshot = await getDailySnapshot(params.date, params.userId);
      return { ...snapshot, accepted: false, alreadySubmitted: true };
    }

    await transaction.multi();
    await transaction.hSet(keys.attempts, { [params.userId]: JSON.stringify(attempt) });
    await transaction.zAdd(keys.leaderboard, { member: params.userId, score: params.score });
    await transaction.del(LEGACY_USERNAMES_KEY);
    await transaction.expire(keys.attempts, RETENTION_SECONDS);
    await transaction.expire(keys.leaderboard, RETENTION_SECONDS);
    const responses: unknown[] = await transaction.exec();

    if (responses.length > 0) {
      const snapshot = await getDailySnapshot(params.date, params.userId);
      return { ...snapshot, accepted: true, alreadySubmitted: false };
    }
  }

  throw new Error('No se pudo registrar el resultado por concurrencia');
};

const getLeaderboard = async (keys: DailyKeys, currentUserId?: string): Promise<DailyLeaderboardEntry[]> => {
  const entries = await redis.zRange(keys.leaderboard, 0, 9, { by: 'rank', reverse: true });
  const rawAttempts = await Promise.all(entries.map((entry) => redis.hGet(keys.attempts, entry.member)));

  return entries.map((entry, index) => {
    const rawAttempt = rawAttempts[index];
    const attempt = rawAttempt ? parseStoredAttempt(rawAttempt) : undefined;

    return {
      rank: index + 1,
      username: attempt?.username ?? 'Jugador',
      goals: entry.score,
      isCurrentUser: entry.member === currentUserId,
    };
  });
};

const getRank = async (leaderboardKey: string, userId: string): Promise<number | null> => {
  const [rank, total] = await Promise.all([redis.zRank(leaderboardKey, userId), redis.zCard(leaderboardKey)]);
  return rank === undefined ? null : total - rank;
};

const parseStoredAttempt = (value: string): StoredAttempt | undefined => {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isStoredAttempt(parsed)) return undefined;
    return parsed;
  } catch {
    return undefined;
  }
};

const isStoredAttempt = (value: unknown): value is StoredAttempt => {
  if (!isRecord(value)) return false;
  return typeof value.score === 'number' && Array.isArray(value.results) && value.results.every(isShotResult) && typeof value.username === 'string' && typeof value.submittedAt === 'string';
};

const isShotResult = (value: unknown): value is ShotResult => value === 'goal' || value === 'saved';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
