import { reddit } from '@devvit/web/server';
import { rememberPostDay } from './game';

/** Creates the post for one game day, titled "Sandprints #N". */
export const createPost = async (day: number) => {
  const post = await reddit.submitCustomPost({ title: `Sandprints #${day}` });
  await rememberPostDay(post.id, day);
  return post;
};
