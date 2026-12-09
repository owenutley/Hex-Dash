import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateEndlessHexPuzzle } from './hexGenerator.ts';
import { solveHexPuzzle } from './hexSolver.ts';
import { hexDistance } from './hex.ts';

describe('Hex Endless Puzzle Generator Tests', () => {
  it('should generate solvable puzzles with radius 4 (9 hexes across)', () => {
    for (let i = 1; i <= 3; i++) {
      const puzzle = generateEndlessHexPuzzle({ puzzleIndex: i, radius: 4 });
      assert.equal(puzzle.radius, 4, 'Should be 9-across grid (radius 4)');
      assert.ok(puzzle.blocks.length >= 1, 'Should have at least 1 block');
      assert.equal(
        puzzle.blocks.length,
        puzzle.targets.length,
        'Should have matching target count'
      );

      // Verify all coordinates are within radius 4 (9 hexes across)
      const center = { q: 0, r: 0, s: 0 };
      for (const b of puzzle.blocks) {
        assert.ok(
          hexDistance(b.coord, center) <= 4,
          'Block coord should be in radius 4 grid'
        );
      }
      for (const t of puzzle.targets) {
        assert.ok(
          hexDistance(t.coord, center) <= 4,
          'Target coord should be in radius 4 grid'
        );
      }

      // Solve puzzle
      const solution = solveHexPuzzle(puzzle, 15, 20000);
      assert.equal(
        solution.solved,
        true,
        `Endless puzzle #${i} should be solvable`
      );
      assert.ok(
        solution.minMoves > 0,
        `Endless puzzle #${i} should require at least 1 move`
      );
    }
  });
});
