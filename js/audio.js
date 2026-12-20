// Aura audio engine: two decks for crossfade/gapless, Sound Lab chain (preamp → 10-band EQ → bass shelf → normaliser → limiter → analyser)
import { FREQS, PRESETS } from './data.js';

const dbToGain = (db) => Math.pow(10, db / 20);
export class Engine extends EventTarget {
  constructor(store) {
    super();
    this.store = store; this.tracks = []; this.queue = []; this.idx = -1; this.cur = 0; // deck index
    this.decks = [document.getElementById('aA'), document.getElementById('aB')];
    this.state = 'idle'; this.ctx = null; this.sleepT = null; this.xfading = false;
    this.lab = Object.assign({ on: true, preset: 'Original', gains: [...PRESETS.Original], bass: 0, normalise: true, xfade: 6, gapless: true, ab: 'B' }, store.get('lab', {}));
    this.vol = store.get('vol', 0.8); this.repeat = store.get('repeat', 'off'); this.shuffle = store.get('shuffle', false);
    for (const [i, d] of this.decks.entries()) {
      d.volume = 1;
      d.addEventListener('timeupdate', () => { if (i === this.cur) this._tick(); });
      d.addEventListener('ended', () => { if (i === this.cur && !this.xfading) this._ended(); });
      d.addEventListener('waiting', () => { if (i === this.cur && !d.paused) this._set('loading'); });
      d.addEventListener('playing', () => { if (i === this.cur) this._set('playing'); });
      d.addEventListener('error', () => { if (i === this.cur && d.src) this._error(); });
    }
    if ('mediaSession' in navigator) {
      const ms = navigator.mediaSession;
      ms.setActionHandler('play', () => this.play()); ms.setActionHandler('pause', () => this.pause());
      ms.setActionHandler('previoustrack', () => this.prev()); ms.setActionHandler('nexttrack', () => this.next());
    }
  }
  get deck() { return this.decks[this.cur]; }
  get other() { return this.decks[1 - this.cur]; }
  get track() { return this.queue[this.idx]; }
  // Web Audio graph is created on the first user gesture (autoplay policy)
  _graph() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.deckGain = this.decks.map((d) => { const s = c.createMediaElementSource(d); const g = c.createGain(); s.connect(g); return g; });
    this.trackGain = this.deckGain.map(() => c.createGain()); this.deckGain.forEach((g, i) => g.connect(this.trackGain[i]));
    this.pre = c.createGain(); this.trackGain.forEach((g) => g.connect(this.pre));
    this.eq = FREQS.map((f, i) => { const b = c.createBiquadFilter(); b.type = i === 0 ? 'lowshelf' : i === FREQS.length - 1 ? 'highshelf' : 'peaking'; b.frequency.value = f; b.Q.value = 1.1; return b; });
    this.bassF = c.createBiquadFilter(); this.bassF.type = 'lowshelf'; this.bassF.frequency.value = 120;
    this.limiter = c.createDynamicsCompressor(); Object.assign(this.limiter, {}); this.limiter.threshold.value = -1; this.limiter.knee.value = 0; this.limiter.ratio.value = 20; this.limiter.attack.value = 0.002; this.limiter.release.value = 0.12;
    this.master = c.createGain(); this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048; this.analyser.smoothingTimeConstant = 0.78;
    let n = this.pre; for (const b of this.eq) { n.connect(b); n = b; } n.connect(this.bassF);
    this.bassF.connect(this.limiter); this.limiter.connect(this.master); this.master.connect(this.analyser); this.analyser.connect(c.destination);
    this.deckGain[0].gain.value = 1; this.deckGain[1].gain.value = 0;
    this.applyLab(); this.setVolume(this.vol);
  }
  applyLab() {
    const L = this.lab; this.store.set('lab', L);
    if (!this.ctx) return;
    const active = L.on && L.ab === 'B';
    const t = this.ctx.currentTime;
    this.eq.forEach((b, i) => b.gain.setTargetAtTime(active ? L.gains[i] : 0, t, 0.03));
    this.bassF.gain.setTargetAtTime(active ? L.bass : 0, t, 0.03);
    // auto preamp: subtract the largest boost so the chain never clips before the limiter
    const boost = active ? Math.max(0, ...L.gains.map((g, i) => g + (i < 2 ? L.bass : 0))) : 0;
    this.preampDb = -boost * 0.85; this.pre.gain.setTargetAtTime(dbToGain(this.preampDb), t, 0.03);
    this._trackGain();
    this.dispatchEvent(new Event('lab'));
  }
  _trackGain(deck = this.cur, tr = this.track) {
    if (!this.ctx || !tr) return;
    const db = this.lab.normalise ? (tr.gain_db || 0) : 0;
    this.trackGain[deck].gain.setTargetAtTime(dbToGain(db), this.ctx.currentTime, 0.05);
  }
  setVolume(v) { this.vol = v; this.store.set('vol', v); if (this.master) this.master.gain.setTargetAtTime(v * v, this.ctx.currentTime, 0.02); else this.decks.forEach((d) => (d.volume = v)); this.dispatchEvent(new Event('vol')); }
  load(list, i = 0, autoplay = true) {
    this.queue = [...list]; if (this.shuffle) this._shuffleFrom(i);
    this.idx = this.shuffle ? 0 : i; this._start(this.deck, autoplay); this.dispatchEvent(new Event('queue'));
  }
  _shuffleFrom(i) { const first = this.queue[i]; const rest = this.queue.filter((_, k) => k !== i); for (let k = rest.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [rest[k], rest[j]] = [rest[j], rest[k]]; } this.queue = [first, ...rest]; }
  _start(deck, autoplay) {
    const tr = this.track; if (!tr) return;
    this._graph(); this.retries = 0;
    deck.src = tr.file; deck.currentTime = 0; this._trackGain();
    if (this.ctx) { this.deckGain[this.cur].gain.cancelScheduledValues(this.ctx.currentTime); this.deckGain[this.cur].gain.value = 1; this.deckGain[1 - this.cur].gain.value = 0; this.other.pause(); }
    this._set(autoplay ? 'loading' : 'paused');
    if (autoplay) deck.play().catch(() => this._set('paused'));
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: tr.title, artist: tr.creator, album: 'Aura Music' });
    this.dispatchEvent(new Event('track'));
  }
  play() { this._graph(); if (!this.track) { if (this.tracks.length) this.load(this.tracks, 0); return; } this.deck.play().then(() => this._set('playing')).catch(() => this._set('paused')); }
  pause() { this.deck.pause(); this._set('paused'); }
  toggle() { this.state === 'playing' || this.state === 'loading' ? this.pause() : this.play(); }
  next(manual = true) {
    if (!this.queue.length) return;
    if (this.repeat === 'one' && !manual) { this.deck.currentTime = 0; this.deck.play(); return; }
    if (this.idx >= this.queue.length - 1) { if (this.repeat === 'all' || manual) this.idx = 0; else { this._set('paused'); return; } } else this.idx++;
    this._start(this.deck, true); this.dispatchEvent(new Event('queue'));
  }
  prev() { if (this.deck.currentTime > 4) { this.deck.currentTime = 0; return; } this.idx = (this.idx - 1 + this.queue.length) % this.queue.length; this._start(this.deck, true); }
  seek(frac) { const d = this.deck; if (d.duration) d.currentTime = frac * d.duration; }
  jump(i) { this.idx = i; this._start(this.deck, true); this.dispatchEvent(new Event('queue')); }
  setRepeat() { this.repeat = { off: 'all', all: 'one', one: 'off' }[this.repeat]; this.store.set('repeat', this.repeat); this.dispatchEvent(new Event('mode')); }
  setShuffle() { this.shuffle = !this.shuffle; this.store.set('shuffle', this.shuffle); this.dispatchEvent(new Event('mode')); }
  _tick() {
    const d = this.deck; this.dispatchEvent(new Event('time'));
    if (!d.duration || this.xfading || this.state !== 'playing') return;
    const left = d.duration - d.currentTime; const xf = this.lab.xfade;
    const hasNext = this.repeat !== 'one' && (this.idx < this.queue.length - 1 || this.repeat === 'all');
    if (xf > 0 && hasNext && left <= xf && this.ctx) this._crossfade(xf, left);
    else if (xf === 0 && this.lab.gapless && hasNext && left < 0.6 && !this.preloaded) { this.preloaded = true; const n = this.queue[(this.idx + 1) % this.queue.length]; this.other.src = n.file; this.other.load(); }
  }
  _crossfade(xf, left) {
    this.xfading = true; const from = this.cur, to = 1 - from; const t = this.ctx.currentTime; const dur = Math.max(0.5, Math.min(xf, left));
    this.idx = (this.idx + 1) % this.queue.length; const nd = this.decks[to]; nd.src = this.track.file; nd.currentTime = 0;
    this._trackGain(to, this.track);
    const gIn = this.deckGain[to].gain, gOut = this.deckGain[from].gain; const N = 32; const curveIn = new Float32Array(N), curveOut = new Float32Array(N);
    for (let k = 0; k < N; k++) { const x = k / (N - 1); curveIn[k] = Math.sin(x * Math.PI / 2); curveOut[k] = Math.cos(x * Math.PI / 2); } // equal-power
    gIn.cancelScheduledValues(t); gOut.cancelScheduledValues(t); gIn.setValueCurveAtTime(curveIn, t, dur); gOut.setValueCurveAtTime(curveOut, t, dur);
    nd.play().catch(() => {}); this.cur = to; this.dispatchEvent(new Event('track')); this.dispatchEvent(new Event('queue'));
    setTimeout(() => { this.decks[from].pause(); this.xfading = false; }, dur * 1000 + 80);
  }
  _ended() {
    if (this.lab.xfade === 0 && this.lab.gapless && this.preloaded && this.ctx) {
      this.preloaded = false; this.idx = (this.idx + 1) % this.queue.length; const to = 1 - this.cur;
      this.deckGain[to].gain.value = 1; this.deckGain[this.cur].gain.value = 0; this._trackGain(to, this.track);
      this.decks[to].play(); this.cur = to; this.dispatchEvent(new Event('track')); this.dispatchEvent(new Event('queue')); return;
    }
    this.preloaded = false; this.next(false);
  }
  _error() {
    // recovery: retry 3 times from the same position, then report
    const pos = this.deck.currentTime || 0; this.retries = (this.retries || 0) + 1;
    if (this.retries <= 3) { this._set('loading'); setTimeout(() => { const d = this.deck; const src = d.src; d.src = src; d.currentTime = pos; d.play().catch(() => {}); }, 800 * this.retries); }
    else this._set('error');
  }
  _set(s) { if (this.state === s) return; this.state = s; this.dispatchEvent(new Event('state')); }
  sleep(min) {
    clearTimeout(this.sleepT); clearInterval(this.sleepI); this.sleepAt = null;
    if (!min) { this.dispatchEvent(new Event('sleep')); return; }
    const end = min === 'track' ? null : Date.now() + min * 60000; this.sleepAt = end || 'track';
    const fade = () => { if (!this.ctx) { this.pause(); return; } const g = this.master.gain; const t = this.ctx.currentTime; g.setTargetAtTime(0, t, 8); setTimeout(() => { this.pause(); this.setVolume(this.vol); this.sleepAt = null; this.dispatchEvent(new Event('sleep')); }, 30000); };
    if (end) this.sleepT = setTimeout(fade, Math.max(0, end - Date.now() - 30000));
    else this.sleepI = setInterval(() => { const d = this.deck; if (d.duration && d.duration - d.currentTime < 30) { clearInterval(this.sleepI); fade(); } }, 1000);
    this.dispatchEvent(new Event('sleep'));
  }
  peak() { // dBFS peak after limiter
    if (!this.analyser) return -60; const a = this._buf || (this._buf = new Float32Array(this.analyser.fftSize)); this.analyser.getFloatTimeDomainData(a);
    let m = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > m) m = v; } return m > 0 ? 20 * Math.log10(m) : -60;
  }
  spectrum(out) { if (!this.analyser) return null; const a = out || new Uint8Array(this.analyser.frequencyBinCount); this.analyser.getByteFrequencyData(a); return a; }
  level() { const s = this.spectrum(this._sb || (this._sb = this.analyser ? new Uint8Array(this.analyser.frequencyBinCount) : null)); if (!s) return 0; let sum = 0; for (let i = 2; i < 60; i++) sum += s[i]; return sum / (58 * 255); }
}
