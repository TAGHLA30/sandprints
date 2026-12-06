import { GRID, colOf, rowOf } from '../shared/puzzle';

/** The visible window onto the map: which tiles fit on screen, and how big they are. */
export type BoardView = {
  cols: number;
  rows: number;
  /** Pixel size of one square tile. */
  px: number;
};

const MIN_TILES = 5;
const MAX_TILES = 11;
const TARGET_TILES_ACROSS = 7;

const odd = (n: number): number => {
  const k = Math.max(MIN_TILES, Math.min(MAX_TILES, Math.floor(n)));
  return k % 2 === 0 ? k - 1 : k;
};

/**
 * Pick how many tiles to show for the space we have. Tiles stay square and big enough to
 * tap; the window always has an odd size so the caravan can sit in the middle.
 */
export const fitView = (width: number, height: number): BoardView | null => {
  if (width <= 0 || height <= 0) return null;
  const tile = Math.max(40, Math.min(72, width / TARGET_TILES_ACROSS));
  const cols = Math.min(GRID, odd(width / tile));
  const rows = Math.min(GRID, odd(height / tile));
  return { cols, rows, px: Math.min(width / cols, height / rows) };
};

/** Top-left tile of the window. It follows the caravan but never leaves the map. */
export type Camera = { x: number; y: number };

export const cameraFor = (pos: number, view: BoardView): Camera => ({
  x: Math.max(
    0,
    Math.min(GRID - view.cols, colOf(pos) - Math.floor(view.cols / 2))
  ),
  y: Math.max(
    0,
    Math.min(GRID - view.rows, rowOf(pos) - Math.floor(view.rows / 2))
  ),
});

/** Where a tile's centre is on screen, as percentages of the board. */
export const screenPercent = (
  tile: number,
  cam: Camera,
  view: BoardView
): { x: number; y: number } => ({
  x: ((colOf(tile) - cam.x + 0.5) / view.cols) * 100,
  y: ((rowOf(tile) - cam.y + 0.5) / view.rows) * 100,
});
