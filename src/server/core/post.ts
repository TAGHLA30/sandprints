import { reddit } from '@devvit/web/server';
import { formatDay } from '../../shared/puzzle';
import { rememberPostDay } from './game';

/** Creates the post for one game day, titled "Sandprints · Day #N (Mon DD)". */
export const createPost = async (day: number) => {
  const post = await reddit.submitCustomPost({
    title: `Sandprints · Day #${day} (${formatDay(day)})`,
  });
  await rememberPostDay(post.id, day);
  return post;
};
