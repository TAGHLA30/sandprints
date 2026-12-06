import { Hono } from 'hono';
import { getDayNumber } from '../../shared/api';
import { claimDailyPost } from '../core/game';
import { createPost } from '../core/post';

export const scheduler = new Hono();

/** Runs at 00:00 UTC (see devvit.json). Creates "Sandprints #N" once per day. */
scheduler.post('/daily-post', async (c) => {
  const day = getDayNumber();
  try {
    if (!(await claimDailyPost(day))) {
      return c.json({ status: 'skipped', day }, 200);
    }
    const post = await createPost(day);
    return c.json({ status: 'success', day, postId: post.id }, 200);
  } catch (error) {
    console.error(`Error creating daily post #${day}: ${error}`);
    return c.json({ status: 'error', day }, 500);
  }
});
