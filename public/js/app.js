/**
 * app.js - Main Yuk! UI orchestrator
 * Menangani routing screen, rendering, dan input.
 */

'use strict';

// ─── Konstanta warna bola ────────────────────────────────────────────────────
const BS_BALL_COLORS = [
  '#e11d48','#0891b2','#16a34a','#d97706',
  '#7c3aed','#c2410c','#be185d','#0e7490',
  '#15803d','#ca8a04','#6d28d9','#ea580c',
];
const BS_BALL_SYMBOLS = ['★','●','▲','◆','■','✦','⬟','⬡','⬠','⊕','✿','⬢'];

// ─── Helpers localStorage ─────────────────────────────────────────────────────
function lsGet(key, def) {
  try { const v = localStorage.getItem(key); return v !== null ? JSON.parse(v) : def; }
  catch { return def; }
}
function lsSet(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

// ─── Navigasi screen ──────────────────────────────────────────────────────────
const screens = {};
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const el = document.getElementById('screen-' + id);
  if (el) {
    el.classList.add('active');
    el.scrollTop = 0;
  }
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function showToast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2000);
}

// ─── Haptic vibration (5) ─────────────────────────────────────────────────────
function vibrate(pattern) {
  try { navigator.vibrate?.(pattern); } catch {}
}

// ─── Confetti ─────────────────────────────────────────────────────────────────
let confettiAnim = null;
function launchConfetti() {
  const canvas = document.getElementById('confetti-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const pieces = [];
  const colors = ['#a855f7','#f59e0b','#22c55e','#3b82f6','#ec4899','#f97316'];
  for (let i = 0; i < 120; i++) {
    pieces.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      w: Math.random() * 8 + 4,
      h: Math.random() * 4 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3,
      vy: Math.random() * 4 + 2,
      angle: Math.random() * Math.PI * 2,
      va: (Math.random() - 0.5) * 0.2,
    });
  }
  if (confettiAnim) cancelAnimationFrame(confettiAnim);
  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pieces) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w/2, -p.h/2, p.w, p.h);
      ctx.restore();
      p.x += p.vx;
      p.y += p.vy;
      p.angle += p.va;
      p.vy += 0.08;
    }
    frame++;
    if (frame < 180) {
      confettiAnim = requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  draw();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MUTE HELPERS (1f)
// ═══════════════════════════════════════════════════════════════════════════════

function updateMuteBtn(btn) {
  if (!btn) return;
  btn.innerHTML = AudioEngine.isMuted()
    ? '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>'
    : '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  btn.setAttribute('aria-label', AudioEngine.isMuted() ? 'Nyalakan suara' : 'Matikan suara');
}

/** Update semua tombol mute sekaligus (1f) */
function updateAllMuteBtns() {
  updateMuteBtn(document.getElementById('btn-mute-home'));
  updateMuteBtn(document.getElementById('bs-btn-mute'));
  updateMuteBtn(document.getElementById('blok-btn-mute'));
}

// ═══════════════════════════════════════════════════════════════════════════════
// HOME SCREEN
// ═══════════════════════════════════════════════════════════════════════════════

function initHome() {
  // 1e: Preview Sortir Bola — render canvas 72×72
  const previewBSCanvas = document.getElementById('preview-bs-canvas');
  if (previewBSCanvas) {
    renderBSPreviewCanvas(previewBSCanvas);
  }

  // Preview mini Blok Jatuh (tetap div grid)
  const previewBlok = document.querySelector('.preview-blok');
  if (previewBlok) {
    const pattern = [
      [0,0,0,0,0],
      [0,1,1,0,0],
      [0,0,1,0,0],
      [0,0,1,1,0],
      [1,1,1,1,0],
      [1,0,0,1,1],
    ];
    const blokColors = ['#9B30CC','#00CFCF','#CC6600'];
    previewBlok.innerHTML = '';
    pattern.forEach(row => row.forEach((v,c) => {
      const cell = document.createElement('div');
      cell.className = 'preview-blok-cell' + (v ? ' filled' : '');
      if (v) cell.style.background = blokColors[(c + v) % 3];
      previewBlok.appendChild(cell);
    }));
  }

  // Update stats dari localStorage
  updateHomeStats();

  // 1f: update semua tombol mute saat init
  updateAllMuteBtns();

  // 1c: tap kartu Sortir Bola → langsung main level terakhir
  document.getElementById('btn-play-bs').addEventListener('click', () => {
    AudioEngine.play('click');
    startBSLevel(lsGet('bs_max_level', 1));
  });
  document.getElementById('btn-play-bs').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      AudioEngine.play('click');
      startBSLevel(lsGet('bs_max_level', 1));
    }
  });

  // 1c: tombol Pilih Level — stopPropagation agar tidak trigger kartu
  const btnPickLevel = document.getElementById('btn-bs-pick-level');
  if (btnPickLevel) {
    btnPickLevel.addEventListener('click', (e) => {
      e.stopPropagation();
      AudioEngine.play('click');
      openBSLevels();
    });
  }

  // 1d: tap kartu Blok Jatuh → langsung main dengan mode tersimpan
  document.getElementById('btn-play-blok').addEventListener('click', (e) => {
    // Pastikan klik bukan dari toggle kecepatan
    if (e.target.closest('.speed-toggle')) return;
    AudioEngine.play('click');
    startBlok(lsGet('blok_santai', true));
  });
  document.getElementById('btn-play-blok').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      AudioEngine.play('click');
      startBlok(lsGet('blok_santai', true));
    }
  });

  // 1d: toggle kecepatan Santai/Biasa
  initSpeedToggle();

  // Mute button home
  const muteBtn = document.getElementById('btn-mute-home');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      const muted = AudioEngine.toggleMute();
      lsSet('muted', muted);
      updateAllMuteBtns();
    });
  }
}

/** 1e: render preview Sortir Bola ke canvas 72×72 */
function renderBSPreviewCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const W = 72, H = 72;
  ctx.clearRect(0, 0, W, H);

  // 3 tabung, lebar 16px, tinggi 56px, 3-4 bola per tabung
  const tubeW = 16;
  const tubeH = 52;
  const ballD = 11;
  const gap   = 8;
  const totalW = 3 * tubeW + 2 * gap;
  const startX = (W - totalW) / 2;
  const tubeY  = H - 8 - tubeH;

  const tubeData = [
    [0, 2, 1],    // merah, hijau, biru
    [3, 0, 2, 1], // kuning, merah, hijau, biru
    [2, 3],       // hijau, kuning
  ];

  for (let t = 0; t < 3; t++) {
    const tx = startX + t * (tubeW + gap);
    // Outline tabung
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    // Kiri bawah → kiri atas
    ctx.moveTo(tx, tubeY);
    ctx.lineTo(tx, tubeY + tubeH - tubeW / 2);
    ctx.arcTo(tx, tubeY + tubeH, tx + tubeW / 2, tubeY + tubeH, tubeW / 2);
    ctx.arcTo(tx + tubeW, tubeY + tubeH, tx + tubeW, tubeY + tubeH - tubeW / 2, tubeW / 2);
    ctx.lineTo(tx + tubeW, tubeY);
    ctx.stroke();
    ctx.restore();

    // Bola dari bawah ke atas
    const balls = tubeData[t];
    for (let b = 0; b < balls.length; b++) {
      const colorIdx = balls[b];
      const ballX = tx + tubeW / 2;
      const ballY = tubeY + tubeH - 4 - (b + 0.5) * (ballD + 1);
      ctx.save();
      const grad = ctx.createRadialGradient(
        ballX - ballD * 0.2, ballY - ballD * 0.2, ballD * 0.1,
        ballX, ballY, ballD * 0.6
      );
      const baseColor = BS_BALL_COLORS[colorIdx];
      grad.addColorStop(0, 'rgba(255,255,255,0.7)');
      grad.addColorStop(0.4, baseColor);
      grad.addColorStop(1, baseColor);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ballX, ballY, ballD / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

/** 1d: inisialisasi toggle Santai/Biasa */
function initSpeedToggle() {
  const santai = lsGet('blok_santai', true);
  updateSpeedToggleUI(santai);

  document.getElementById('speed-pill-santai')?.addEventListener('click', (e) => {
    e.stopPropagation();
    lsSet('blok_santai', true);
    updateSpeedToggleUI(true);
  });
  document.getElementById('speed-pill-biasa')?.addEventListener('click', (e) => {
    e.stopPropagation();
    lsSet('blok_santai', false);
    updateSpeedToggleUI(false);
  });
}

function updateSpeedToggleUI(santai) {
  const pillSantai = document.getElementById('speed-pill-santai');
  const pillBiasa  = document.getElementById('speed-pill-biasa');
  if (!pillSantai || !pillBiasa) return;
  pillSantai.classList.toggle('active', santai);
  pillBiasa.classList.toggle('active', !santai);
}

function updateHomeStats() {
  const bsLevel = lsGet('bs_max_level', 1);
  const blokHi = lsGet('blok_hi', 0);
  const el1 = document.getElementById('home-bs-level');
  const el2 = document.getElementById('home-blok-hi');
  if (el1) el1.textContent = `Level ${bsLevel}`;
  if (el2) el2.textContent = `Skor ${blokHi.toLocaleString('id')}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// SORTIR BOLA
// ═══════════════════════════════════════════════════════════════════════════════

let bsState = null;
let bsSolverHint = null;
let bsShowSymbols = lsGet('bs_symbols', false);
let bsHintTubeIdx = null;

function openBSLevels() {
  const maxLevel = lsGet('bs_max_level', 1);
  const stars = lsGet('bs_stars', {});
  const grid = document.getElementById('bs-level-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let l = 1; l <= Math.max(maxLevel + 5, 30); l++) {
    const btn = document.createElement('button');
    const unlocked = l <= maxLevel;
    const isCurrent = l === maxLevel;
    btn.className = `level-btn ${unlocked ? (isCurrent ? 'current' : 'unlocked') : 'locked'}`;
    btn.setAttribute('aria-label', `Level ${l}${unlocked ? '' : ', terkunci'}`);

    if (!unlocked) {
      // 3: gembok SVG untuk yang terkunci
      const lock = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      lock.setAttribute('width', '10');
      lock.setAttribute('height', '10');
      lock.setAttribute('viewBox', '0 0 24 24');
      lock.setAttribute('fill', 'currentColor');
      lock.style.opacity = '0.5';
      lock.innerHTML = '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>';
      btn.appendChild(lock);
    }

    const numSpan = document.createElement('span');
    numSpan.textContent = l;
    btn.appendChild(numSpan);

    // 3: hanya bintang isi, gold, 0.55rem
    if (unlocked && stars[l]) {
      const s = document.createElement('div');
      s.className = 'stars';
      s.textContent = '★'.repeat(stars[l]);
      btn.appendChild(s);
    }

    if (unlocked) {
      btn.addEventListener('click', () => {
        AudioEngine.play('click');
        startBSLevel(l);
      });
    }
    grid.appendChild(btn);
  }
  showScreen('bs-levels');
}

function startBSLevel(level) {
  bsState = bs_newGame(level);
  bsSolverHint = null;
  bsHintTubeIdx = null;
  renderBS();
  showScreen('bs');
  document.getElementById('bs-level-label').textContent = `Level ${level}`;
  document.getElementById('bs-moves').textContent = '0';
  // Hitung par di background (lazy)
  setTimeout(() => {
    bsState = { ...bsState, parMoves: bs_calcPar(bsState) };
  }, 50);
}

function renderBS() {
  const parEl = document.getElementById('bs-par');
  if (parEl && bsState) parEl.textContent = bsState.parMoves ? `Selesai dalam ${Math.ceil(bsState.parMoves * 1.2)} gerakan atau kurang buat dapat 3 bintang.` : '';
  if (!bsState) return;
  const board = bsState.board;
  const tubesEl = document.getElementById('bs-tubes');
  if (!tubesEl) return;
  const nTubes = board.length;
  const perRow = nTubes <= 7 ? nTubes : Math.ceil(nTubes / 2);
  const tubeW = Math.min(64, Math.floor((344 - (perRow - 1) * 8) / perRow));
  tubesEl.style.setProperty('--tube-w', tubeW + 'px');
  tubesEl.style.setProperty('--ball', (tubeW - 9) + 'px');

  // Kalau jumlah tabung berubah, rebuild
  if (tubesEl.children.length !== board.length) {
    tubesEl.innerHTML = '';
    board.forEach((_, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'bs-tube-wrap';
      wrap.setAttribute('tabindex', '0');
      wrap.setAttribute('role', 'button');
      wrap.setAttribute('aria-label', `Tabung ${i + 1}`);
      wrap.dataset.idx = i;
      const tube = document.createElement('div');
      tube.className = 'bs-tube';
      tube.dataset.idx = i;
      wrap.appendChild(tube);
      wrap.addEventListener('click', () => onBSTap(i));
      wrap.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onBSTap(i); }
      });
      tubesEl.appendChild(wrap);
    });
  }

  // Update tiap tabung
  board.forEach((tube, i) => {
    const wrap = tubesEl.children[i];
    const tubeEl = wrap.querySelector('.bs-tube');
    const done = bs_isTubeDone(tube);
    tubeEl.classList.toggle('selected', bsState.selected === i);
    tubeEl.classList.toggle('done', done);

    // Render bola
    tubeEl.innerHTML = '';
    tube.forEach((color, bi) => {
      const ball = document.createElement('div');
      ball.className = `bs-ball ball-${color}${bsShowSymbols ? ' show-symbol' : ''}`;
      ball.dataset.color = color;
      const sym = document.createElement('span');
      sym.className = 'ball-symbol';
      sym.textContent = BS_BALL_SYMBOLS[color] || color;
      ball.appendChild(sym);
      tubeEl.appendChild(ball);
    });

    // Hint highlight
    if (bsHintTubeIdx !== null) {
      if (Array.isArray(bsHintTubeIdx)) {
        if (bsHintTubeIdx.includes(i)) tubeEl.style.boxShadow = '0 0 20px rgba(251,191,36,0.8)';
        else tubeEl.style.boxShadow = '';
      }
    } else {
      tubeEl.style.boxShadow = '';
    }
  });

  document.getElementById('bs-moves').textContent = bsState.moves;
  // Update tombol extra tube
  const btnExtra = document.getElementById('bs-btn-extra');
  if (btnExtra) btnExtra.disabled = bsState.extraTubeUsed;
}

// 2d: Animasi bola arc
function animateBallArc(fromIdx, toIdx, count) {
  const tubesEl = document.getElementById('bs-tubes');
  if (!tubesEl) return Promise.resolve();

  const fromWrap = tubesEl.children[fromIdx];
  const toWrap   = tubesEl.children[toIdx];
  if (!fromWrap || !toWrap) return Promise.resolve();

  const fromTube = fromWrap.querySelector('.bs-tube');
  const toTube   = toWrap.querySelector('.bs-tube');
  if (!fromTube || !toTube) return Promise.resolve();

  const fromRect = fromTube.getBoundingClientRect();
  const toRect   = toTube.getBoundingClientRect();

  // Posisi "atas" tiap tabung
  const fromX = fromRect.left + fromRect.width / 2;
  const fromY = fromRect.top + 20;
  const toX   = toRect.left + toRect.width / 2;
  const toY   = toRect.top + 20;

  // Warna bola yang dipindahkan — ambil dari state sebelum render
  // Gunakan warna tabung "from" sebelum dipindahkan; fallback ke warna umum
  const colorClass = fromTube.querySelector('.bs-ball')?.className || 'bs-ball ball-0';

  const animations = [];

  for (let n = 0; n < count; n++) {
    const el = document.createElement('div');
    el.className = colorClass + ' flying-arc';
    el.style.cssText = `
      position: fixed;
      width: 38px;
      height: 38px;
      border-radius: 50%;
      pointer-events: none;
      z-index: 1000;
      left: ${fromX - 19}px;
      top:  ${fromY - 19}px;
      box-shadow: inset -4px -4px 8px rgba(0,0,0,0.3),
                  inset 2px 2px 6px rgba(255,255,255,0.4),
                  0 2px 4px rgba(0,0,0,0.3);
    `;
    document.body.appendChild(el);

    const midX = (fromX + toX) / 2;
    const midY = Math.min(fromY, toY) - 60 - n * 8;

    const anim = el.animate([
      { left: `${fromX - 19}px`, top: `${fromY - 19}px`, offset: 0 },
      { left: `${midX - 19}px`,  top: `${midY - 19}px`,  offset: 0.45 },
      { left: `${toX - 19}px`,   top: `${toY - 19}px`,   offset: 1 },
    ], {
      duration: 280,
      delay: n * 40,
      easing: 'cubic-bezier(0.4,0,0.2,1)',
      fill: 'forwards',
    });

    animations.push(anim.finished.then(() => el.remove()));
  }

  return Promise.all(animations);
}

function onBSTap(idx) {
  if (!bsState) return;
  const result = bs_tap(bsState, idx);
  bsState = result.state;
  bsHintTubeIdx = null;

  switch (result.event) {
    case 'select':
      AudioEngine.play('pop');
      renderBS();
      break;
    case 'deselect':
      renderBS();
      break;
    case 'moved':
    case 'done_tube':
      AudioEngine.play('click');
      // 2d: renderBS segera, lalu overlay animasi arc
      renderBS();
      if (result.movedFrom !== undefined && result.movedTo !== undefined) {
        animateBallArc(result.movedFrom, result.movedTo, result.movedCount || 1);
      }
      if (result.event === 'done_tube') {
        AudioEngine.play('chime');
      }
      break;
    case 'illegal_switch':
      AudioEngine.play('click');
      renderBS();
      break;
    case 'won':
      AudioEngine.play('win');
      renderBS();
      if (result.movedFrom !== undefined && result.movedTo !== undefined) {
        animateBallArc(result.movedFrom, result.movedTo, result.movedCount || 1);
      }
      onBSWin();
      break;
    case 'illegal':
      // Goyang tabung
      if (idx < bsState.board.length) {
        const tubeEl = document.getElementById('bs-tubes')?.children[idx]?.querySelector('.bs-tube');
        if (tubeEl) {
          tubeEl.classList.remove('shake');
          void tubeEl.offsetWidth; // force reflow
          tubeEl.classList.add('shake');
          tubeEl.addEventListener('animationend', () => tubeEl.classList.remove('shake'), { once: true });
        }
      }
      AudioEngine.play('reject');
      renderBS();
      break;
    default:
      renderBS();
  }
}

function onBSWin() {
  const moves = bsState.moves;
  const par = bsState.parMoves;
  const stars = bs_calcStars(moves, par);
  const level = bsState.level;

  // Simpan progress
  const maxLevel = lsGet('bs_max_level', 1);
  if (level >= maxLevel) lsSet('bs_max_level', level + 1);
  const allStars = lsGet('bs_stars', {});
  if (!allStars[level] || allStars[level] < stars) allStars[level] = stars;
  lsSet('bs_stars', allStars);
  lsSet('bs_current_level', level + 1);

  // 5: haptic menang
  vibrate([50, 50, 100]);

  launchConfetti();

  // Tampilkan modal
  setTimeout(() => {
    showBSWinModal(level, moves, par, stars);
  }, 400);
}

function showBSWinModal(level, moves, par, stars) {
  document.getElementById('bs-win-level').textContent = `Level ${level}`;
  document.getElementById('bs-win-moves').textContent = moves;
  document.getElementById('bs-win-par').textContent = par !== null ? par : '—';

  const starEls = document.querySelectorAll('#bs-win-modal .star');
  starEls.forEach((s, i) => {
    setTimeout(() => {
      s.classList.toggle('earned', i < stars);
    }, i * 150);
  });

  document.getElementById('bs-modal-backdrop').classList.add('active');
}

function bsNextLevel() {
  document.getElementById('bs-modal-backdrop').classList.remove('active');
  startBSLevel(bsState.level + 1);
}
function bsReplayLevel() {
  document.getElementById('bs-modal-backdrop').classList.remove('active');
  startBSLevel(bsState.level);
}
function bsGoLevels() {
  document.getElementById('bs-modal-backdrop').classList.remove('active');
  openBSLevels();
}

function initBS() {
  // Toolbar
  document.getElementById('bs-btn-undo')?.addEventListener('click', () => {
    AudioEngine.play('click');
    if (!bsState) return;
    const { state, event } = bs_undo(bsState);
    bsState = state;
    bsHintTubeIdx = null;
    if (event === 'no_history') showToast('Tidak ada gerakan untuk di-undo');
    renderBS();
  });
  document.getElementById('bs-btn-restart')?.addEventListener('click', () => {
    AudioEngine.play('click');
    if (!bsState) return;
    startBSLevel(bsState.level);
  });
  document.getElementById('bs-btn-hint')?.addEventListener('click', () => {
    AudioEngine.play('click');
    showBSHint();
  });
  document.getElementById('bs-btn-extra')?.addEventListener('click', () => {
    AudioEngine.play('click');
    if (!bsState) return;
    const { state, event } = bs_addExtraTube(bsState);
    bsState = state;
    if (event === 'already_used') showToast('Sudah dipakai!');
    renderBS();
  });
  document.getElementById('bs-btn-symbols')?.addEventListener('click', () => {
    bsShowSymbols = !bsShowSymbols;
    lsSet('bs_symbols', bsShowSymbols);
    const btn = document.getElementById('bs-btn-symbols');
    if (btn) btn.textContent = bsShowSymbols ? '⊕✓' : '⊕';
    renderBS();
  });
  document.getElementById('bs-btn-back')?.addEventListener('click', () => {
    AudioEngine.play('click');
    openBSLevels();
  });
  document.getElementById('bs-btn-mute')?.addEventListener('click', () => {
    const muted = AudioEngine.toggleMute();
    lsSet('muted', muted);
    updateAllMuteBtns();
  });

  // Modal buttons
  document.getElementById('bs-btn-next')?.addEventListener('click', bsNextLevel);
  document.getElementById('bs-btn-replay')?.addEventListener('click', bsReplayLevel);
  document.getElementById('bs-btn-levels')?.addEventListener('click', bsGoLevels);
  document.getElementById('bs-modal-backdrop')?.addEventListener('click', e => {
    if (e.target === document.getElementById('bs-modal-backdrop')) bsGoLevels();
  });

  // Level select back
  document.getElementById('bs-levels-back')?.addEventListener('click', () => {
    AudioEngine.play('click');
    showScreen('home');
    updateHomeStats();
  });

  // Keyboard
  document.addEventListener('keydown', onBSKey);
}

function showBSHint() {
  if (!bsState) return;
  // Jalankan solver dari posisi sekarang
  const sol = bs_solve(bsState.board.map(t => [...t]));
  if (!sol || sol.length === 0) {
    showToast('Posisi buntu! Coba Balik atau Ulang.');
    return;
  }
  const { from, to } = sol[0];
  bsHintTubeIdx = [from, to];
  renderBS();
  setTimeout(() => { bsHintTubeIdx = null; renderBS(); }, 2000);
}

function onBSKey(e) {
  const activeScreen = document.querySelector('.screen.active');
  if (!activeScreen || activeScreen.id !== 'screen-bs') return;
  if (!bsState) return;

  const board = bsState.board;
  const n = board.length;

  switch (e.key) {
    case 'ArrowLeft': {
      e.preventDefault();
      const focused = document.activeElement?.closest('.bs-tube-wrap');
      if (focused) {
        const idx = parseInt(focused.dataset.idx);
        const prev = document.querySelector(`.bs-tube-wrap[data-idx="${idx - 1}"]`);
        if (prev) prev.focus();
      } else {
        document.querySelector('.bs-tube-wrap')?.focus();
      }
      break;
    }
    case 'ArrowRight': {
      e.preventDefault();
      const focused = document.activeElement?.closest('.bs-tube-wrap');
      if (focused) {
        const idx = parseInt(focused.dataset.idx);
        const next = document.querySelector(`.bs-tube-wrap[data-idx="${idx + 1}"]`);
        if (next) next.focus();
      } else {
        document.querySelector('.bs-tube-wrap')?.focus();
      }
      break;
    }
    case 'Enter':
    case ' ': {
      e.preventDefault();
      const focused = document.activeElement?.closest('.bs-tube-wrap');
      if (focused) onBSTap(parseInt(focused.dataset.idx));
      break;
    }
    case 'u':
    case 'U': {
      const { state, event } = bs_undo(bsState);
      bsState = state;
      bsHintTubeIdx = null;
      if (event === 'no_history') showToast('Tidak ada gerakan');
      renderBS();
      break;
    }
    case 'r':
    case 'R': {
      startBSLevel(bsState.level);
      break;
    }
    case 'h':
    case 'H': {
      showBSHint();
      break;
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// BLOK JATUH
// ═══════════════════════════════════════════════════════════════════════════════

let blokState = null;
let blokRaf = null;
let blokLastTime = 0;
let blokCanvas = null;
let blokCtx = null;
const CELL_SIZE = 28; // px per cell, akan disesuaikan

// DAS / ARR
const DAS = 167;
const ARR = 33;
let dasTimer = 0;
let arrTimer = 0;
let heldDir = 0;
let softDropActive = false;

// Touch gesture
let touchStartX = 0;
let touchStartY = 0;
let touchStartTime = 0;
let touchMoved = false;

function openBlokStart() {
  // 1d: tidak dipakai lagi, tapi referensi tetap ada (modal disembunyikan)
  document.getElementById('blok-start-backdrop').classList.add('active');
}

function startBlok(santai) {
  // Pastikan modal tersembunyi
  const backdrop = document.getElementById('blok-start-backdrop');
  if (backdrop) backdrop.classList.remove('active');

  blokState = blk_newGame(santai, Date.now());
  if (blokRaf) cancelAnimationFrame(blokRaf);
  blokLastTime = performance.now();
  dasTimer = 0; arrTimer = 0; heldDir = 0; softDropActive = false;
  resizeBlokCanvas();
  renderBlok();
  blokRaf = requestAnimationFrame(blokLoop);
  showScreen('blok');
}

// 4a: Hitung ukuran canvas berdasarkan tinggi tersedia
function resizeBlokCanvas() {
  blokCanvas = document.getElementById('blok-canvas');
  if (!blokCanvas) return;
  // Layout: screen padding 8+8=16px, 2 side panels 60px each, 2 gaps 6px each = 148px fixed
  // Canvas width available = viewport_width - 148
  const sidePanels = 64 * 2 + 6 * 2 + 16; // 156px
  const availW = Math.max(window.innerWidth - sidePanels, 180);
  // Tinggi: viewport - top-bar(56) - controls(60) - padding(16) - gaps(24)
  const reserved = 56 + 64 + 64 + 44 + 16 + 24; // topbar+controls+hard+howto+padding+gaps
  const availH = Math.max(window.innerHeight - reserved, 300);
  const csByW = Math.floor(availW / BLK_COLS);
  const csByH = Math.floor(availH / BLK_ROWS);
  const cs = Math.min(csByW, csByH, 30);
  blokCanvas.width  = cs * BLK_COLS;
  blokCanvas.height = cs * BLK_ROWS;
  blokCanvas.dataset.cell = cs;
  blokCtx = blokCanvas.getContext('2d');
}

function getCS() {
  return parseInt(blokCanvas?.dataset.cell || '28');
}

function blokLoop(ts) {
  const dt = Math.min(ts - blokLastTime, 100); // cap 100ms
  blokLastTime = ts;

  if (!blokState.paused && !blokState.gameOver) {
    // DAS / ARR
    if (heldDir !== 0) {
      dasTimer += dt;
      if (dasTimer >= DAS) {
        arrTimer += dt;
        while (arrTimer >= ARR) {
          arrTimer -= ARR;
          const r = blk_move(blokState, heldDir);
          blokState = r.state;
        }
      }
    }

    // Soft drop
    if (softDropActive) {
      const r = blk_softDrop(blokState);
      blokState = r.state;
    }

    // Gravity
    const gt = blk_gravityTick(blokState, dt);
    blokState = gt.state;
    if (gt.event === 'game_over') {
      onBlokGameOver();
    } else if (gt.event === 'locked') {
      afterBlokLock(gt.linesCleared, gt.action);
    }
  }

  renderBlok();
  if (!blokState.gameOver) {
    blokRaf = requestAnimationFrame(blokLoop);
  }
}

function afterBlokLock(linesCleared, action) {
  // 5: haptic
  if (linesCleared > 0) {
    vibrate(linesCleared >= 4 ? [50, 30, 50] : 40);
  } else {
    vibrate(30);
  }

  if (linesCleared >= 4) AudioEngine.play('quad');
  else if (linesCleared >= 1) AudioEngine.play('clear');
  else AudioEngine.play('thud');
  if (action) showBlokAction(action);
  updateBlokHUD();
}

function showBlokAction(text) {
  const wrap = document.getElementById('blok-canvas-wrap');
  if (!wrap) return;
  document.querySelectorAll('.blok-action-popup').forEach(e => e.remove());
  const el = document.createElement('div');
  el.className = 'blok-action-popup';
  el.textContent = text;
  wrap.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

function onBlokGameOver() {
  if (blokRaf) cancelAnimationFrame(blokRaf);
  AudioEngine.play('gameOver');

  // 5: haptic game over
  vibrate([80, 40, 80]);

  const hi = lsGet('blok_hi', 0);
  const isNew = blokState.score > hi;
  if (isNew) lsSet('blok_hi', blokState.score);

  document.getElementById('blok-gameover-score').textContent = blokState.score.toLocaleString('id');
  document.getElementById('blok-gameover-lines').textContent = blokState.lines;
  document.getElementById('blok-gameover-level').textContent = blokState.level;
  document.getElementById('blok-gameover-hi').textContent = Math.max(hi, blokState.score).toLocaleString('id');
  document.getElementById('blok-gameover-new').style.display = isNew ? '' : 'none';
  document.getElementById('blok-gameover-backdrop').classList.add('active');
}

function updateBlokHUD() {
  if (!blokState) return;
  const el = id => document.getElementById(id);
  el('blok-score')?.setAttribute('data-val', blokState.score);
  if (el('blok-score')) el('blok-score').textContent = blokState.score.toLocaleString('id');
  if (el('blok-lines')) el('blok-lines').textContent = blokState.lines;
  if (el('blok-level')) el('blok-level').textContent = blokState.level;
  const hi = lsGet('blok_hi', 0);
  if (el('blok-hi')) el('blok-hi').textContent = Math.max(hi, blokState.score).toLocaleString('id');

  // Render hold mini
  renderBlokMini('blok-hold-canvas', blokState.hold);
  // Render next minis
  for (let i = 0; i < 3; i++) {
    renderBlokMini(`blok-next-canvas-${i}`, blokState.queue[i] || null);
  }
}

function renderBlokMini(canvasId, pieceId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  // Panel lebar 60px, padding 6px kiri+kanan = 48px; CS=11 → 4×11=44px muat
  const CS = 11;
  canvas.width  = CS * 4;
  canvas.height = CS * 3;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!pieceId) return;
  const piece = BLK_PIECES[pieceId];
  const cells = blk_getCells(piece, 0);
  const minC = Math.min(...cells.map(c => c[0]));
  const minR = Math.min(...cells.map(c => c[1]));
  const maxC = Math.max(...cells.map(c => c[0]));
  const maxR = Math.max(...cells.map(c => c[1]));
  // Centre piece dalam canvas
  const offX = Math.floor((canvas.width  - (maxC - minC + 1) * CS) / 2);
  const offY = Math.floor((canvas.height - (maxR - minR + 1) * CS) / 2);
  cells.forEach(([dc, dr]) => {
    const x = offX + (dc - minC) * CS;
    const y = offY + (dr - minR) * CS;
    drawBlokCell(ctx, x, y, CS, piece.color);
  });
}

function renderBlok() {
  if (!blokCanvas || !blokCtx || !blokState) return;
  const ctx = blokCtx;
  const CS = getCS();
  const W = blokCanvas.width;
  const H = blokCanvas.height;
  const board = blokState.board;
  const piece = blokState.piece;

  // Background
  ctx.fillStyle = '#1b0f38';
  ctx.fillRect(0, 0, W, H);

  // Grid lines (subtle)
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  for (let r = 0; r < BLK_ROWS; r++) {
    ctx.beginPath(); ctx.moveTo(0, r * CS); ctx.lineTo(W, r * CS); ctx.stroke();
  }
  for (let c = 0; c <= BLK_COLS; c++) {
    ctx.beginPath(); ctx.moveTo(c * CS, 0); ctx.lineTo(c * CS, H); ctx.stroke();
  }

  // Board cells (hanya baris visible: BUFFER..TOTAL_ROWS)
  for (let r = BLK_BUFFER; r < BLK_TOTAL_ROWS; r++) {
    for (let c = 0; c < BLK_COLS; c++) {
      const color = board[r][c];
      if (color) {
        const px = c * CS;
        const py = (r - BLK_BUFFER) * CS;
        drawBlokCell(ctx, px, py, CS, color);
      }
    }
  }

  // Ghost piece (4e: lebih terang)
  if (piece && !blokState.gameOver) {
    const ghostY = blk_ghostY(board, piece.cells, piece.x, piece.y);
    const color = BLK_PIECES[piece.id].color;
    piece.cells.forEach(([dc, dr]) => {
      const r = ghostY + dr;
      const c = piece.x + dc;
      if (r >= BLK_BUFFER && r < BLK_TOTAL_ROWS) {
        const px = c * CS;
        const py = (r - BLK_BUFFER) * CS;
        // 4e: fill semi-transparan
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.12;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(px + 1, py + 1, CS - 2, CS - 2, 3);
        } else {
          ctx.rect(px + 1, py + 1, CS - 2, CS - 2);
        }
        ctx.fill();
        // 4e: stroke lebih terang
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(px + 1, py + 1, CS - 2, CS - 2, 3);
        } else {
          ctx.rect(px + 1, py + 1, CS - 2, CS - 2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    });
  }

  // Active piece
  if (piece && !blokState.gameOver) {
    const color = BLK_PIECES[piece.id].color;
    piece.cells.forEach(([dc, dr]) => {
      const r = piece.y + dr;
      const c = piece.x + dc;
      if (r >= BLK_BUFFER && r < BLK_TOTAL_ROWS) {
        drawBlokCell(ctx, c * CS, (r - BLK_BUFFER) * CS, CS, color);
      }
    });
  }

  // Pause overlay canvas (handled by DOM)
  updateBlokHUD();
}

function drawBlokCell(ctx, x, y, cs, color) {
  const r = 3;
  ctx.fillStyle = color;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x + 1, y + 1, cs - 2, cs - 2, r);
  } else {
    ctx.rect(x + 1, y + 1, cs - 2, cs - 2);
  }
  ctx.fill();
  // Highlight (glassmorphism)
  const grad = ctx.createLinearGradient(x, y, x + cs, y + cs);
  grad.addColorStop(0, 'rgba(255,255,255,0.35)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.1)');
  grad.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x + 1, y + 1, cs - 2, cs - 2, r);
  } else {
    ctx.rect(x + 1, y + 1, cs - 2, cs - 2);
  }
  ctx.fill();
}

function initBlok() {
  // Start backdrop buttons — tetap ada karena ada referensi getElementById
  document.getElementById('blok-btn-santai')?.addEventListener('click', () => {
    AudioEngine.play('click');
    startBlok(true);
  });
  document.getElementById('blok-btn-biasa')?.addEventListener('click', () => {
    AudioEngine.play('click');
    startBlok(false);
  });
  document.getElementById('blok-start-cancel')?.addEventListener('click', () => {
    document.getElementById('blok-start-backdrop').classList.remove('active');
  });
  document.getElementById('blok-start-backdrop')?.addEventListener('click', e => {
    if (e.target === document.getElementById('blok-start-backdrop'))
      document.getElementById('blok-start-backdrop').classList.remove('active');
  });

  // Back button di blok screen → pause + tampilkan pause overlay
  document.getElementById('blok-btn-back-home')?.addEventListener('click', () => {
    if (blokState && !blokState.gameOver && !blokState.paused) {
      blokState = blk_togglePause(blokState);
    }
    document.getElementById('blok-pause-overlay').classList.add('active');
  });

  // Controls
  document.getElementById('blok-btn-left')?.addEventListener('pointerdown', () => {
    AudioEngine.play('click');
    if (!blokState) return;
    blokState = blk_move(blokState, -1).state;
    heldDir = -1; dasTimer = 0; arrTimer = 0;
  });
  document.getElementById('blok-btn-right')?.addEventListener('pointerdown', () => {
    AudioEngine.play('click');
    if (!blokState) return;
    blokState = blk_move(blokState, 1).state;
    heldDir = 1; dasTimer = 0; arrTimer = 0;
  });
  document.getElementById('blok-btn-left')?.addEventListener('pointerup', stopDAS);
  document.getElementById('blok-btn-right')?.addEventListener('pointerup', stopDAS);
  document.getElementById('blok-btn-left')?.addEventListener('pointerleave', stopDAS);
  document.getElementById('blok-btn-right')?.addEventListener('pointerleave', stopDAS);

  document.getElementById('blok-btn-rotate')?.addEventListener('click', () => {
    AudioEngine.play('rotate');
    if (!blokState) return;
    blokState = blk_rotate(blokState, 1).state;
  });
  document.getElementById('blok-btn-rotate-ccw')?.addEventListener('click', () => {
    AudioEngine.play('rotate');
    if (!blokState) return;
    blokState = blk_rotate(blokState, -1).state;
  });
  document.getElementById('blok-btn-down')?.addEventListener('pointerdown', () => {
    softDropActive = true;
  });
  document.getElementById('blok-btn-down')?.addEventListener('pointerup', () => { softDropActive = false; });
  document.getElementById('blok-btn-down')?.addEventListener('pointerleave', () => { softDropActive = false; });
  document.getElementById('blok-btn-hard')?.addEventListener('click', () => {
    AudioEngine.play('thud');
    if (!blokState) return;
    const r = blk_hardDrop(blokState);
    blokState = r.state;
    if (r.event === 'game_over') onBlokGameOver();
    else afterBlokLock(r.linesCleared, r.action);
  });
  document.getElementById('blok-btn-hold')?.addEventListener('click', () => {
    AudioEngine.play('hold');
    if (!blokState) return;
    const r = blk_hold(blokState);
    blokState = r.state;
    if (r.event === 'game_over') onBlokGameOver();
  });
  document.getElementById('blok-btn-pause')?.addEventListener('click', toggleBlokPause);
  document.getElementById('blok-pause-resume')?.addEventListener('click', toggleBlokPause);
  document.getElementById('blok-pause-home')?.addEventListener('click', () => {
    if (blokRaf) cancelAnimationFrame(blokRaf);
    document.getElementById('blok-pause-overlay').classList.remove('active');
    showScreen('home');
    updateHomeStats();
  });
  document.getElementById('blok-btn-mute')?.addEventListener('click', () => {
    const muted = AudioEngine.toggleMute();
    lsSet('muted', muted);
    updateAllMuteBtns();
  });

  // Game over modal
  document.getElementById('blok-gameover-again')?.addEventListener('click', () => {
    document.getElementById('blok-gameover-backdrop').classList.remove('active');
    // 1d: langsung mulai dengan mode tersimpan
    startBlok(lsGet('blok_santai', true));
  });
  document.getElementById('blok-gameover-home')?.addEventListener('click', () => {
    document.getElementById('blok-gameover-backdrop').classList.remove('active');
    showScreen('home');
    updateHomeStats();
  });

  // Touch gestures on canvas
  const canvas = document.getElementById('blok-canvas');
  if (canvas) {
    canvas.addEventListener('touchstart', onBlokTouchStart, { passive: true });
    canvas.addEventListener('touchend', onBlokTouchEnd, { passive: true });
    canvas.addEventListener('touchmove', onBlokTouchMove, { passive: true });
  }

  // Auto-pause on visibility
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && blokState && !blokState.paused && !blokState.gameOver) {
      const activeScreen = document.querySelector('.screen.active');
      if (activeScreen?.id === 'screen-blok') toggleBlokPause();
    }
  });

  // Keyboard
  document.addEventListener('keydown', onBlokKeyDown);
  document.addEventListener('keyup', onBlokKeyUp);
}

function stopDAS() { heldDir = 0; dasTimer = 0; arrTimer = 0; }

function toggleBlokPause() {
  if (!blokState || blokState.gameOver) return;
  blokState = blk_togglePause(blokState);
  document.getElementById('blok-pause-overlay').classList.toggle('active', blokState.paused);
}

// Touch gestures
function onBlokTouchStart(e) {
  const t = e.changedTouches[0];
  touchStartX = t.clientX;
  touchStartY = t.clientY;
  touchStartTime = Date.now();
  touchMoved = false;
}
function onBlokTouchMove(e) {
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;
  if (Math.abs(dx) > 12 || Math.abs(dy) > 12) touchMoved = true;

  // Soft drop: geser bawah
  if (dy > 20 && Math.abs(dx) < 30) {
    softDropActive = true;
  } else {
    softDropActive = false;
  }
}
function onBlokTouchEnd(e) {
  softDropActive = false;
  if (!blokState || blokState.paused) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStartX;
  const dy = t.clientY - touchStartY;
  const dt = Date.now() - touchStartTime;

  // Flick bawah cepat = hard drop
  if (dy > 60 && dt < 300 && Math.abs(dx) < 40) {
    AudioEngine.play('thud');
    const r = blk_hardDrop(blokState);
    blokState = r.state;
    if (r.event === 'game_over') onBlokGameOver();
    else afterBlokLock(r.linesCleared, r.action);
    return;
  }

  if (!touchMoved) {
    // Tap = putar
    AudioEngine.play('rotate');
    blokState = blk_rotate(blokState, 1).state;
    return;
  }

  // Geser kiri/kanan
  const CS = getCS();
  const cells = Math.round(dx / CS);
  if (Math.abs(cells) >= 1 && Math.abs(dy) < 40) {
    for (let i = 0; i < Math.abs(cells); i++) {
      blokState = blk_move(blokState, Math.sign(cells)).state;
    }
  }
}

// Keyboard
const blokKeysDown = new Set();
function onBlokKeyDown(e) {
  const activeScreen = document.querySelector('.screen.active');
  if (!activeScreen || activeScreen.id !== 'screen-blok') return;
  if (!blokState) return;
  if (blokKeysDown.has(e.code)) return;
  blokKeysDown.add(e.code);

  if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); toggleBlokPause(); return; }
  if (blokState.paused) return;

  switch (e.code) {
    case 'ArrowLeft':
      e.preventDefault();
      blokState = blk_move(blokState, -1).state;
      heldDir = -1; dasTimer = 0; arrTimer = 0;
      break;
    case 'ArrowRight':
      e.preventDefault();
      blokState = blk_move(blokState, 1).state;
      heldDir = 1; dasTimer = 0; arrTimer = 0;
      break;
    case 'ArrowDown':
      e.preventDefault();
      softDropActive = true;
      break;
    case 'Space':
      e.preventDefault();
      {
        const r = blk_hardDrop(blokState);
        blokState = r.state;
        if (r.event === 'game_over') onBlokGameOver();
        else afterBlokLock(r.linesCleared, r.action);
      }
      break;
    case 'ArrowUp':
    case 'KeyX':
      e.preventDefault();
      AudioEngine.play('rotate');
      blokState = blk_rotate(blokState, 1).state;
      break;
    case 'KeyZ':
      e.preventDefault();
      AudioEngine.play('rotate');
      blokState = blk_rotate(blokState, -1).state;
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      e.preventDefault();
      {
        AudioEngine.play('hold');
        const r = blk_hold(blokState);
        blokState = r.state;
        if (r.event === 'game_over') onBlokGameOver();
      }
      break;
  }
}
function onBlokKeyUp(e) {
  blokKeysDown.delete(e.code);
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') stopDAS();
  if (e.code === 'ArrowDown') softDropActive = false;
}

// ═══════════════════════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  // Load mute preference
  const savedMute = lsGet('muted', false);
  if (savedMute) AudioEngine.mute();

  // Init semua screen
  initHome();
  initBS();
  initBlok();

  // Tampilkan home
  showScreen('home');

  // 1f: update semua tombol mute
  updateAllMuteBtns();

  // Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // Resize + orientationchange handler
  const onResize = () => {
    if (document.getElementById('screen-blok')?.classList.contains('active')) {
      resizeBlokCanvas();
      renderBlok();
    }
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => {
    // Tunggu sebentar agar browser selesai ubah dimensi
    setTimeout(onResize, 150);
  });
});
