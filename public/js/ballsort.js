/**
 * ballsort.js - Sortir Bola game logic
 * Board dibangkitkan dari keadaan selesai dengan gerakan mundur (terjamin solvable).
 * Hint pakai jalur solusi yang tersimpan; di luar jalur pakai A* terbatas.
 */

'use strict';

const BS_TUBE_CAPACITY = 4;

// ─── Jumlah warna per level ───────────────────────────────────────────────────
function bs_colorCount(level) {
  if (level <= 5)   return 3;
  if (level <= 15)  return 4;
  if (level <= 30)  return 5;
  if (level <= 50)  return 6;
  if (level <= 75)  return 7;
  if (level <= 100) return 8;
  return 9 + ((level - 101) % 4);
}

// ─── PRNG deterministik (mulberry32) ─────────────────────────────────────────
function bs_prng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Board helpers ────────────────────────────────────────────────────────────
function bs_isTubeDone(tube) {
  return tube.length === BS_TUBE_CAPACITY && tube.every(b => b === tube[0]);
}
function bs_isWon(board) {
  return board.every(tube => tube.length === 0 || bs_isTubeDone(tube));
}
function bs_serialize(board) {
  return board.map(t => t.join(',')).join('|');
}

function bs_moveCount(board, from, to) {
  const src = board[from];
  const dst = board[to];
  const topColor = src[src.length - 1];
  let stackCount = 1;
  for (let i = src.length - 2; i >= 0; i--) {
    if (src[i] === topColor) stackCount++;
    else break;
  }
  return Math.min(stackCount, BS_TUBE_CAPACITY - dst.length);
}

function bs_applyMove(board, from, to) {
  const next = board.map(t => [...t]);
  const count = bs_moveCount(next, from, to);
  const balls = next[from].splice(next[from].length - count, count);
  next[to].push(...balls);
  return next;
}

function bs_canMovePlayer(board, from, to) {
  const src = board[from];
  const dst = board[to];
  if (src.length === 0) return false;
  if (dst.length >= BS_TUBE_CAPACITY) return false;
  const topColor = src[src.length - 1];
  if (dst.length === 0) return true;
  return dst[dst.length - 1] === topColor;
}

/** Gerakan legal untuk solver (lebih ketat: hindari gerakan sia-sia) */
function bs_getLegalMoves(board) {
  const moves = [];
  const n = board.length;
  for (let from = 0; from < n; from++) {
    if (board[from].length === 0 || bs_isTubeDone(board[from])) continue;
    const topColor = board[from][board[from].length - 1];
    let stackCount = 1;
    for (let i = board[from].length - 2; i >= 0; i--) {
      if (board[from][i] === topColor) stackCount++; else break;
    }
    for (let to = 0; to < n; to++) {
      if (from === to) continue;
      if (board[to].length >= BS_TUBE_CAPACITY) continue;
      if (board[to].length === 0) {
        // Jangan pindah ke kosong kalau src semua satu warna
        if (stackCount === board[from].length) continue;
        moves.push({ from, to });
      } else if (board[to][board[to].length - 1] === topColor) {
        moves.push({ from, to });
      }
    }
  }
  return moves;
}

// ─── Heuristik A* ─────────────────────────────────────────────────────────────
/** Hitung biaya estimasi (makin besar = makin jauh dari selesai) */
function bs_heuristic(board) {
  let h = 0;
  const maxCount = {};
  for (const tube of board) {
    const counts = {};
    for (const b of tube) counts[b] = (counts[b] || 0) + 1;
    for (const k in counts) maxCount[k] = Math.max(maxCount[k] || 0, counts[k]);
    for (let i = 1; i < tube.length; i++) if (tube[i] !== tube[i - 1]) h += 2;
  }
  for (const k in maxCount) h += (BS_TUBE_CAPACITY - maxCount[k]) * 3;
  return h;
}

// ─── Pembangkitan board: mulai dari selesai, lakukan gerakan mundur ───────────
/**
 * Gerakan mundur: pindahkan satu bola dari atas tabung A ke tabung B.
 * Syarat dst: kosong, atau warna teratas BERBEDA dari bola yang dipindah.
 * Ini kebalikan dari gerakan maju yang valid.
 */
function bs_buildBoard(colors, seed) {
  const rng = bs_prng(seed);
  const balls = [];
  for (let c = 0; c < colors; c++) for (let i = 0; i < BS_TUBE_CAPACITY; i++) balls.push(c);
  for (let i = balls.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [balls[i], balls[j]] = [balls[j], balls[i]];
  }
  const board = [];
  for (let t = 0; t < colors; t++) board.push(balls.slice(t * 4, t * 4 + 4));
  board.push([]); board.push([]);
  return board;
}

function bs_createBoard(level) {
  const colors = bs_colorCount(level);
  for (let attempt = 0; attempt < 200; attempt++) {
    const seed = (level * 1000003 + attempt * 7919) >>> 0;
    const board = bs_buildBoard(colors, seed);
    if (board.some(bs_isTubeDone)) continue;
    const solution = bs_solveAstar(board, 80000);
    if (solution) return board;
  }
  throw new Error('board generation failed level ' + level);
}

function bs_createBoardWithSolution(level) {
  const colors = bs_colorCount(level);
  for (let attempt = 0; attempt < 200; attempt++) {
    const seed = (level * 1000003 + attempt * 7919) >>> 0;
    const board = bs_buildBoard(colors, seed);
    if (board.some(bs_isTubeDone)) continue;
    const solution = bs_solveAstar(board, 80000);
    if (solution) return { board, solution };
  }
  throw new Error('board generation failed level ' + level);
}

// ─── A* terbatas untuk hint ────────────────────────────────────────────────────
/**
 * Solve dengan A* menggunakan batas node.
 * Kembalikan array langkah {from,to} atau null jika batas terlampaui.
 * Tidak menyalin array moves per node: gunakan pointer parent.
 */
function bs_solveAstar(board, maxNodes = 60000) {
  const start = board.map(t => [...t]);
  if (bs_isWon(start)) return [];
  const nodes = [{ state: start, g: 0, h: bs_heuristic(start), parentIdx: -1, move: null }];
  const canon = b => b.map(t => t.join(',')).sort().join('|');
  const visited = new Map([[canon(start), 0]]);
  const heap = [0];
  const score = i => nodes[i].h * 10 + nodes[i].g;
  const push = i => {
    heap.push(i);
    let c = heap.length - 1;
    while (c > 0) {
      const p = (c - 1) >> 1;
      if (score(heap[c]) >= score(heap[p])) break;
      [heap[c], heap[p]] = [heap[p], heap[c]]; c = p;
    }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let c = 0;
      for (;;) {
        const l = c * 2 + 1, r = l + 1;
        let m = c;
        if (l < heap.length && score(heap[l]) < score(heap[m])) m = l;
        if (r < heap.length && score(heap[r]) < score(heap[m])) m = r;
        if (m === c) break;
        [heap[c], heap[m]] = [heap[m], heap[c]]; c = m;
      }
    }
    return top;
  };
  while (heap.length && nodes.length <= maxNodes) {
    const nodeIdx = pop();
    const node = nodes[nodeIdx];
    if (bs_isWon(node.state)) {
      const path = [];
      let idx = nodeIdx;
      while (nodes[idx].move) { path.unshift(nodes[idx].move); idx = nodes[idx].parentIdx; }
      return path;
    }
    for (const mv of bs_getLegalMoves(node.state)) {
      const nextState = bs_applyMove(node.state, mv.from, mv.to);
      const key = canon(nextState);
      const g = node.g + 1;
      if (visited.has(key) && visited.get(key) <= g) continue;
      visited.set(key, g);
      nodes.push({ state: nextState, g, h: bs_heuristic(nextState), parentIdx: nodeIdx, move: mv });
      push(nodes.length - 1);
    }
  }
  return null;
}

// Alias untuk kompatibilitas test
function bs_solve(board) {
  return bs_solveAstar(board.map(t => [...t]), 80000);
}
function bs_isSolvable(board) {
  return bs_solve(board) !== null;
}

// ─── State game ───────────────────────────────────────────────────────────────
function bs_newGame(level) {
  const { board, solution } = bs_createBoardWithSolution(level);
  return {
    level,
    board,
    selected: null,
    history: [],
    moves: 0,
    extraTubeUsed: false,
    won: false,
    parMoves: solution.length,
    solution,
  };
}

function bs_calcPar(state) {
  if (state.parMoves) return state.parMoves;
  const sol = bs_solveAstar(state.board, 60000);
  return sol ? sol.length : null;
}

function bs_tap(state, idx) {
  if (state.won) return { state, event: 'none' };
  const board = state.board;
  if (bs_isTubeDone(board[idx])) return { state, event: 'illegal' };

  if (state.selected === null) {
    if (board[idx].length === 0) return { state, event: 'illegal' };
    return { state: { ...state, selected: idx }, event: 'select' };
  }
  if (state.selected === idx) {
    return { state: { ...state, selected: null }, event: 'deselect' };
  }

  const from = state.selected;
  const to   = idx;

  if (!bs_canMovePlayer(board, from, to)) {
    if (board[idx].length > 0 && !bs_isTubeDone(board[idx])) {
      return { state: { ...state, selected: idx }, event: 'illegal_switch' };
    }
    return { state: { ...state, selected: state.selected }, event: 'illegal' };
  }

  const history  = [...state.history, board.map(t => [...t])];
  const newBoard = bs_applyMove(board, from, to);
  const moves    = state.moves + 1;

  let event = 'moved';
  if (bs_isTubeDone(newBoard[to])) event = 'done_tube';
  const won = bs_isWon(newBoard);
  if (won) event = 'won';

  return {
    state: { ...state, board: newBoard, selected: null, history, moves, won },
    event,
    movedFrom: from,
    movedTo:   to,
    movedCount: bs_moveCount(board, from, to),
  };
}

function bs_undo(state) {
  if (state.history.length === 0) return { state, event: 'no_history' };
  const history = [...state.history];
  const board   = history.pop();
  return {
    state: { ...state, board, history, selected: null, won: false, moves: state.moves - 1 },
    event: 'undo',
  };
}

function bs_addExtraTube(state) {
  if (state.extraTubeUsed) return { state, event: 'already_used' };
  return {
    state: { ...state, board: [...state.board, []], extraTubeUsed: true },
    event: 'extra_tube',
  };
}

function bs_calcStars(moves, par) {
  if (par === null || par === 0) return 2;
  const ratio = moves / par;
  if (ratio <= 1.2) return 3;
  if (ratio <= 1.8) return 2;
  return 1;
}

// ─── Export ───────────────────────────────────────────────────────────────────
if (typeof module !== 'undefined') {
  module.exports = {
    bs_colorCount,
    bs_createBoard,
    bs_createBoardWithSolution,
    bs_buildBoard,
    bs_solve,
    bs_solveAstar,
    bs_isSolvable,
    bs_canMove: bs_canMovePlayer,  // alias untuk tes lama
    bs_canMovePlayer,
    bs_moveCount,
    bs_applyMove,
    bs_isTubeDone,
    bs_isWon,
    bs_getLegalMoves,
    bs_heuristic,
    bs_newGame,
    bs_tap,
    bs_undo,
    bs_addExtraTube,
    bs_calcStars,
    bs_calcPar,
    BS_TUBE_CAPACITY,
  };
}
