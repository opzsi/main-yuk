/**
 * audio.js - WebAudio sound engine untuk Main Yuk!
 * Default nyala, baru bunyi setelah interaksi pertama.
 * Tombol mute tersedia.
 */

'use strict';

(function() {
  let ctx = null;
  let muted = false;
  let ready = false;
  let masterGain = null;

  function ensureCtx() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = ctx.createGain();
        masterGain.gain.value = muted ? 0 : 0.5;
        masterGain.connect(ctx.destination);
      } catch(e) {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
    return ctx;
  }

  function unlock() {
    if (ready) return;
    ready = true;
    ensureCtx();
  }

  // Buat oscilator sederhana
  function playTone(freq, type, duration, gain = 0.3, startDelay = 0) {
    const c = ensureCtx();
    if (!c || muted) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.connect(g);
      g.connect(masterGain);
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, c.currentTime + startDelay);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + startDelay + duration);
      osc.start(c.currentTime + startDelay);
      osc.stop(c.currentTime + startDelay + duration);
    } catch(e) {}
  }

  // ─── Suara ────────────────────────────────────────────────────────────────

  const sounds = {
    /** Pop saat bola terangkat */
    pop() {
      playTone(600, 'sine', 0.08, 0.2);
    },
    /** Klik saat bola mendarat */
    click() {
      playTone(300, 'triangle', 0.06, 0.15);
    },
    /** Suara ceria saat tabung selesai */
    chime() {
      playTone(880, 'sine', 0.15, 0.3);
      playTone(1100, 'sine', 0.12, 0.2, 0.1);
      playTone(1320, 'sine', 0.1, 0.25, 0.2);
    },
    /** Gerakan ilegal - penolakan lembut */
    reject() {
      playTone(200, 'sawtooth', 0.08, 0.1);
    },
    /** Menang level ball sort */
    win() {
      [523, 659, 784, 1047].forEach((f, i) => {
        playTone(f, 'sine', 0.3, 0.3, i * 0.12);
      });
    },
    /** Blok mendarat */
    thud() {
      const c = ensureCtx();
      if (!c || muted) return;
      try {
        const buf = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (data.length * 0.2));
        }
        const src = c.createBufferSource();
        src.buffer = buf;
        const g = c.createGain();
        g.gain.value = 0.25;
        src.connect(g);
        g.connect(masterGain);
        src.start();
      } catch(e) {}
    },
    /** Baris terhapus */
    clear() {
      playTone(440, 'square', 0.08, 0.2);
      playTone(660, 'square', 0.07, 0.15, 0.06);
    },
    /** Multi-baris clear (quad) */
    quad() {
      [220, 330, 440, 660, 880].forEach((f, i) => {
        playTone(f, 'square', 0.15, 0.25, i * 0.04);
      });
    },
    /** Hold piece */
    hold() {
      playTone(350, 'sine', 0.1, 0.2);
    },
    /** Rotasi */
    rotate() {
      playTone(500, 'sine', 0.05, 0.12);
    },
    /** Game over blok */
    gameOver() {
      [440, 330, 220, 110].forEach((f, i) => {
        playTone(f, 'sawtooth', 0.3, 0.3, i * 0.15);
      });
    },
  };

  // ─── API publik ──────────────────────────────────────────────────────────

  window.AudioEngine = {
    unlock,
    mute() {
      muted = true;
      if (masterGain) masterGain.gain.value = 0;
    },
    unmute() {
      muted = false;
      if (masterGain) masterGain.gain.value = 0.5;
    },
    toggleMute() {
      if (muted) this.unmute();
      else this.mute();
      return muted;
    },
    isMuted() { return muted; },
    play(name) {
      if (!ready) return;
      if (sounds[name]) sounds[name]();
    },
  };

  // Auto-unlock saat interaksi pertama
  ['click', 'keydown', 'touchstart'].forEach(evt => {
    document.addEventListener(evt, () => {
      AudioEngine.unlock();
    }, { once: true, passive: true });
  });

})();
