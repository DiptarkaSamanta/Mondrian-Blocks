/**
 * Mondrian Blocks Real-time Bitmask Backtracking Solver
 * Solves 8x8 packing puzzles in pure JavaScript in milliseconds.
 */

(function(window) {
  // 8 Colored Pieces specifications
  const COLORED_SPECS = [
    { id: 'blue_3x3', orientations: [[3, 3]], color: '#1E51D4', title: 'Cobalt Blue 3x3' },
    { id: 'red_3x4', orientations: [[3, 4], [4, 3]], color: '#E52521', title: 'Mondrian Red 3x4' },
    { id: 'yellow_2x5', orientations: [[2, 5], [5, 2]], color: '#F5C400', title: 'Cadmium Yellow 2x5' },
    { id: 'yellow_2x4', orientations: [[2, 4], [4, 2]], color: '#FFD600', title: 'Lemon Yellow 2x4' },
    { id: 'white_1x5', orientations: [[1, 5], [5, 1]], color: '#F0F2F5', title: 'Porcelain White 1x5' },
    { id: 'yellow_2x3', orientations: [[2, 3], [3, 2]], color: '#EAA800', title: 'Ochre Yellow 2x3' },
    { id: 'white_1x4', orientations: [[1, 4], [4, 1]], color: '#FFFFFF', title: 'Pure White 1x4' },
    { id: 'blue_2x2', orientations: [[2, 2]], color: '#0D47A1', title: 'Ultramarine 2x2' }
  ];

  // Precompute top-left cell placements for BigInt bitmask operations
  const placementsByCell = Array.from({ length: 64 }, () => []);
  const FULL_BOARD = (1n << 64n) - 1n;
  const ALL_COLORED_MASK = 0xFF; // 8 pieces -> 8 bits

  COLORED_SPECS.forEach((spec, pIdx) => {
    spec.orientations.forEach(([h, w]) => {
      for (let r = 0; r <= 8 - h; r++) {
        for (let c = 0; c <= 8 - w; c++) {
          let mask = 0n;
          for (let dr = 0; dr < h; dr++) {
            for (let dc = 0; dc < w; dc++) {
              mask |= 1n << BigInt((r + dr) * 8 + (c + dc));
            }
          }
          const topLeft = r * 8 + c;
          placementsByCell[topLeft].push({
            pIdx,
            mask,
            r,
            c,
            w,
            h,
            id: spec.id,
            color: spec.color,
            title: spec.title
          });
        }
      }
    });
  });

  // Bit counting / lowest unset bit helper for BigInt
  function findLowestUnsetBit(board) {
    const empty = board ^ FULL_BOARD;
    const lsb = empty & -empty;
    // Find bit index
    let count = 0;
    let n = lsb;
    if ((n & 0xFFFFFFFF00000000n) !== 0n) { count += 32; n >>= 32n; }
    if ((n & 0xFFFF0000n) !== 0n) { count += 16; n >>= 16n; }
    if ((n & 0xFF00n) !== 0n) { count += 8; n >>= 8n; }
    if ((n & 0xF0n) !== 0n) { count += 4; n >>= 4n; }
    if ((n & 0xCn) !== 0n) { count += 2; n >>= 2n; }
    if ((n & 0x2n) !== 0n) { count += 1; }
    return count;
  }

  const MondrianSolver = {
    /**
     * Solve the board given starter black blocks and already placed colored pieces
     * @param {Array} starters - Array of starter block objects { r, c, w, h }
     * @param {Array} placedPieces - Array of currently placed colored pieces { id, r, c, w, h }
     * @returns {Array|null} Array of complete placements or null if no solution
     */
    solve(starters = [], placedPieces = []) {
      let board = 0n;
      let usedMask = 0;

      // Mark starter pieces on board
      starters.forEach(s => {
        for (let dr = 0; dr < s.h; dr++) {
          for (let dc = 0; dc < s.w; dc++) {
            board |= 1n << BigInt((s.r + dr) * 8 + (s.c + dc));
          }
        }
      });

      // Mark already placed pieces
      placedPieces.forEach(p => {
        const pIdx = COLORED_SPECS.findIndex(spec => spec.id === p.id);
        if (pIdx !== -1) {
          usedMask |= (1 << pIdx);
          for (let dr = 0; dr < p.h; dr++) {
            for (let dc = 0; dc < p.w; dc++) {
              board |= 1n << BigInt((p.r + dr) * 8 + (p.c + dc));
            }
          }
        }
      });

      let solution = null;

      function search(b, used, curPath) {
        if (used === ALL_COLORED_MASK) {
          solution = [...placedPieces, ...curPath];
          return true;
        }

        const cell = findLowestUnsetBit(b);
        const options = placementsByCell[cell];
        if (!options) return false;

        for (let i = 0; i < options.length; i++) {
          const opt = options[i];
          if (!(used & (1 << opt.pIdx)) && !(b & opt.mask)) {
            curPath.push({
              id: opt.id,
              r: opt.r,
              c: opt.c,
              w: opt.w,
              h: opt.h,
              color: opt.color,
              title: opt.title
            });

            if (search(b | opt.mask, used | (1 << opt.pIdx), curPath)) {
              return true;
            }

            curPath.pop();
          }
        }
        return false;
      }

      search(board, usedMask, []);
      return solution;
    },

    /**
     * Validates whether a piece fits at (r, c) on an 8x8 grid with grid state
     */
    canPlace(grid, r, c, w, h) {
      if (r < 0 || c < 0 || r + h > 8 || c + w > 8) {
        return false;
      }
      for (let dr = 0; dr < h; dr++) {
        for (let dc = 0; dc < w; dc++) {
          if (grid[r + dr][c + dc] !== null) {
            return false;
          }
        }
      }
      return true;
    },

    /**
     * Checks if the 8x8 board is completely filled
     */
    isComplete(grid) {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (grid[r][c] === null) {
            return false;
          }
        }
      }
      return true;
    }
  };

  window.MondrianSolver = MondrianSolver;
})(window);

