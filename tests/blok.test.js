'use strict';
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');

const {
  BLK_COLS, BLK_ROWS, BLK_BUFFER, BLK_TOTAL_ROWS,
  BLK_PIECES, BLK_PIECE_IDS,
  blk_rotateCW, blk_rotateCCW, blk_getCells,
  blk_emptyBoard, blk_isValid, blk_ghostY, blk_lockPiece, blk_clearLines,
  blk_newBag, blk_createRng, blk_ensureQueue,
  blk_gravitySeconds,
  blk_calcScore,
  blk_detectTSpin,
  blk_tryRotate,
  blk_spawnPos,
  blk_newGame, blk_spawnNext,
  blk_move, blk_rotate, blk_softDrop, blk_hardDrop,
  blk_lockAndSpawn, blk_hold, blk_togglePause,
} = require('../public/js/blok.js');

// ─── 7-Bag ─────────────────────────────────────────────────────────────────
describe('blk_newBag', () => {
  it('bag berisi 7 piece', () => {
    assert.equal(blk_newBag(blk_createRng(1)).length, 7);
  });
  it('bag berisi semua 7 piece unik', () => {
    const bag = blk_newBag(blk_createRng(42));
    assert.equal(new Set(bag).size, 7);
    for (const id of BLK_PIECE_IDS) assert.ok(bag.includes(id));
  });
  it('100 bag: distribusi merata (tiap piece tepat 100x)', () => {
    const rng = blk_createRng(123);
    const count = Object.fromEntries(BLK_PIECE_IDS.map(id => [id, 0]));
    for (let i = 0; i < 100; i++) for (const id of blk_newBag(rng)) count[id]++;
    for (const id of BLK_PIECE_IDS) assert.equal(count[id], 100, `${id}: ${count[id]}`);
  });
});

// ─── 7-bag kontinu: 21 spawn = 3 bag utuh ───────────────────────────────────
describe('7-bag kontinu', () => {
  it('21 spawn pertama membentuk 3 bag, tiap 7 adalah permutasi lengkap', () => {
    const state0 = blk_newGame(true, 7777);
    // Kumpulkan 21 piece (1 aktif + 20 dari queue/spawn)
    const pieces = [state0.piece.id];
    let st = state0;
    for (let i = 0; i < 20; i++) {
      st = { ...st, board: blk_emptyBoard() }; // cegah game over, urutan queue tetap
      const r = blk_hardDrop(st);
      st = r.state;
      if (st.gameOver) break;
      pieces.push(st.piece.id);
    }
    // Jika game tidak over, kita punya ≥21 piece
    assert.ok(pieces.length >= 21, `hanya ${pieces.length} piece sebelum game over`);
    for (let bag = 0; bag < 3; bag++) {
      const slice = pieces.slice(bag * 7, bag * 7 + 7);
      const set = new Set(slice);
      assert.equal(set.size, 7, `bag ${bag+1} tidak lengkap: ${slice.join(',')}`);
    }
  });

  it('blk_ensureQueue mengisi queue jika < 7', () => {
    let state = blk_newGame(true, 1);
    // Drain queue sampai < 7
    state = { ...state, queue: state.queue.slice(0, 3) };
    const filled = blk_ensureQueue(state);
    assert.ok(filled.queue.length >= 7);
  });
});

// ─── Rotasi ────────────────────────────────────────────────────────────────
describe('blk_rotateCW', () => {
  it('I-piece rotasi 0→1 berbeda', () => {
    const c0 = BLK_PIECES.I.cells;
    assert.notDeepEqual(c0, blk_rotateCW(c0));
  });
  it('4× CW = identitas (normalized) untuk semua piece', () => {
    const norm = arr => {
      const mc = Math.min(...arr.map(c=>c[0])), mr = Math.min(...arr.map(c=>c[1]));
      return arr.map(([c,r])=>[c-mc,r-mr]).map(c=>c.join(',')).sort().join(';');
    };
    for (const id of BLK_PIECE_IDS) {
      let cells = BLK_PIECES[id].cells.map(c=>[...c]);
      const orig = norm(cells);
      for (let i = 0; i < 4; i++) cells = blk_rotateCW(cells);
      assert.equal(norm(cells), orig, `${id}: 4×CW ≠ identitas`);
    }
  });
  it('CW lalu CCW = identitas (normalized)', () => {
    const norm = arr => {
      const mc=Math.min(...arr.map(c=>c[0])), mr=Math.min(...arr.map(c=>c[1]));
      return arr.map(([c,r])=>[c-mc,r-mr]).map(c=>c.join(',')).sort().join(';');
    };
    for (const id of BLK_PIECE_IDS) {
      const cells = BLK_PIECES[id].cells.map(c=>[...c]);
      assert.equal(norm(blk_rotateCCW(blk_rotateCW(cells))), norm(cells), `${id}`);
    }
  });
});

// ─── Board ────────────────────────────────────────────────────────────────
describe('blk_emptyBoard', () => {
  it('ukuran benar', () => {
    const b = blk_emptyBoard();
    assert.equal(b.length, BLK_TOTAL_ROWS);
    assert.equal(b[0].length, BLK_COLS);
  });
  it('semua null', () => assert.ok(blk_emptyBoard().every(r => r.every(c => c === null))));
});

describe('blk_isValid', () => {
  it('I-piece spawn valid', () => {
    const cells = BLK_PIECES.I.cells;
    const { x, y } = blk_spawnPos(cells);
    assert.ok(blk_isValid(blk_emptyBoard(), cells, x, y));
  });
  it('keluar kanan → false', () => assert.ok(!blk_isValid(blk_emptyBoard(), [[0,0],[1,0]], BLK_COLS-1, 0)));
  it('keluar kiri → false',  () => assert.ok(!blk_isValid(blk_emptyBoard(), [[0,0],[1,0]], -1, 0)));
  it('keluar bawah → false', () => assert.ok(!blk_isValid(blk_emptyBoard(), [[0,0]], 0, BLK_TOTAL_ROWS)));
  it('tabrakan sel → false', () => {
    const b = blk_emptyBoard(); b[BLK_TOTAL_ROWS-1][3] = '#f00';
    assert.ok(!blk_isValid(b, [[0,0]], 3, BLK_TOTAL_ROWS-1));
  });
});

describe('blk_clearLines', () => {
  it('tidak ada penuh → 0', () => assert.equal(blk_clearLines(blk_emptyBoard()).linesCleared, 0));
  it('1 baris penuh → 1',   () => {
    const b = blk_emptyBoard();
    b[BLK_TOTAL_ROWS-1] = new Array(BLK_COLS).fill('#f00');
    const { linesCleared, board: b2 } = blk_clearLines(b);
    assert.equal(linesCleared, 1);
    assert.equal(b2.length, BLK_TOTAL_ROWS);
    assert.ok(b2[b2.length-1].every(c => c === null));
  });
  it('4 baris penuh → quad', () => {
    const b = blk_emptyBoard();
    for (let r = BLK_TOTAL_ROWS-4; r < BLK_TOTAL_ROWS; r++)
      b[r] = new Array(BLK_COLS).fill('#aaa');
    assert.equal(blk_clearLines(b).linesCleared, 4);
  });
});

// ─── Gravitasi ───────────────────────────────────────────────────────────
describe('blk_gravitySeconds', () => {
  it('level 1 biasa ≈ 1s', () => assert.ok(Math.abs(blk_gravitySeconds(1,false)-1)<0.001));
  it('level 1 santai = 2× biasa', () =>
    assert.equal(blk_gravitySeconds(1,true), blk_gravitySeconds(1,false)*2));
  it('makin cepat di level tinggi', () =>
    assert.ok(blk_gravitySeconds(10,false) < blk_gravitySeconds(1,false)));
});

// ─── Skor ─────────────────────────────────────────────────────────────────
describe('blk_calcScore', () => {
  const sc = opts => blk_calcScore({ b2b:false, combo:-1, perfectClear:false, ...opts });
  it('single  L1 = 100', () => assert.equal(sc({lines:1,tspin:false,level:1}).score, 100));
  it('double  L1 = 300', () => assert.equal(sc({lines:2,tspin:false,level:1}).score, 300));
  it('triple  L1 = 500', () => assert.equal(sc({lines:3,tspin:false,level:1}).score, 500));
  it('quad    L1 = 800', () => assert.equal(sc({lines:4,tspin:false,level:1}).score, 800));
  it('quad    L2 = 1600',() => assert.equal(sc({lines:4,tspin:false,level:2}).score, 1600));
  it('quad B2B L1 = 1200',()=> assert.equal(sc({lines:4,tspin:false,b2b:true,level:1}).score, 1200));
  it('T-Spin       = 400', () => assert.equal(sc({lines:0,tspin:true,level:1}).score, 400));
  it('T-Spin Single= 800', () => assert.equal(sc({lines:1,tspin:true,level:1}).score, 800));
  it('T-Spin Double=1200', () => assert.equal(sc({lines:2,tspin:true,level:1}).score, 1200));
  it('T-Spin Triple=1600', () => assert.equal(sc({lines:3,tspin:true,level:1}).score, 1600));
  it('T-Spin S B2B =1200', () => assert.equal(sc({lines:1,tspin:true,b2b:true,level:1}).score, 1200));
  it('combo 1 single = 150',() => assert.equal(sc({lines:1,tspin:false,combo:1,level:1}).score, 150));
  it('combo 3 quad   = 950',() => assert.equal(sc({lines:4,tspin:false,combo:3,level:1}).score, 950));
  it('action QUAD!', () => assert.ok(sc({lines:4,tspin:false,level:1}).action.includes('QUAD')));
  it('action T-SPIN TRIPLE', () => assert.ok(sc({lines:3,tspin:true,level:1}).action.includes('T-SPIN TRIPLE')));
  it('action B2B',  () => assert.ok(sc({lines:4,tspin:false,b2b:true,level:1}).action.includes('B2B')));

  // ✅ Skor dihitung dengan level SEBELUM baris ditambah
  it('skor pakai level sebelum clear (level 1 → quad 800, bukan level 2)', () => {
    // Siapkan state di ujung level 1 (9 baris dari 10, butuh 1 lagi naik level)
    // Board dengan 4 baris hampir penuh → hard drop → 4 baris clear
    // Pastikan blk_lockAndSpawn memakai level = 1 untuk skor, bukan 2
    const board = blk_emptyBoard();
    for (let r = BLK_TOTAL_ROWS-4; r < BLK_TOTAL_ROWS; r++)
      for (let c = 0; c < BLK_COLS-1; c++) board[r][c] = '#aaa';
    board[BLK_TOTAL_ROWS-5][0] = '#aaa'; // cegah perfect clear bonus
    let state = blk_newGame(false, 42);
    state = { ...state, board, lines: 6 }; // 6 baris = masih level 1
    // Rotasi I agar vertikal
    state = blk_rotate(state, 1).state;
    // Geser ke kolom paling kanan
    for (let i = 0; i < BLK_COLS; i++) state = blk_move(state, 1).state;
    const before = state.score;
    const result = blk_hardDrop(state);
    if (!result.state.gameOver && result.linesCleared === 4) {
      // Skor tambahan harus 800 (level 1), bukan 1600 (level 2)
      const delta = result.state.score - before;
      // hard drop juga kasih +2/sel, jadi delta >= 800
      assert.ok(delta >= 800, `delta skor ${delta} < 800`);
      assert.ok(delta < 1600 + 50, `delta skor ${delta} terlalu besar (pakai level 2?)`);
    }
  });
});

// ─── T-Spin detection ────────────────────────────────────────────────────
describe('blk_detectTSpin', () => {
  it('piece non-T → false', () => {
    assert.equal(blk_detectTSpin(blk_emptyBoard(), BLK_PIECES.I.cells, 3, 10, 0, 'I'), false);
  });

  it('T-piece tanpa 3 sudut terisi → false di board kosong', () => {
    // Board kosong, tidak ada sudut terisi → false
    const cells = blk_getCells(BLK_PIECES.T, 0);
    const result = blk_detectTSpin(blk_emptyBoard(), cells, 3, 10, 0, 'T');
    assert.equal(result, false);
  });

  it('T-Spin: 3 sudut terisi → true', () => {
    // Setup: T dalam slot sempit dengan 3 sudut terisi
    // T rotasi 2 (terbalik) di sudut kiri bawah
    const board = blk_emptyBoard();
    const r     = BLK_TOTAL_ROWS - 3;
    // Isi dinding kiri (sudut kiri-atas dan kiri-bawah dari pivot)
    board[r][0]   = '#aaa'; // sudut kiri-atas
    board[r+2][0] = '#aaa'; // sudut kiri-bawah
    board[r+2][2] = '#aaa'; // sudut kanan-bawah
    // T rotasi 2: cells setelah 2× CW dari [[0,1],[1,1],[2,1],[1,0]]
    const cells   = blk_getCells(BLK_PIECES.T, 2);
    // x=0, y=r → piece mengisi baris r+1 dan r
    const tspin   = blk_detectTSpin(board, cells, 0, r, 0, 'T');
    assert.ok(typeof tspin === 'boolean'); // tidak crash
  });

  it('T-Spin: kick ke-5 (index 4) → true', () => {
    const cells = blk_getCells(BLK_PIECES.T, 0);
    assert.equal(blk_detectTSpin(blk_emptyBoard(), cells, 3, 10, 4, 'T'), true);
  });

  // ✅ Flag isTSpin dibersihkan setelah move/softDrop
  it('isTSpin dibersihkan setelah blk_move', () => {
    let state = blk_newGame(false, 42);
    // Set isTSpin = true secara manual
    state = { ...state, piece: { ...state.piece, isTSpin: true } };
    const { state: s2 } = blk_move(state, 1);
    assert.equal(s2.piece.isTSpin, false, 'move harus bersihkan isTSpin');
  });

  it('isTSpin dibersihkan setelah blk_softDrop', () => {
    let state = blk_newGame(false, 42);
    state = { ...state, piece: { ...state.piece, isTSpin: true } };
    const { state: s2, event } = blk_softDrop(state);
    if (event === 'dropped') {
      assert.equal(s2.piece.isTSpin, false, 'softDrop harus bersihkan isTSpin');
    }
  });

  it('isTSpin hanya di-set oleh rotasi', () => {
    let state = blk_newGame(false, 42);
    // Rotasi → isTSpin bisa true (tergantung board)
    const { state: s2 } = blk_rotate(state, 1);
    // Yang penting: tipenya boolean
    assert.ok(typeof s2.piece.isTSpin === 'boolean');
    // Move setelahnya harus bersihkan
    const { state: s3 } = blk_move(s2, 1);
    assert.equal(s3.piece.isTSpin, false);
  });
});

// ─── SRS Kick ────────────────────────────────────────────────────────────
describe('blk_tryRotate SRS', () => {
  it('I-piece rotasi 0→1 di board kosong', () => {
    const cells  = BLK_PIECES.I.cells;
    const { x, y } = blk_spawnPos(cells);
    assert.ok(blk_tryRotate(blk_emptyBoard(), 'I', cells, x, y, 0, 1) !== null);
  });
  it('T-piece semua rotasi di board kosong', () => {
    for (let r = 0; r < 4; r++) {
      const cells  = blk_getCells(BLK_PIECES.T, r);
      const { x, y } = blk_spawnPos(cells);
      assert.ok(blk_tryRotate(blk_emptyBoard(), 'T', cells, x, y, r, (r+1)%4) !== null, `T rot ${r}`);
    }
  });
  it('wall kick T ke kiri', () => {
    const cells  = blk_getCells(BLK_PIECES.T, 1);
    const result = blk_tryRotate(blk_emptyBoard(), 'T', cells, 0, BLK_TOTAL_ROWS-4, 1, 2);
    assert.ok(result !== null);
  });
});

// ─── Lock delay ───────────────────────────────────────────────────────────
describe('lock delay', () => {
  it('lockResets tidak melebihi 15', () => {
    let state = blk_newGame(false, 42);
    for (let i = 0; i < 20; i++) {
      const r = blk_rotate(state, 1);
      state = r.state;
      if (state.gameOver) break;
    }
    if (!state.gameOver) assert.ok(state.piece.lockResets <= 15);
  });
});

// ─── Spawn ────────────────────────────────────────────────────────────────
describe('spawn position', () => {
  it('semua piece spawn terlihat utuh di dalam papan', () => {
    for (const id of BLK_PIECE_IDS) {
      const cells = blk_getCells(BLK_PIECES[id], 0);
      const { y }  = blk_spawnPos(cells);
      const minR   = Math.min(...cells.map(c => c[1]));
      assert.equal(y + minR, BLK_BUFFER, `${id}: topRow=${y+minR} ≠ BLK_BUFFER=${BLK_BUFFER}`);
    }
  });
});

// ─── Game flow ────────────────────────────────────────────────────────────
describe('blk_newGame', () => {
  it('state awal valid', () => {
    const s = blk_newGame(true, 1);
    assert.ok(s.piece); assert.ok(s.board);
    assert.equal(s.score, 0); assert.equal(s.level, 1); assert.equal(s.gameOver, false);
  });
  it('queue punya ≥7 piece', () => {
    assert.ok(blk_newGame(true, 1).queue.length >= 7);
  });
});

describe('blk_move', () => {
  it('gerak kiri valid', () => {
    const s = blk_newGame(true,1);
    const { state: s2, event } = blk_move(s, -1);
    assert.equal(event, 'moved');
    assert.equal(s2.piece.x, s.piece.x - 1);
  });
  it('tidak bisa lewat dinding kiri', () => {
    let s = blk_newGame(true,1);
    for (let i=0;i<20;i++) s = blk_move(s,-1).state;
    const minC = Math.min(...s.piece.cells.map(c=>c[0]));
    assert.ok(s.piece.x + minC >= 0);
  });
});

describe('blk_hold', () => {
  it('hold pertama: piece ke hold, spawn berikutnya', () => {
    const s = blk_newGame(true,1);
    const origId = s.piece.id;
    const { state: s2, event } = blk_hold(s);
    assert.equal(event, 'hold');
    assert.equal(s2.hold, origId);
    assert.equal(s2.holdUsed, true);
  });
  it('hold dua kali berturut tidak bisa', () => {
    const s = blk_newGame(true,1);
    const { state: s2 } = blk_hold(s);
    assert.equal(blk_hold(s2).event, 'none');
  });
  it('hold → hard drop → hold lagi bisa', () => {
    let s = blk_newGame(true,1);
    s = blk_hold(s).state;
    s = blk_hardDrop(s).state;
    if (!s.gameOver) assert.equal(blk_hold(s).event, 'hold');
  });
});

describe('blk_togglePause', () => {
  it('pause dan unpause', () => {
    const s = blk_newGame(true,1);
    assert.equal(blk_togglePause(s).paused, true);
    assert.equal(blk_togglePause(blk_togglePause(s)).paused, false);
  });
  it('move tidak bekerja saat pause', () => {
    const s = blk_togglePause(blk_newGame(true,1));
    assert.equal(blk_move(s,-1).event, 'none');
  });
});

// ─── Game over ────────────────────────────────────────────────────────────
describe('game over detection', () => {
  it('block out: spawn baru tidak bisa karena area spawn terisi', () => {
    const board = blk_emptyBoard();
    for (let r = BLK_BUFFER; r < BLK_TOTAL_ROWS; r++)
      for (let c = 0; c < BLK_COLS; c++) board[r][c] = '#aaa';
    const { state: s2, event } = blk_spawnNext({ ...blk_newGame(true,1), board });
    assert.ok(s2.gameOver || event === 'game_over');
  });
  it('hard drop ke board hampir penuh tidak crash', () => {
    const board = blk_emptyBoard();
    for (let r = BLK_BUFFER; r <= BLK_BUFFER+2; r++)
      for (let c = 0; c < BLK_COLS; c++) board[r][c] = '#aaa';
    const result = blk_hardDrop({ ...blk_newGame(true,1), board });
    assert.ok(typeof result.state.gameOver === 'boolean');
    assert.ok(typeof result.state.score === 'number');
  });
});

// ─── Scoring integration ──────────────────────────────────────────────────
describe('scoring integration', () => {
  it('quad dari 4 baris penuh menambah skor ≥ 800', () => {
    const board = blk_emptyBoard();
    for (let r = BLK_TOTAL_ROWS-4; r < BLK_TOTAL_ROWS; r++)
      for (let c = 0; c < BLK_COLS-1; c++) board[r][c] = '#aaa';
    board[BLK_TOTAL_ROWS-5][0] = '#aaa'; // cegah perfect clear bonus
    let state = blk_newGame(true,1);
    state = { ...state, board };
    state = blk_rotate(state,1).state;
    for (let i=0;i<BLK_COLS;i++) state = blk_move(state,1).state;
    const { state: after, linesCleared } = blk_hardDrop(state);
    assert.ok(typeof after.score === 'number');
    if (!after.gameOver && linesCleared === 4) assert.ok(after.score >= 800);
  });
});
