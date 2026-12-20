import { ic, mark } from './icons.js';
import { CATS, THEMES, PRESETS, FREQS, PROMOS } from './data.js';
import { Engine } from './audio.js';
import { widget } from './widgets.js';

// ---------- store
const store = { get: (k, d) => { try { const v = localStorage.getItem('aura.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('aura.' + k, JSON.stringify(v)); } catch {} } };
const $ = (s, r = document) => r.querySelector(s); const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtT = (s) => (isFinite(s) ? `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '--:--');
const S = { cat: null, fav: store.get('fav', { themes: [], photos: [], tracks: [], videos: [] }), lite: store.get('lite', null), tv: false, theme: store.get('themeSet', {}), coll: store.get('coll', []), vcoll: store.get('vcoll', []), auto: store.get('auto', { cat: 'cities', interval: 12, noRepeat: true, orient: 'any', kb: true }), vauto: store.get('vauto', { cat: 'all', noRepeat: true }), lastAd: store.get('lastAd', 0), yt: null };
const engine = new Engine(store);
const photo = (id) => S.cat.photos.find((p) => p.id === id) || S.cat.photos[0];
const video = (id) => S.cat.videos.find((v) => v.id === id);
const theme = (id) => THEMES.find((t) => t.id === id);
const tset = (t) => Object.assign(Object.fromEntries(t.set.map((r) => [r[0], r[3]])), S.theme[t.id] || {});
const credit = (o) => o ? `${esc(o.creator)} · ${esc(o.source)} · ${o.license_url ? `<a href="${esc(o.license_url)}" target="_blank" rel="noopener">${esc(o.license)}</a>` : esc(o.license)}` : '';
const isFav = (kind, id) => S.fav[kind].includes(id);
const toggleFav = (kind, id) => { const a = S.fav[kind]; const i = a.indexOf(id); i < 0 ? a.push(id) : a.splice(i, 1); store.set('fav', S.fav); toast(i < 0 ? 'Saved to Favorites' : 'Removed from Favorites', 'success'); return i < 0; };
const trackFor = (t) => { const T = S.cat.tracks; return T.find((x) => x.mood === t.name) || T.find((x) => x.mood === t.mood) || T[Math.floor(Math.random() * T.length)]; };

// ---------- toasts / modal
function toast(msg, kind = 'info', ms = 2600) { const el = document.createElement('div'); el.className = 'toast ' + kind; el.innerHTML = ic(kind === 'error' ? 'alert' : kind === 'success' ? 'check' : 'info', 18) + `<span>${esc(msg)}</span>`; $('#toasts').append(el); setTimeout(() => el.remove(), ms); }
function modal(html, onMount) { const m = $('#modal'); m.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; const close = () => { m.hidden = true; m.innerHTML = ''; }; m.onclick = (e) => { if (e.target === m) close(); }; onMount?.(m, close); $('button, a, input', m)?.focus(); return close; }

// ---------- shell
const NAV = [['home', 'Home', '#/home'], ['image', 'Photo', '#/photo'], ['video', 'Video', '#/video'], ['aura', 'Signature Themes', '#/themes'], ['dice', 'Surprise Me', '#/surprise'], ['music', 'Music', '#/music'], ['heart', 'Favorites', '#/favorites']];
function shell() {
  $('#rail').innerHTML = `<a class="logo" href="#/home" aria-label="Montix Aura home">${mark(34)}<span class="wm"><small>MONTIX</small><span>aura</span></span></a>
    ${NAV.map(([i, l, h]) => `<a class="nav" data-f href="${h}" data-r="${h.split('/')[1]}">${ic(i, 20)}<span>${l}</span></a>`).join('')}
    <div class="grow"></div>
    <div class="device" id="devcard"><div class="row">${ic('tv', 18)}<span>This screen</span></div><div class="b-s faint" id="devline">Open Aura on your TV and pair</div><a class="b-s" href="#/pair" style="color:var(--halo);text-decoration:none">Pair a TV or phone →</a></div>
    <a class="nav" data-f href="#/settings" data-r="settings">${ic('gear', 20)}<span>Settings</span></a>`;
  $('#topbar').innerHTML = `<label class="search">${ic('search', 18)}<input id="q" type="search" placeholder="Search cities, oceans, cars…" aria-label="Search"></label>
    <div class="tb-right"><button class="pill" id="liteBtn" data-f>${ic('feather', 16)}<span>Lite</span><i class="tog ${S.lite ? 'on' : ''}"></i></button><button class="ib glass" data-f title="Pair TV / phone" onclick="location.hash='#/pair'">${ic('cast', 20)}</button><div class="avatar" title="Guest">MA</div></div>`;
  $('#tabbar').innerHTML = [['home', 'Home', '#/home'], ['aura', 'Themes', '#/themes'], ['image', 'Photo', '#/photo'], ['music', 'Music', '#/music'], ['heart', 'Saved', '#/favorites']].map(([i, l, h]) => `<a href="${h}" data-r="${h.split('/')[1]}">${ic(i, 22)}${l}</a>`).join('');
  $('#liteBtn').onclick = () => setLite(!document.body.classList.contains('lite'), true);
  $('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter') location.hash = '#/photo/manual?q=' + encodeURIComponent(e.target.value); });
  dock();
}
function setLite(on, manual) { document.body.classList.toggle('lite', on); if (manual) { S.lite = on; store.set('lite', on); toast(on ? 'Lite Mode on — static backgrounds, no effects' : 'Lite Mode off'); } $('#liteBtn .tog')?.classList.toggle('on', on); }

// ---------- player dock
function haloSVG(d, pct) { const R = d / 2 - 4, c = 2 * Math.PI * R; return `<svg class="ring" width="${d}" height="${d}" viewBox="0 0 ${d} ${d}"><circle class="track" cx="${d / 2}" cy="${d / 2}" r="${R}" fill="none" stroke-width="2"/><circle class="prog" cx="${d / 2}" cy="${d / 2}" r="${R}" fill="none" stroke-width="2" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>`; }
function dock() {
  const el = $('#dock');
  el.innerHTML = `<button class="np" id="npBtn" title="Open player"><img class="art" alt=""><span style="min-width:0"><b id="npT">Nothing playing</b><small id="npS">Pick a theme or a track</small></span></button>
   <div class="transport"><button class="ib" data-a="shuffle" title="Shuffle">${ic('shuffle')}</button><button class="ib" data-a="prev" title="Previous">${ic('prev')}</button>
    <div class="halo" id="halo">${haloSVG(84, 0)}<button class="play keep" data-a="toggle" title="Play / Pause" data-f>${ic('play', 22)}</button></div>
    <button class="ib keep" data-a="next" title="Next">${ic('next')}</button><button class="ib" data-a="repeat" title="Repeat">${ic('repeat')}</button><span class="time" id="time">00:00 / 00:00</span></div>
   <div class="tools"><button class="ib" data-a="fav" title="Favorite">${ic('heart')}</button><button class="ib" data-a="queue" title="Queue">${ic('queue')}</button><button class="ib" data-a="lab" title="Sound Lab">${ic('wave')}</button><button class="ib opt" data-a="sleep" title="Sleep timer">${ic('moon')}</button><button class="ib opt" data-a="quality" title="Quality">${ic('gauge')}</button>
    <span class="vol">${ic('volume', 18)}<input type="range" id="vol" min="0" max="1" step="0.01" aria-label="Volume"></span><button class="ib" data-a="full" title="Fullscreen player">${ic('expand')}</button></div>`;
  el.onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a) act(a); };
  $('#npBtn').onclick = () => openPlayerFull();
  const vol = $('#vol'); vol.value = engine.vol; vol.style.setProperty('--p', engine.vol * 100 + '%'); vol.oninput = () => { engine.setVolume(+vol.value); vol.style.setProperty('--p', vol.value * 100 + '%'); };
  const halo = $('#halo'); halo.addEventListener('click', (e) => { if (e.target.closest('.play')) return; const r = halo.getBoundingClientRect(); const a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) + Math.PI / 2; engine.seek(((a + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)); });
  const upd = () => { const t = engine.track; const d = engine.deck; $('#npT').textContent = t ? t.title : 'Nothing playing'; $('#npS').textContent = engine.state === 'error' ? 'Stream interrupted · tap play to retry' : t ? `${t.creator} · ${t.mood || 'Aura Music'}` : 'Pick a theme or a track'; $('#npS').classList.toggle('err', engine.state === 'error');
    const art = $('#dock .art'); if (t) art.src = photo(THEMES.find((x) => x.name === t.mood || x.mood === t.mood)?.photos[0] || 'space_0').file;
    const p = d.duration ? d.currentTime / d.duration : 0; const prog = $('#halo .prog'); const c = +prog.getAttribute('stroke-dasharray'); prog.setAttribute('stroke-dashoffset', c * (1 - p)); $('#time').textContent = `${fmtT(d.currentTime || 0)} / ${fmtT(d.duration)}`;
    $('#halo').classList.toggle('err', engine.state === 'error'); const pl = $('#halo .play'); pl.innerHTML = engine.state === 'loading' ? '<span class="spin"></span>' : ic(engine.state === 'playing' ? 'pause' : 'play', 22);
    $('[data-a=shuffle]').classList.toggle('sel', engine.shuffle); const rp = $('[data-a=repeat]'); rp.classList.toggle('sel', engine.repeat !== 'off'); rp.title = 'Repeat: ' + engine.repeat;
    $('[data-a=fav]').classList.toggle('sel', !!t && isFav('tracks', t.id)); $('[data-a=sleep]').classList.toggle('sel', !!engine.sleepAt); $('[data-a=lab]').classList.toggle('sel', engine.lab.on && engine.lab.preset !== 'Original');
    document.dispatchEvent(new Event('aura:ui')); };
  ['time', 'state', 'track', 'mode', 'sleep', 'lab'].forEach((ev) => engine.addEventListener(ev, upd)); upd();
}
function act(a) {
  ({ toggle: () => { if (S.yt) pauseYT(); engine.toggle(); }, next: () => engine.next(), prev: () => engine.prev(), shuffle: () => engine.setShuffle(), repeat: () => engine.setRepeat(),
    fav: () => { if (engine.track) { toggleFav('tracks', engine.track.id); engine.dispatchEvent(new Event('mode')); } }, queue: queuePop, lab: openLab, sleep: sleepPop, quality: qualityPop, full: openPlayerFull })[a]?.();
}
function queuePop() {
  const q = engine.queue; modal(`<div class="sec-h" style="margin:0"><div class="t-l">Queue</div><button class="ib" data-x>${ic('close')}</button></div>
    ${q.length ? `<div class="tracks">${q.map((t, i) => `<button class="seq" data-i="${i}" style="width:100%;text-align:left"><span class="num">${i + 1}</span><span class="t"><b>${esc(t.title)}</b><small class="faint">${esc(t.creator)}</small></span>${i === engine.idx ? ic('wave', 18, 'halo') : ''}</button>`).join('')}</div>` : `<div class="empty">${ic('queue', 32)}<b>Nothing queued</b><span class="b-s">Add tracks from Music or let a theme choose.</span></div>`}`,
  (m, close) => { $('[data-x]', m).onclick = close; $$('[data-i]', m).forEach((b) => (b.onclick = () => { engine.jump(+b.dataset.i); close(); })); });
}
function sleepPop() {
  const opts = [['Off', 0], ['15 min', 15], ['30 min', 30], ['45 min', 45], ['1 hour', 60], ['End of track', 'track']];
  modal(`<div class="t-l">Sleep timer</div>${opts.map(([l, v]) => `<button class="setrow" data-v="${v}" style="width:100%"><span>${l}</span>${(engine.sleepAt ? '' : 0) === v || (v === 0 && !engine.sleepAt) ? ic('check', 18) : ''}</button>`).join('')}<div class="b-s faint">Music fades out over the last 30 seconds.</div>`,
  (m, close) => $$('[data-v]', m).forEach((b) => (b.onclick = () => { const v = b.dataset.v; engine.sleep(v === 'track' ? 'track' : +v); toast(+v || v === 'track' ? `Sleep timer: ${b.textContent.trim()}` : 'Sleep timer off'); close(); })));
}
function qualityPop() {
  const cur = store.get('quality', 'Auto');
  modal(`<div class="t-l">Quality</div>${[['Auto', 'Best for this connection and device'], ['High', 'Original files: photos HD/Full HD, video 1080p, audio MP3'], ['Data saver', 'Smaller photos, no video backgrounds']].map(([l, d]) => `<button class="setrow" data-v="${l}" style="width:100%;text-align:left"><span class="lbl"><b>${l}</b><small>${d}</small></span>${cur === l ? ic('check', 18) : ''}</button>`).join('')}`,
  (m, close) => $$('[data-v]', m).forEach((b) => (b.onclick = () => { store.set('quality', b.dataset.v); if (b.dataset.v === 'Data saver') setLite(true); toast('Quality: ' + b.dataset.v); close(); })));
}

// ---------- Sound Lab drawer
let labRAF = 0;
function openLab() {
  const d = $('#drawer'); const L = engine.lab; const yt = !!S.yt;
  d.innerHTML = `<div class="lab-head"><div><div class="d-l">Sound Lab</div><div class="muted" id="labNow">${engine.track ? 'Processing: ' + esc(engine.track.title) : 'Start a track to hear the changes'}</div></div>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><div class="seg" id="ab"><button data-v="A">Original</button><button data-v="B">Processed</button></div><button class="btn ghost" id="labReset">${ic('refresh', 16)}Reset</button><button class="pill" id="labOn">Sound Lab <i class="tog"></i></button><button class="ib" id="labX" title="Close">${ic('close')}</button></div></div>
    ${yt ? `<div class="notice" style="margin-top:16px">${ic('info', 20)}<span>Now playing through the official YouTube player. Its audio cannot be processed, so EQ, bass, normalisation and crossfade apply only to Aura Music.</span></div>` : ''}
    <div class="chips" id="presets" style="margin:20px 0">${Object.keys(PRESETS).map((p) => `<button class="chip" data-p="${p}">${p}</button>`).join('')}</div>
    <div class="lab-grid"><div class="panel"><div class="sec-h" style="margin-bottom:12px"><div class="t-l">Graphic equaliser</div><span class="mono faint b-s" id="pre"></span></div><canvas class="spec" id="spec"></canvas>
      <div class="eq" id="eq">${FREQS.map((f, i) => `<div class="band"><span class="g" id="g${i}"></span><input type="range" min="-12" max="12" step="0.5" data-b="${i}" aria-label="${f} Hz"><span class="f">${f >= 1000 ? f / 1000 + 'k' : f}</span></div>`).join('')}</div></div>
      <div style="display:flex;flex-direction:column;gap:16px"><div class="panel" style="padding:8px 20px"><div class="setrow"><span class="lbl"><b>Bass boost</b><small id="bassL"></small></span><span class="ctl"><input type="range" id="bass" min="0" max="9" step="0.5"></span></div></div>
      <div class="panel" style="padding:8px 20px"><div class="setrow"><span class="lbl"><b>Normalise volume</b><small>Target −14 LUFS, measured per track</small></span><span class="ctl"><button class="tog" id="norm"></button></span></div>
       <div class="setrow"><span class="lbl"><b>Crossfade</b><small>0–12 s</small></span><span class="ctl"><input type="range" id="xf" min="0" max="12" step="1"><span class="mono" id="xfL" style="width:34px"></span></span></div>
       <div class="setrow"><span class="lbl"><b>Gapless playback</b><small>When crossfade is 0 s</small></span><span class="ctl"><button class="tog" id="gap"></button></span></div></div>
      <div class="panel" style="padding:18px 20px;display:flex;flex-direction:column;gap:10px"><div style="display:flex;gap:10px;align-items:center"><span class="b-s muted">Peak</span><div class="meter"><i id="pk"></i><b title="Limiter −1 dBTP"></b></div><span class="mono b-s" id="pkL">—</span></div><div class="b-s" id="pkS" style="color:var(--ok)">${ic('check', 14)} No clipping · limiter at −1 dB</div></div></div></div>`;
  d.hidden = false; d.focus?.();
  const sync = () => {
    $$('#presets .chip').forEach((c) => c.classList.toggle('on', c.dataset.p === L.preset)); $$('#ab button').forEach((b) => b.classList.toggle('on', b.dataset.v === L.ab)); $('#labOn .tog').classList.toggle('on', L.on);
    $$('#eq input').forEach((inp, i) => { inp.value = L.gains[i]; $('#g' + i).textContent = (L.gains[i] > 0 ? '+' : '') + (+L.gains[i]).toFixed(1); $('#g' + i).classList.toggle('on', L.gains[i] !== 0); });
    $('#bass').value = L.bass; $('#bass').style.setProperty('--p', L.bass / 9 * 100 + '%'); $('#bassL').textContent = `+${L.bass} dB below 120 Hz`; $('#norm').classList.toggle('on', L.normalise); $('#gap').classList.toggle('on', L.gapless);
    $('#xf').value = L.xfade; $('#xf').style.setProperty('--p', L.xfade / 12 * 100 + '%'); $('#xfL').textContent = L.xfade + ' s'; $('#pre').textContent = `Preamp ${(engine.preampDb || 0).toFixed(1)} dB (auto)`;
    if (yt) $$('#drawer input, #drawer .tog, #presets .chip').forEach((x) => (x.disabled = true));
  };
  const apply = () => { engine.applyLab(); sync(); };
  $('#presets').onclick = (e) => { const p = e.target.closest('[data-p]')?.dataset.p; if (!p) return; L.preset = p; if (PRESETS[p]) L.gains = [...PRESETS[p]]; else L.gains = store.get('custom', L.gains); L.on = true; apply(); };
  $('#eq').oninput = (e) => { const i = +e.target.dataset.b; L.gains[i] = +e.target.value; L.preset = 'Custom'; store.set('custom', L.gains); apply(); };
  $('#bass').oninput = (e) => { L.bass = +e.target.value; apply(); }; $('#xf').oninput = (e) => { L.xfade = +e.target.value; apply(); };
  $('#norm').onclick = () => { L.normalise = !L.normalise; apply(); }; $('#gap').onclick = () => { L.gapless = !L.gapless; apply(); };
  $('#ab').onclick = (e) => { const v = e.target.dataset.v; if (v) { L.ab = v; apply(); } }; $('#labOn').onclick = () => { L.on = !L.on; apply(); };
  $('#labReset').onclick = () => { Object.assign(L, { preset: 'Original', gains: [...PRESETS.Original], bass: 0, normalise: true, xfade: 6, gapless: true, ab: 'B', on: true }); apply(); };
  const close = () => { d.hidden = true; cancelAnimationFrame(labRAF); }; $('#labX').onclick = close; d.onkeydown = (e) => { if (e.key === 'Escape') close(); };
  sync();
  const cv = $('#spec'), g = cv.getContext('2d'); const buf = engine.analyser ? new Uint8Array(engine.analyser.frequencyBinCount) : null;
  const draw = () => { if (d.hidden) return; const dpr = Math.min(2, devicePixelRatio); const W = cv.clientWidth * dpr, H = cv.clientHeight * dpr; if (cv.width !== W) { cv.width = W; cv.height = H; } g.clearRect(0, 0, W, H);
    const s = engine.spectrum(buf); const N = 64; for (let i = 0; i < N; i++) { const lo = Math.floor(Math.pow(i / N, 2) * 700) + 1; const v = s ? s[lo] / 255 : 0.04 + 0.03 * Math.sin(i * 0.4 + performance.now() / 900); const bh = Math.max(3 * dpr, v * (H - 12)); g.fillStyle = i < 12 ? '#E9AC70' : 'rgba(244,238,229,.22)'; g.fillRect(i * W / N + 1, H - bh, W / N - 2, bh); }
    const pk = engine.peak(); const pct = Math.max(0, Math.min(1, (pk + 48) / 48)); $('#pk').style.width = pct * 97 + '%'; $('#pkL').textContent = pk > -59 ? pk.toFixed(1) : '—'; const clip = pk > -0.5; $('#pk').style.background = clip ? 'var(--warn)' : 'var(--ok)'; $('#pkS').innerHTML = clip ? `${ic('alert', 14)} Limiter working — output held under −1 dB` : `${ic('check', 14)} No clipping · limiter at −1 dB`; $('#pkS').style.color = clip ? 'var(--warn)' : 'var(--ok)';
    labRAF = requestAnimationFrame(draw); };
  draw();
}

// ---------- Fullscreen stage (themes, photo/video slideshows, player)
let stageCtl = null;
function openStage(o) {
  closeStage(); const st = $('#stage'); const lite = document.body.classList.contains('lite') || store.get('quality') === 'Data saver';
  const items = o.items || []; let i = 0, shown = new Set(); const interval = (o.interval || 12) * 1000;
  st.innerHTML = `<div class="bg" id="bg"></div><div class="shade"></div><div class="widget" id="wslot"></div>
    <div class="ui"><div class="top"><div class="title"><span class="overline">${esc(o.kick || 'Now showing')}</span><span class="d-m">${esc(o.title || '')}</span></div><div style="display:flex;gap:8px">${o.theme ? `<button class="ib glass" data-s="fav" title="Favorite">${ic(isFav('themes', o.theme.id) ? 'heartFill' : 'heart')}</button><button class="ib glass" data-s="set" title="Settings">${ic('sliders')}</button>` : ''}<button class="ib glass" data-s="lab" title="Sound Lab">${ic('wave')}</button><button class="ib glass" data-s="fs" title="Browser fullscreen">${ic('expand')}</button><button class="ib glass" data-s="x" title="Close (Esc)">${ic('close')}</button></div></div>
      ${o.sim ? '<div class="sim">Visual simulation · not real money</div>' : ''}
      <div class="bottom"><div class="mini"><img alt="" id="smArt"><div><b id="smT"></b><span class="credit" id="smS"></span></div><button class="ib" data-s="prev">${ic('prev', 18)}</button><button class="ib large" data-s="play" style="width:48px;height:48px">${ic('pause', 20)}</button><button class="ib" data-s="next">${ic('next', 18)}</button></div>
      ${items.length > 1 ? `<div style="display:flex;gap:8px"><button class="ib glass" data-s="bprev" title="Previous background">${ic('chevL')}</button><button class="ib glass" data-s="bnext" title="Next background">${ic('chevR')}</button></div>` : ''}</div></div>
    <div class="credit credit-line" id="cred"></div>`;
  st.hidden = false; st.classList.remove('idle');
  const bg = $('#bg', st); const show = (k) => {
    const it = items[k]; if (!it) return; const old = $$('.on', bg); let el;
    if (it.kind === 'video' && !lite) { el = document.createElement('video'); Object.assign(el, { src: it.file, poster: it.poster || '', preload: 'auto', muted: true, loop: items.length === 1, autoplay: true, playsInline: true }); el.setAttribute('muted', ''); el.onended = () => next(); el.onerror = () => { toast('Video unavailable — showing photos', 'error'); }; }
    else { el = document.createElement('img'); el.src = it.kind === 'video' ? (it.poster || photo('space_0').file) : it.file; el.alt = it.title || ''; if (o.kb !== false && !lite) el.className = 'kb'; }
    bg.append(el); if (el.tagName === 'VIDEO') { el.play().catch(() => {}); el.addEventListener('canplay', () => el.paused && el.play().catch(() => {}), { once: true }); }
    requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('on'); old.forEach((x) => x.classList.remove('on')); setTimeout(() => old.forEach((x) => x.remove()), 1700); }));
    $('#cred', st).innerHTML = `${esc(it.title || '')} — ${credit(it)}`; shown.add(k);
  };
  const next = (dir = 1) => { if (items.length < 2) return; if (o.noRepeat && dir > 0) { if (shown.size >= items.length) shown = new Set([i]); let n, guard = 0; do { n = Math.floor(Math.random() * items.length); } while ((shown.has(n) || n === i) && guard++ < 50); i = n; } else i = (i + dir + items.length) % items.length; show(i); };
  show(0); const bgT = items.length > 1 && items[0].kind !== 'video' ? setInterval(() => next(), interval) : null;
  // widget
  let w = null; if (o.theme) { w = widget(o.theme.id, tset(o.theme), { engine, chime }); $('#wslot', st).append(w.el); }
  let last = performance.now(), raf = 0; const loop = (now) => { const dt = Math.min(0.25, (now - last) / 1000); last = now; w?.tick(dt, now); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  // idle fade 3 s
  let idleT; const wake = () => { st.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => st.classList.add('idle'), 3000); }; wake();
  const onMove = () => wake(); st.addEventListener('pointermove', onMove); st.addEventListener('pointerdown', onMove);
  const sync = () => { const t = engine.track; $('#smT', st).textContent = t ? t.title : 'No music'; $('#smS', st).innerHTML = t ? `${esc(t.creator)} · ${esc(t.license)}` : 'Tap play to start'; const th = THEMES.find((x) => x.name === t?.mood || (t && x.mood === t.mood)); $('#smArt', st).src = photo(th?.photos[0] || 'space_0').file; $('[data-s=play]', st).innerHTML = ic(engine.state === 'playing' ? 'pause' : 'play', 20); };
  document.addEventListener('aura:ui', sync); sync();
  st.onclick = (e) => { const a = e.target.closest('[data-s]')?.dataset.s; if (!a) return;
    ({ x: closeStage, fs: () => (document.fullscreenElement ? document.exitFullscreen() : st.requestFullscreen?.().catch(() => {})), lab: openLab, play: () => engine.toggle(), next: () => engine.next(), prev: () => engine.prev(), bnext: () => next(1), bprev: () => next(-1),
      fav: () => { const on = toggleFav('themes', o.theme.id); e.target.closest('button').innerHTML = ic(on ? 'heartFill' : 'heart'); }, set: () => { closeStage(); location.hash = '#/theme/' + o.theme.id; } })[a]?.(); };
  stageCtl = { stop() { cancelAnimationFrame(raf); clearInterval(bgT); clearTimeout(idleT); document.removeEventListener('aura:ui', sync); }, key(e) { wake(); if (e.key === 'ArrowRight') next(1); else if (e.key === 'ArrowLeft') next(-1); else if (e.key === ' ' || e.key === 'Enter' || e.key === 'MediaPlayPause') { if (st.classList.contains('idle') || e.key === ' ') { engine.toggle(); e.preventDefault(); } } } };
  if (o.music && o.theme) { const tr = trackFor(o.theme); if (tr && engine.track?.id !== tr.id) engine.load(S.cat.tracks, S.cat.tracks.indexOf(tr)); else if (engine.state !== 'playing') engine.play(); if (o.theme.lab && engine.lab.preset === 'Original') { engine.lab.preset = o.theme.lab; engine.lab.gains = [...PRESETS[o.theme.lab]]; engine.applyLab(); toast(`Sound Lab: ${o.theme.lab}`); } }
}
function closeStage() { if (!stageCtl) return; stageCtl.stop(); stageCtl = null; const st = $('#stage'); st.hidden = true; st.innerHTML = ''; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }
function chime() { if (!engine.ctx) return; const c = engine.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.value = 0.0001; o.connect(g); g.connect(c.destination); const t = c.currentTime; g.gain.exponentialRampToValueAtTime(0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); o.start(t); o.stop(t + 1.7); }
function themeItems(t, s) { const useVid = (s.bg === 'Video' || (!s.bg && t.videos.length)) && t.videos.length; const vids = t.videos.map(video).filter(Boolean).map((v) => ({ ...v, kind: 'video' })); const ph = t.photos.map(photo).map((p) => ({ ...p, kind: 'photo' })); return s.bg === 'Black' ? [] : useVid && vids.length ? vids : ph; }
function startTheme(t, fromAd) {
  if (t.id === 'surprise') { const pool = (tset(t).scope === 'Favorites only' && S.fav.themes.length ? S.fav.themes.map(theme) : THEMES).filter((x) => x.id !== 'surprise'); t = pool[Math.floor(Math.random() * pool.length)]; toast('Surprise: ' + t.name); }
  if (!fromAd && maybeAd(() => startTheme(t, true))) return;
  const s = tset(t); openStage({ theme: t, title: t.name, kick: t.kick, items: themeItems(t, s), interval: +s.interval || 14, noRepeat: true, music: true });
}
function openPlayerFull() {
  const t = engine.track; const th = THEMES.find((x) => x.name === t?.mood || (t && x.mood === t.mood)) || theme('sphere');
  openStage({ theme: theme('sphere'), title: t ? t.title : 'Aura Music', kick: 'Now playing · visual: Audio Sphere', items: th.photos.map(photo).map((p) => ({ ...p, kind: 'photo' })), interval: 20 });
  if (!t) engine.play();
}

// ---------- Ads (own promos only, max 1 fullscreen per 30 min, never during YouTube)
function maybeAd(cont) {
  if (S.yt || Date.now() - S.lastAd < 30 * 60000 || store.get('adsOff', false)) return false;
  S.lastAd = Date.now(); store.set('lastAd', S.lastAd); const p = PROMOS[Math.floor(Math.random() * PROMOS.length)]; const t = theme(p.theme);
  const st = $('#stage'); st.hidden = false; let left = 5;
  st.innerHTML = `<div class="bg"><img class="on" src="${photo(t.photos[0]).file}" alt=""></div><div class="shade" style="background:linear-gradient(180deg,rgba(6,6,7,.2),rgba(6,6,7,.9))"></div>
   <span class="label-ad" style="left:48px;top:40px">MONTIX</span><button class="btn secondary" id="adSkip" style="position:absolute;right:48px;top:36px" disabled>Skip in ${left}</button>
   <div style="position:absolute;left:48px;bottom:56px;right:48px;display:flex;flex-direction:column;gap:16px;max-width:760px"><span class="overline" style="color:var(--halo)">New signature theme</span><span class="d-hero">${esc(p.title)}</span><span class="muted">${esc(p.line)}</span>
   <div style="display:flex;gap:12px;flex-wrap:wrap"><button class="btn primary l" id="adWatch">${ic('play', 18)}Watch</button><button class="btn secondary l" id="adSave">${ic('bookmark', 18)}Save</button><button class="btn ghost l" id="adLater">Continue to my theme</button></div></div>
   <div class="credit credit-line">${credit(photo(t.photos[0]))}</div>`;
  const done = () => { clearInterval(iv); st.hidden = true; st.innerHTML = ''; };
  const iv = setInterval(() => { left--; const b = $('#adSkip'); if (!b) return clearInterval(iv); if (left <= 0) { b.disabled = false; b.innerHTML = ic('skip', 16) + 'Skip'; clearInterval(iv); } else b.textContent = `Skip in ${left}`; }, 1000);
  $('#adSkip').onclick = () => { done(); cont(); }; $('#adLater').onclick = () => { done(); cont(); };
  $('#adWatch').onclick = () => { done(); startTheme(t, true); }; $('#adSave').onclick = () => { if (!isFav('themes', t.id)) toggleFav('themes', t.id); done(); cont(); };
  S.adClose = () => { done(); cont(); };
  return true;
}

// ---------- views
const tcard = (t) => `<a class="tcard" data-f href="#/theme/${t.id}" aria-label="${esc(t.name)}"><img loading="lazy" src="${photo(t.photos[0]).file}" alt=""><span class="scrim"></span><span class="overline kick">${esc(t.kick)}</span>
  <span class="txt"><span class="d-s">${esc(t.name)}</span><p>${esc(t.line)}</p></span></a>`;
const tile = (p, o = {}) => `<button class="tile ${o.sel ? 'sel' : ''}" data-f data-id="${p.id}" aria-label="${esc(p.title)}"><img loading="lazy" src="${p.poster || p.file}" alt=""><span class="scrim"></span>
  ${o.check ? `<span class="check">${o.sel ? o.sel : ''}</span>` : ''}<span class="meta"><div><b>${esc(p.title)}</b><span class="credit">${esc(p.creator)} · ${esc(p.license)}</span></div><span class="badge">${p.res || (o.video ? 'Full HD' : 'HD')}</span></span></button>`;
const V = {};
V.home = () => {
  const hero = theme(store.get('heroTheme', 'drive')); const s = tset(hero);
  return `<div class="hero"><img src="${photo(hero.photos[0]).file}" alt=""><span class="scrim"></span><div class="widget-slot" id="heroW"></div>
     <div class="copy"><span class="overline" style="color:var(--halo)">Tonight · Signature theme</span><span class="d-hero">${esc(hero.name)}</span><p>${esc(hero.line)} Music: ${esc(trackFor(hero)?.title || 'Aura Music')}.</p>
     <div class="actions"><button class="btn primary l" data-f id="heroStart">${ic('play', 18)}Start on this screen</button><a class="btn secondary l" data-f href="#/theme/${hero.id}">${ic('eye', 18)}Preview</a><a class="btn ghost l" data-f href="#/pair">${ic('tv', 18)}Send to TV</a></div></div>
     <span class="credit">${credit(photo(hero.photos[0]))}</span></div>
   <div class="quick">${[['image', 'Photo', `Auto · ${S.auto.cat}`, '#/photo'], ['video', 'Video', `${S.cat.videos.length} clips from orbit`, '#/video'], ['dice', 'Surprise Me', 'Shuffle a new mood', '#/surprise'], ['music', 'Music', engine.track ? engine.track.title : `${S.cat.tracks.length} licensed tracks`, '#/music'], ['heart', 'Favorites', `${S.fav.themes.length + S.fav.photos.length + S.fav.tracks.length} saved`, '#/favorites']].map(([i, b, s2, h]) => `<a class="qk" data-f href="${h}" style="text-decoration:none"><span class="ic">${ic(i, 20)}</span><span><b>${b}</b><small>${esc(s2)}</small></span></a>`).join('')}</div>
   <section><div class="sec-h"><div><div class="overline">Ten moods</div><div class="d-s">Signature Themes</div></div><a href="#/themes">All themes →</a></div><div class="row-scroll">${THEMES.map(tcard).join('')}</div></section>
   <section><div class="sec-h"><div class="d-s">New from Montix</div></div><div class="promo" id="promo">${PROMOS.map((p) => { const t = theme(p.theme); return `<div class="slide"><img class="cover" src="${photo(t.photos[0]).file}" alt=""><span class="scrim"></span><span class="label-ad">MONTIX</span><div class="copy"><span class="d-m">${esc(p.title)}</span><span class="muted">${esc(p.line)}</span><div style="display:flex;gap:10px"><button class="btn primary" data-f data-go="${t.id}">${ic('play', 16)}Watch</button><button class="btn secondary" data-f data-save="${t.id}">${ic('bookmark', 16)}Save</button><a class="btn ghost" data-f href="#/theme/${t.id}">Learn more</a></div></div></div>`; }).join('')}</div><div class="dots" id="pdots">${PROMOS.map((_, k) => `<i class="${k ? '' : 'on'}"></i>`).join('')}</div></section>
   <section><div class="sec-h"><div class="d-s">Cities after dark</div><a href="#/photo/manual?cat=cities">Open in Photo →</a></div><div class="grid-tiles">${S.cat.photos.filter((p) => p.cat === 'cities').slice(0, 4).map((p) => tile(p)).join('')}</div></section>
   <section><div class="sec-h"><div class="d-s">From orbit</div><a href="#/video">Open in Video →</a></div><div class="grid-tiles" data-vid>${S.cat.videos.slice(0, 4).map((v) => tile({ ...v, res: 'Full HD' }, { video: true })).join('')}</div></section>`;
};
V.home.mount = (root) => {
  const hero = theme(store.get('heroTheme', 'drive')); const w = widget(hero.id, tset(hero), { small: true, engine }); $('#heroW', root).append(w.el); w.tick(0); const iv = setInterval(() => w.tick(1), 1000);
  $('#heroStart', root).onclick = () => startTheme(hero);
  root.onclick = (e) => { const g = e.target.closest('[data-go]'); if (g) startTheme(theme(g.dataset.go)); const sv = e.target.closest('[data-save]'); if (sv && !isFav('themes', sv.dataset.save)) toggleFav('themes', sv.dataset.save);
    const tl = e.target.closest('.tile'); if (tl) { const vid = tl.closest('[data-vid]'); if (vid) { const vs = S.cat.videos.map((v) => ({ ...v, kind: 'video' })); const k = vs.findIndex((v) => v.id === tl.dataset.id); openStage({ title: vs[k].title, kick: 'Video', items: [...vs.slice(k), ...vs.slice(0, k)] }); } else { const ps = S.cat.photos.filter((p) => p.cat === 'cities').map((p) => ({ ...p, kind: 'photo' })); const k = ps.findIndex((p) => p.id === tl.dataset.id); openStage({ title: 'Cities after dark', kick: 'Photo', items: [...ps.slice(k), ...ps.slice(0, k)], interval: 12 }); } } };
  const pr = $('#promo', root); pr.onscroll = () => { const k = Math.round(pr.scrollLeft / (pr.firstElementChild.offsetWidth + 24)); $$('#pdots i', root).forEach((d, j) => d.classList.toggle('on', j === k)); };
  let pk = 0; const pt = setInterval(() => { if (pr.matches(':hover')) return; pk = (pk + 1) % PROMOS.length; pr.scrollTo({ left: pk * (pr.firstElementChild.offsetWidth + 24), behavior: 'smooth' }); }, 7000);
  return () => { clearInterval(iv); clearInterval(pt); };
};
const catChips = (sel, counts, all) => `<div class="chips">${all ? `<button class="chip ${sel === 'all' ? 'on' : ''}" data-cat="all">All <span class="n">${all}</span></button>` : ''}${CATS.map(([k, l]) => `<button class="chip ${sel === k ? 'on' : ''}" data-cat="${k}" ${counts[k] ? '' : 'disabled title="No licensed material yet"'}>${l} <span class="n">${counts[k] || 0}</span></button>`).join('')}</div>`;
const countBy = (arr) => arr.reduce((m, x) => ((m[x.cat] = (m[x.cat] || 0) + 1), m), {});
V.photo = (q) => {
  const manual = q.mode === 'manual'; const head = `<div class="sec-h"><div><div class="d-l">Photo</div><div class="muted">${manual ? 'Choose photos, build a collection, set the order.' : 'Pick a direction — Aura picks the photos, never repeats, adapts quality.'}</div></div><div class="seg" id="mode"><button data-v="auto" class="${manual ? '' : 'on'}">Auto</button><button data-v="manual" class="${manual ? 'on' : ''}">Manual</button></div></div>`;
  const counts = countBy(S.cat.photos);
  if (!manual) { const A = S.auto; const pool = S.cat.photos.filter((p) => p.cat === A.cat && (A.orient === 'any' || p.orient === A.orient));
    return `${head}<div class="manual"><div><div class="overline" style="margin-bottom:12px">Direction</div>${catChips(A.cat, counts)}<div class="grid-tiles" style="margin-top:24px">${pool.slice(0, 8).map((p) => tile(p)).join('') || `<div class="empty">${ic('image', 32)}<b>No photos for this filter</b></div>`}</div></div>
      <div class="panel coll"><div class="t-l">Auto settings</div><div class="setrow"><span class="lbl"><b>Interval</b><small>${A.interval} s per photo</small></span><span class="ctl"><input type="range" id="aInt" min="5" max="60" value="${A.interval}" style="--p:${(A.interval - 5) / 55 * 100}%"></span></div>
      <div class="setrow"><span class="lbl"><b>No repeats</b><small>Every photo once per cycle</small></span><span class="ctl"><button class="tog ${A.noRepeat ? 'on' : ''}" id="aRep"></button></span></div>
      <div class="setrow"><span class="lbl"><b>Orientation</b></span><span class="ctl"><select id="aOr">${['any', 'horizontal', 'vertical'].map((o) => `<option ${A.orient === o ? 'selected' : ''}>${o}</option>`).join('')}</select></span></div>
      <div class="setrow"><span class="lbl"><b>Quality</b><small>Auto — drops on weak network</small></span><span class="ctl"><span class="badge">${store.get('quality', 'Auto')}</span></span></div>
      <div class="setrow"><span class="lbl"><b>Slow zoom</b><small>Ken Burns motion</small></span><span class="ctl"><button class="tog ${A.kb ? 'on' : ''}" id="aKb"></button></span></div>
      <div style="display:flex;gap:10px;margin-top:18px"><button class="btn primary l" data-f id="aGo" ${pool.length ? '' : 'disabled'}>${ic('play', 18)}Start · ${pool.length} photos</button></div></div></div>`; }
  const sel = q.cat || 'all'; const term = (q.q || '').toLowerCase(); const res = q.res || 'any', ori = q.or || 'any';
  const list = S.cat.photos.filter((p) => (sel === 'all' || p.cat === sel) && (!term || (p.title + p.cat + p.creator).toLowerCase().includes(term)) && (res === 'any' || p.res === res) && (ori === 'any' || p.orient === ori));
  return `${head}<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px"><label class="search" style="width:300px">${ic('search', 18)}<input id="mq" value="${esc(q.q || '')}" placeholder="Search photos"></label>
    <select id="mres">${['any', 'HD', 'Full HD', '4K'].map((r) => `<option value="${r}" ${res === r ? 'selected' : ''}>${r === 'any' ? 'Any resolution' : r}</option>`).join('')}</select><select id="mor">${['any', 'horizontal', 'vertical'].map((r) => `<option value="${r}" ${ori === r ? 'selected' : ''}>${r === 'any' ? 'Any orientation' : r}</option>`).join('')}</select></div>
    ${catChips(sel, counts, S.cat.photos.length)}
    <div class="manual" style="margin-top:24px"><div class="grid-tiles" id="mgrid">${list.map((p) => tile(p, { check: true, sel: S.coll.indexOf(p.id) + 1 || '' })).join('') || `<div class="empty">${ic('search', 32)}<b>Nothing found</b><span class="b-s">Try another category or clear the search.</span></div>`}</div>
    <div class="panel coll" id="collP"></div></div>`;
};
V.photo.mount = (root, q) => {
  $('#mode', root).onclick = (e) => { const v = e.target.dataset.v; if (v) location.hash = v === 'manual' ? '#/photo/manual' : '#/photo'; };
  if (q.mode !== 'manual') { const A = S.auto; const save = () => store.set('auto', A);
    root.onclick = (e) => { const c = e.target.closest('[data-cat]'); if (c) { A.cat = c.dataset.cat; save(); route(); } const tl = e.target.closest('.tile'); if (tl) toggleFav('photos', tl.dataset.id); };
    $('#aInt', root).oninput = (e) => { A.interval = +e.target.value; e.target.style.setProperty('--p', (A.interval - 5) / 55 * 100 + '%'); e.target.closest('.setrow').querySelector('small').textContent = A.interval + ' s per photo'; save(); };
    $('#aRep', root).onclick = (e) => { A.noRepeat = !A.noRepeat; e.target.classList.toggle('on'); save(); }; $('#aKb', root).onclick = (e) => { A.kb = !A.kb; e.target.classList.toggle('on'); save(); };
    $('#aOr', root).onchange = (e) => { A.orient = e.target.value; save(); route(); };
    $('#aGo', root).onclick = () => { const pool = S.cat.photos.filter((p) => p.cat === A.cat && (A.orient === 'any' || p.orient === A.orient)).map((p) => ({ ...p, kind: 'photo' })); openStage({ title: CATS.find((c) => c[0] === A.cat)?.[1] || A.cat, kick: 'Photo · Auto', items: pool, interval: A.interval, noRepeat: A.noRepeat, kb: A.kb }); };
    return; }
  const setQ = (k, v) => { const p = new URLSearchParams(location.hash.split('?')[1] || ''); v && v !== 'any' && v !== 'all' ? p.set(k, v) : p.delete(k); location.hash = '#/photo/manual' + (p.toString() ? '?' + p : ''); };
  $('#mq', root).addEventListener('keydown', (e) => { if (e.key === 'Enter') setQ('q', e.target.value); }); $('#mres', root).onchange = (e) => setQ('res', e.target.value); $('#mor', root).onchange = (e) => setQ('or', e.target.value);
  const coll = () => { const C = S.coll; $('#collP', root).innerHTML = `<div class="sec-h" style="margin-bottom:8px"><div><div class="t-l">New collection</div><div class="b-s faint">${C.length} selected · plays in this order</div></div>${C.length ? `<button class="btn ghost" id="cClr">Clear</button>` : ''}</div>
     ${C.length ? C.map((id, k) => { const p = photo(id); return `<div class="seq"><span class="num">${k + 1}</span><img src="${p.file}" alt=""><span class="t"><b>${esc(p.title)}</b><span class="credit">${esc(p.license)}</span></span><button class="ib" data-up="${k}" title="Move up" ${k ? '' : 'disabled'}>${ic('chevU', 16)}</button><button class="ib" data-rm="${k}" title="Remove">${ic('close', 16)}</button></div>`; }).join('') : `<div class="empty" style="padding:24px 0">${ic('plus', 28)}<span class="b-s">Tap photos to add them.</span></div>`}
     <div class="setrow"><span class="lbl"><b>Interval</b><small id="cIntL">${store.get('cInt', 15)} s</small></span><span class="ctl"><input type="range" id="cInt" min="5" max="60" value="${store.get('cInt', 15)}" style="--p:${(store.get('cInt', 15) - 5) / 55 * 100}%"></span></div>
     <div style="display:flex;gap:10px;margin-top:14px"><button class="btn primary" id="cPlay" ${C.length ? '' : 'disabled'}>${ic('play', 16)}Play collection</button><button class="btn secondary" id="cSave" ${C.length ? '' : 'disabled'}>${ic('bookmark', 16)}Save</button></div>`;
    $('#cClr', root) && ($('#cClr', root).onclick = () => { S.coll = []; store.set('coll', []); refresh(); });
    $('#cInt', root).oninput = (e) => { store.set('cInt', +e.target.value); $('#cIntL', root).textContent = e.target.value + ' s'; e.target.style.setProperty('--p', (e.target.value - 5) / 55 * 100 + '%'); };
    $('#cPlay', root).onclick = () => openStage({ title: 'My collection', kick: 'Photo · Manual', items: S.coll.map(photo).map((p) => ({ ...p, kind: 'photo' })), interval: store.get('cInt', 15) });
    $('#cSave', root).onclick = () => { S.coll.forEach((id) => !isFav('photos', id) && S.fav.photos.push(id)); store.set('fav', S.fav); toast(`Collection saved · ${S.coll.length} photos in Favorites`, 'success'); }; };
  const refresh = () => { $$('#mgrid .tile', root).forEach((t) => { const k = S.coll.indexOf(t.dataset.id) + 1; t.classList.toggle('sel', !!k); t.querySelector('.check').textContent = k || ''; }); coll(); };
  root.onclick = (e) => { const c = e.target.closest('[data-cat]'); if (c) return setQ('cat', c.dataset.cat); const tl = e.target.closest('#mgrid .tile'); if (tl) { const k = S.coll.indexOf(tl.dataset.id); k < 0 ? S.coll.push(tl.dataset.id) : S.coll.splice(k, 1); store.set('coll', S.coll); refresh(); }
    const up = e.target.closest('[data-up]'); if (up) { const k = +up.dataset.up; [S.coll[k - 1], S.coll[k]] = [S.coll[k], S.coll[k - 1]]; store.set('coll', S.coll); refresh(); } const rm = e.target.closest('[data-rm]'); if (rm) { S.coll.splice(+rm.dataset.rm, 1); store.set('coll', S.coll); refresh(); } };
  coll();
};
V.video = (q) => {
  const manual = q.mode === 'manual'; const vs = S.cat.videos;
  return `<div class="sec-h"><div><div class="d-l">Video</div><div class="muted">${manual ? 'Pick clips and their order.' : 'Real footage from the International Space Station, played in sequence without repeats.'}</div></div><div class="seg" id="mode"><button data-v="auto" class="${manual ? '' : 'on'}">Auto</button><button data-v="manual" class="${manual ? 'on' : ''}">Manual</button></div></div>
    ${manual ? '' : `<div style="display:flex;gap:12px;margin-bottom:20px"><button class="btn primary l" data-f id="vGo">${ic('play', 18)}Start · ${vs.length} clips</button><span class="b-s faint" style="align-self:center">Clip sound off · your music keeps playing · 1080p, 30 fps</span></div>`}
    <div class="manual"><div class="grid-tiles" id="vgrid">${vs.map((v) => tile({ ...v, res: 'Full HD' }, { video: true, check: manual, sel: S.vcoll.indexOf(v.id) + 1 || '' })).join('')}</div>
    ${manual ? `<div class="panel coll"><div class="t-l">Sequence</div><div class="b-s faint" style="margin-bottom:8px">${S.vcoll.length} clips</div>${S.vcoll.map((id, k) => `<div class="seq"><span class="num">${k + 1}</span><span class="t"><b>${esc(video(id)?.title)}</b></span><button class="ib" data-rm="${k}">${ic('close', 16)}</button></div>`).join('')}<button class="btn primary" id="vcPlay" style="margin-top:14px" ${S.vcoll.length ? '' : 'disabled'}>${ic('play', 16)}Play sequence</button></div>` : `<div class="panel coll"><div class="t-l">About these clips</div><p class="b-s muted" style="margin-top:8px">Earth views filmed by the crew of the International Space Station. Public domain under NASA media guidelines. Credit and source are shown on screen during playback.</p></div>`}</div>`;
};
V.video.mount = (root, q) => {
  $('#mode', root).onclick = (e) => { const v = e.target.dataset.v; if (v) location.hash = v === 'manual' ? '#/video/manual' : '#/video'; };
  const vs = () => S.cat.videos.map((v) => ({ ...v, kind: 'video' }));
  if (q.mode !== 'manual') { $('#vGo', root).onclick = () => { const a = vs().sort(() => Math.random() - 0.5); openStage({ title: 'From orbit', kick: 'Video · Auto', items: a }); }; root.onclick = (e) => { const t = e.target.closest('.tile'); if (t) { const a = vs(); const k = a.findIndex((v) => v.id === t.dataset.id); openStage({ title: a[k].title, kick: 'Video', items: [...a.slice(k), ...a.slice(0, k)] }); } }; return; }
  root.onclick = (e) => { const t = e.target.closest('.tile'); if (t) { const k = S.vcoll.indexOf(t.dataset.id); k < 0 ? S.vcoll.push(t.dataset.id) : S.vcoll.splice(k, 1); store.set('vcoll', S.vcoll); route(); } const rm = e.target.closest('[data-rm]'); if (rm) { S.vcoll.splice(+rm.dataset.rm, 1); store.set('vcoll', S.vcoll); route(); } };
  $('#vcPlay', root) && ($('#vcPlay', root).onclick = () => openStage({ title: 'My sequence', kick: 'Video · Manual', items: S.vcoll.map(video).filter(Boolean).map((v) => ({ ...v, kind: 'video' })) }));
};
V.themes = () => `<div class="sec-h"><div><div class="overline">Signature</div><div class="d-l">Ten atmospheres</div></div></div><div class="grid-tiles" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${THEMES.map(tcard).join('')}</div>`;
V.theme = (q) => {
  const t = theme(q.id) || THEMES[0]; const s = tset(t);
  const ctl = ([k, l, type, d, a, b]) => { const v = s[k]; if (type === 'range') return `<input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}" style="--p:${(v - a) / (b - a) * 100}%"><span class="mono" style="width:56px;text-align:right">${v}</span>`; if (type === 'toggle') return `<button class="tog ${v ? 'on' : ''}" data-k="${k}"></button>`; if (type === 'select') return `<select data-k="${k}">${a.map((o) => `<option ${o === v ? 'selected' : ''}>${o}</option>`).join('')}</select>`; if (type === 'swatch') return ['#F4EEE5', '#E9AC70', '#7FC8A0', '#8FA6D8'].map((c) => `<button data-k="${k}" data-v="${c}" title="${c}" style="width:24px;height:24px;border-radius:50%;background:${c};${c === v ? 'box-shadow:0 0 0 2px var(--ink0),0 0 0 4px var(--halo)' : ''}"></button>`).join(''); return `<input type="number" data-k="${k}" value="${v}" style="width:140px;background:var(--s2);border:1px solid var(--hair);border-radius:999px;height:36px;padding:0 12px">`; };
  return `<div class="hero" style="height:min(560px,64vh)"><img src="${photo(t.photos[0]).file}" alt=""><span class="scrim"></span><div style="position:absolute;inset:0 0 48% 0;display:grid;place-items:center" id="tw"></div>
    <div class="copy"><span class="overline" style="color:var(--halo)">${esc(t.kick)} · Preview</span><span class="d-xl">${esc(t.name)}</span><p>${esc(t.line)}</p><div class="actions"><button class="btn primary l" data-f id="tGo">${ic('play', 18)}Start</button><button class="btn secondary l" data-f id="tFav">${ic(isFav('themes', t.id) ? 'heartFill' : 'heart', 18)}${isFav('themes', t.id) ? 'Saved' : 'Save'}</button><a class="btn ghost l" data-f href="#/pair">${ic('tv', 18)}Send to TV</a></div></div><span class="credit">${credit(photo(t.photos[0]))}</span></div>
    <div class="lab-grid"><div class="panel"><div class="t-l" style="margin-bottom:6px">Settings</div>${t.set.map((r) => `<div class="setrow"><span class="lbl"><b>${r[1]}</b></span><span class="ctl">${ctl(r)}</span></div>`).join('')}
      <div class="setrow"><span class="lbl"><b>Music</b><small>${esc(trackFor(t)?.title || '—')} · ${esc(trackFor(t)?.creator || '')}</small></span><span class="ctl"><a class="btn ghost" href="#/music">Change</a></span></div>${t.lab ? `<div class="setrow"><span class="lbl"><b>Sound Lab preset</b><small>Applied when the theme starts</small></span><span class="ctl"><span class="badge">${t.lab}</span></span></div>` : ''}
      <div class="setrow"><span class="lbl"><b>Show on home screen</b></span><span class="ctl"><button class="tog ${store.get('heroTheme', 'drive') === t.id ? 'on' : ''}" id="tHero"></button></span></div></div>
    <div class="panel"><div class="t-l">Backgrounds</div><div class="grid-tiles" style="grid-template-columns:repeat(2,1fr);margin-top:14px">${t.photos.map((id) => tile(photo(id))).join('')}${t.videos.map(video).filter(Boolean).map((v) => tile({ ...v, res: 'Full HD' }, { video: true })).join('')}</div></div></div>`;
};
V.theme.mount = (root, q) => {
  const t = theme(q.id) || THEMES[0]; let w; const make = () => { $('#tw', root).innerHTML = ''; w = widget(t.id, tset(t), { engine, small: innerWidth < 768 }); $('#tw', root).append(w.el); };
  make(); let last = performance.now(), raf; const loop = (n) => { w.tick(Math.min(0.25, (n - last) / 1000)); last = n; raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  const save = (k, v) => { S.theme[t.id] = Object.assign(S.theme[t.id] || {}, { [k]: v }); store.set('themeSet', S.theme); make(); };
  root.oninput = (e) => { const k = e.target.dataset.k; if (!k) return; const r = t.set.find((x) => x[0] === k); const v = e.target.type === 'range' || e.target.type === 'number' ? +e.target.value : e.target.value; if (e.target.type === 'range') { e.target.style.setProperty('--p', (v - r[4]) / (r[5] - r[4]) * 100 + '%'); e.target.nextElementSibling.textContent = v; } save(k, v); };
  root.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b && b.classList.contains('tog')) { b.classList.toggle('on'); save(b.dataset.k, b.classList.contains('on')); } if (b && b.dataset.v) { save(b.dataset.k, b.dataset.v); route(); } };
  $('#tGo', root).onclick = () => startTheme(t); $('#tFav', root).onclick = () => { toggleFav('themes', t.id); route(); }; $('#tHero', root).onclick = (e) => { store.set('heroTheme', t.id); e.target.classList.add('on'); toast(t.name + ' is now on the home screen'); };
  return () => cancelAnimationFrame(raf);
};
V.surprise = () => `<div class="empty" style="min-height:50vh;justify-content:center"><span class="d-hero">Surprise Me</span><p class="muted">A random theme, background and track — every time.</p><div style="display:flex;gap:12px"><button class="btn primary l" data-f id="sGo">${ic('dice', 18)}Surprise me</button><a class="btn ghost l" data-f href="#/theme/surprise">Settings</a></div></div>`;
V.surprise.mount = (root) => { $('#sGo', root).onclick = () => startTheme(theme('surprise')); };
V.music = (q) => {
  const yt = q.tab === 'youtube'; const tabs = `<div class="sec-h"><div><div class="d-l">Music</div><div class="muted">${yt ? 'Your YouTube playlists play in the official YouTube player.' : 'Licensed tracks with full Sound Lab processing.'}</div></div><div class="seg" id="mtab"><button data-v="aura" class="${yt ? '' : 'on'}">Aura Music</button><button data-v="youtube" class="${yt ? 'on' : ''}">YouTube Connect</button></div></div>`;
  if (!yt) { const T = S.cat.tracks; return `${tabs}<div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap"><button class="btn primary" data-f id="mAll">${ic('play', 16)}Play all</button><button class="btn secondary" data-f id="mLab">${ic('wave', 16)}Sound Lab</button></div>
    <div class="panel" style="padding:10px"><div class="tracks" id="trk">${T.map((t, i) => { const th = THEMES.find((x) => x.name === t.mood || x.mood === t.mood); return `<button class="trk ${engine.track?.id === t.id ? 'on' : ''}" data-f data-i="${i}"><span class="n mono faint">${String(i + 1).padStart(2, '0')}</span><img src="${photo(th?.photos[0] || 'space_0').file}" alt=""><span style="min-width:0"><b>${esc(t.title)}</b><small>${esc(t.creator)} · <a href="${esc(t.page || '#')}" target="_blank" rel="noopener">${esc(t.license)}</a> · ${esc(t.source)}</small></span><span class="mood b-s faint">${esc(t.mood || '')}</span><span class="dur mono b-s faint">${fmtT(t.duration)}</span><span class="ib ${isFav('tracks', t.id) ? 'sel' : ''}" data-fav="${t.id}">${ic(isFav('tracks', t.id) ? 'heartFill' : 'heart', 18)}</span></button>`; }).join('')}</div></div>
    <p class="b-s faint">All tracks are licensed for reuse (CC BY / CC0) from Jamendo via Openverse; the author and licence are shown with every track. Loudness measured per track (EBU R128).</p>`; }
  return `${tabs}<div class="lab-grid"><div><div class="yt-frame" id="ytBox"><div class="empty" id="ytEmpty">${ic('youtube', 40)}<b>Not connected</b><span class="b-s">Paste a YouTube playlist or video link.</span></div></div><div class="b-s faint" style="margin-top:10px" id="ytState">The YouTube player stays visible with all of its controls. Aura does not change or process its sound.</div></div>
    <div class="panel"><div class="t-l">Connect</div><div style="display:flex;gap:8px;margin-top:14px"><label class="search" style="flex:1;width:auto">${ic('link', 18)}<input id="ytUrl" placeholder="youtube.com/playlist?list=…" value="${esc(store.get('ytLast', ''))}"></label><button class="btn primary" id="ytGo">Open</button></div>
     <div class="setrow" style="margin-top:8px"><span class="lbl"><b>Sign in with Google</b><small>Imports your playlists automatically. Needs Montix’s own Google API project — switched on after verification.</small></span><span class="ctl"><button class="btn secondary" disabled>${ic('google', 16)}Soon</button></span></div>
     <div class="setrow"><span class="lbl"><b>Disconnect</b><small>Stops the YouTube player</small></span><span class="ctl"><button class="btn ghost" id="ytOff">Disconnect</button></span></div>
     <div class="notice" style="margin-top:12px">${ic('info', 18)}<span>Sound Lab, crossfade and ads are off while YouTube plays.</span></div></div></div>`;
};
let ytApi;
const loadYT = () => ytApi || (ytApi = new Promise((res, rej) => { if (window.YT?.Player) return res(); window.onYouTubeIframeAPIReady = res; const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => rej(new Error('YouTube unreachable')); document.head.append(s); }));
const parseYT = (u) => { try { const x = new URL(u.trim().startsWith('http') ? u.trim() : 'https://' + u.trim()); const list = x.searchParams.get('list'); let v = x.searchParams.get('v'); if (x.hostname === 'youtu.be') v = x.pathname.slice(1); if (x.pathname.startsWith('/shorts/') || x.pathname.startsWith('/embed/')) v = x.pathname.split('/')[2]; return list || v ? { list, v } : null; } catch { return null; } };
function pauseYT() { try { S.yt?.pauseVideo(); } catch {} }
V.music.mount = (root, q) => {
  $('#mtab', root).onclick = (e) => { const v = e.target.dataset.v; if (v) location.hash = v === 'youtube' ? '#/music/youtube' : '#/music'; };
  if (q.tab !== 'youtube') {
    $('#mAll', root).onclick = () => engine.load(S.cat.tracks, 0); $('#mLab', root).onclick = openLab;
    $('#trk', root).onclick = (e) => { const f = e.target.closest('[data-fav]'); if (f) { e.stopPropagation(); toggleFav('tracks', f.dataset.fav); route(); return; } const b = e.target.closest('[data-i]'); if (!b) return; if (S.yt) { pauseYT(); } const i = +b.dataset.i; if (engine.track?.id === S.cat.tracks[i].id) engine.toggle(); else engine.load(S.cat.tracks, i); };
    const on = () => $$('#trk .trk', root).forEach((b) => b.classList.toggle('on', S.cat.tracks[+b.dataset.i]?.id === engine.track?.id)); document.addEventListener('aura:ui', on); return () => document.removeEventListener('aura:ui', on);
  }
  const state = (t, err) => { const el = $('#ytState', root); el.textContent = t; el.style.color = err ? 'var(--err)' : ''; };
  const open = async () => {
    const p = parseYT($('#ytUrl', root).value); if (!p) { state('That does not look like a YouTube link. Paste a playlist or video address.', true); return; }
    store.set('ytLast', $('#ytUrl', root).value); state('Connecting to YouTube…'); $('#ytBox', root).innerHTML = '<div class="empty"><span class="spin"></span><b>Connecting…</b></div>';
    try { await loadYT(); } catch { state('YouTube is unreachable on this network. Check the connection and try again.', true); return; }
    $('#ytBox', root).innerHTML = '<div id="ytPlayer"></div>'; engine.pause();
    S.yt = new YT.Player('ytPlayer', { width: '100%', height: '100%', videoId: p.v || undefined, playerVars: Object.assign({ playsinline: 1, rel: 0 }, p.list ? { listType: 'playlist', list: p.list } : {}),
      events: { onReady: () => { state(p.list ? 'Connected · playlist loaded' : 'Connected · video loaded'); try { S.yt.playVideo(); } catch {} setTimeout(() => { try { if (p.list && !(S.yt.getPlaylist() || []).length) state('This playlist is empty or private. Make it public or unlisted and try again.', true); } catch {} }, 2500); },
        onStateChange: (e) => { if (e.data === 1) { engine.pause(); state('Playing in the official YouTube player'); } },
        onError: (e) => { const m = { 2: 'The link has a wrong video ID.', 5: 'This video cannot play in an HTML5 player.', 100: 'This video was removed or is private.', 101: 'The owner does not allow playback outside YouTube.', 150: 'The owner does not allow playback outside YouTube.' }[e.data] || 'Video unavailable.'; state(m + (p.list ? ' Skipping to the next one…' : ''), true); if (p.list) setTimeout(() => { try { S.yt.nextVideo(); } catch {} }, 2500); } } });
  };
  $('#ytGo', root).onclick = open; $('#ytUrl', root).addEventListener('keydown', (e) => e.key === 'Enter' && open());
  $('#ytOff', root).onclick = () => { try { S.yt?.destroy(); } catch {} S.yt = null; $('#ytBox', root).innerHTML = `<div class="empty">${ic('youtube', 40)}<b>Disconnected</b><span class="b-s">Paste a link to connect again.</span></div>`; state('Disconnected.'); };
};
V.favorites = () => {
  const F = S.fav; const any = F.themes.length + F.photos.length + F.tracks.length;
  return `<div class="d-l">Favorites</div>${any ? '' : `<div class="empty">${ic('heart', 36)}<b>Nothing saved yet</b><span class="b-s">Tap the heart on a theme, photo or track.</span><a class="btn secondary" href="#/themes">Browse themes</a></div>`}
   ${F.themes.length ? `<section><div class="sec-h"><div class="d-s">Themes</div></div><div class="row-scroll">${F.themes.map(theme).filter(Boolean).map(tcard).join('')}</div></section>` : ''}
   ${F.photos.length ? `<section><div class="sec-h"><div class="d-s">Photos</div><button class="btn primary" id="fPlay">${ic('play', 16)}Play all</button></div><div class="grid-tiles" id="fph">${F.photos.map(photo).map((p) => tile(p)).join('')}</div></section>` : ''}
   ${F.tracks.length ? `<section><div class="sec-h"><div class="d-s">Tracks</div></div><div class="panel" style="padding:10px"><div class="tracks">${F.tracks.map((id) => S.cat.tracks.find((t) => t.id === id)).filter(Boolean).map((t) => `<button class="trk" data-t="${t.id}"><span class="n"></span><span></span><span><b>${esc(t.title)}</b><small>${esc(t.creator)}</small></span><span class="mood"></span><span class="dur mono b-s faint">${fmtT(t.duration)}</span><span>${ic('play', 16)}</span></button>`).join('')}</div></div></section>` : ''}`;
};
V.favorites.mount = (root) => { $('#fPlay', root) && ($('#fPlay', root).onclick = () => openStage({ title: 'Favorites', kick: 'Photo', items: S.fav.photos.map(photo).map((p) => ({ ...p, kind: 'photo' })), interval: 15, noRepeat: true }));
  root.onclick = (e) => { const t = e.target.closest('[data-t]'); if (t) { const l = S.fav.tracks.map((id) => S.cat.tracks.find((x) => x.id === id)).filter(Boolean); engine.load(l, l.findIndex((x) => x.id === t.dataset.t)); } const tl = e.target.closest('#fph .tile'); if (tl) { const ps = S.fav.photos.map(photo).map((p) => ({ ...p, kind: 'photo' })); const k = ps.findIndex((p) => p.id === tl.dataset.id); openStage({ title: 'Favorites', kick: 'Photo', items: [...ps.slice(k), ...ps.slice(0, k)] }); } }; };
V.settings = () => `<div class="d-l">Settings</div><div class="lab-grid"><div class="panel"><div class="t-l">Performance</div>
   <div class="setrow"><span class="lbl"><b>Lite Mode</b><small>Static backgrounds, no blur, minimal animation. Turns on by itself on weak devices and slow networks.</small></span><span class="ctl"><button class="tog ${document.body.classList.contains('lite') ? 'on' : ''}" id="sLite"></button></span></div>
   <div class="setrow"><span class="lbl"><b>Quality</b><small>${store.get('quality', 'Auto')}</small></span><span class="ctl"><button class="btn ghost" id="sQ">Change</button></span></div>
   <div class="setrow"><span class="lbl"><b>Connection</b><small id="sNet"></small></span><span class="ctl">${ic('gauge', 18)}</span></div>
   <div class="setrow"><span class="lbl"><b>Smart TV layout</b><small>Big type, remote focus, arrow keys</small></span><span class="ctl"><button class="tog ${S.tv ? 'on' : ''}" id="sTv"></button></span></div>
   <div class="setrow"><span class="lbl"><b>Montix promotions</b><small>At most one fullscreen card per 30 minutes, never over YouTube</small></span><span class="ctl"><button class="tog ${store.get('adsOff', false) ? '' : 'on'}" id="sAds"></button></span></div></div>
   <div class="panel"><div class="t-l">About</div><p class="b-s muted" style="margin:8px 0 14px">MONTIX AURA turns a TV, computer, tablet or phone into an atmosphere screen. Only licensed content is used; author and source appear on every photo, clip and track.</p>
   <a class="btn secondary" href="#/licenses">${ic('info', 16)}Licences and credits</a> <a class="btn ghost" href="#/pair" style="margin-top:8px">${ic('qr', 16)}Pair TV / phone</a>
   <div class="setrow" style="margin-top:12px"><span class="lbl"><b>Reset this device</b><small>Favorites, collections, theme settings</small></span><span class="ctl"><button class="btn ghost" id="sReset">Reset</button></span></div></div></div>`;
V.settings.mount = (root) => {
  const c = navigator.connection; $('#sNet', root).textContent = c ? `${c.effectiveType || '?'} · ${c.downlink || '?'} Mbit/s${c.saveData ? ' · data saver' : ''}` : (navigator.onLine ? 'Online' : 'Offline');
  $('#sLite', root).onclick = (e) => { setLite(!document.body.classList.contains('lite'), true); e.target.classList.toggle('on'); };
  $('#sQ', root).onclick = qualityPop; $('#sTv', root).onclick = () => { setTV(!S.tv); route(); }; $('#sAds', root).onclick = (e) => { store.set('adsOff', !store.get('adsOff', false)); e.target.classList.toggle('on'); };
  $('#sReset', root).onclick = () => modal(`<div class="t-l">Reset this device?</div><p class="muted">Favorites, collections and theme settings on this device will be deleted. This cannot be undone.</p><div style="display:flex;gap:10px"><button class="btn primary" id="rY">Reset</button><button class="btn ghost" id="rN">Cancel</button></div>`, (m, close) => { $('#rN', m).onclick = close; $('#rY', m).onclick = () => { Object.keys(localStorage).filter((k) => k.startsWith('aura.')).forEach((k) => localStorage.removeItem(k)); location.reload(); }; });
};
V.licenses = () => `<div class="d-l">Licences and credits</div><p class="muted">Every item below is used under its licence. Photos: Openverse (CC0, CC BY) and NASA (public domain). Video: NASA Image and Video Library. Music: Jamendo via Openverse (CC BY, CC0).</p>
  <div class="panel"><div class="t-l">Music</div>${S.cat.tracks.map((t) => `<div class="setrow"><span class="lbl"><b>${esc(t.title)}</b><small>${esc(t.creator)} · ${esc(t.source)}</small></span><span class="ctl b-s"><a href="${esc(t.license_url || '#')}" target="_blank" rel="noopener">${esc(t.license)}</a> · <a href="${esc(t.page || '#')}" target="_blank" rel="noopener">source</a></span></div>`).join('')}</div>
  <div class="panel"><div class="t-l">Video</div>${S.cat.videos.map((t) => `<div class="setrow"><span class="lbl"><b>${esc(t.title)}</b><small>${esc(t.creator)}</small></span><span class="ctl b-s">${esc(t.license)} · <a href="${esc(t.page)}" target="_blank" rel="noopener">source</a></span></div>`).join('')}</div>
  <div class="panel"><div class="t-l">Photos</div>${S.cat.photos.map((t) => `<div class="setrow"><span class="lbl"><b>${esc(t.title)}</b><small>${esc(t.creator)} · ${esc(t.source)}</small></span><span class="ctl b-s">${t.license_url ? `<a href="${esc(t.license_url)}" target="_blank" rel="noopener">${esc(t.license)}</a>` : esc(t.license)} · <a href="${esc(t.page || '#')}" target="_blank" rel="noopener">source</a></span></div>`).join('')}</div>
  <p class="b-s faint">Fonts: Instrument Serif, Geist, Geist Mono (SIL Open Font License).</p>`;

// ---------- Pairing (TV shows QR, phone becomes the remote) via PeerJS public broker (WebRTC data channel)
let peer, conns = [];
const loadScript = (src) => new Promise((res, rej) => { if ([...document.scripts].some((s) => s.src === src)) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); });
const PEERJS = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js', QRJS = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
V.pair = () => `<div class="d-l">Pair a TV or phone</div><div class="lab-grid"><div class="panel" style="display:flex;gap:28px;align-items:center;flex-wrap:wrap"><div class="qr" id="qr"><span class="spin"></span></div>
  <div style="flex:1;min-width:240px;display:flex;flex-direction:column;gap:10px"><div class="t-l">Scan with your phone</div><p class="muted">Your phone becomes the remote for this screen: arrows, OK, Back, play/pause, volume, themes.</p><div class="mono b-s" id="pcode">Creating a code…</div><div class="b-s" id="pstat" style="color:var(--t3)">Waiting for a phone</div></div></div>
  <div class="panel"><div class="t-l">Have a code from the TV?</div><p class="b-s muted" style="margin:6px 0 12px">Open Aura on the TV, go to Pair, and type the 6-digit code here.</p><div style="display:flex;gap:8px"><label class="search" style="flex:1;width:auto"><input id="pin" inputmode="numeric" maxlength="6" placeholder="123456"></label><button class="btn primary" id="pgo">Connect</button></div>
  <div class="setrow" style="margin-top:12px"><span class="lbl"><b>On a TV?</b><small>Open this site with “?tv=1” for the remote-friendly layout.</small></span><span class="ctl"><button class="btn ghost" id="ptv">Use TV layout</button></span></div></div></div>`;
V.pair.mount = async (root) => {
  $('#pgo', root).onclick = () => { const c = $('#pin', root).value.replace(/\D/g, ''); if (c.length === 6) location.hash = '#/remote/' + c; else toast('Enter the 6-digit code', 'error'); }; $('#ptv', root).onclick = () => { setTV(true); location.hash = '#/home'; };
  try { await Promise.all([loadScript(PEERJS), loadScript(QRJS)]); } catch { $('#pcode', root).textContent = 'Pairing service is unreachable on this network.'; return; }
  if (!peer || peer.destroyed) { const code = String(Math.floor(100000 + Math.random() * 900000)); peer = new Peer('montix-aura-' + code); peer.code = code;
    peer.on('connection', (c) => { conns.push(c); c.on('data', remoteCmd); c.on('open', () => { toast('Phone connected', 'success'); $('#pstat') && ($('#pstat').textContent = 'Phone connected'); $('#devline') && ($('#devline').textContent = 'Phone remote connected'); c.send({ state: snap() }); }); c.on('close', () => { conns = conns.filter((x) => x !== c); }); });
    peer.on('error', (e) => { const el = $('#pcode'); if (el) el.textContent = 'Pairing error: ' + e.type; }); }
  const draw = () => { const url = `${location.origin}${location.pathname}#/remote/${peer.code}`; const q = qrcode(0, 'M'); q.addData(url); q.make(); $('#qr', root).innerHTML = `<img alt="QR code" src="${q.createDataURL(6, 2)}">`; $('#pcode', root).innerHTML = `Code <b style="font-size:28px;letter-spacing:.2em;color:var(--ivory)">${peer.code}</b>`; };
  if (peer.open) draw(); else peer.on('open', draw);
};
const snap = () => ({ track: engine.track?.title || null, state: engine.state, vol: engine.vol, themes: THEMES.map((t) => [t.id, t.name]) });
setInterval(() => conns.forEach((c) => c.open && c.send({ state: snap() })), 2000);
function remoteCmd(d) {
  if (!d || typeof d !== 'object') return; const k = d.cmd;
  if (k === 'theme') { const t = theme(d.id); if (t) startTheme(t, true); return; }
  if (k === 'vol') { engine.setVolume(Math.max(0, Math.min(1, +d.v))); return; }
  const map = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', ok: 'Enter', back: 'Escape' };
  if (map[k]) { document.dispatchEvent(new KeyboardEvent('keydown', { key: map[k], bubbles: true })); return; }
  ({ toggle: () => engine.toggle(), next: () => engine.next(), prev: () => engine.prev(), lab: openLab, lite: () => setLite(!document.body.classList.contains('lite'), true) })[k]?.();
}
V.remote = (q) => `<div class="remote"><div style="display:flex;align-items:center;gap:12px">${mark(30)}<div><div class="t-m">Aura remote</div><div class="b-s faint" id="rstat">Connecting to ${esc(q.id)}…</div></div></div>
  <div class="panel" style="padding:16px"><b id="rtr">—</b><div class="b-s faint">Now playing on the TV</div></div>
  <div class="dpad"><button class="u" data-c="up">${ic('chevU', 28)}</button><button class="l" data-c="left">${ic('chevL', 28)}</button><button class="ok" data-c="ok">OK</button><button class="r" data-c="right">${ic('chevR', 28)}</button><button class="d" data-c="down">${ic('chevD', 28)}</button></div>
  <div style="display:flex;justify-content:center;gap:14px"><button class="ib glass" data-c="back">${ic('arrowL')}</button><button class="ib glass" data-c="prev">${ic('prev')}</button><button class="ib large" data-c="toggle">${ic('play', 24)}</button><button class="ib glass" data-c="next">${ic('next')}</button><button class="ib glass" data-c="lab">${ic('wave')}</button></div>
  <label class="vol" style="width:100%">${ic('volume', 18)}<input type="range" id="rvol" min="0" max="1" step="0.02"></label>
  <div class="t-m">Themes</div><div class="chips" id="rth"></div><a class="btn ghost" href="#/home">Use this phone as a screen instead</a></div>`;
V.remote.mount = async (root, q) => {
  document.body.classList.add('remote-mode'); $('#dock').hidden = true;
  try { await loadScript(PEERJS); } catch { $('#rstat', root).textContent = 'Pairing service is unreachable.'; return; }
  const p = new Peer(); let c; p.on('open', () => { c = p.connect('montix-aura-' + q.id, { reliable: true }); c.on('open', () => ($('#rstat', root).textContent = 'Connected to the TV')); c.on('data', (d) => { if (d.state) { $('#rtr', root).textContent = d.state.track || 'Nothing playing'; $('[data-c=toggle]', root).innerHTML = ic(d.state.state === 'playing' ? 'pause' : 'play', 24); $('#rvol', root).value = d.state.vol; if (!$('#rth', root).children.length) $('#rth', root).innerHTML = d.state.themes.map(([id, n]) => `<button class="chip" data-th="${id}">${esc(n)}</button>`).join(''); } }); c.on('close', () => ($('#rstat', root).textContent = 'Disconnected — rescan the QR code')); });
  p.on('error', (e) => ($('#rstat', root).textContent = e.type === 'peer-unavailable' ? 'TV not found. Check the code on the TV.' : 'Error: ' + e.type));
  root.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b && c?.open) { c.send({ cmd: b.dataset.c }); navigator.vibrate?.(12); } const t = e.target.closest('[data-th]'); if (t && c?.open) c.send({ cmd: 'theme', id: t.dataset.th }); };
  $('#rvol', root).oninput = (e) => c?.open && c.send({ cmd: 'vol', v: +e.target.value });
  return () => { document.body.classList.remove('remote-mode'); $('#dock').hidden = false; try { p.destroy(); } catch {} };
};

// ---------- router
let unmount = null;
function parse() { const [path, qs] = (location.hash.replace(/^#\/?/, '') || 'home').split('?'); const seg = path.split('/'); const q = Object.fromEntries(new URLSearchParams(qs || '')); const r = seg[0] || 'home';
  if (r === 'photo' || r === 'video') q.mode = seg[1]; if (r === 'theme' || r === 'remote') q.id = seg[1]; if (r === 'music') q.tab = seg[1]; return { r: V[r] ? r : 'home', q }; }
function route() {
  const { r, q } = parse(); unmount?.(); unmount = null; closeStage(); $('#drawer').hidden = true;
  const v = $('#view'); v.innerHTML = V[r](q); v.scrollTop = 0; unmount = V[r].mount?.(v, q) || null;
  $$('.nav, .tabbar a').forEach((a) => a.classList.toggle('on', a.dataset.r === r || (r === 'theme' && a.dataset.r === 'themes')));
  document.title = (r === 'home' ? '' : (r[0].toUpperCase() + r.slice(1)) + ' · ') + 'MONTIX AURA';
  if (S.tv) setTimeout(() => (v.querySelector('[data-f]') || $('.nav.on'))?.focus(), 50);
}

// ---------- TV: spatial focus with arrows, OK, Back
function setTV(on) { S.tv = on; document.body.classList.toggle('tv', on); store.set('tv', on); if (on && !$('.hint')) { const h = document.createElement('div'); h.className = 'hint'; h.textContent = '← → ↑ ↓ move · OK select · Back return'; document.body.append(h); } if (!on) $('.hint')?.remove(); }
function focusables() { const scope = !$('#modal').hidden ? $('#modal') : !$('#drawer').hidden ? $('#drawer') : !$('#stage').hidden ? $('#stage') : document; return $$('a[href], button:not([disabled]), input, select, [data-f]', scope).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]'); }); }
function moveFocus(dir) {
  const els = focusables(); const cur = document.activeElement; if (!els.includes(cur)) { els[0]?.focus(); return; }
  const a = cur.getBoundingClientRect(); const ac = [a.left + a.width / 2, a.top + a.height / 2]; let best = null, bd = Infinity;
  for (const e of els) { if (e === cur) continue; const b = e.getBoundingClientRect(); const bc = [b.left + b.width / 2, b.top + b.height / 2]; const dx = bc[0] - ac[0], dy = bc[1] - ac[1];
    const ok = { left: dx < -4, right: dx > 4, up: dy < -4, down: dy > 4 }[dir]; if (!ok) continue; const main = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy); const cross = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx); const d = main + cross * 2.2; if (d < bd) { bd = d; best = e; } }
  if (best) { best.focus({ preventScroll: false }); best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); }
}
document.addEventListener('keydown', (e) => {
  const typing = /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName) && document.activeElement.type !== 'range';
  if (e.key === 'Escape' || (e.key === 'Backspace' && !typing) || e.key === 'BrowserBack') {
    if (!$('#modal').hidden) { $('#modal').hidden = true; return; } if (!$('#drawer').hidden) { $('#drawer').hidden = true; cancelAnimationFrame(labRAF); return; }
    if (S.adClose && !$('#stage').hidden && !stageCtl) { const f = S.adClose; S.adClose = null; return f(); }
    if (stageCtl) { closeStage(); return; } if (S.tv && location.hash !== '#/home') { e.preventDefault(); history.back(); } return; }
  if (stageCtl && $('#modal').hidden && $('#drawer').hidden) { stageCtl.key(e); if (!S.tv) return; }
  if (e.key === 'MediaPlayPause' || (e.key === ' ' && !typing && !stageCtl && e.target === document.body)) { e.preventDefault(); engine.toggle(); return; }
  if (S.tv && !typing) { const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[e.key]; if (dir) { e.preventDefault(); moveFocus(dir); } else if (e.key === 'Enter' && document.activeElement?.matches('[data-f]:not(button):not(a)')) document.activeElement.click(); }
});

// ---------- network / performance
function netCheck(initial) {
  const c = navigator.connection; const weak = c && (c.saveData || /(^|-)2g/.test(c.effectiveType || '') || (c.downlink && c.downlink < 1.2)); const lowMem = navigator.deviceMemory && navigator.deviceMemory <= 2;
  if (S.lite === null && (weak || lowMem)) { setLite(true); if (!initial) toast('Weak network — switched to Lite Mode (static backgrounds)', 'info', 4000); }
}
addEventListener('offline', () => toast('You are offline — what is loaded keeps playing', 'error', 4000)); addEventListener('online', () => toast('Back online', 'success'));
navigator.connection?.addEventListener?.('change', () => netCheck(false));

// ---------- boot
(async function boot() {
  try { S.cat = await (await fetch('data/catalog.json', { cache: 'no-cache' })).json(); } catch { document.body.innerHTML = '<div class="empty" style="height:100vh;justify-content:center"><b>Could not load the catalogue</b><button class="btn primary" onclick="location.reload()">Try again</button></div>'; return; }
  engine.tracks = S.cat.tracks; const P = new URLSearchParams(location.search);
  shell(); if (S.lite) setLite(true); netCheck(true); if (P.get('tv') === '1' || store.get('tv', false)) setTV(true);
  addEventListener('hashchange', route); route();
})();
