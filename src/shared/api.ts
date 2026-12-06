import { DAY_ONE_UTC } from './puzzle';
import type {
  Choice,
  ChoiceEvent,
  Compass8,
  EncounterStats,
  Dir,
  EncounterKind,
  Hint,
  MoveEvent,
  Pending,
  RunStatus,
  SignKind,
  StepKind,
  Terrain,
} from './puzzle';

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
  /** An encounter waiting for a choice: the choice card is shown. */
  pending: Pending | null;
  /** Tiles whose footprints a sandstorm erased (no hoof marks drawn there). */
  erased: number[];
  /** The direction the nomad's tea pointed to, if you drank it. */
  nomad: Compass8 | null;
};

/** An encounter the player may know about. Thieves and storms stay hidden until met. */
export type EncounterView = {
  tile: number;
  kind: EncounterKind;
  /** Already met. A mirage that is not done still glows like an oasis. */
  done: boolean;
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
  /** Died this many steps from the oasis (1 or 2): "So close!". Otherwise null. */
  closeCall: number | null;
};

/** A traveler's sign the player can see on the map. */
export type SignView = {
  tile: number;
  kind: SignKind;
  /** How many travelers left this same sign here. */
  count: number;
  /** For "Oasis this way": which way the oasis lies from this sign. */
  dir: Compass8 | null;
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
  /** Tents and ruins next to you, mirages (they glow from afar), and encounters already met. */
  encounters: EncounterView[];
  /** With the Chinguetti manuscript: the exact direction to the oasis, for a few steps. */
  manuscript: { bearing: number; stepsLeft: number } | null;
  /** What earlier players chose at encounters today (for the choice cards). */
  encounterStats: EncounterStats;
  /** Travelers' signs near you or on tiles you have seen. */
  signs: SignView[];
  /** After the journey: the signs you could leave (empty once you have left one). */
  signChoices: SignKind[];
  /** The sign you left, if any. */
  mySign: SignKind | null;
  /** All wells are visible from afar. Dry % comes from earlier players. */
  wells: WellStat[];
  /** The subreddit this post lives in (for the community card). */
  subreddit: string;
  community: Community;
  /** Present once the run is over. */
  result: ResultView | null;
  commented: boolean;
};

export type MoveRequest = { dir: Dir };

export type MoveResponse = {
  type: 'move';
  event: MoveEvent;
  game: GameResponse;
};

export type ChooseRequest = { choice: Choice };

export type ChooseResponse = {
  type: 'choose';
  event: ChoiceEvent;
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

export type SignRequest = { sign: SignKind };

export type SignResponse = {
  type: 'sign';
  game: GameResponse;
};
