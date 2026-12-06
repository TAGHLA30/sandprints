import { DAY_ONE_UTC } from './puzzle';
import type { Dir, Hint, RunStatus, StepKind, Terrain } from './puzzle';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** 1-based day number for the given instant (UTC day boundaries). */
export const getDayNumber = (now: number = Date.now()): number =>
  Math.max(1, Math.floor((now - DAY_ONE_UTC) / MS_PER_DAY) + 1);

export type ErrorResponse = {
  status: 'error';
  message: string;
};

export type SplashResponse = {
  type: 'splash';
  day: number;
  /** Players who reached the oasis today. */
  crossedToday: number;
};

/** What the player has done today. Tiles outside the fog are never sent. */
export type RunView = {
  pos: number;
  water: number;
  /** Most water the caravan can carry now (depends on living camels). */
  maxWater: number;
  camels: number;
  steps: number;
  status: RunStatus;
  /** Tiles entered, starting at the camp. */
  path: number[];
  /** Wells this player found dry. */
  dryWells: number[];
};

export type WellStat = {
  tile: number;
  /** Players who stepped on this well today. */
  visits: number;
  /** 0..100, or null when nobody has been there yet. */
  dryPct: number | null;
};

export type Community = {
  /** Players who finished (won or died) today. */
  finished: number;
  crossed: number;
  died: number;
};

export type ResultView = {
  /** Shareable one-liner, e.g. "🐪 Sandprints #12 · 💧5 left · 14 steps". */
  line: string;
  /** Wells in visit order ("B-D") or "direct". */
  route: string;
  /** Share of finished players (including you) who took the same route, 0..100. */
  routePct: number;
  /** One entry per step, for the coloured path squares. */
  steps: StepKind[];
  /** The comment text (spoilered path), also used by the Copy button. */
  share: string;
};

export type GameResponse = {
  type: 'game';
  day: number;
  username: string;
  /** Only moderators get a Reset button. */
  isMod: boolean;
  /** TILE_COUNT entries. null = hidden by fog. */
  tiles: (Terrain | null)[];
  run: RunView;
  /** How close the oasis feels. The guide says it after each step. */
  hint: Hint;
  /** TILE_COUNT entries: players who walked each tile today. Shown through the fog. */
  footprints: number[];
  /** TILE_COUNT entries: caravans lost on each tile today. */
  deaths: number[];
  /** All wells are visible from afar. Dry % comes from earlier players. */
  wells: WellStat[];
  /** The subreddit this post lives in (for the join prompt). */
  subreddit: string;
  community: Community;
  /** Present once the run is over. */
  result: ResultView | null;
  commented: boolean;
};

export type MoveRequest = { dir: Dir };

export type MoveResponse = {
  type: 'move';
  event: 'step' | 'well-water' | 'well-dry' | 'well-empty' | 'won' | 'died';
  game: GameResponse;
};

export type ResetResponse = {
  type: 'reset';
  game: GameResponse;
};

export type CommentResponse = {
  type: 'comment';
  commented: true;
};

export type JoinResponse = {
  type: 'join';
  joined: true;
};
