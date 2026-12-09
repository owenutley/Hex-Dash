import type { HexPuzzle } from './hexTypes.ts';
import { createHexCoord } from './hex.ts';

export const HEX_LEVELS: readonly HexPuzzle[] = [
  // --- Stage 1 (radius 2) ---
  {
    id: 'hex-lvl-1',
    name: 'First Slide',
    difficulty: 'tutorial',
    radius: 2,
    walls: [],
    blocks: [
      { id: 'b1', color: '#3b82f6', coord: createHexCoord(0, 0) },
    ],
    targets: [
      { id: 't1', color: '#3b82f6', coord: createHexCoord(2, 0) },
    ],
    par: 1,
  },
  // --- Stage 2 (radius 2) ---
  {
    id: 'hex-lvl-2',
    name: 'Block Deflection',
    difficulty: 'easy',
    radius: 2,
    walls: [
      createHexCoord(1, 1),
      createHexCoord(-1, -1),
    ],
    blocks: [
      { id: 'b1', color: '#3b82f6', coord: createHexCoord(-2, 1) },
      { id: 'b2', color: '#ef4444', coord: createHexCoord(0, -1) },
    ],
    targets: [
      { id: 't1', color: '#3b82f6', coord: createHexCoord(0, 2) },
      { id: 't2', color: '#ef4444', coord: createHexCoord(2, -2) },
    ],
    par: 3,
  },
  // --- Stage 3 (radius 2) ---
  {
    id: 'hex-lvl-3',
    name: 'Hexagonal Ricochet',
    difficulty: 'medium',
    radius: 2,
    walls: [
      createHexCoord(0, 0),
      createHexCoord(1, -1),
    ],
    blocks: [
      { id: 'b1', color: '#10b981', coord: createHexCoord(-2, 0) },
      { id: 'b2', color: '#f59e0b', coord: createHexCoord(0, 2) },
    ],
    targets: [
      { id: 't1', color: '#10b981', coord: createHexCoord(0, -1) },
      { id: 't2', color: '#f59e0b', coord: createHexCoord(-1, 1) },
    ],
    par: 4,
  },
  // --- Stage 4 (radius 3) ---
  {
    id: 'hex-lvl-4',
    name: 'Triple Prism',
    difficulty: 'hard',
    radius: 3,
    walls: [
      createHexCoord(1, -2),
      createHexCoord(-1, 2),
      createHexCoord(0, 0),
    ],
    blocks: [
      { id: 'b1', color: '#3b82f6', coord: createHexCoord(-3, 0) },
      { id: 'b2', color: '#ef4444', coord: createHexCoord(0, -3) },
      { id: 'b3', color: '#a855f7', coord: createHexCoord(3, -3) },
    ],
    targets: [
      { id: 't1', color: '#3b82f6', coord: createHexCoord(0, 3) },
      { id: 't2', color: '#ef4444', coord: createHexCoord(3, 0) },
      { id: 't3', color: '#a855f7', coord: createHexCoord(-3, 3) },
    ],
    par: 6,
  },
  // --- Stage 5 (radius 3) ---
  {
    id: 'hex-lvl-5',
    name: 'Hex Symmetry',
    difficulty: 'medium',
    radius: 3,
    walls: [
      createHexCoord(1, -1),
      createHexCoord(-1, 1),
      createHexCoord(0, 0),
      createHexCoord(2, 0),
      createHexCoord(-2, 0),
    ],
    blocks: [
      { id: 'b1', color: '#10b981', coord: createHexCoord(-3, 1) },
      { id: 'b2', color: '#f59e0b', coord: createHexCoord(3, -1) },
    ],
    targets: [
      { id: 't1', color: '#10b981', coord: createHexCoord(1, 0) },
      { id: 't2', color: '#f59e0b', coord: createHexCoord(-1, 0) },
    ],
    par: 7,
  },
  // --- Stage 6 (radius 3) ---
  {
    id: 'hex-lvl-6',
    name: 'Quantum Crossroads',
    difficulty: 'hard',
    radius: 3,
    walls: [
      createHexCoord(1, 0),
      createHexCoord(-1, 0),
      createHexCoord(0, 2),
      createHexCoord(0, -2),
    ],
    blocks: [
      { id: 'b1', color: '#ec4899', coord: createHexCoord(-3, 3) },
      { id: 'b2', color: '#3b82f6', coord: createHexCoord(3, -3) },
      { id: 'b3', color: '#f59e0b', coord: createHexCoord(3, 0) },
    ],
    targets: [
      { id: 't1', color: '#ec4899', coord: createHexCoord(-1, -1) },
      { id: 't2', color: '#3b82f6', coord: createHexCoord(1, 1) },
      { id: 't3', color: '#f59e0b', coord: createHexCoord(-2, 1) },
    ],
    par: 8,
  },
  // --- Stage 7 (radius 4) ---
  {
    id: 'hex-lvl-7',
    name: 'Outer Perimeter',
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
  },
  // --- Stage 8 (radius 4) ---
  {
    id: 'hex-lvl-8',
    name: 'Prismatic Expanse',
    difficulty: 'hard',
    radius: 4,
    walls: [
      createHexCoord(0, 0),
      createHexCoord(2, -1),
      createHexCoord(-2, 1),
      createHexCoord(1, -2),
      createHexCoord(-1, 2),
      createHexCoord(0, 3),
      createHexCoord(0, -3),
    ],
    blocks: [
      { id: 'b1', color: '#a855f7', coord: createHexCoord(1, -1) },
      { id: 'b2', color: '#ef4444', coord: createHexCoord(-3, 2) },
      { id: 'b3', color: '#06b6d4', coord: createHexCoord(0, 1) },
    ],
    targets: [
      { id: 't1', color: '#a855f7', coord: createHexCoord(4, 0) },
      { id: 't2', color: '#ef4444', coord: createHexCoord(0, -4) },
      { id: 't3', color: '#06b6d4', coord: createHexCoord(1, -1) },
    ],
    par: 6,
  },
  // --- Stage 9 (radius 4) ---
  {
    id: 'hex-lvl-9',
    name: 'Starlight Matrix',
    difficulty: 'hard',
    radius: 4,
    walls: [
      createHexCoord(1, 1),
      createHexCoord(-1, -1),
      createHexCoord(2, -3),
      createHexCoord(-2, 3),
      createHexCoord(0, 0),
    ],
    blocks: [
      { id: 'b1', color: '#06b6d4', coord: createHexCoord(-4, 0) },
      { id: 'b2', color: '#f59e0b', coord: createHexCoord(4, -4) },
      { id: 'b3', color: '#ec4899', coord: createHexCoord(0, 4) },
    ],
    targets: [
      { id: 't1', color: '#06b6d4', coord: createHexCoord(1, -2) },
      { id: 't2', color: '#f59e0b', coord: createHexCoord(-1, 2) },
      { id: 't3', color: '#ec4899', coord: createHexCoord(2, 0) },
    ],
    par: 7,
  },
  // --- Stage 10 (radius 4) ---
  {
    id: 'hex-lvl-10',
    name: 'Hex Core Overdrive',
    difficulty: 'hard',
    radius: 4,
    walls: [
      createHexCoord(0, 0),
      createHexCoord(2, 0),
      createHexCoord(-2, 0),
      createHexCoord(1, -2),
      createHexCoord(-1, 2),
      createHexCoord(0, 2),
      createHexCoord(0, -2),
    ],
    blocks: [
      { id: 'b1', color: '#3b82f6', coord: createHexCoord(0, 3) },
      { id: 'b2', color: '#ef4444', coord: createHexCoord(2, -1) },
      { id: 'b3', color: '#10b981', coord: createHexCoord(1, -3) },
      { id: 'b4', color: '#a855f7', coord: createHexCoord(-3, 4) },
    ],
    targets: [
      { id: 't1', color: '#3b82f6', coord: createHexCoord(0, -1) },
      { id: 't2', color: '#ef4444', coord: createHexCoord(2, -3) },
      { id: 't3', color: '#10b981', coord: createHexCoord(1, -3) },
      { id: 't4', color: '#a855f7', coord: createHexCoord(0, 3) },
    ],
    par: 6,
  },
];
