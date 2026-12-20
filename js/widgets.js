// Signature theme widgets: each returns { el, tick(dt, now), stop() }
const h = (html) => { const t = document.createElement('div'); t.innerHTML = html.trim(); return t.firstElementChild; };
const pad = (n) => String(n).padStart(2, '0');
const SYM = { USD: '$', EUR: '€', GBP: '£', AED: 'AED ', UZS: '' };
const fmtMoney = (v, cur) => {
  const s = Math.floor(v).toLocaleString('en-US').replace(/,/g, '\u2009'); const c = (v % 1).toFixed(2).slice(1);
  return cur === 'UZS' ? `${s} сум` : `${SYM[cur] || ''}${s}${c}`;
};
const tz = (zone, h12, sec) => new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: sec ? '2-digit' : undefined, hour12: !!h12 }).format(new Date());
const ring = (size, pct, stroke = 2, color = '#E9AC70') => {
  const r = size / 2 - stroke * 2, c = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(244,238,229,.14)" stroke-width="${stroke}"/><circle class="arc" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}"/></svg>`;
};
const setArc = (el, pct) => { const a = el.querySelector('.arc'); if (!a) return; const c = +a.getAttribute('stroke-dasharray'); a.setAttribute('stroke-dashoffset', c * (1 - pct)); };

export function widget(id, s, ctx = {}) {
  const small = ctx.small; // used on cards and hero
  switch (id) {
    case 'money': {
      let v = +s.start || 0; const el = h(`<div class="w-col"><div class="w-counter mono" style="color:${s.digit}"></div><div class="w-cap">Visual simulation · not real money</div></div>`);
      const n = el.querySelector('.w-counter'); if (small) { n.style.fontSize = '28px'; el.querySelector('.w-cap').style.fontSize = '10px'; }
      return { el, tick(dt) { v += (+s.speed || 0) * dt; n.textContent = fmtMoney(v, s.currency); } };
    }
    case 'drive': case 'tokyo': {
      const zone = id === 'tokyo' ? 'Asia/Tokyo' : undefined; const off = id === 'drive' ? s.clock === 'Off' : s.clock === false;
      const el = h(`<div class="w-col"><div class="w-clock"></div><div class="w-cap">${id === 'tokyo' ? 'Tokyo · Shinjuku' : 'Local time'}</div></div>`);
      const c = el.querySelector('.w-clock'); if (small) c.style.fontSize = '64px'; if (off) el.style.display = 'none';
      return { el, tick() { const d = new Date(); if (zone) c.textContent = tz(zone, false, false); else { let hh = d.getHours(); if (s.clock === '12 h') hh = hh % 12 || 12; c.textContent = `${pad(hh)}:${pad(d.getMinutes())}`; } } };
    }
    case 'ocean': {
      let depth = 0; const el = h(`<div class="w-col"><div class="w-counter mono"></div><div class="w-cap">Depth · descending</div></div>`); const n = el.querySelector('.w-counter');
      if (small) n.style.fontSize = '32px'; if (s.showDepth === false) n.style.visibility = 'hidden';
      return { el, tick(dt) { depth = Math.min(10994, depth + (+s.dive || 12) / 60 * dt); n.textContent = `${Math.floor(depth).toLocaleString('en-US').replace(/,/g, '\u2009')} m`; } };
    }
    case 'cosmic': {
      let t = 0; const el = h(`<div class="w-col"><div class="w-counter mono"></div><div class="w-cap">Distance travelled at light speed</div></div>`); const n = el.querySelector('.w-counter');
      if (small) n.style.fontSize = '26px';
      return { el, tick(dt) { t += dt; const km = t * 299792.458; n.textContent = s.unit === 'AU' ? `${(km / 149597870.7).toFixed(5)} AU` : s.unit === 'light-seconds' ? `${t.toFixed(1)} ls` : `${Math.floor(km).toLocaleString('en-US').replace(/,/g, '\u2009')} km`; } };
    }
    case 'time': {
      const size = small ? 160 : Math.min(620, innerWidth * 0.7, innerHeight * 0.7);
      const el = h(`<div class="w-ring" style="width:${size}px;height:${size}px">${ring(size, 0, small ? 2 : 3)}<div class="w-col"><div class="w-clock" style="font-size:${size * 0.24}px"></div><div class="w-cap"></div></div></div>`);
      const c = el.querySelector('.w-clock'), cap = el.querySelector('.w-cap');
      return { el, tick() { const d = new Date(); const y0 = new Date(d.getFullYear(), 0, 1), y1 = new Date(d.getFullYear() + 1, 0, 1); let p, label;
        if (s.dial === 'Day') { p = (d - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5; label = `${Math.round(p * 100)}% of today`; }
        else if (s.dial === 'Hour') { p = (d.getMinutes() * 60 + d.getSeconds()) / 3600; label = `${Math.round(p * 100)}% of this hour`; }
        else { p = (d - y0) / (y1 - y0); label = `${d.getFullYear()} · ${(p * 100).toFixed(2)}% gone`; }
        setArc(el, p); c.textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}${s.seconds !== false && !small ? ':' + pad(d.getSeconds()) : ''}`; cap.textContent = label; } };
    }
    case 'sphere': {
      const el = h(`<canvas class="sphere"></canvas>`); if (small) { el.style.width = '150px'; el.style.height = '150px'; }
      const g = el.getContext('2d'); let ph = 0;
      return { el, tick(dt) { const dpr = Math.min(2, devicePixelRatio || 1); const W = el.clientWidth * dpr, H = el.clientHeight * dpr; if (el.width !== W) { el.width = W; el.height = H; }
        const lv = ctx.engine ? ctx.engine.level() : 0; ph += dt * (0.4 + lv * 2); g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.36;
        const rings = +s.rings || 5, sens = (+s.sens || 60) / 60;
        for (let k = 0; k < rings; k++) { const rr = R * (0.45 + k * 0.55 / rings) * (1 + lv * sens * 0.25 * Math.sin(ph * 2 + k)); g.beginPath();
          for (let a = 0; a <= 128; a++) { const th = a / 128 * Math.PI * 2; const wob = 1 + lv * sens * 0.08 * Math.sin(th * (3 + k) + ph * (1 + k * 0.3)); const x = cx + Math.cos(th) * rr * wob, y = cy + Math.sin(th) * rr * wob * 0.92; a ? g.lineTo(x, y) : g.moveTo(x, y); }
          g.strokeStyle = k === rings - 1 ? 'rgba(233,172,112,.95)' : `rgba(244,238,229,${0.12 + k * 0.08})`; g.lineWidth = (k === rings - 1 ? 2.2 : 1.2) * dpr; g.stroke(); }
        const a = ph % (Math.PI * 2); g.fillStyle = '#E9AC70'; g.beginPath(); g.arc(cx + Math.cos(a) * R, cy + Math.sin(a) * R * 0.92, 4 * dpr, 0, 7); g.fill(); } };
    }
    case 'office': {
      const Z = [['New York', 'America/New_York'], ['London', 'Europe/London'], ['Dubai', 'Asia/Dubai'], ['Tokyo', 'Asia/Tokyo']];
      const el = h(`<div class="w-world">${Z.map(([n]) => `<div><b></b><small>${n.toUpperCase()}</small></div>`).join('')}</div>`); const bs = [...el.querySelectorAll('b')];
      if (small) { el.style.gap = '14px'; bs.forEach((b) => (b.style.fontSize = '20px')); el.style.gridTemplateColumns = 'repeat(2,auto)'; }
      return { el, tick() { Z.forEach(([, z], i) => (bs[i].textContent = tz(z, s.format === '12 h', false))); } };
    }
    case 'focus': {
      const size = small ? 160 : Math.min(520, innerWidth * 0.62, innerHeight * 0.62); let mode = 'focus', left = (+s.work || 50) * 60, block = 1, running = !small;
      const el = h(`<div class="w-ring" style="width:${size}px;height:${size}px">${ring(size, 1, small ? 2 : 3)}<div class="w-col"><div class="w-counter mono" style="font-size:${size * 0.2}px"></div><div class="w-cap"></div>${small ? '' : '<div style="display:flex;gap:10px;margin-top:22px"><button class="btn secondary f-p">Pause</button><button class="btn ghost f-s">Skip</button></div>'}</div></div>`);
      const n = el.querySelector('.w-counter'), cap = el.querySelector('.w-cap');
      const total = () => (mode === 'focus' ? (+s.work || 50) : (+s.break || 10)) * 60;
      el.querySelector('.f-p')?.addEventListener('click', (e) => { running = !running; e.target.textContent = running ? 'Pause' : 'Resume'; });
      el.querySelector('.f-s')?.addEventListener('click', () => (left = 0));
      return { el, tick(dt) { if (running) left -= dt; if (left <= 0) { mode = mode === 'focus' ? 'break' : 'focus'; if (mode === 'focus') block++; left = total(); if (s.sound !== false && ctx.chime) ctx.chime(); }
        n.textContent = `${pad(Math.floor(left / 60))}:${pad(Math.floor(left % 60))}`; cap.textContent = mode === 'focus' ? `Focus · block ${block}` : 'Break'; setArc(el, left / total()); } };
    }
    default: {
      const el = h(`<div class="w-col"><div class="w-clock" style="font-size:${small ? 48 : 120}px">?</div><div class="w-cap">Surprise</div></div>`);
      return { el, tick() {} };
    }
  }
}
