import { Hono } from 'hono';
import type { Context } from 'hono';
import { context, reddit } from '@devvit/web/server';
import type { DailyStatusResponse, ShotResult, SubmitDailyResultRequest, SubmitDailyResultResponse } from '../../shared/api';
import { getDailySnapshot, getUtcDate, submitDailyAttempt } from '../services/dailyChallenge';

type ErrorResponse = { message: string };

export const api = new Hono();

api.get('/daily/status', async (c) => {
  const date = getUtcDate();
  const userId = context.userId;
  try {
    const [username, snapshot] = await Promise.all([
      userId ? reddit.getCurrentUsername() : Promise.resolve(undefined),
      getDailySnapshot(date, userId),
    ]);
    return c.json<DailyStatusResponse>({
      loggedIn: Boolean(userId),
      username: userId ? username ?? null : null,
      date,
      hasSubmitted: snapshot.score !== null,
      score: snapshot.score,
      rank: snapshot.rank,
      leaderboard: snapshot.leaderboard,
    });
  } catch (error) {
    console.error('Daily status unavailable', error);
    return c.json<ErrorResponse>({ message: 'La clasificación no está disponible ahora.' }, 503);
  }
});

api.post('/daily/submit', async (c) => {
  const userId = context.userId;
  if (!userId) {
    return c.json<SubmitDailyResultResponse>(emptySubmission('Inicia sesión para participar en la clasificación.'), 401);
  }

  const body = await readRequest(c);
  if (!body) return c.json<ErrorResponse>({ message: 'El resultado enviado no es válido.' }, 400);

  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json<SubmitDailyResultResponse>(emptySubmission('Inicia sesión para participar en la clasificación.'), 401);
    const outcome = await submitDailyAttempt({
      date: getUtcDate(),
      userId,
      username,
      score: body.goals,
      results: body.results,
    });
    return c.json<SubmitDailyResultResponse>({
      accepted: outcome.accepted,
      alreadySubmitted: outcome.alreadySubmitted,
      score: outcome.score,
      rank: outcome.rank,
      leaderboard: outcome.leaderboard,
      message: outcome.accepted ? 'Resultado registrado.' : 'Tu resultado diario ya fue registrado.',
    });
  } catch (error) {
    console.error('Daily submission failed', error);
    return c.json<ErrorResponse>({ message: 'No se pudo guardar el resultado. Inténtalo más tarde.' }, 503);
  }
});

const readRequest = async (c: Context): Promise<SubmitDailyResultRequest | undefined> => {
  try {
    const body: unknown = await c.req.json();
    return isSubmitRequest(body) ? body : undefined;
  } catch {
    return undefined;
  }
};

const isSubmitRequest = (value: unknown): value is SubmitDailyResultRequest => {
  if (!isRecord(value) || value.shots !== 5 || !Array.isArray(value.results) || value.results.length !== 5 || !value.results.every(isShotResult)) return false;
  const goals = value.goals;
  return typeof goals === 'number' && Number.isInteger(goals) && goals >= 0 && goals <= 5 && goals === value.results.filter((result) => result === 'goal').length;
};

const emptySubmission = (message: string): SubmitDailyResultResponse => ({
  accepted: false,
  alreadySubmitted: false,
  score: null,
  rank: null,
  leaderboard: [],
  message,
});

const isShotResult = (value: unknown): value is ShotResult => value === 'goal' || value === 'saved';
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
