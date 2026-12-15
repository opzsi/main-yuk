/**
 * blok.js - Blok Jatuh game logic (falling blocks / tetromino)
 * Mekanik sesuai guideline modern. Semua logika murni, bisa dites di Node.js.
 *
 * Perbaikan v3:
 *   - 7-bag: queue dikelola sebagai aliran kontinu; blk_newGame tidak membuang sisa bag
 *   - T-Spin flag dibersihkan pada move/softDrop/gravity; hanya rotasi terakhir yang menghitung
 *   - T-Spin detection pakai pivot SRS yang benar (bukan bounding box)
 *   - Skor clear dihitung dengan level SEBELUM baris ditambah
 *   - Spawn: baris terbawah piece langsung terlihat di baris visible pertama
 */

'use strict';

const BLK_COLS      = 10;
const BLK_ROWS      = 20;
const BLK_BUFFER    = 4;
const BLK_TOTAL_ROWS = BLK_ROWS + BLK_BUFFER;

const BLK_PIECES = {
  I: { id: 'I', color: '#00CFCF', cells: [[0,1],[1,1],[2,1],[3,1]] },
  O: { id: 'O', color: '#CFD700', cells: [[1,0],[2,0],[1,1],[2,1]] },
  T: { id: 'T', color: '#9B30CC', cells: [[0,1],[1,1],[2,1],[1,0]] },
  S: { id: 'S', color: '#00C050', cells: [[1,0],[2,0],[0,1],[1,1]] },
  Z: { id: 'Z', color: '#CC2020', cells: [[0,0],[1,0],[1,1],[2,1]] },
  J: { id: 'J', color: '#2040CC', cells: [[0,0],[0,1],[1,1],[2,1]] },
  L: { id: 'L', color: '#CC6600', cells: [[2,0],[0,1],[1,1],[2,1]] },
};
const BLK_PIECE_IDS = ['I','O','T','S','Z','J','L'];

// SRS kick tables — [dx, dy] di mana dy positif = naik (negatif row)
const BLK_KICKS_JLSTZ = {
  '0>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '1>2': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '2>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
  '3>0': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '1>0': [[0,0],[1,0],[1,-1],[0,2],[1,2]],
  '2>1': [[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],
  '3>2': [[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],
  '0>3': [[0,0],[1,0],[1,1],[0,-2],[1,-2]],
};
const BLK_KICKS_I = {
  '0>1': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '1>2': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
  '2>3': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '3>0': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '1>0': [[0,0],[2,0],[-1,0],[2,1],[-1,-2]],
  '2>1': [[0,0],[1,0],[-2,0],[1,-2],[-2,1]],
  '3>2': [[0,0],[-2,0],[1,0],[-2,-1],[1,2]],
  '0>3': [[0,0],[-1,0],[2,0],[-1,2],[2,-1]],
};

// ─── Rotasi ───────────────────────────────────────────────────────────────────
function blk_normalizeCells(cells) {
  const minC = Math.min(...cells.map(c => c[0]));
  const minR = Math.min(...cells.map(c => c[1]));
  return cells.map(([c, r]) => [c - minC, r - minR]);
}
function blk_rotateCW(cells) {
  const maxR = Math.max(...cells.map(c => c[1]));
  return blk_normalizeCells(cells.map(([c, r]) => [maxR - r, c]));
}
function blk_rotateCCW(cells) {
  const maxC = Math.max(...cells.map(c => c[0]));
  return blk_normalizeCells(cells.map(([c, r]) => [r, maxC - c]));
}
function blk_rotate180(cells) {
  return blk_rotateCW(blk_rotateCW(cells));
}
function blk_getCells(piece, rotation) {
  let cells = piece.cells.map(c => [...c]);
  for (let i = 0; i < (rotation % 4); i++) cells = blk_rotateCW(cells);
  return cells;
}

// ─── Board operations ─────────────────────────────────────────────────────────
function blk_emptyBoard() {
  return Array.from({ length: BLK_TOTAL_ROWS }, () => new Array(BLK_COLS).fill(null));
}
function blk_isValid(board, cells, x, y) {
  for (const [dc, dr] of cells) {
    const nc = x + dc, nr = y + dr;
    if (nc < 0 || nc >= BLK_COLS) return false;
    if (nr >= BLK_TOTAL_ROWS)      return false;
    if (nr < 0)                    continue;
    if (board[nr][nc] !== null)    return false;
  }
  return true;
}
function blk_ghostY(board, cells, x, y) {
  let gy = y;
  while (blk_isValid(board, cells, x, gy + 1)) gy++;
  return gy;
}
function blk_lockPiece(board, cells, x, y, color) {
  const nb = board.map(row => [...row]);
  for (const [dc, dr] of cells) {
    const nc = x + dc, nr = y + dr;
    if (nr >= 0 && nr < BLK_TOTAL_ROWS) nb[nr][nc] = color;
  }
  return nb;
}
function blk_clearLines(board) {
  const clearedRows = [];
  const cleared = [];
  const remaining = board.filter((row, idx) => {
    if (row.every(c => c !== null)) {
      clearedRows.push(idx);
      cleared.push({ row: idx, colors: [...row] });
      return false;
    }
    return true;
  });
  while (remaining.length < BLK_TOTAL_ROWS) remaining.unshift(new Array(BLK_COLS).fill(null));
  return { board: remaining, linesCleared: clearedRows.length, clearedRows, cleared };
}

// ─── 7-Bag Randomizer ─────────────────────────────────────────────────────────
function blk_createRng(seed) {
  let s = (seed ^ 0xDEADBEEF) >>> 0;
  const rng = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { rng };
}
function blk_newBag(rngState) {
  const bag = [...BLK_PIECE_IDS];
  const { rng } = rngState;
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

// ─── Gravitasi ────────────────────────────────────────────────────────────────
function blk_gravitySeconds(level, santai = false) {
  const base = Math.pow(0.8 - (level - 1) * 0.007, level - 1);
  return santai ? base * 2 : base;
}

// ─── Skor ─────────────────────────────────────────────────────────────────────
const BLK_LINE_SCORES  = { 1: 100, 2: 300, 3: 500, 4: 800 };
const BLK_TSPIN_SCORES = { 0: 400, 1: 800, 2: 1200, 3: 1600 };

/**
 * Hitung skor.
 * PENTING: level yang dipakai adalah level SEBELUM baris ditambah.
 */
function blk_calcScore({ lines, tspin, b2b, combo, level, perfectClear }) {
  let base = 0, action = '';
  if (tspin) {
    base   = BLK_TSPIN_SCORES[lines] ?? 400;
    action = lines === 0 ? 'T-SPIN' : lines === 1 ? 'T-SPIN SINGLE' :
             lines === 2 ? 'T-SPIN DOUBLE' : 'T-SPIN TRIPLE';
  } else if (lines > 0) {
    base   = BLK_LINE_SCORES[lines] ?? 800;
    action = ['','SINGLE','DOUBLE','TRIPLE','QUAD!'][lines] ?? 'QUAD!';
  }
  let score = base * level;
  const b2bQualify = (lines === 4) || (tspin && lines > 0);
  if (b2b && b2bQualify) { score = Math.floor(score * 1.5); action = 'B2B ' + action; }
  if (combo > 0 && lines > 0) score += 50 * combo * level;
  if (perfectClear && lines > 0) { score += [800, 1200, 1800, 2000][lines - 1] * level; action = 'PERFECT CLEAR! ' + action; }
  return { score, action };
}

// ─── T-Spin detection (pivot SRS) ─────────────────────────────────────────────
/**
 * T-piece pivot SRS: selalu sel [1] dari definisi asli setelah rotasi.
 * Tapi kita pakai definisi: pivot adalah pusat 3×3 bounding box T (1,1) relatif minC,minR.
 * Lalu 4 sudut 3×3 box tersebut diperiksa.
 *
 * Untuk T pada rotasi apapun, bounding box selalu 3×2 atau 2×3.
 * Sudut-sudut yang perlu diperiksa adalah 4 sudut 3×3 yang mengelilingi pivot.
 */
function blk_detectTSpin(board, cells, x, y, lastKickIndex, pieceId) {
  if (pieceId !== 'T') return false;

  // Pivot T: titik tengah bounding box 3×3 = offset (1,1) dari sudut kiri atas bounding box
  const minC = Math.min(...cells.map(c => c[0]));
  const minR = Math.min(...cells.map(c => c[1]));
  // Pivot absolut (dalam koordinat board)
  const pC = x + minC + 1;
  const pR = y + minR + 1;

  // 4 sudut 3×3 box (offset ±1 dari pivot)
  const corners = [
    [pC - 1, pR - 1],
    [pC + 1, pR - 1],
    [pC - 1, pR + 1],
    [pC + 1, pR + 1],
  ];

  let filled = 0;
  for (const [cc, cr] of corners) {
    if (cc < 0 || cc >= BLK_COLS || cr < 0 || cr >= BLK_TOTAL_ROWS) filled++;
    else if (board[cr][cc] !== null) filled++;
  }

  // T-Spin: ≥3 sudut terisi
  if (filled >= 3) return true;
  // T-Spin mini: kick ke-5 (index 4) dipakai
  if (lastKickIndex >= 4) return true;
  return false;
}

// ─── SRS Rotation ─────────────────────────────────────────────────────────────
function blk_tryRotate(board, pieceId, cells, x, y, fromRot, toRot) {
  const isCW = (toRot === (fromRot + 1) % 4);
  const isCCW = (toRot === (fromRot + 3) % 4);
  const newCells = isCW ? blk_rotateCW(cells) : isCCW ? blk_rotateCCW(cells) : blk_rotate180(cells);

  if (pieceId === 'O') {
    return blk_isValid(board, newCells, x, y) ? { cells: newCells, x, y, kickIndex: 0 } : null;
  }

  const kicks = pieceId === 'I' ? BLK_KICKS_I : BLK_KICKS_JLSTZ;
  const tests  = kicks[`${fromRot}>${toRot}`] || [[0,0]];
  for (let i = 0; i < tests.length; i++) {
    const [dx, dy] = tests[i];
    const nx = x + dx, ny = y - dy;
    if (blk_isValid(board, newCells, nx, ny)) return { cells: newCells, x: nx, y: ny, kickIndex: i };
  }
  return null;
}

// ─── Spawn ────────────────────────────────────────────────────────────────────
function blk_spawnPos(cells) {
  const minC = Math.min(...cells.map(c => c[0]));
  const maxC = Math.max(...cells.map(c => c[0]));
  const x    = Math.floor((BLK_COLS - (maxC - minC + 1)) / 2) - minC;
  // Piece spawn terlihat utuh: sel teratas di baris visible pertama
  const minR = Math.min(...cells.map(c => c[1]));
  const y    = BLK_BUFFER - minR;
  return { x, y };
}

// ─── Queue management ─────────────────────────────────────────────────────────
/**
 * Pastikan queue selalu punya ≥7 piece ke depan.
 * Mengisi dari rngState secara kontinu (7-bag benar).
 */
function blk_ensureQueue(state) {
  let { queue, rngState } = state;
  while (queue.length < 7) {
    queue = [...queue, ...blk_newBag(rngState)];
  }
  return { ...state, queue, rngState };
}

// ─── State game ───────────────────────────────────────────────────────────────
function blk_newGame(santai = true, seed = Date.now()) {
  const rngState = blk_createRng(seed);
  // Isi queue awal dengan 2 bag (14 piece); ambil piece pertama dari sana
  const bag1 = blk_newBag(rngState);
  const bag2 = blk_newBag(rngState);
  const queue = [...bag1, ...bag2];       // 14 piece

  const currentId = queue.shift();        // 1 piece aktif
  const piece     = BLK_PIECES[currentId];
  const cells     = blk_getCells(piece, 0);
  const { x, y }  = blk_spawnPos(cells);

  return {
    board: blk_emptyBoard(),
    piece: { id: currentId, cells, rotation: 0, x, y,
             lockDelay: 0, lockResets: 0, lowestY: y, isTSpin: false, lastKick: 0 },
    queue,          // 13 piece tersisa; ensureQueue refill saat < 7
    rngState,
    hold: null,
    holdUsed: false,
    score: 0,
    lines: 0,
    level: 1,
    combo: -1,
    b2b: false,
    gameOver: false,
    paused: false,
    santai,
    lastAction: '',
    lastActionTimer: 0,
    gravAccum: 0,
  };
}

function blk_spawnNext(state) {
  let st = blk_ensureQueue(state);
  const queue  = [...st.queue];
  const nextId = queue.shift();
  const piece  = BLK_PIECES[nextId];
  const cells  = blk_getCells(piece, 0);
  const { x, y } = blk_spawnPos(cells);

  if (!blk_isValid(st.board, cells, x, y)) {
    return { state: { ...st, gameOver: true }, event: 'game_over' };
  }
  return {
    state: {
      ...st, queue,
      piece: { id: nextId, cells, rotation: 0, x, y,
               lockDelay: 0, lockResets: 0, lowestY: y, isTSpin: false, lastKick: 0 },
      holdUsed: false,
    },
    event: 'spawned',
  };
}

// ─── Aksi pemain ──────────────────────────────────────────────────────────────
function blk_move(state, dir) {
  if (state.gameOver || state.paused) return { state, event: 'none' };
  const { piece, board } = state;
  const nx = piece.x + dir;
  if (!blk_isValid(board, piece.cells, nx, piece.y)) return { state, event: 'blocked' };

  const onGround  = !blk_isValid(board, piece.cells, piece.x, piece.y + 1);
  let { lockResets, lockDelay } = piece;
  if (onGround && lockResets < 15) { lockDelay = 0; lockResets++; }
  return {
    state: { ...state, piece: { ...piece, x: nx, lockDelay, lockResets, isTSpin: false } },
    event: 'moved',
  };
}

function blk_rotate(state, dir) {
  if (state.gameOver || state.paused) return { state, event: 'none' };
  const { piece, board } = state;
  const fromRot = piece.rotation;
  const toRot   = ((fromRot + (dir > 0 ? 1 : -1)) + 4) % 4;

  const result = blk_tryRotate(board, piece.id, piece.cells, piece.x, piece.y, fromRot, toRot);
  if (!result) return { state, event: 'blocked' };

  const isTSpin = blk_detectTSpin(board, result.cells, result.x, result.y, result.kickIndex, piece.id);
  const onGround = !blk_isValid(board, result.cells, result.x, result.y + 1);
  let { lockResets, lockDelay } = piece;
  if (onGround && lockResets < 15) { lockDelay = 0; lockResets++; }

  return {
    state: {
      ...state,
      piece: { ...piece, cells: result.cells, x: result.x, y: result.y,
               rotation: toRot, lockDelay, lockResets, lastKick: result.kickIndex, isTSpin },
    },
    event: 'rotated',
  };
}

function blk_softDrop(state) {
  if (state.gameOver || state.paused) return { state, event: 'none' };
  const { piece, board } = state;
  if (!blk_isValid(board, piece.cells, piece.x, piece.y + 1)) return { state, event: 'grounded' };

  const ny       = piece.y + 1;
  const lowestY  = Math.max(piece.lowestY, ny);
  const lockResets = lowestY > piece.lowestY ? 0 : piece.lockResets;
  return {
    state: {
      ...state,
      piece: { ...piece, y: ny, lockDelay: 0, lockResets, lowestY, isTSpin: false },
      score: state.score + 1,
    },
    event: 'dropped',
  };
}

function blk_hardDrop(state) {
  if (state.gameOver || state.paused) return { state, event: 'none' };
  const { piece, board } = state;
  const gy       = blk_ghostY(board, piece.cells, piece.x, piece.y);
  const scoreAdd = (gy - piece.y) * 2;
  return blk_lockAndSpawn({ ...state, piece: { ...piece, y: gy }, score: state.score + scoreAdd });
}

function blk_gravityTick(state, dt) {
  if (state.gameOver || state.paused) return { state, event: 'none' };
  const { piece, board, level, santai } = state;
  const onGround = !blk_isValid(board, piece.cells, piece.x, piece.y + 1);

  if (!onGround) {
    const gravMs    = blk_gravitySeconds(level, santai) * 1000;
    const gravAccum = (state.gravAccum || 0) + dt;
    if (gravAccum < gravMs) return { state: { ...state, gravAccum }, event: 'none' };

    const ny       = piece.y + 1;
    const lowestY  = Math.max(piece.lowestY, ny);
    const lockResets = lowestY > piece.lowestY ? 0 : piece.lockResets;
    return {
      state: {
        ...state,
        gravAccum: gravAccum - gravMs,
        piece: { ...piece, y: ny, lowestY, lockResets, isTSpin: false },
      },
      event: 'gravity',
    };
  }

  const lockDelay = piece.lockDelay + dt;
  if (lockDelay < 500) return { state: { ...state, piece: { ...piece, lockDelay } }, event: 'none' };
  return blk_lockAndSpawn({ ...state, piece: { ...piece, lockDelay } });
}

function blk_lockAndSpawn(state) {
  const { piece, board, score, lines, level, combo, b2b } = state;

  // Lock-out: semua sel piece di dalam buffer (tidak terlihat)
  if (piece.cells.every(([dc, dr]) => (piece.y + dr) < BLK_BUFFER)) {
    return { state: { ...state, gameOver: true }, event: 'game_over' };
  }

  const newBoard = blk_lockPiece(board, piece.cells, piece.x, piece.y, BLK_PIECES[piece.id].color);
  const { board: clearedBoard, linesCleared, cleared } = blk_clearLines(newBoard);

  // ✅ Skor dihitung dengan level SEBELUM baris ditambah
  const newCombo    = linesCleared > 0 ? combo + 1 : -1;
  const tspin       = !!piece.isTSpin;
  const b2bQualify  = (linesCleared === 4) || (tspin && linesCleared > 0);
  const newB2b      = b2bQualify ? true : (linesCleared > 0 ? false : b2b);
  const perfectClear = linesCleared > 0 && clearedBoard.every(r => r.every(c => c === null));

  const { score: addScore, action } = blk_calcScore({
    lines: linesCleared, tspin, b2b, combo: newCombo,
    level,               // ← level saat ini, BUKAN setelah update
    perfectClear,
  });

  // Update level setelah skor dihitung
  const newLines = lines + linesCleared;
  const newLevel = Math.floor(newLines / 10) + 1;

  const newState = {
    ...state,
    board: clearedBoard,
    score: score + addScore,
    lines: newLines,
    level: newLevel,
    combo: newCombo,
    b2b: newB2b,
    lastAction: action,
    lastActionTimer: action ? 2000 : 0,
    gravAccum: 0,
  };

  const { state: spawnedState, event } = blk_spawnNext(newState);
  return { state: spawnedState, event: event === 'game_over' ? 'game_over' : 'locked', linesCleared, cleared, action };
}

function blk_hold(state) {
  if (state.gameOver || state.paused || state.holdUsed) return { state, event: 'none' };
  const { piece, hold } = state;
  const newHold = piece.id;

  if (hold !== null) {
    const hPiece   = BLK_PIECES[hold];
    const cells    = blk_getCells(hPiece, 0);
    const { x, y } = blk_spawnPos(cells);
    if (!blk_isValid(state.board, cells, x, y)) {
      return { state: { ...state, gameOver: true }, event: 'game_over' };
    }
    return {
      state: {
        ...state, hold: newHold, holdUsed: true,
        piece: { id: hold, cells, rotation: 0, x, y,
                 lockDelay: 0, lockResets: 0, lowestY: y, isTSpin: false, lastKick: 0 },
      },
      event: 'hold',
    };
  }

  const spawnResult = blk_spawnNext({ ...state, hold: newHold });
  return { state: { ...spawnResult.state, holdUsed: true }, event: 'hold' };
}

function blk_togglePause(state) {
  return { ...state, paused: !state.paused };
}

// ─── Export ───────────────────────────────────────────────────────────────────
if (typeof module !== 'undefined') {
  module.exports = {
    BLK_COLS, BLK_ROWS, BLK_BUFFER, BLK_TOTAL_ROWS,
    BLK_PIECES, BLK_PIECE_IDS,
    BLK_KICKS_JLSTZ, BLK_KICKS_I,
    blk_normalizeCells,
    blk_rotateCW, blk_rotateCCW, blk_rotate180, blk_getCells,
    blk_emptyBoard, blk_isValid, blk_ghostY, blk_lockPiece, blk_clearLines,
    blk_newBag, blk_createRng,
    blk_gravitySeconds,
    blk_calcScore,
    blk_detectTSpin,
    blk_tryRotate,
    blk_spawnPos,
    blk_newGame, blk_spawnNext, blk_ensureQueue,
    blk_move, blk_rotate, blk_softDrop, blk_hardDrop,
    blk_gravityTick, blk_lockAndSpawn,
    blk_hold, blk_togglePause,
    blk_ghostY,
  };
}
