import type { HexBlock, HexPuzzle, HexTarget } from './hexTypes.ts';
import {
  createHexCoord,
  getAllHexesInRadius,
  HEX_DIRECTIONS,
  hexKey,
} from './hex.ts';
import { calculateHexSlide } from './hexEngine.ts';
import { solveHexPuzzle } from './hexSolver.ts';

const PALETTE = [
  '#3b82f6', // Blue
  '#ef4444', // Red
  '#10b981', // Green
  '#f59e0b', // Amber
  '#a855f7', // Purple
  '#06b6d4', // Cyan
  '#ec4899', // Pink
];

export type EndlessGeneratorOptions = {
  readonly radius?: number;
  readonly puzzleIndex?: number;
  readonly minMoves?: number;
};

/**
 * Generates a guaranteed solvable procedural Hex Down puzzle on a hex grid.
 * By default uses radius 4 (large board size with 9 hexes across).
 */
export const generateEndlessHexPuzzle = (
  options: EndlessGeneratorOptions = {}
): HexPuzzle => {
  const radius = options.radius ?? 4; // 9-hexes-across board
  const puzzleIndex = options.puzzleIndex ?? 1;
  const targetMinMoves = options.minMoves ?? Math.min(2 + Math.floor(puzzleIndex / 3), 7);

  const allHexes = getAllHexesInRadius(radius);
  const numBlocks = puzzleIndex <= 2 ? 2 : puzzleIndex <= 6 ? 3 : 3 + (puzzleIndex % 2);

  for (let attempt = 0; attempt < 100; attempt++) {
    // Generate 4 to 7 obstacle walls on the large grid
    const numWalls = Math.min(Math.floor(Math.random() * 4) + 4, 8);
    const shuffledHexes = [...allHexes].sort(() => Math.random() - 0.5);
    const wallCoords = shuffledHexes.slice(0, numWalls);
    const wallKeys = new Set(wallCoords.map(hexKey));

    const freeHexes = allHexes.filter((h) => !wallKeys.has(hexKey(h)));
    if (freeHexes.length < numBlocks * 2) continue;

    const shuffledFree = [...freeHexes].sort(() => Math.random() - 0.5);
    const startCoords = shuffledFree.slice(0, numBlocks);

    const colors = [...PALETTE].sort(() => Math.random() - 0.5).slice(0, numBlocks);

    let currentBlocks: HexBlock[] = startCoords.map((coord, i) => ({
      id: `b${i + 1}`,
      color: colors[i] ?? '#3b82f6',
      coord,
    }));

    let movesMade = 0;
    const scrambleCount = Math.floor(Math.random() * 8) + 6;

    for (let m = 0; m < scrambleCount; m++) {
      const bIdx = Math.floor(Math.random() * numBlocks);
      const block = currentBlocks[bIdx];
      if (!block) continue;

      const dir = HEX_DIRECTIONS[Math.floor(Math.random() * HEX_DIRECTIONS.length)];
      if (!dir) continue;

      const otherBlocks = currentBlocks.filter((_, idx) => idx !== bIdx);

      const slide = calculateHexSlide(
        block.id,
        block.coord,
        dir,
        radius,
        wallKeys,
        otherBlocks
      );

      if (slide.moved) {
        currentBlocks = currentBlocks.map((b, idx) =>
          idx === bIdx ? { ...b, coord: slide.finalCoord } : b
        );
        movesMade++;
      }
    }

    if (movesMade < 2) continue;

    // Ensure at least one block moved from its start position
    const anyMoved = currentBlocks.some(
      (b, i) => hexKey(b.coord) !== hexKey(startCoords[i] ?? b.coord)
    );
    if (!anyMoved) continue;

    const initialBlocks: HexBlock[] = startCoords.map((coord, i) => ({
      id: `b${i + 1}`,
      color: colors[i] ?? '#3b82f6',
      coord,
    }));

    const targets: HexTarget[] = currentBlocks.map((b, i) => ({
      id: `t${i + 1}`,
      color: b.color,
      coord: b.coord,
    }));

    const candidate: HexPuzzle = {
      id: `endless-${puzzleIndex}-${Date.now()}-${attempt}`,
      name: `Endless #${puzzleIndex}`,
      difficulty: puzzleIndex < 4 ? 'easy' : puzzleIndex < 8 ? 'medium' : 'hard',
      radius,
      walls: wallCoords,
      blocks: initialBlocks,
      targets,
    };

    const solution = solveHexPuzzle(candidate, 16, 20000);
    if (solution.solved && solution.minMoves >= Math.min(2, targetMinMoves)) {
      return {
        ...candidate,
        par: solution.minMoves,
      };
    }
  }

  // Fallback guaranteed radius 4 (9 blocks across) puzzle if random attempts timed out
  return {
    id: `endless-${puzzleIndex}-fallback`,
    name: `Endless #${puzzleIndex}`,
    difficulty: 'medium',
    radius: 4,
    walls: [
      createHexCoord(0, 0),
      createHexCoord(2, -2),
      createHexCoord(-2, 2),
      createHexCoord(1, 2),
      createHexCoord(-1, -2),
      createHexCoord(3, 0),
      createHexCoord(-3, 0),
    ],
    blocks: [
      { id: 'b1', color: '#3b82f6', coord: createHexCoord(-1, 0) },
      { id: 'b2', color: '#10b981', coord: createHexCoord(0, 2) },
    ],
    targets: [
      { id: 't1', color: '#3b82f6', coord: createHexCoord(-3, 3) },
      { id: 't2', color: '#10b981', coord: createHexCoord(0, 4) },
    ],
    par: 4,
  };
};
