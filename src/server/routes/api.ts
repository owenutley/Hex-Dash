import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import type {
  InitResponse,
  LeaderboardEntry,
  LeaderboardResponse,
  SubmitScoreRequest,
  SubmitScoreResponse,
} from '../../shared/api.ts';

type ErrorResponse = {
  status: 'error';
  message: string;
};

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'guest';
    const [campaignStarsRaw, endlessStreakRaw] = await Promise.all([
      redis.zScore('lb:campaign', username).catch(() => undefined),
      redis.zScore('lb:endless', username).catch(() => undefined),
    ]);

    return c.json<InitResponse>({
      type: 'init',
      postId,
      username,
      campaignStars: campaignStarsRaw ? Math.round(campaignStarsRaw) : 0,
      endlessStreak: endlessStreakRaw ? Math.round(endlessStreakRaw) : 0,
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Init failed',
      },
      400
    );
  }
});

api.get('/leaderboard', async (c) => {
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'guest';

    const [endlessRaw, campaignRaw] = await Promise.all([
      redis
        .zRange('lb:endless', 0, 9, { reverse: true, by: 'rank' })
        .catch(() => []),
      redis
        .zRange('lb:campaign', 0, 9, { reverse: true, by: 'rank' })
        .catch(() => []),
    ]);

    const endless: LeaderboardEntry[] = (endlessRaw || []).map(
      (entry, idx) => ({
        rank: idx + 1,
        username: entry.member,
        score: Math.round(entry.score),
      })
    );

    const campaign: LeaderboardEntry[] = (campaignRaw || []).map(
      (entry, idx) => ({
        rank: idx + 1,
        username: entry.member,
        score: Math.round(entry.score),
      })
    );

    return c.json<LeaderboardResponse>({
      endless,
      campaign,
      userRank: {
        endlessRank:
          endless.findIndex((e) => e.username === username) + 1 || 0,
        campaignRank:
          campaign.findIndex((e) => e.username === username) + 1 || 0,
      },
    });
  } catch (error) {
    console.error('API Leaderboard Error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Leaderboard failed',
      },
      500
    );
  }
});

api.post('/submit-score', async (c) => {
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'guest';
    const body = (await c.req.json()) as SubmitScoreRequest;

    if (!body || typeof body.score !== 'number' || !body.mode) {
      return c.json<ErrorResponse>(
        { status: 'error', message: 'Invalid payload' },
        400
      );
    }

    const key = body.mode === 'endless' ? 'lb:endless' : 'lb:campaign';
    const currentScore = (await redis.zScore(key, username).catch(() => 0)) ?? 0;

    let finalScore = body.score;
    if (body.score > currentScore) {
      await redis.zAdd(key, { member: username, score: body.score });
      finalScore = body.score;
    } else {
      finalScore = currentScore;
    }

    return c.json<SubmitScoreResponse>({
      success: true,
      mode: body.mode,
      score: finalScore,
      rank: 1,
    });
  } catch (error) {
    console.error('API Submit Score Error:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Score submit failed',
      },
      500
    );
  }
});
