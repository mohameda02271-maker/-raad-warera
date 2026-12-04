'use strict';
/* رعد RAAD — client. Full-bleed world map, sheets over it, live feed. */
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let token = localStorage.getItem('raad_token') || '';
const CLIENT_VERSION = '2.0.0';

const I = {
  coin: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.5"/></svg>',
  crown: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18h16l-1.2-9-3.8 3L12 6l-3 6-3.8-3L4 18z"/></svg>',
  shield: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 19 6v6c0 4-3 6.8-7 8.5-4-1.7-7-4.5-7-8.5V6l7-2.5z"/></svg>',
  sword: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3.5 10.5 10M20 3.5 13.5 10"/><path d="M4 3.5h3.2v3.2M20 3.5h-3.2v3.2"/><path d="M5.5 20.5 10 16M18.5 20.5 14 16"/><path d="M12 12.5v3"/></svg>',
  people: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19.5c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M16 14.6c2.6 0 4.5 1.9 4.5 4.9"/></svg>',
  handshake: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12l4-4 5 4 5-4 4 4"/><path d="M7 16l3 3 2-2 2 2 3-3"/></svg>',
  medal: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5 7 21l5-2.5L17 21l-1.5-7.5"/></svg>',
  fire: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 1-3.5S9 11 10.5 11C12 11 12 8 12 3z"/></svg>',
  home: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.2 12 4l9 7.2"/><path d="M5.5 10v10h13V10"/><path d="M9.5 20v-5.5h5V20"/></svg>',
  star: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.6l5.9-.8z"/></svg>',
  pick: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20 14 10"/><path d="M12 4c3 0 6 2 8 5-3-1.5-6-1.5-8 0"/></svg>',
  hammer: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l7-7"/><path d="M10.5 6.5 15 2l7 7-4.5 4.5z"/></svg>',
  target: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3.5"/><circle cx="12" cy="12" r=".8"/></svg>',
  wheat: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V9"/><path d="M12 9c0-3 1.5-5 3.5-5 0 3-1.5 5-3.5 5zM12 9c0-3-1.5-5-3.5-5 0 3 1.5 5 3.5 5zM12 14c0-3 1.5-5 3.5-5 0 3-1.5 5-3.5 5zM12 14c0-3-1.5-5-3.5-5 0 3 1.5 5 3.5 5z"/></svg>',
  globe: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.5 3 2.5 13 0 16M12 4c-2.5 3-2.5 13 0 16"/></svg>',
  flag: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V4"/><path d="M6 4h11l-2 4 2 4H6"/></svg>',
  briefcase: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="7.5" width="17" height="11" rx="1.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5"/></svg>',
  walk: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="5" r="2"/><path d="M11 21l2-6-3-2 1-4 4 2 3 1"/><path d="M10 13l-2 3"/></svg>',
  sparkle: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z"/></svg>',
  brain: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M9 8v8M15 8v8M9 12h6"/></svg>',
  gun: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h13l3 3v2h-5l-2 4H8l1-4H3z"/></svg>',
  fist: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a2 2 0 0 1 4 0v3"/><path d="M11 10V6a2 2 0 0 1 4 0v4"/><path d="M15 10V8a2 2 0 0 1 3 1.7V15a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-4a2 2 0 0 1 3-1.7"/></svg>',
  plus: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  boom: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2 4 4-2-2 4 4 2-4 2 2 4-4-2-2 4-2-4-4 2 2-4-4-2 4-2-2-4 4 2z"/></svg>',
  wind: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h9a2.5 2.5 0 1 0-2.5-2.5M3 15h13a2.5 2.5 0 1 1-2.5 2.5"/></svg>',
  food: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10"/><path d="M16 3c2 0 3 2 3 5s-1 4-3 4v9"/></svg>',
  helmet: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 15a8 8 0 0 1 16 0v2H4z"/><path d="M4 17h16"/></svg>',
  vest: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 5 6v14h14V6l-4-2"/><path d="M9 4v5h6V4"/></svg>',
  pants: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10l1 16h-4l-2-8-2 8H6z"/></svg>',
  boots: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v9H4v5h10v-4l-3-2V4z"/></svg>',
  gloves: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12V6a2 2 0 0 1 4 0v6M11 12V5a2 2 0 0 1 4 0v7M15 12V7a2 2 0 0 1 3 0v8a6 6 0 0 1-6 6H9a4 4 0 0 1-4-4v-3"/></svg>',
  bank: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10 12 4l9 6"/><path d="M5 10v9M9.5 10v9M14.5 10v9M19 10v9M3 21h18"/></svg>',
  backpack: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="7" width="12" height="13" rx="2"/><path d="M9 7V5a3 3 0 0 1 6 0v2M9 13h6"/></svg>',
  cart: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/><path d="M3 4h2l2.5 11h11L21 7H6"/></svg>',
  box: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/></svg>',
  bell: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 10a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5S6.5 14 6.5 10z"/><path d="M10 19a2 2 0 0 0 4 0"/></svg>',
  news: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h12v14H5.5A1.5 1.5 0 0 1 4 17.5V5z"/><path d="M16 8h4v10.5a1.5 1.5 0 0 1-3 0V8"/><path d="M7 8.5h6M7 12h6M7 15.5h4"/></svg>',
  hourglass: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10M7 21h10"/><path d="M8 3v4l4 4 4-4V3M8 21v-4l4-4 4 4v4"/></svg>',
  dove: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 14c4 0 6-2 8-6 1 3 4 4 8 4-2 4-6 7-11 7-3 0-5-1-5-5z"/></svg>',
  ballot: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="1.5"/><path d="M8 10V4h8v6M10.5 7.5l1.5 1.5 3-3"/></svg>',
  factory: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21V10l5 3V10l5 3V7l5 3v11z"/><path d="M7 21v-4h3v4"/></svg>',
  scale: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M6 20h12M4 8h16"/><path d="M4 8l-2 5h4zM20 8l-2 5h4z"/></svg>',
  megaphone: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4l10 5V5z"/><path d="M14 9a3 3 0 0 1 0 6"/></svg>',
  tag: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.6" cy="8.6" r="1.4"/></svg>',
  bolt: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 5 14h6l-1 7 8-11h-6z"/></svg>'
};
// server-supplied emoji icons → our inline SVG set (emoji render as tofu on some devices)
const SIC = {'⛏':I.pick,'🌾':I.wheat,'🔧':I.hammer,'🍞':I.food,'🍲':I.food,'🍖':I.food,
  '🔸':I.gun,'🔹':I.gun,'🔶':I.gun,'📦':I.box,'🎁':I.sparkle,'🎖':I.medal,'⭐':I.medal,
  '🌟':I.medal,'💫':I.medal,'👑':I.crown,'🏭':I.factory};
function sic(v){
  if (v === undefined || v === null || v === '') return '';
  const t = String(v).trim();
  if (SIC[t]) return SIC[t];
  return /[\u{1F000}-\u{1FAFF}\u{2190}-\u{2BFF}\u{FE0F}]/u.test(t) ? I.star : esc(t);
}

let S = null, MAP = null;
let selCountry = null;
let battle = { warId: null, ammo: 'none' };
let curTab = 'map';
let govMode = 'country'; // country | list
let govCid = null;       // viewed country (null = own)
let govTab = 'home';     // home|eco|pop|mil|gov|dip
let govSearch = '', govSort = 'pop';
let mapMode = 'pol'; // pol | ally | war | dev
let ranksOpen = false, misTab = 'daily', mktTab = 'inv';
let lastPanelKey = '';
let panelKind = null, newsTab = 'news', chatChan = 'global', profileName = null, profileData = null;
let prevOwners = {};

async function api(path, body) {
  const r = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { 'x-token': token } : {}) },
    body: body ? JSON.stringify(body) : '{}'
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'خطأ');
  if (Array.isArray(d.missions) && typeof d.missions[0] === 'string') d.missions.forEach(n => flash('مهمة اكتملت: ' + n + '!', 'good'));
  return d;
}
const apiGet = async p => (await fetch(p)).json();
function ago(ts) {
  const s = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return s + ' ث';
  const m = Math.floor(s / 60); if (m < 60) return m + ' د';
  const h = Math.floor(m / 60); if (h < 24) return h + ' س';
  return Math.floor(h / 24) + ' يوم';
}
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(n);
const pct = (c, m) => Math.max(0, Math.min(100, c / m * 100));

function show(id) { ['auth', 'pick', 'game'].forEach(x => $('#' + x).classList.toggle('hidden', x !== id)); }
function flash(txt, cls) {
  const d = document.createElement('div');
  d.className = 'flash ' + cls; d.textContent = txt;
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}
function floatDmg(txt, cls, near) {
  const r = near ? near.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0 };
  const d = document.createElement('div');
  d.className = 'dmgfloat ' + cls; d.textContent = txt;
  d.style.left = (r.left + r.width / 2 - 20 + (Math.random() * 40 - 20)) + 'px';
  d.style.top = (r.top - 8) + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

/* ---------- auth ---------- */
$('#btn-register').onclick = () => auth('register');
$('#btn-login').onclick = () => auth('login');
$('#privacy-more').onclick = () => { const b = $('#privacy-box'); if (b) b.classList.toggle('hidden'); };
async function auth(kind) {
  $('#auth-err').textContent = '';
  try {
    const d = await api('/api/' + kind, { name: $('#auth-name').value.trim(), pass: $('#auth-pass').value, secret: $('#auth-secret').value.trim() });
    token = d.token; localStorage.setItem('raad_token', token);
    await boot();
  } catch (e) { $('#auth-err').textContent = e.message; }
}

/* ---------- world map ---------- */
/* WarEra-style terrain tints: each country gets a stable muted color */
const TINTS = ['#26422e', '#1e3626', '#3c3526', '#46312b', '#40222e', '#332947', '#2a2440',
  '#1d3a3c', '#20344a', '#3d3a28', '#2c3a26', '#432b22', '#25304a', '#37402b', '#2f2a1f', '#1f2f3d'];
const tintOf = name => { let h2 = 0; for (let i = 0; i < name.length; i++) h2 = (h2 * 31 + name.charCodeAt(i)) >>> 0; return TINTS[h2 % TINTS.length]; };
function mapSVG() {
  let h = `<svg viewBox="0 0 1000 520" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><defs>
    <radialGradient id="raad-ocean" cx="46%" cy="40%" r="78%">
      <stop offset="0" stop-color="#0d1626"/><stop offset=".5" stop-color="#070c17"/><stop offset="1" stop-color="#03050a"/>
    </radialGradient>
    <linearGradient id="raad-land" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#2b3465"/><stop offset=".55" stop-color="#212a54"/><stop offset="1" stop-color="#1a2145"/>
    </linearGradient>
  </defs>
  <rect x="-300" y="-300" width="1600" height="1120" fill="url(#raad-ocean)"/>
  <g stroke="#9db4d8" stroke-opacity=".045" stroke-width="1">${(() => { let gl = ''; for (let gx = -300; gx <= 1300; gx += 50) gl += `M${gx} -300V820`; for (let gy = -300; gy <= 820; gy += 50) gl += `M-300 ${gy}H1300`; return `<path d="${gl}" fill="none"/>`; })()}</g>`;
  for (const [name, path] of Object.entries(MAP.paths)) h += `<path d="${path}" data-c="${esc(name)}" style="--ct:${tintOf(name)}"></path>`;
  return h + '</svg>';
}
function makePannable(stage, onTap) {
  const st = { x: 0, y: 0, k: 1 };
  const svg = () => stage.querySelector('svg');
  let lastK = 1;
  const apply = () => {
    const s = svg(); if (!s) return;
    // keep the scaled map covering the stage: no background gaps at the edges
    const r = stage.getBoundingClientRect();
    if (r.width && r.height) {
      st.x = Math.min(0, Math.max(r.width - r.width * st.k, st.x));
      st.y = Math.min(0, Math.max(r.height - r.height * st.k, st.y));
    }
    s.style.transform = `translate(${st.x}px, ${st.y}px) scale(${st.k})`;
    window.__mapZoom = st.k; window.__mapState = st;
    if (Math.abs(st.k - lastK) > 0.2) { lastK = st.k; if (window.__overlayRebuild) window.__overlayRebuild(); }
  };
  const pts = new Map();
  let pinch = null, moved = 0, downAt = 0;
  stage.addEventListener('pointerdown', e => {
    stage.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: st.k };
    }
    moved = 0; downAt = Date.now();
  });
  stage.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    const prev = pts.get(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) {
      st.x += e.clientX - prev[0]; st.y += e.clientY - prev[1];
      moved += Math.abs(e.clientX - prev[0]) + Math.abs(e.clientY - prev[1]);
      apply();
    } else if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
      const r = stage.getBoundingClientRect();
      const mx = (a[0] + b[0]) / 2 - r.left, my = (a[1] + b[1]) / 2 - r.top;
      const nk = Math.min(6, Math.max(1, pinch.k * d / pinch.d));
      st.x = mx - (mx - st.x) * (nk / st.k);
      st.y = my - (my - st.y) * (nk / st.k);
      st.k = nk; moved += 6;
      apply();
    }
  });
  const up = e => {
    const wasTap = pts.size === 1 && moved < 9 && Date.now() - downAt < 700;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (wasTap && onTap) {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const p = el && el.closest ? el.closest('path') : null;
      if (p && p.dataset.c) onTap(p.dataset.c);
    }
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  window.__mapFocus = (cid, frac) => {
    const s = svg(); if (!s || !cid) return;
    const pathEl = stage.querySelector(`path[data-c="${CSS.escape(cid)}"]`);
    if (!pathEl) return;
    let bb; try { bb = pathEl.getBBox(); } catch (e) { return; }
    if (!bb || !bb.width) return;
    const r = stage.getBoundingClientRect();
    const W = r.width, H = r.height;
    const sc = Math.max(W / 1000, H / 520);          // viewBox is 1000x520 with slice
    const ox = (W - 1000 * sc) / 2, oy = (H - 520 * sc) / 2;
    let k = ((frac || 0.26) * W) / Math.max(bb.width * sc, 1);
    k = Math.min(3.2, Math.max(1.4, k));
    const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
    st.k = k;
    st.x = W / 2 - (ox + cx * sc) * k;
    st.y = H * 0.46 - (oy + cy * sc) * k;
    lastK = k;
    apply();
  };
  window.__mapZoomBy = dir => {
    const r = stage.getBoundingClientRect();
    const mx = r.width / 2, my = r.height / 2;
    if (dir === 'reset') { if (window.__mapFocus && S && S.you && S.you.country) window.__mapFocus(S.you.country); else { st.x = 0; st.y = 0; st.k = 1; apply(); } return; }
    const nk = Math.min(6, Math.max(1, st.k * (dir === 'in' ? 1.25 : 0.8)));
    st.x = mx - (mx - st.x) * (nk / st.k);
    st.y = my - (my - st.y) * (nk / st.k);
    st.k = nk; apply();
  };
  window.addEventListener('resize', () => apply());
  window.addEventListener('orientationchange', () => setTimeout(apply, 120));
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const r = stage.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const nk = Math.min(6, Math.max(1, st.k * (e.deltaY < 0 ? 1.15 : 0.87)));
    st.x = mx - (mx - st.x) * (nk / st.k);
    st.y = my - (my - st.y) * (nk / st.k);
    st.k = nk; apply();
  }, { passive: false });
}

/* colors: own=violet, at-war=red pulsing, has citizens=cyan-dark, selected=cyan outline; alliance=colored stroke */
const ALLY_COLORS = ['#f59e0b', '#22d3ee', '#a3e635', '#f472b6', '#fb7185', '#818cf8'];
function countryFill(cid) {
  const y = S.you, pub = S.countries[cid];
  if (mapMode === 'ally') {
    const i2 = (S.alliances || []).findIndex(a => a.members.includes(cid));
    return i2 >= 0 ? ALLY_COLORS[i2 % ALLY_COLORS.length] : '#211d3f';
  }
  if (mapMode === 'war') {
    return (pub && pub.wars && pub.wars.length) ? '' : '#141126'; // war countries keep their pulse class
  }
  if (mapMode === 'dev') {
    const d = pub && pub.stats ? pub.stats.dev : 0;
    const t = Math.min(1, d / 50);
    return `rgba(77,255,136,${(0.07 + t * 0.55).toFixed(2)})`;
  }
  return ''; // political: classes drive it
}
function updateMapColors(stageEl) {
  if (!S || !MAP) return;
  const alMap = {};
  (S.alliances || []).forEach((a, i) => a.members.forEach(m => { alMap[m] = i; }));
  stageEl.querySelectorAll('path[data-c]').forEach(p => {
    const c = p.dataset.c;
    const pub = S.countries[c];
    let cl = '';
    if (mapMode === 'pol' || mapMode === 'war') {
      if (mapMode === 'pol') {
        if (S.you && S.you.country === c) cl = 'own';
        else if (pub && pub.wars && pub.wars.length) cl = 'war';
        else if (pub && pub.citizens && pub.citizens.length) cl = 'cit';
      } else if (pub && pub.wars && pub.wars.length) cl = 'war';
      if (selCountry === c) cl += ' sel';
      if (p.style.fill) p.style.fill = '';
    } else {
      const f = countryFill(c);
      if (p.style.fill !== f) p.style.fill = f;
      if (selCountry === c) cl = 'sel';
    }
    if (p.className.baseVal !== cl) p.className.baseVal = cl;
    const ai = mapMode === 'ally' ? undefined : alMap[c];
    const stroke = ai !== undefined ? ALLY_COLORS[ai % ALLY_COLORS.length] : '';
    if (p.style.stroke !== stroke) { p.style.stroke = stroke; p.style.strokeWidth = stroke ? '1.6' : ''; }
  });
  buildRegionOverlay(stageEl);
  buildWarPins(stageEl);
  decorateMap(stageEl);
}

/* country labels + flags + battle markers on the map */
function decorateMap(stageEl) {
  const svg = stageEl.querySelector('svg');
  if (!svg || !S || !S.you) return;
  const old = svg.querySelector('g.map-decor');
  if (old) old.remove();
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'map-decor');
  const kz = Math.max(1, window.__mapZoom || 1);   // keep labels the same size on screen at any zoom
  const r0 = stageEl.getBoundingClientRect();
  const W0 = r0.width, H0 = r0.height;
  const sc0 = Math.max(W0 / 1000, H0 / 520);
  const ox0 = (W0 - 1000 * sc0) / 2, oy0 = (H0 - 520 * sc0) / 2;
  const stt = window.__mapState || { x: 0, y: 0, k: 1 };
  const onScreen = (cx, cy) => {
    const sx = (ox0 + cx * sc0) * stt.k + stt.x;
    const sy = (oy0 + cy * sc0) * stt.k + stt.y;
    return sx > 46 && sx < W0 - 46 && sy > 40 && sy < H0 - 46;
  };
  const myC = S.you.country;
  const myAl = (S.alliances || []).find(a => a.members.includes(myC));
  // collect label candidates, then place with collision handling: own/war/ally first, then bigger countries
  const cands = [];
  for (const cid of Object.keys(MAP.defs || {})) {
    if (!cid) continue;
    const pub0 = (S.countries || {})[cid] || {};
    const special = cid === myC || (pub0.citizens || []).length || (pub0.wars || []).length || (myAl && myAl.members.includes(cid));
    const pathEl = svg.querySelector(`path[data-c="${CSS.escape(cid)}"]`);
    if (!pathEl) continue;
    let bb;
    try { bb = pathEl.getBBox(); } catch (e) { continue; }
    if (!bb || !bb.width) continue;
    const cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2;
    if (!onScreen(cx, cy)) continue;
    // WarEra labels every country; small ones appear as you zoom in
    if (!special && bb.width * sc0 * stt.k < 26) continue;
    cands.push({ cid, cx, cy, special, area: bb.width * bb.height });
  }
  cands.sort((a, b2) => (b2.special - a.special) || (b2.area - a.area));
  const placed = [];
  for (const cand of cands) {
    const { cid, cx, cy } = cand;
    const nm = MAP.defs[cid] ? MAP.defs[cid].name : cid;
    const pw = Math.max(34, nm.length * 4.8 + 8) / kz, ph = 17 / kz; // pin + label box in map units
    const bx = cx - pw / 2, by = cy - ph - 6 / kz;
    if (placed.some(r => bx < r.x + r.w && bx + pw > r.x && by < r.y + r.h && by + ph + 14 / kz > r.y)) continue;
    placed.push({ x: bx, y: by, w: pw, h: ph + 14 / kz });
    const iso = ISO[cid];
    if (iso) {
      const fw = 24 / kz, fh = 16 / kz, py = cy - fh - 7 / kz;
      const sh = document.createElementNS(SVGNS, 'ellipse');
      sh.setAttribute('cx', cx); sh.setAttribute('cy', cy + 1 / kz);
      sh.setAttribute('rx', fw * 0.42); sh.setAttribute('ry', 2.4 / kz);
      sh.setAttribute('fill', '#000'); sh.setAttribute('opacity', '.45');
      g.appendChild(sh);
      const frame = document.createElementNS(SVGNS, 'rect');
      frame.setAttribute('x', cx - fw / 2); frame.setAttribute('y', py);
      frame.setAttribute('width', fw); frame.setAttribute('height', fh);
      frame.setAttribute('rx', 3 / kz);
      frame.setAttribute('fill', '#0f0b20'); frame.setAttribute('stroke', '#ffffff');
      frame.setAttribute('stroke-opacity', '.45'); frame.setAttribute('stroke-width', 1.1 / kz);
      g.appendChild(frame);
      const img = document.createElementNS(SVGNS, 'image');
      const u = `https://flagcdn.com/w40/${iso.toLowerCase()}.png`;
      img.setAttribute('href', u);
      img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', u);
      img.setAttribute('x', cx - fw / 2 + 1.6 / kz); img.setAttribute('y', py + 1.6 / kz);
      img.setAttribute('width', fw - 3.2 / kz); img.setAttribute('height', fh - 3.2 / kz);
      img.setAttribute('preserveAspectRatio', 'none');
      img.setAttribute('opacity', '0.98');
      g.appendChild(img);
      const ptr = document.createElementNS(SVGNS, 'path');
      ptr.setAttribute('d', `M${cx - 3.4 / kz} ${py + fh} L${cx} ${py + fh + 5 / kz} L${cx + 3.4 / kz} ${py + fh} Z`);
      ptr.setAttribute('fill', '#0f0b20'); ptr.setAttribute('stroke', '#ffffff');
      ptr.setAttribute('stroke-opacity', '.45'); ptr.setAttribute('stroke-width', 1.1 / kz);
      g.appendChild(ptr);
    }
    const t = document.createElementNS(SVGNS, 'text');
    t.setAttribute('x', cx); t.setAttribute('y', cy + 7 / kz);
    t.setAttribute('text-anchor', 'middle');
    t.setAttribute('class', 'maplabel');
    t.style.fontSize = (7.6 / kz) + 'px';
    t.style.strokeWidth = (1.8 / kz) + 'px';
    t.textContent = MAP.defs[cid] ? MAP.defs[cid].name : cid;
    g.appendChild(t);
  }
  for (const w of S.wars || []) {
    const pathEl = svg.querySelector(`path[data-c="${CSS.escape(w.to)}"]`);
    if (!pathEl) continue;
    let bb; try { bb = pathEl.getBBox(); } catch (e) { continue; }
    const u = 1 / kz;
    const aEl = svg.querySelector(`path[data-c="${CSS.escape(w.from)}"]`);
    if (aEl) {
      try {
        const ab = aEl.getBBox();
        const ax = ab.x + ab.width / 2, ay = ab.y + ab.height / 2;
        const tx2 = bb.x + bb.width / 2, ty2 = bb.y + bb.height / 2;
        const dx2 = tx2 - ax, dy2 = ty2 - ay;
        const len = Math.hypot(dx2, dy2) || 1;
        const ex = tx2 - dx2 / len * 13 * u, ey = ty2 - dy2 / len * 13 * u; // stop short of the badge
        const cx2 = ax + dx2 / 2 - dy2 * 0.16, cy2 = ay + dy2 / 2 + dx2 * 0.16;
        const arc = document.createElementNS(SVGNS, 'path');
        arc.setAttribute('d', `M${ax} ${ay} Q${cx2} ${cy2} ${ex} ${ey}`);
        arc.setAttribute('class', 'war-arrow');
        arc.setAttribute('stroke-width', (2.1 * u).toFixed(2));
        arc.setAttribute('stroke-dasharray', `${(6.5 * u).toFixed(2)} ${(4.5 * u).toFixed(2)}`);
        g.appendChild(arc);
        const ang = Math.atan2(ey - cy2, ex - cx2);
        const hs = 7 * u;
        const head = document.createElementNS(SVGNS, 'path');
        head.setAttribute('d', `M${ex} ${ey} L${ex - hs * Math.cos(ang - .45)} ${ey - hs * Math.sin(ang - .45)} L${ex - hs * Math.cos(ang + .45)} ${ey - hs * Math.sin(ang + .45)} Z`);
        head.setAttribute('fill', '#ff4d6d'); head.setAttribute('opacity', '.92');
        g.appendChild(head);
      } catch (e) { /* arrow is decorative */ }
    }
    const mx = bb.x + bb.width * 0.74, my = bb.y + bb.height * 0.24;
    const bg = document.createElementNS(SVGNS, 'g');
    bg.setAttribute('transform', `translate(${mx},${my})`);
    const add = (tag, a) => { const e = document.createElementNS(SVGNS, tag); for (const k in a) e.setAttribute(k, a[k]); bg.appendChild(e); return e; };
    add('circle', { r: 15 * u, fill: '#ff2d55', opacity: '.18', class: 'warbadge-glow' });
    add('circle', { r: 11 * u, fill: '#2a0b16', stroke: '#ff4d6d', 'stroke-width': 1.5 * u });
    const swords = add('g', { transform: `scale(${u})` });
    for (const rot of [45, -45]) {
      const arm = document.createElementNS(SVGNS, 'g');
      arm.setAttribute('transform', `rotate(${rot})`);
      const blade = document.createElementNS(SVGNS, 'path');
      blade.setAttribute('d', 'M-1.05 -6 L1.05 -6 L1.05 1.5 L-1.05 1.5Z');
      blade.setAttribute('fill', '#ffe1e8');
      const shine = document.createElementNS(SVGNS, 'path');
      shine.setAttribute('d', 'M-1.05 -6 L0.15 -6 L0.15 1.5 L-1.05 1.5Z');
      shine.setAttribute('fill', '#ffffff');
      shine.setAttribute('opacity', '.55');
      const guard = document.createElementNS(SVGNS, 'rect');
      guard.setAttribute('x', '-2.7'); guard.setAttribute('y', '1.5');
      guard.setAttribute('width', '5.4'); guard.setAttribute('height', '1.15');
      guard.setAttribute('rx', '.55'); guard.setAttribute('fill', '#ff9db0');
      const grip = document.createElementNS(SVGNS, 'rect');
      grip.setAttribute('x', '-.75'); grip.setAttribute('y', '2.65');
      grip.setAttribute('width', '1.5'); grip.setAttribute('height', '2.3');
      grip.setAttribute('rx', '.75'); grip.setAttribute('fill', '#8d2333');
      arm.appendChild(blade); arm.appendChild(shine); arm.appendChild(guard); arm.appendChild(grip);
      swords.appendChild(arm);
    }
    g.appendChild(bg);
  }
  svg.appendChild(g);
}

/* region-level overlay: the selected country splits into its real regions, colored by owner */
const SVGNS = 'http://www.w3.org/2000/svg';
function buildRegionOverlay(stageEl) {
  window.__overlayRebuild = () => buildRegionOverlay(stageEl);
  const svg = stageEl.querySelector('svg');
  if (!svg) return;
  let old = svg.querySelector('g.regions-overlay');
  if (old) old.remove();
  if (!selCountry || !S.countries[selCountry]) return;
  const pathEl = svg.querySelector(`path[data-c="${CSS.escape(selCountry)}"]`);
  if (!pathEl) return;
  const bb = pathEl.getBBox();
  const pub = S.countries[selCountry];
  const regs = pub.regions || [];
  if (!regs.length) return;
  let defs = svg.querySelector('defs.mapdefs');
  if (!defs) { defs = document.createElementNS(SVGNS, 'defs'); defs.setAttribute('class', 'mapdefs'); svg.prepend(defs); }
  const clipId = 'clip-' + selCountry.replace(/\W/g, '_');
  let clip = defs.querySelector('#' + clipId);
  if (clip) clip.remove();
  clip = document.createElementNS(SVGNS, 'clipPath');
  clip.setAttribute('id', clipId);
  const cp = document.createElementNS(SVGNS, 'path');
  cp.setAttribute('d', pathEl.getAttribute('d'));
  clip.appendChild(cp);
  defs.appendChild(clip);
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'regions-overlay');
  g.setAttribute('clip-path', `url(#${clipId})`);
  const n = regs.length;
  const horiz = bb.width >= bb.height;
  regs.forEach((r, i2) => {
    const rx = horiz ? bb.x : bb.x + i2 * bb.width / n;
    const ry = horiz ? bb.y + i2 * bb.height / n : bb.y;
    const rw = horiz ? bb.width : bb.width / n;
    const rh = horiz ? bb.height / n : bb.height;
    const rect = document.createElementNS(SVGNS, 'rect');
    rect.setAttribute('x', rx); rect.setAttribute('y', ry);
    rect.setAttribute('width', rw); rect.setAttribute('height', rh);
    const owned = r.owner !== selCountry;
    rect.setAttribute('class', 'regmap-rect' + (owned ? ' occupied' : ''));
    if (owned) rect.style.fill = occupierFill(r.owner);
    g.appendChild(rect);
    const cx = rx + rw / 2, cy = ry + rh / 2;
    const k = window.__mapZoom || 1;
    const fs = Math.min(9, 12 / k); // ~12px on screen at any zoom
    const fits = (r.name.length + (owned ? 2 : 0)) * fs * 0.62 < rw && rh * k >= 13;
    if (fits) {
      const t = document.createElementNS(SVGNS, 'text');
      t.setAttribute('x', cx); t.setAttribute('y', cy + fs * 0.35);
      t.setAttribute('class', 'regmap-label');
      t.setAttribute('font-size', fs.toFixed(1));
      t.setAttribute('stroke-width', (fs * 0.22).toFixed(1));
      t.textContent = r.name + (owned ? ' •' : '');
      g.appendChild(t);
    }
    const war = S.wars.find(w => w.regionId === r.id);
    if (war) {
      const pin = document.createElementNS(SVGNS, 'text');
      pin.setAttribute('x', cx); pin.setAttribute('y', cy - (rh > 20 ? 8 : 0));
      pin.setAttribute('class', 'wpin');
      pin.setAttribute('font-size', (14 / (window.__mapZoom || 1)).toFixed(1));
      pin.textContent = '';
      g.appendChild(pin);
    }
  });
  const outline = document.createElementNS(SVGNS, 'path');
  outline.setAttribute('d', pathEl.getAttribute('d'));
  outline.setAttribute('class', 'regmap-outline' + (selCountry === S.you.country ? ' mine' : ''));
  svg.appendChild(outline);
  svg.appendChild(g);
}
function occupierFill(cid) {
  // occupied region takes a hostile tint of the occupier's alliance/political color
  if (mapMode === 'ally') {
    const i2 = (S.alliances || []).findIndex(a => a.members.includes(cid));
    return i2 >= 0 ? ALLY_COLORS[i2 % ALLY_COLORS.length] : '#6b2233';
  }
  return S.you && S.you.country === cid ? '#7c4dff' : '#a02040';
}
function buildWarPins(stageEl) {
  const svg = stageEl.querySelector('svg');
  if (!svg) return;
  let old = svg.querySelector('g.war-pins');
  if (old) old.remove();
  if (mapMode !== 'war' || !S.wars.length) return;
  const g = document.createElementNS(SVGNS, 'g');
  g.setAttribute('class', 'war-pins');
  const seen = {};
  for (const w of S.wars) {
    if (seen[w.to]) continue; seen[w.to] = 1;
    const pathEl = svg.querySelector(`path[data-c="${CSS.escape(w.to)}"]`);
    if (!pathEl) continue;
    const bb = pathEl.getBBox();
    const pin = document.createElementNS(SVGNS, 'text');
    pin.setAttribute('x', bb.x + bb.width / 2); pin.setAttribute('y', bb.y + bb.height / 2);
    pin.setAttribute('class', 'wpin big');
    pin.textContent = '';
    g.appendChild(pin);
  }
  svg.appendChild(g);
}

function detectFlips() {
  if (!S) return;
  const now = {};
  for (const c of Object.values(S.countries)) for (const r of (c.regions || [])) now[r.id] = r.owner;
  for (const [rid, owner] of Object.entries(now)) {
    if (prevOwners[rid] && prevOwners[rid] !== owner) {
      const cid = rid.split(':')[0];
      const p = document.querySelector('#stage path[data-c="' + (window.CSS ? CSS.escape(cid) : cid) + '"]');
      if (p) { p.classList.add('flip'); setTimeout(() => p.classList.remove('flip'), 2300); }
    }
  }
  prevOwners = now;
}

/* ---------- boot ---------- */
async function boot() {
  if (!MAP) MAP = await apiGet('/api/mapdata');
  try { S = await api('/api/state'); } catch { token = ''; localStorage.removeItem('raad_token'); show('auth'); return; }
  stampVersion(S.version);
  if (!S.you.country) { buildPick(); show('pick'); return; }
  if (!$('#stage svg')) {
    $('#stage').innerHTML = mapSVG() + `<div id="mapmodes">
      <button data-mmode="pol" type="button">${I.globe} سياسي</button>
      <button data-mmode="ally" type="button">${I.handshake} تحالفات</button>
      <button data-mmode="war" type="button">${I.sword} حروب</button>
      <button data-mmode="dev" type="button">${I.hammer} تنمية</button>
    </div>`;
    makePannable($('#stage'), c => { selCountry = selCountry === c ? null : c; render(true); });
    document.querySelectorAll('#mapctl [data-zoom]').forEach(b => b.onclick = () => { if (window.__mapZoomBy) window.__mapZoomBy(b.dataset.zoom); });
    $('#stage').querySelectorAll('[data-mmode]').forEach(b => b.onclick = () => {
      mapMode = b.dataset.mmode; updateMapColors($('#stage'));
      $('#stage').querySelectorAll('[data-mmode]').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#stage').querySelectorAll('[data-mmode]').forEach(x => x.classList.toggle('on', x.dataset.mmode === mapMode));
  }
  $('#btn-tab-admin').classList.toggle('hidden', !S.you.admin);
  show('game');
  render(true);
  const pp = qp.get('panel');
  if (pp) { if (pp === 'profile') openPanel('profile', qp.get('pname') || undefined); else openPanel(pp); }
}

/* ---------- pick screen ---------- */
function buildPick() {
  selCountry = null;
  $('#pick-stage').innerHTML = mapSVG();
  updateMapColors($('#pick-stage'));
  makePannable($('#pick-stage'), async c => {
    if (selCountry === c) {
      try { await api('/api/country', { country: c }); boot(); } catch (err) { flash(err.message, 'miss'); }
      return;
    }
    selCountry = c;
    updateMapColors($('#pick-stage'));
    $('#pick-name').textContent = (MAP.defs[c] ? MAP.defs[c].name : c) + ' — اضغط تاني للتأكيد';
  });
}

/* ---------- dock ---------- */
$('#dock').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  curTab = b.dataset.tab;
  if (curTab === 'map') selCountry = null;
  render(true);
};
$('#sheet-grip').onclick = () => { curTab = 'map'; selCountry = null; render(true); };

/* ---------- render discipline: never clobber typing ---------- */
let lastTabKey = null, pendingTabRender = false;
function panelDataKey() { return panelKind ? JSON.stringify([S.notifs, S.chat, S.log, profileData]) : ''; }
function tabDataKey() {
  const y = S.you;
  switch (curTab) {
    case 'home': return JSON.stringify([y.money, y.skillPoints, y.skills, y.weapon, y.armorGear, y.ammo, y.foods, y.goods, y.factories, S.missions, y.job, y.daily, S.companies, y.coSlots]);
    case 'war': return JSON.stringify([S.wars, y.ammo, y.goods, battle, battleView]);
    case 'gov': { const c = S.countries[y.country] || {}; return JSON.stringify([c.president, c.election, c.treasury, S.alliances, c.laws, c.marketTax, c.minWage, govTab, govCid]); }
    case 'market': return JSON.stringify([S.market, y.inv, y.money, mktTab, y.goods, S.countries[y.country] && S.countries[y.country].marketTax]);
    case 'map': return JSON.stringify([S.countries, S.wars, selCountry]);
    case 'admin': return JSON.stringify([S.speed]);
    default: return '';
  }
}
const isTyping = () => {
  const a = document.activeElement;
  return a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName);
};
document.addEventListener('focusout', () => {
  if (!pendingTabRender) return;
  setTimeout(() => {
    if (!pendingTabRender || isTyping()) return;
    pendingTabRender = false; lastTabKey = null; render();
  }, 0);
});

const PAGE_TITLES = { map: 'الخريطة', home: 'الوطن', war: 'المعارك', gov: 'الدولة', market: 'السوق', admin: 'الإدارة' };

function updateBadges() {
  const y = S.you, c = S.countries[y.country] || {};
  const unread = (S.notifs || []).filter(n => !n.read).length;
  const warN = (S.wars || []).filter(w => w.from === y.country || w.to === y.country).length;
  const mktN = (S.market || []).length;
  const govN = ((c.laws || []).filter(l => l.status === 'open').length) + (c.election && c.election.closesAt ? 1 : 0);
  const dailyN = y.daily && !y.daily.claimedToday ? 1 : 0;
  const counts = { war: warN, market: mktN, gov: govN, home: dailyN };
  [...$('#dock').children].forEach(b => {
    const n = counts[b.dataset.tab] || 0;
    let badge = b.querySelector('.dockbadge');
    if (!badge) { badge = document.createElement('b'); badge.className = 'dockbadge'; b.appendChild(badge); }
    badge.textContent = n > 9 ? '9+' : n;
    badge.classList.toggle('hidden', !n);
  });
  const rail = $('#rail');
  if (rail) {
    const set = (k, n) => { document.querySelectorAll(`[data-rail="${k}"] b`).forEach(b => { b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); }); };
    set('notifs', unread); set('daily', dailyN); set('wars', warN); set('market', mktN);
    if (!rail.dataset.bound) {
      rail.dataset.bound = 1;
      const mm = $('#moremenu');
      document.querySelectorAll('[data-rail]').forEach(btn => btn.onclick = () => {
        if (mm) mm.classList.add('hidden');
        const k = btn.dataset.rail;
        if (k === 'notifs') openPanel('notifs');
        else if (k === 'chat') openPanel('chat');
        else if (k === 'news') { newsTab = 'news'; openPanel('news'); }
        else if (k === 'events') { newsTab = 'events'; openPanel('news'); }
        else if (k === 'wars') { curTab = 'war'; render(true); }
        else if (k === 'market') { curTab = 'market'; mktTab = 'mkt'; render(true); }
        else if (k === 'ranks') { ranksOpen = true; curTab = 'war'; render(true); }
        else if (k === 'daily') {
          if (S.you.daily && !S.you.daily.claimedToday) api('/api/daily').then(r => { flash(`مكافأة اليوم ${r.streak}: ${r.reward} ج`, 'good'); refresh(); }).catch(e => flash(e.message, 'miss'));
          else { curTab = 'home'; render(true); }
        }
      });
      const more = $('#tb-more');
      if (more) more.onclick = e => { e.stopPropagation(); if (mm) mm.classList.toggle('hidden'); };
      if (mm && !mm.dataset.bound) {
        mm.dataset.bound = 1;
        document.addEventListener('click', e => {
          if (!mm.classList.contains('hidden') && !mm.contains(e.target) && e.target.id !== 'tb-more') mm.classList.add('hidden');
        });
      }
    }
  }
}

function render(force) {
  if (!S || !S.you.country) return;
  const y = S.you;
  const myPub = S.countries[y.country] || {};
  const isPrez = myPub.president === y.name;

  /* HUD */
  const nick = $('#me-nick');
  if (nick) nick.innerHTML = esc(y.name) + (y.admin ? `<i class="nbadge admin" title="مالك اللعبة">${I.crown}</i>` : '') + (isPrez ? `<i class="nbadge prez" title="رئيس الدولة">${I.star}</i>` : '');
  $('#me-country').textContent = myPub.name || y.country;
  $('#me-money').textContent = fmt(y.money);
  $('#me-level').textContent = y.level;
  $('#me-rank').textContent = '+' + Math.round(y.rankBonus * 100) + '%';
  const rkChip = $('#me-rank'); if (rkChip && !rkChip.dataset.bound) { rkChip.dataset.bound = 1; rkChip.style.cursor = 'pointer'; rkChip.title = 'الرتب العسكرية'; rkChip.onclick = () => { ranksOpen = true; curTab = 'war'; render(true); }; }
  const unread = (S.notifs || []).filter(n => !n.read).length;
  const bell = $('#hud-bell');
  if (bell) {
    bell.querySelector('b').textContent = unread > 9 ? '9+' : unread;
    bell.querySelector('b').classList.toggle('hidden', !unread);
    if (!bell.dataset.bound) { bell.dataset.bound = 1; bell.onclick = () => openPanel('notifs'); }
  }
  const cb = $('#hud-chat'); if (cb && !cb.dataset.bound) { cb.dataset.bound = 1; cb.onclick = () => openPanel('chat'); }
  const meName = $('#me-name'); if (meName && !meName.dataset.bound) { meName.dataset.bound = 1; meName.style.cursor = 'pointer'; meName.onclick = () => openPanel('profile', S.you.name); }
  const tick = $('#ticker');
  if (tick) {
    const items = (S.log || []).slice(0, 8).map(l => esc(l.msg)).join('  •  ');
    if (tick.dataset.items !== items) { tick.dataset.items = items; const t2 = items || 'أهلًا بيك في رعد وار'; tick.querySelector('span').textContent = t2 + '  •  ' + t2; }
  }
  const wd = $('#war-dot'); if (wd) wd.classList.toggle('hidden', !S.wars.some(w => w.from === y.country || w.to === y.country));
  $('#bars').innerHTML =
    bar('صحة', y.bars.health, y.barMax.health, 'health') + bar('جوع', y.bars.hunger, y.barMax.hunger, 'hunger') +
    bar('طاقة', y.bars.energy, y.barMax.energy, 'energy') + bar('XP', y.xp, y.levelXp, 'xp');

  /* dock + sheet visibility */
  [...$('#dock').children].forEach(x => x.classList.toggle('on', x.dataset.tab === curTab));
  const pt = $('#page-title');
  if (pt) pt.textContent = (PAGE_TITLES[curTab] || '');
  const pc = $('#page-close');
  if (pc && !pc.dataset.bound) {
    pc.dataset.bound = 1;
    pc.onclick = () => { curTab = 'map'; selCountry = null; render(true); };
  }
  updateBadges();
  const sheetOpen = curTab !== 'map' || !!selCountry;
  $('#sheet').classList.toggle('hidden', !sheetOpen);
  $('#sheet').classList.toggle('fit', curTab === 'gov');
  ['map', 'home', 'war', 'gov', 'market', 'admin'].forEach(t => $('#tab-' + t).classList.toggle('hidden', t !== curTab));

  /* map colors */
  updateMapColors($('#stage'));

  /* sheet content, fingerprinted */
  const key = curTab + '|' + tabDataKey();
  if (force || key !== lastTabKey) {
    if (force || !isTyping()) {
      lastTabKey = key;
      if (sheetOpen) {
        if (curTab === 'map') renderCountry();
        else if (curTab === 'home') renderHome();
        else if (curTab === 'war') renderWar();
        else if (curTab === 'gov') renderGov();
        else if (curTab === 'market') renderMarket();
        else if (curTab === 'admin') renderAdmin();
      }
    } else pendingTabRender = true;
  }
  const pkey = panelDataKey();
  if (force || pkey !== lastPanelKey) { lastPanelKey = pkey; if (force || !isTyping()) renderPanel(); }
  $('#feed').classList.toggle('hidden', sheetOpen);
  const bat = $('#battles');
  if (bat) bat.classList.toggle('hidden', sheetOpen);
  renderFeed();
  renderBattles();
  if (!window.__mapFocused && y.country) {
    window.__mapFocused = 1;
    setTimeout(() => { if (window.__mapFocus) window.__mapFocus(y.country); }, 80);
  }
}

/* ---------- battle cards strip ---------- */
let lastBattleKey = '';
function renderBattles() {
  const el = $('#battles');
  if (!el) return;
  const list = (S.wars || []).slice(0, 4);
  const key = list.map(w => `${w.id}:${Math.round((w.attDmg + w.defDmg) / 40)}`).join('|');
  if (key === lastBattleKey) return;
  lastBattleKey = key;
  if (!list.length) { el.innerHTML = ''; return; }
  el.innerHTML = list.map(w => {
    const tot = (w.attDmg + w.defDmg) || 1;
    const att = Math.round(w.attDmg / tot * 100);
    const mine = S.you && (w.from === S.you.country || w.to === S.you.country);
    return `<div class="bcard${mine ? ' mine' : ''}" data-war-card="${w.id}" role="button" tabindex="0">
      <div class="bt">${flag(w.from)}<span>${esc(cname(w.from))}</span><span class="vs">×</span>${flag(w.to)}<span>${esc(cname(w.to))}</span></div>
      <div class="br"><span class="bname">${esc(w.regionName || '')}</span><b class="att" dir="ltr">${att}%</b></div>
      <div class="tug"><div class="tug-half att"><div class="tug-fill" style="width:${att}%"></div></div><div class="tug-mid"></div><div class="tug-half def"><div class="tug-fill" style="width:${100 - att}%"></div></div></div>
    </div>`;
  }).join('');
  el.querySelectorAll('[data-war-card]').forEach(c => c.onclick = () => { battleView = Number(c.dataset.warCard) || null; curTab = 'war'; render(true); });
}
function bar(label, c, m, cls) {
  return `<div class="bar"><span>${label}</span><div class="track"><div class="fill ${cls}" style="width:${pct(c, m)}%"></div></div><span class="val">${fmt(c)}/${m}</span></div>`;
}

/* ---------- live feed ---------- */
let lastFeedHead = '';
function renderFeed() {
  const items = S.log.slice(0, 3);
  const head = items.length ? items[0].ts + items[0].msg : 'x';
  if (head === lastFeedHead) return;
  lastFeedHead = head;
  $('#feed').innerHTML = items.map((l, i) =>
    `<div class="feedline${i === 0 ? ' fresh' : ''}"><time>${new Date(l.ts).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</time>${esc(l.msg)}</div>`).join('');
}

/* --- country panel (map tab sheet) --- */
function renderCountry() {
  const el = $('#tab-map');
  if (!selCountry || !MAP.defs[selCountry]) {
    el.innerHTML = `<p class="hint" style="margin:14px 0">اضغط على أي دولة على الخريطة — البنفسجي دولتك، الأحمر دولة في حرب، الأزرق فيها لاعبين.</p>`;
    return;
  }
  const iso = selCountry, def = MAP.defs[iso];
  const pub = S.countries[iso] || null;
  const citizens = pub ? pub.citizens : [];
  const regions = pub ? pub.regions : def.regions.map(r => ({ ...r, owner: iso }));
  const myPub = S.countries[S.you.country] || {};
  const isPrez = myPub.president === S.you.name;
  const busy = S.wars.some(w => w.from === S.you.country || w.to === S.you.country);
  const canWar = isPrez && iso !== S.you.country && !busy && (MAP.neighbors[S.you.country] || []).includes(iso);

  let h = `<div class="card"><h4>${esc(def.name)}</h4>
    <div class="kv"><span>مواطنين</span><b>${citizens.length ? esc(citizens.join('، ')) : 'محدش هنا'}</b></div>
    <div class="kv"><span>الخزينة</span><b>${pub ? fmt(pub.treasury) : 0} ج</b></div>
    <div class="kv"><span>الرئيس</span><b>${esc(pub && pub.president ? pub.president : '— منصب شاغر —')}</b></div>
  </div><div class="card"><h4>الأقاليم</h4>`;
  for (const r of regions) {
    const own = r.owner === iso;
    const dbns = pub && pub.defenseBonus && pub.defenseBonus[r.id];
    const fundable = isPrez && iso === S.you.country && own;
    h += `<div class="regionrow"><span>${esc(r.name)}${own ? '' : ` <span class="pill">محتل: ${esc(MAP.defs[r.owner] ? MAP.defs[r.owner].name : r.owner)}</span>`}${dbns ? ` <span class="pill">حائط ${fmt(dbns)}</span>` : ''}</span>
      ${canWar && own ? `<button class="danger" data-war="${esc(r.id)}" type="button">أعلن حرب</button>` : ''}
      ${fundable ? `<button class="cyan" data-def="${esc(r.id)}" type="button">حصّنه</button>` : ''}
    </div>`;
  }
  h += `<button class="bigbtn" id="btn-open-country" type="button" style="margin-top:8px">افتح صفحة الدولة الكاملة</button>`;
  el.innerHTML = h + '</div>';
  const oc = $('#btn-open-country');
  if (oc) oc.onclick = () => { govMode = 'country'; govCid = iso; govTab = 'home'; curTab = 'gov'; render(true); };
  el.querySelectorAll('[data-war]').forEach(b => b.onclick = async () => {
    try { await api('/api/war', { regionId: b.dataset.war }); flash('أُعلنت الحرب!', 'dmg'); refresh(); }
    catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-def]').forEach(b => b.onclick = async () => {
    const amt = Number(prompt('مبلغ من الخزينة للحائط (أقل حاجة 10):', '100'));
    if (!amt) return;
    try { await api('/api/defense', { regionId: b.dataset.def, amount: amt }); flash('الحائط اتبنى', 'good'); refresh(); }
    catch (e) { flash(e.message, 'miss'); }
  });
}

/* --- home tab --- */
function empty(icon, title, sub) {
  return `<div class="empty">${icon}<b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>`;
}

function heroCard() {
  const y = S.you, cid = y.country;
  const cn = MAP.defs[cid] ? MAP.defs[cid].name : cid;
  const pub = S.countries[cid] || {};
  const role = pub.president === y.name ? 'رئيس الدولة'
    : Object.values(pub.offices || {}).some(o => o && o.name === y.name) ? 'في الحكومة' : 'مواطن';
  const rk = (S.ranks || [])[S.myRank] || null;
  const need = y.levelXp || 1;
  const pct = Math.max(0, Math.min(100, Math.round((y.xp || 0) / need * 100)));
  return `<div class="hero">
    <div class="hero-top">
      <div class="hero-av">${esc((y.name || '?').slice(0, 1))}</div>
      <div class="hero-id">
        <div class="hero-name">${esc(y.name)}${rk ? `<span class="pill gold">${sic(rk.icon)} ${esc(rk.name)}</span>` : ''}</div>
        <div class="hero-sub">${flag(cid)}${esc(cn)} · ${role} · مستوى ${y.level}</div>
      </div>
      <div class="hero-money m-money"><span>الرصيد</span><b>${fmt(y.money)} ج</b></div>
    </div>
    <div class="hero-side">
      <div class="hero-money d-money"><span>الرصيد</span><b>${fmt(y.money)} ج</b></div>
      <div class="hero-xp">
        <div class="hero-xp-lbl"><span>للمستوى ${y.level + 1}</span><span dir="ltr">${fmt(y.xp || 0)} / ${fmt(need)} XP</span></div>
        <div class="track"><div class="fill xp" style="width:${pct}%"></div></div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat"><span>إجمالي الضرر</span><b>${fmt(y.totalDamage || 0)}</b></div>
        <div class="hero-stat"><span>نقاط مهارة</span><b>${y.skillPoints}</b></div>
        <div class="hero-stat"><span>مصانع</span><b>${y.factories.length}/${y.factoryCap}</b></div>
      </div>
    </div>
  </div>`;
}

function dailyCard() {
  const d = S.you.daily || {};
  const rw = d.rewards || [60, 80, 100, 120, 140, 160, 180];
  const cells = rw.map((r, i) => {
    const day = i + 1;
    const done = day <= (d.count || 0);
    const now = !d.claimedToday && day === (d.nextCount || 1);
    return `<div class="streakcell${done ? ' done' : ''}${now ? ' now' : ''}"><span>يوم ${day}</span><b>${fmt(r)}</b>${day === 7 ? '<i>+1 مهارة</i>' : ''}</div>`;
  }).join('');
  return `<div class="card dailycard">
    <div class="cardhead"><h4>مكافأة اليوم</h4><span class="pill">سلسلة ${d.count || 0} يوم</span></div>
    <div class="streak">${cells}</div>
    <button id="btn-daily" class="${d.claimedToday ? 'ghost' : ''}" type="button" ${d.claimedToday ? 'disabled' : ''}>${d.claimedToday ? 'استلمتها النهاردة — استنى بكرة' : `استلم ${fmt(d.reward || rw[(d.nextCount || 1) - 1])} ج`}</button>
  </div>`;
}

function jobCard() {
  const y = S.you, j = y.job;
  const wage = j ? j.wage : Math.round(50 * (1 + y.skills.production * 0.05));
  return `<div class="grid2">
    <button class="bigbtn" id="btn-work" type="button">اشتغل<br><small>${j ? `${fmt(wage)} ج من «${esc(j.name)}»` : `+${fmt(wage)} ج — شغل الدولة`} — 10 طاقة</small></button>
    <div class="card mini jobmini">
      <b>${j ? '' + I.briefcase + ' ' + esc(j.name) : '' + I.walk + ' مش متوظف'}</b>
      <small>${j ? `صاحبها ${esc(j.owner)} — أجر ${fmt(j.wage)} ج/وردية` : 'شغل الدولة بيدّيك 50 ج — شركة بيدّيك أجر صاحبها'}</small>
      ${j ? '<button class="ghost" id="btn-job-leave" type="button">اسيب الشغل</button>' : ''}
    </div>
  </div>`;
}

function companiesBlock() {
  const y = S.you, C = S.companies || { mine: [], hiring: [] };
  const types = S.coTypes || {};
  const gname = g => g === 'iron' ? 'حديد' : g === 'wheat' ? 'قمح' : 'ذخيرة';
  let h = `<h3>شركاتك <span class="pill">${C.mine.length}/${y.coSlots || 3} — العامل بياخد أجره وأنت بتاخد إنتاجه</span></h3>`;
  if (!C.mine.length) h += empty(ART.coWorkshop, 'مفيش شركات لسه', 'افتح شركة ووظّف ناس من دولتك: كل وردية للعامل بتطلع خامات ليك، وأنت بتدفع أجره.');
  for (const co of C.mine) {
    h += `<div class="corow">
      <div class="cardhead"><b>${sic(co.icon)} ${esc(co.name)}</b><span class="pill">${esc(co.typeName)}</span></div>
      <div class="kv"><span>الإنتاج للعامل</span><b>${co.out} ${gname(co.good)} / وردية</b></div>
      <div class="kv"><span>العمال</span><b>${co.employees.length}/${co.slots}</b></div>
      <div class="kv"><span>إجمالي الإنتاج</span><b>${fmt(co.totalOut)}</b></div>
      <div class="wagerow"><label>أجر الوردية</label><input type="number" min="1" value="${co.wage}" data-wage="${co.id}"><button class="cyan" data-setwage="${co.id}" type="button">حفظ</button></div>
      ${co.employees.map(n => `<div class="regionrow"><span>${av(n)}${esc(n)}</span><button class="ghost" data-fire="${co.id}:${esc(n)}" type="button">فصل</button></div>`).join('') || '<p class="hint">مفيش عمال — أي حد من دولتك يقدر يشتغل عندك.</p>'}
    </div>`;
  }
  h += `<div class="grid3">${Object.entries(types).map(([k, t]) => `<div class="shopitem"><span class="mc-art shop-art">${ART.co[k] || sic(t.icon)}</span>${esc(t.name)}<span class="have">${esc(t.desc)}</span><b>${fmt(t.cost)} ج</b><button data-cocreate="${k}" type="button">افتح شركة</button></div>`).join('')}</div>`;
  h += `<h3>شركات بتوظّف في دولتك</h3>`;
  h += C.hiring.length ? C.hiring.map(co => `<div class="regionrow"><span><span class="mc-art sm inline-art">${ART.co[co.type] || sic(co.icon)}</span> <b>${esc(co.name)}</b> <span class="lvl">${esc(co.typeName)}</span><br><small class="have">صاحبها ${esc(co.owner)} — أجر ${fmt(co.wage)} ج — ${co.employees.length}/${co.slots} عامل</small></span>
    <button class="cyan" data-applyjob="${co.id}" type="button" ${y.job && y.job.id === co.id ? 'disabled' : ''}>${y.job && y.job.id === co.id ? 'انت موظف هنا' : 'اشتغل هنا'}</button></div>`).join('') : '<p class="hint">مفيش شركات تانية في دولتك.</p>';
  return h;
}

function bindHomeNew(el) {
  const d = $('#btn-daily');
  if (d) d.onclick = async () => { try { const r = await api('/api/daily'); flash(`مكافأة اليوم ${r.streak}: ${r.reward} ج`, 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const jl = $('#btn-job-leave');
  if (jl) jl.onclick = async () => { try { await api('/api/job/leave'); flash('سيبت الشغل', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-cocreate]').forEach(b => b.onclick = async () => {
    try { await api('/api/company/create', { type: b.dataset.cocreate }); flash('الشركة اتفتحت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-setwage]').forEach(b => b.onclick = async () => {
    const inp = el.querySelector(`[data-wage="${b.dataset.setwage}"]`);
    try { const r = await api('/api/company/wage', { id: Number(b.dataset.setwage), wage: Number(inp.value) }); flash('الأجر بقى ' + r.wage + ' ج', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-fire]').forEach(b => b.onclick = async () => {
    const [id, name] = b.dataset.fire.split(':');
    try { await api('/api/company/fire', { id: Number(id), name }); flash('اتفصل', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-applyjob]').forEach(b => b.onclick = async () => {
    try { await api('/api/job/apply', { id: Number(b.dataset.applyjob) }); flash('اتوظفت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
}

function renderHome() {
  const y = S.you, sh = S.shop;
  const wName = sh.weapons[y.weapon] ? sh.weapons[y.weapon].name : '—';
  const aName = sh.armors[y.armorGear] ? sh.armors[y.armorGear].name : '—';
  let h = heroCard() + dailyCard() + jobCard() + `
  <h3>المهمات <span class="pill">أسرع طريق للفلوس واللفل ونقاط المهارة</span></h3>
  <div class="rtoggle mistoggle">
    <button data-mistab="daily" class="${misTab === 'daily' ? 'on' : ''}" type="button">يومية ${(S.missions || []).filter(m => m.daily && m.done).length}/${(S.missions || []).filter(m => m.daily).length}</button>
    <button data-mistab="weekly" class="${misTab === 'weekly' ? 'on' : ''}" type="button">أسبوعية ${(S.missions || []).filter(m => m.weekly && m.done).length}/${(S.missions || []).filter(m => m.weekly).length}</button>
    <button data-mistab="story" class="${misTab === 'story' ? 'on' : ''}" type="button">إنجازات ${(S.missions || []).filter(m => !m.daily && !m.weekly && m.done).length}/${(S.missions || []).filter(m => !m.daily && !m.weekly).length}</button>
  </div>
  <p class="hint">${misTab === 'daily' ? 'بتتصفّر كل يوم' : misTab === 'weekly' ? 'بتتصفّر كل أسبوع' : 'مهمات مرة واحدة في العمر — مكافآتها أكبر'}</p>
  ${(S.missions || []).filter(m => (misTab === 'daily' && m.daily) || (misTab === 'weekly' && m.weekly) || (misTab === 'story' && !m.daily && !m.weekly)).sort((a, b) => (a.done ? 1 : 0) - (b.done ? 1 : 0)).map(mrow).join('')}
  <h3>المصانع <span class="pill">${y.factories.length}/${y.factoryCap} — مهارة إدارة بتزوّد الحد</span></h3>
  <p class="hint chain">السلسلة: <b>منجم ← حديد ← ذخيرة وسلاح ← الحرب</b> — ومزرعة ← قمح ← أكل. المصنع بيدفع صيانة كل ساعة، ولو الفلوس خلصت بيقف.</p>
  <div class="kv"><span>مخزونك</span><b>حديد: ${fmt(y.goods.iron)} — قمح: ${fmt(y.goods.wheat)}</b></div>
  <div class="grid3">${Object.entries(sh.factories).map(([k, f]) =>
    `<div class="shopitem" style="--rc:${k === 'mine' ? '#9fb0c9' : k === 'farm' ? '#4dff88' : k === 'workshop' ? '#e8c46a' : '#ff7a90'}">${f.name}<span class="have">${f.desc} — صيانة ${f.upkeep} ج/ساعة</span><b>${f.price} ج</b><button data-fbuild="${k}" type="button">ابنِ</button></div>`).join('')}</div>
  ${y.factories.map(f => {
    const def = sh.factories[f.type];
    const out = def.ammo ? `${Math.round(def.out * f.level * (1 + y.skills.production * 0.10) * 10) / 10} ذخيرة/ساعة (بيستهلك ${def.consumesIron * f.level} حديد/ساعة)` : `${Math.round(def.out * f.level * (1 + y.skills.production * 0.10) * 10) / 10} ${def.good === 'iron' ? 'حديد' : 'قمح'}/ساعة`;
    const idle = y.money < def.upkeep * f.level;
    return `<div class="regionrow"><span><span class="mc-art sm inline-art">${ART.co[f.type] || I.factory}</span> ${def.name} <span class="lvl">مستوى ${f.level}/${sh.factoryMaxLevel}</span><br><small class="have">${out} — صيانة ${def.upkeep * f.level} ج/ساعة${idle ? ' — <b style="color:var(--red)">هيقف: فلوس الصيانة مش كافية</b>' : ''}</small></span>
      ${f.level < sh.factoryMaxLevel ? `<button class="cyan" data-fup="${f.id}" type="button">طوّر (${fmt(f.upNext)} ج)</button>` : '<span class="pill">ماكس</span>'}</div>`;
  }).join('')}
  ${companiesBlock()}
  <h3>التصنيع <span class="pill">من غير فلوس — بخامات مصانعك</span></h3>
  <div class="grid3">
    ${(S.recipes || []).map(r => {
      const ok = Object.entries(r.needs).every(([k, v]) => (y.goods[k] || 0) >= v);
      const need = Object.entries(r.needs).map(([k, v]) => `${v} ${k === 'iron' ? 'حديد' : 'قمح'}`).join(' + ');
      const rArt = r.id.startsWith('ammo:') ? (ART.ammo[r.id.slice(5)] || ART.ammo.mid) : /عيش/.test(r.name) ? ART.bread : /وجبة/.test(r.name) ? ART.meal : /وليمة/.test(r.name) ? ART.feast : I.box;
      const rTint = /ذخيرة/.test(r.name) ? '#ff7a90' : '#ffb300';
      return `<div class="shopitem" style="--rc:${rTint}"><span class="mc-art shop-art">${rArt}</span>${esc(r.name)}<span class="have">${need}</span><span class="have">${esc(r.gives)}</span><button data-craft="${r.id}" type="button" ${ok ? '' : 'disabled'}>اصنع</button></div>`;
    }).join('')}
  </div>
  <h3>الأكل <span class="pill">الأكل بيعالج الصحة وبياخد 1 جوع</span></h3>
  <div class="grid3">${Object.entries(sh.foods).map(([k, f]) =>
    `<div class="shopitem" style="--rc:#ffb300"><span class="mc-art shop-art">${ART.food[k] || ART.bread}</span>${f.name} <span class="have">(+${f.heal} صحة)</span><b>${f.price} ج</b><span class="have">عندك: ${y.foods[k] || 0}</span>
     <button data-buy="food:${k}" type="button">اشتري</button>
     <button class="cyan" data-eat="${k}" type="button">كل</button></div>`).join('')}</div>
  <h3>الذخيرة</h3>
  <div class="grid3">${Object.entries(sh.ammos).map(([k, a]) =>
    `<div class="shopitem" style="--rc:#ff7a90"><span class="mc-art shop-art">${ART.ammo[k] || ART.ammo.mid}</span>${a.name}<b>${a.price} ج</b><span class="have">عندك: ${fmt(y.ammo[k] || 0)}</span><button data-buy="ammo:${k}" type="button">اشتري</button></div>`).join('')}</div>
  <h3>السلاح <span class="pill">الحالي: ${esc(wName)}</span></h3>
  <div class="grid3">${sh.weapons.map((w, i) => i <= y.weapon ? '' :
    `<div class="shopitem" style="--rc:#8ae9f7"><span class="mc-art shop-art">${ART.weapon[i] || ART.rifle}</span>${w.name} <span class="have">(هجوم ${w.atk} — كريت ${w.crit}%)</span><b>${w.price} ج أو ${sh.weaponIron[i]} حديد</b><button data-buy="weapon:${i}" type="button">اشتري</button><button class="cyan" data-craft="weapon:${i}" type="button">اصنع</button></div>`).join('')}</div>
  <h3>الدرع <span class="pill">الحالي: ${esc(aName)}</span></h3>
  <div class="grid3">${sh.armors.map((a, i) => i <= y.armorGear ? '' :
    `<div class="shopitem" style="--rc:#b9a3ff"><span class="mc-art shop-art">${ART.armor[i] || ART.vest}</span>${a.name} <span class="have">(امتصاص ${a.armor}%)</span><b>${a.price} ج</b><button data-buy="armor:${i}" type="button">اشتري</button></div>`).join('')}</div>
  <h3>المهارات <span class="pill">نقاط متاحة: <b>${y.skillPoints}</b></span></h3>
  <h3 style="border:none;color:var(--red);font-size:13px">شجرة الحرب</h3>
  ${sh.skills.filter(s => s.side === 'war').map(skillRow).join('')}
  <h3 style="border:none;color:var(--green);font-size:13px">شجرة الاقتصاد</h3>
  ${sh.skills.filter(s => s.side === 'eco').map(skillRow).join('')}`;
  $('#tab-home').innerHTML = h;

  function mrow(m) {
    const pr = Math.min(m.progress, m.target);
    const pc = Math.min(100, Math.round(m.progress / m.target * 100));
    return `<div class="mrow ${m.done ? 'done' : ''}">
      <div class="mrow-top">
        <b>${esc(m.name)}</b>
        ${m.done ? '<span class="pill passed">اتعملت</span>' : `<span class="pill" dir="ltr">${fmt(pr)} / ${fmt(m.target)}</span>`}
      </div>
      <div class="track"><div class="fill xp" style="width:${pc}%"></div></div>
      <div class="mrow-bot">
        <span class="rw">${I.coin} ${fmt(m.reward.money)}</span>
        <span class="rw">${I.sparkle} ${m.reward.xp} XP</span>
        <span class="rw">${I.brain} ${m.reward.sp} مهارة</span>
        <span class="mrow-pc" dir="ltr">${pc}%</span>
      </div>
    </div>`;
  }
  function skillRow(s) {
    const lvl = y.skills[s.id] || 0;
    return `<div class="skillrow"><span>${s.name}<span class="lvl">${lvl}/${sh.skillMax}</span></span>
      <button data-skill="${s.id}" ${lvl >= sh.skillMax || y.skillPoints < lvl + 1 ? 'disabled' : ''} type="button">+${lvl + 1} نقطة</button></div>`;
  }
  $('#btn-work').onclick = async () => { try { await api('/api/work'); flash('اشتغلت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  $('#tab-home').querySelectorAll('[data-mistab]').forEach(b => b.onclick = () => { misTab = b.dataset.mistab; renderHome(); });
  const el = $('#tab-home');
  bindHomeNew(el);
  el.querySelectorAll('[data-buy]').forEach(b => b.onclick = async () => {
    const [kind, id] = b.dataset.buy.split(':');
    try { await api('/api/buy', { kind, id }); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-eat]').forEach(b => b.onclick = async () => {
    try { await api('/api/eat', { food: b.dataset.eat }); flash('أكلت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-skill]').forEach(b => b.onclick = async () => {
    try { await api('/api/skill', { id: b.dataset.skill }); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-fbuild]').forEach(b => b.onclick = async () => {
    try { await api('/api/factory', { type: b.dataset.fbuild }); flash('اتبنى!', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-fup]').forEach(b => b.onclick = async () => {
    try { await api('/api/factory/upgrade', { id: b.dataset.fup }); flash('اتطوّر', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-craft]').forEach(b => b.onclick = async () => {
    try { await api('/api/craft', { what: b.dataset.craft }); flash('اتصنع', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
}

/* --- war tab: world battles list + battle detail --- */
let battleView = null;
let rankMode = 'battle';
function frameClass(w, cid) {
  const y = S.you;
  const myAl = (S.alliances || []).find(a => a.members.includes(y.country));
  if (cid === y.country) return 'me';
  if (myAl && myAl.members.includes(cid)) return 'ally';
  return 'foe';
}
function roundsDots(w) {
  let d = '';
  for (let i = 1; i <= 3; i++) {
    let cls = 'rdot';
    if (i < w.round || (w.over && i <= w.round)) cls += i <= w.roundWins.att + w.roundWins.def ? ' done' : '';
    if (i === w.round && !w.over) cls += ' now';
    d += `<i class="${cls}"></i>`;
  }
  return `<span class="dots">${d}</span> <span class="lvl" dir="ltr">${w.roundWins.att} - ${w.roundWins.def}</span>`;
}
function tugBar(w) {
  const a = Math.min(100, w.terr.att / w.terr.win * 100);
  const d = Math.min(100, w.terr.def / w.terr.win * 100);
  return `<div class="tug">
    <div class="tug-half att"><div class="tug-fill" style="width:${a}%"></div></div>
    <div class="tug-mid"></div>
    <div class="tug-half def"><div class="tug-fill" style="width:${d}%"></div></div>
  </div>
  <div class="tuglbl"><span class="wallA-t">${fmt(w.terr.att)}</span><span>الأرض — أول 300 ياخد الجولة</span><span class="wallB-t">${fmt(w.terr.def)}</span></div>`;
}
function rankRow(r, i) {
  const cn = r.country && MAP.defs[r.country] ? MAP.defs[r.country].name : (r.country || '');
  return `<div class="rankrow"><span class="rr-n">${i + 1}</span><span class="rr-l">${r.level}</span><b>${av(r.name)}${esc(r.name)}</b><span class="rr-c">${flag(r.country)}${esc(cn)}</span><b class="rr-d">${fmt(r.dmg)}</b></div>`;
}
function renderWar() {
  const el = $('#tab-war'), y = S.you, sh = S.shop;
  const myPub = S.countries[y.country] || {};
  const isPrez = myPub.president === y.name;
  const myAl = (S.alliances || []).find(a => a.members.includes(y.country));
  const inWar = w => w.from === y.country || w.to === y.country ||
    (w.alliesCalled && myAl && (myAl.members.includes(w.from) || myAl.members.includes(w.to)));
  const myWars = S.wars.filter(inWar);
  const otherWars = S.wars.filter(w => !inWar(w));
  const nm = id => MAP.defs[id] ? MAP.defs[id].name : id;
  let h = '';
  h += `<button id="btn-ranks" class="ghost ranksbtn" type="button">${I.medal} الرتب العسكرية وأقوى المقاتلين</button>`;
  if (!S.wars.length) h += empty(I.sword, 'مفيش حروب شغالة', 'الرئيس يقدر يعلن حرب على إقليم تابع لدولة جارة — اضغط على الدولة في الخريطة.');

  if (ranksOpen) {
    const myR = S.myRank || 0, ranks = S.ranks || [];
    const cur = ranks[myR] || { name: '—', icon: I.medal, dmg: 0, bonus: 0 };
    const next = ranks[myR + 1];
    const dmg = y.totalDamage || 0;
    const span = next ? next.dmg - cur.dmg : 1;
    const into = next ? Math.min(1, (dmg - cur.dmg) / span) : 1;
    h += `<div class="rankhero card">
      <button id="btn-ranks-back" class="ghost" type="button">← رجوع للحروب</button>
      <div class="rh-cur"><span class="rh-icon">${sic(cur.icon)}</span><div><b>${esc(cur.name)}</b></div></div>
      <p class="rh-sub">رتبتك الحالية — ضرر إضافي ${Math.round(cur.bonus * 100)}%</p>
      ${next ? `<div class="track big"><div class="fill xp" style="width:${Math.round(into * 100)}%"></div></div>
      <p class="hint">باقي <b dir="ltr">${fmt(next.dmg - dmg)}</b> ضرر لرتبة <b>${esc(next.name)}</b> ${sic(next.icon)} (+${Math.round(next.bonus * 100)}%)</p>`
      : '<p class="hint">وصلت أعلى رتبة في الجيش ' + I.crown + '</p>'}
    </div>
    <h3>سلّم الرتب العسكرية <span class="pill">الرتبة بتتاخد من إجمالي ضررك في الحروب وبتزوّد ضررك</span></h3>
    ${ranks.map((r, i2) => `<div class="ranktier ${i2 === myR ? 'cur' : ''} ${i2 < myR ? 'passed' : ''}">
      <span class="rt-icon">${sic(r.icon)}</span><b>${esc(r.name)}</b>
      <span class="rt-dmg" dir="ltr">${fmt(r.dmg)}</span><span class="rt-bonus">+${Math.round(r.bonus * 100)}%</span>
      ${i2 === myR ? '<span class="pill">أنت هنا</span>' : i2 < myR ? '<span class="rt-check">✓</span>' : ''}
    </div>`).join('')}
    <h3>أقوى المقاتلين</h3>
    ${(S.topFighters || []).map((f, i2) => `<div class="rankrow"><span class="rr-n">${i2 + 1}</span><span class="rr-l">${f.level}</span><b>${esc(f.name)}</b><span class="rr-c">${esc(nm(f.country) || '')}</span><span>${sic((S.ranks[f.rank] || {}).icon || '')}</span><b class="rr-d">${fmt(f.dmg)}</b></div>`).join('') || empty(I.medal, 'لسه مفيش مقاتلين', 'أول ضربة في أي حرب بتدخلك الترتيب.')}`;
    el.innerHTML = h;
    $('#btn-ranks-back').onclick = () => { ranksOpen = false; renderWar(); };
    return;
  }
  const openW = battleView != null ? S.wars.find(w => w.id === battleView) : null;
  if (openW) {
    const w = openW;
    const mine = inWar(w);
    const mins = Math.max(0, Math.round((w.endsAt - Date.now()) / 60000));
    const tickIn = Math.max(0, Math.round((w.tickEndsAt - Date.now()) / 1000));
    const myOrder = w.orders && w.orders[y.country];
    const canOrder = isPrez && (y.country === w.from || y.country === w.to) && !w.over;
    const tot = (w.attDmg + w.defDmg) || 1;
    const attPct = Math.round(w.attDmg / tot * 1000) / 10, defPct = Math.round(w.defDmg / tot * 1000) / 10;
    const sk = y.skills || {};
    const wName = ix => sh.weapons[ix] ? sh.weapons[ix].name : 'قبضة';
    const wAtk = ix => sh.weapons[ix] ? sh.weapons[ix].atk : 0;
    const rank = (w.rankRound && w.rankBattle) ? (rankMode === 'round' ? w.rankRound : w.rankBattle) : { att: [], def: [] };
    if (w.hits && w.hits.length) {
      h += `<div class="card hitfeed">` + w.hits.slice(0, 8).map(hx => `
        <div class="hitline ${hx.crit || hx.dmg >= 1000 ? 'big' : ''}">
          <span class="hl-side ${hx.side}"></span>
          <b>${esc(hx.name)}</b><span class="hl-c">${esc(hx.country ? nm(hx.country) : '')}</span>
          <span class="hl-w">${hx.weapon ? I.gun : I.fist}${hx.ammo ? I.plus : ''}</span>
          <b class="hl-d">${hx.missed ? 'أخطأ' : fmt(hx.dmg) + (hx.crit ? '!' : '')}</b>
        </div>`).join('') + `</div>`;
    }
    h += `<div class="card bdetail">
      <div class="bc-banner bd-banner">
        <span class="bc-scene">${ART.warbanner}</span>
        <span class="bc-bflag">${flag(w.from)}</span>
        <span class="bc-emblem">${ART.swords}</span>
        <span class="bc-bflag">${flag(w.to)}</span>
        <span class="bc-bround">جولة ${Math.min(w.round, 3)}/3 ${roundsDots(w)}</span>
        <span class="bc-time">باقي ${mins >= 60 ? Math.floor(mins / 60) + ' س ' + mins % 60 + ' د' : mins + ' د'}</span>
      </div>
      <div class="row" style="justify-content:space-between"><button class="cyan" id="btn-back-battles" type="button">← كل المعارك</button><span class="pill">${I.target} ${esc(w.regionName || '—')}</span></div>
      <h4 style="font-size:16px;text-align:center"><span class="side ${frameClass(w, w.from)}">${esc(nm(w.from))}</span> <b class="wscore" dir="ltr">${w.roundWins.att} - ${w.roundWins.def}</b> <span class="side ${frameClass(w, w.to)}">${esc(nm(w.to))}</span></h4>
      <div class="hint center" style="margin:0 0 4px">${esc(w.regionName || '')} — النقطة الجاية بعد ${Math.floor(tickIn / 60)}:${String(tickIn % 60).padStart(2, '0')}${w.tickGain ? ` <b class="cyan-t">+${w.tickGain} أرض</b>` : ''} — أقصى وقت ${mins >= 60 ? Math.floor(mins / 60) + ' س ' + mins % 60 + ' د' : mins + ' د'}</div>
      ${tugBar(w)}
      <div class="splitbar"><div class="sp-att" style="width:${attPct}%"></div><div class="sp-def" style="width:${defPct}%"></div></div>
      <div class="splitlbl"><span><b dir="ltr">${defPct}%</b> ${fmt(w.defDmg)} ${I.fire}</span><span>${I.fire} ${fmt(w.attDmg)} <b dir="ltr">${attPct}%</b></span></div>
    </div>`;

    h += `<div class="sidecards">
      <div class="sidecard def"><div class="sc-mod">${w.sideMods.def ? '+' + w.sideMods.def + '%' : 'بدون أمر'}</div><div class="sc-name">${I.shield} دفاع — ${esc(nm(w.to))}</div><div class="sc-meta"><span>${I.people} ${w.sideCount.def}</span><span>${fmt(w.defDmg)} ضرر</span></div></div>
      <div class="sidecard att"><div class="sc-mod">${w.sideMods.att ? '+' + w.sideMods.att + '%' : 'بدون أمر'}</div><div class="sc-name">${I.sword} هجوم — ${esc(nm(w.from))}</div><div class="sc-meta"><span>${I.people} ${w.sideCount.att}</span><span>${fmt(w.attDmg)} ضرر</span></div></div>
    </div>`;
    if (mine && !w.over) {
      const best = ['feast', 'meal', 'bread'].find(f => y.foods[f] > 0);
      h += `<div class="card fighter">
        <div class="frow">
          <div class="favatar">${esc((y.name[0] || '?').toUpperCase())}<span class="flvl">${y.level}</span></div>
          <div class="fstats">
            <div>${I.sword} هجوم <b>${sk.attack || 0}</b></div><div>${I.target} دقة <b>${sk.precision || 0}</b></div>
            <div>${I.boom} كريت <b>${(sk.crit || 0) * 2}%</b></div><div>${I.shield} درع <b>${(sk.armor || 0) * 2 + (sh.armors[y.armorGear] ? sh.armors[y.armorGear].armor : 0)}%</b></div>
            <div>${I.wind} مراوغة <b>${((sk.dodge || 0) * 1.5).toFixed(0)}%</b></div><div>${I.medal} رتبة <b>+${Math.round(y.rankBonus * 100)}%</b></div>
          </div>
          <button class="cyan feat" data-eat="${best || ''}" ${best ? '' : 'disabled'} type="button">${I.food} كل${best ? ' (' + y.foods[best] + ')' : ''}</button>
        </div>
        <div class="equip">
          <div class="slot"><i>${I.sword}</i><b>${esc(wName(y.weapon))}</b><span>${wAtk(y.weapon)} ضرر</span></div>
          <div class="slot"><i>${I.boom}</i><b>${battle.ammo === 'none' ? 'بدون' : esc(sh.ammos[battle.ammo].name.split(' ')[0])}</b><span>${battle.ammo === 'none' ? '—' : fmt(y.ammo[battle.ammo] || 0)}</span></div>
          <div class="slot ${y.armorGear ? '' : 'empty'}"><i>${I.helmet}</i><b>${y.armorGear ? esc(sh.armors[y.armorGear].name) : 'فاضي'}</b><span>${y.armorGear ? sh.armors[y.armorGear].armor + '%' : ''}</span></div>
          <div class="slot empty"><i>${I.vest}</i><b>فاضي</b><span></span></div>
          <div class="slot empty"><i>${I.pants}</i><b>فاضي</b><span></span></div>
          <div class="slot empty"><i>${I.boots}</i><b>فاضي</b><span></span></div>
          <div class="slot empty"><i>${I.gloves}</i><b>فاضي</b><span></span></div>
        </div>
        <div class="amnoselect">
          ${['none', 'light', 'mid', 'heavy'].map(k => `<button data-ammo="${k}" data-w="${w.id}" class="${battle.warId === w.id && battle.ammo === k ? 'on' : ''}" type="button">${k === 'none' ? 'بدون' : sh.ammos[k].name + ' (' + fmt(y.ammo[k] || 0) + ')'}</button>`).join('')}
        </div>
        <button class="bigbtn hitbtn" data-hit="${w.id}" type="button">اضرب!</button>
      </div>`;
      h += `<div class="card supplycard">
        <div class="cardhead"><b>${I.factory} دعم المعركة</b><span class="pill">الدعم بيزوّد نقاط الجبهة</span></div>
        <div class="sup-row">
          <span class="mc-art sm">${ART.iron}</span>
          <span class="sup-info"><b>حديد</b><small>عندك ${fmt(y.goods.iron)} — كل ${sh.supply.iron.amount} حديد = +${sh.supply.iron.points} نقطة</small></span>
          <button class="cyan" data-supply="iron:${w.id}" type="button" ${(y.goods.iron || 0) < sh.supply.iron.amount ? 'disabled' : ''}>زوّد ${sh.supply.iron.amount}</button>
        </div>
        <div class="sup-row">
          <span class="mc-art sm">${ART.ammo.heavy}</span>
          <span class="sup-info"><b>ذخيرة ثقيلة</b><small>عندك ${fmt(y.ammo.heavy || 0)} — كل ${sh.supply.heavy.amount} = +${sh.supply.heavy.points} نقطة</small></span>
          <button class="cyan" data-supply="heavy:${w.id}" type="button" ${(y.ammo.heavy || 0) < sh.supply.heavy.amount ? 'disabled' : ''}>زوّد ${sh.supply.heavy.amount}</button>
        </div>
        <div class="amnoselect" style="margin-top:6px">
          ${w.alliesCalled ? '<button disabled type="button">الحلفاء في الحرب معاك</button>' : (isPrez && myAl && myAl.members.length > 1 ? `<button class="cyan" data-alcall="${w.id}" type="button">نادِ حلفاء «${esc(myAl.name)}»</button>` : '')}
        </div>
        ${canOrder ? `<h3 style="border:none;font-size:13px">أمر قتال (من الخزينة)</h3>
        <div class="amnoselect">
          ${[1, 2, 3].map(pr => `<button data-order="${pr}:${w.id}" type="button">+${[5, 10, 15][pr - 1]}% — ${[100, 250, 500][pr - 1]} ج</button>`).join('')}
        </div>` : ''}
      </div>`;
    }
    h += `<div class="card">
      <div class="row" style="justify-content:space-between;align-items:center"><h3 style="border:none;margin:0">الترتيب</h3>
      <div class="rtoggle"><button data-rankmode="battle" class="${rankMode === 'battle' ? 'on' : ''}" type="button">معركة</button><button data-rankmode="round" class="${rankMode === 'round' ? 'on' : ''}" type="button">جولة ${Math.min(w.round, 3)}#</button></div></div>
      <div class="rankcols">
        <div class="rankcol"><h4>${I.sword} ${esc(nm(w.from))}</h4>${rank.att.length ? rank.att.map((r2, i2) => rankRow(r2, i2)).join('') : '<p class="hint">لسه مفيش ضرر</p>'}</div>
        <div class="rankcol"><h4>${I.shield} ${esc(nm(w.to))}</h4>${rank.def.length ? rank.def.map((r2, i2) => rankRow(r2, i2)).join('') : '<p class="hint">لسه مفيش ضرر</p>'}</div>
      </div>
    </div>`;
    if (w.over) h += `<p class="hint center">المعركة خلصت — ${w.over === 'won' ? 'الهجوم كسب والإقليم اتنقل' : 'الدفاع صمد'}.</p>`;
  } else {
    const card = w => {
      const mine = inWar(w);
      const myOrder = w.orders && w.orders[y.country];
      return `<div class="card battlecard ${mine ? 'mine' : ''}" data-open="${w.id}">
        <div class="bc-banner">
          <span class="bc-scene">${ART.warbanner}</span>
          <span class="bc-bflag">${flag(w.from)}</span>
          <span class="bc-emblem">${ART.swords}</span>
          <span class="bc-bflag">${flag(w.to)}</span>
          <span class="bc-bround">جولة ${Math.min(w.round, 3)}/3 ${roundsDots(w)}</span>
          <span class="bc-time">باقي ${(() => { const mm = Math.max(0, Math.round((w.endsAt - Date.now()) / 60000)); return mm >= 60 ? Math.floor(mm / 60) + ' س' + (mm % 60 ? ' ' + mm % 60 + ' د' : '') : mm + ' د'; })()}</span>
        </div>
        <div class="bc-names"><b>${esc(nm(w.from))}</b><span class="bc-vs">VS</span><b>${esc(nm(w.to))}</b></div>
        <div class="bc-meta">
          <span class="pill">${I.target} ${esc(w.regionName || '—')}</span>
          ${myOrder ? `<span class="pill orderbadge">أوامر +${[5, 10, 15][myOrder.priority - 1] || 0}%</span>` : ''}
          ${mine ? `<span class="pill gold">${I.fire} حربك</span>` : `<span class="pill">${I.globe} معركة عالمية</span>`}
        </div>
        ${tugBar(w)}
        <div class="bc-dmg">
          <span class="att">${I.sword} ${fmt(w.attDmg)}</span>
          <span class="bc-dmg-lbl">الضرر الكلي</span>
          <span class="def">${fmt(w.defDmg)} ${I.shield}</span>
        </div>
        <div class="bc-cta">افتح المعركة واضرب ${I.bolt}</div>
      </div>`;
    };
    if (myWars.length) h += `<h3>معاركك <span class="pill">حمراء = عدو — زرقاء = حليف أو انت</span></h3>` + myWars.map(card).join('');
    if (otherWars.length) h += `<h3>معارك العالم</h3>` + otherWars.map(card).join('');
    if (!myWars.length && !otherWars.length) {
      // nothing empty: fill the quiet war screen with the world ranking and what starts a war
      h += `<h3>أقوى المقاتلين في العالم <span class="pill">${(S.topFighters || []).length}</span></h3>` +
        (S.topFighters || []).slice(0, 10).map(rankRow).join('') +
        `<p class="hint" style="margin-top:8px">مفيش حروب دلوقتي — الرئيس يقدر يعلن حرب على إقليم تابع لدولة جارة من الخريطة، والتحالفات بتتنادى للمعركة.</p>`;
    }
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-rankmode]').forEach(b => b.onclick = () => { rankMode = b.dataset.rankmode; renderWar(); });
  el.querySelectorAll('[data-eat]').forEach(b => b.onclick = async () => {
    if (!b.dataset.eat) return;
    try { await api('/api/eat', { food: b.dataset.eat }); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  if (!myWars.find(w => w.id === battle.warId)) battle = { warId: myWars[0] ? myWars[0].id : null, ammo: battle.ammo };
  const back = $('#btn-back-battles');
  if (back) back.onclick = () => { battleView = null; renderWar(); };
  el.querySelectorAll('[data-open]').forEach(c => c.onclick = () => { battleView = Number(c.dataset.open); renderWar(); });
  const rb = el.querySelector('#btn-ranks'); if (rb) rb.onclick = () => { ranksOpen = true; renderWar(); };
  el.querySelectorAll('[data-ammo]').forEach(b => b.onclick = () => { battle = { warId: Number(b.dataset.w), ammo: b.dataset.ammo }; renderWar(); });
  el.querySelectorAll('[data-alcall]').forEach(b => b.onclick = async () => {
    try { await api('/api/alliance/call', { warId: Number(b.dataset.alcall) }); flash('الحلفاء اتحشدوا', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-order]').forEach(b => b.onclick = async () => {
    const [pr, wid] = b.dataset.order.split(':');
    try { await api('/api/order', { warId: Number(wid), priority: Number(pr) }); flash('الأمر اتنشر', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-supply]').forEach(b => b.onclick = async () => {
    const [kind, wid] = b.dataset.supply.split(':');
    try { await api('/api/supply', { warId: Number(wid), kind }); flash('التموين وصل', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-hit]').forEach(b => b.onclick = async () => {
    const wid = Number(b.dataset.hit);
    try {
      const r = await api('/api/hit', { warId: wid, ammo: battle.warId === wid ? battle.ammo : 'none' });
      if (r.dodged) flash('راوغت!', 'good');
      else if (r.missed) flash('ضايعة!', 'miss');
      else if (r.crit) { flash('كريت!', 'crit'); floatDmg('-' + fmt(r.dmg), 'crit', b); }
      else floatDmg('-' + fmt(r.dmg), 'dmg', b);
      refresh();
    } catch (e) { flash(e.message, 'miss'); }
  });
}

/* --- gov tab --- */
/* --- gov tab: country page + countries list (WarEra country screen density) --- */
const GOV_TABS = [['home', I.home, 'عام'], ['eco', I.coin, 'اقتصاد'], ['pop', I.people, 'سكان'], ['mil', I.sword, 'جيش'], ['gov', I.bank, 'حكم'], ['dip', I.handshake, 'خارجية']];
const OFFICES_C = [
  ['defense', I.shield, 'وزير الدفاع', 'أوامر القتال على المعارك — تمويل الدفاع من الخزينة — نداء الحلفاء'],
  ['economy', I.coin, 'وزير الاقتصاد', 'ضريبة الدخل والسوق — ميزانية تنمية الأقاليم'],
  ['foreign', I.handshake, 'وزير الخارجية', 'عرض وقبول السلام — التحالفات والمعاهدات — العدو اللدود'],
  ['staff', I.medal, 'رئيس الأركان', 'إدارة الوحدة الرسمية وأوامرها وتشكيلها'],
  ['interior', I.home, 'وزير الداخلية', 'مقاومة وتهدئة الأقاليم — تمويل دفاعها'],
];
function spark(points, color) {
  const w = 70, hh = 22;
  if (!points || points.length < 2) points = [0, 0];
  if (points.every(v => !v)) return '';
  const min = Math.min(...points), max = Math.max(...points), span = (max - min) || 1;
  const pts = points.map((v, ix) => `${(ix / (points.length - 1) * w).toFixed(1)},${(hh - 2 - (v - min) / span * (hh - 4)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.5"/></svg>`;
}
function rankChip(r) {
  if (!r) return '';
  const up = r.delta > 0, dn = r.delta < 0;
  return `<span class="rankchip ${up ? 'up' : dn ? 'dn' : ''}">${up ? '↑' : dn ? '↓' : ''}${Math.abs(r.delta) || ''} <b>#${r.rank}</b></span>`;
}
function relationTo(cid) {
  const y = S.you;
  if (cid === y.country) return null;
  const myAl = (S.alliances || []).find(a => a.members.includes(y.country));
  if (myAl && myAl.members.includes(cid)) return ['حليف', 'ally'];
  const mine = S.countries[y.country], theirs = S.countries[cid];
  const atWar = S.wars.some(w => (w.from === y.country && w.to === cid) || (w.from === cid && w.to === y.country));
  if (atWar || (mine && mine.swornEnemy === cid) || (theirs && theirs.swornEnemy === y.country)) return ['عدو', 'foe'];
  return ['محايد', 'neutral'];
}
function cname(cid) { return MAP.defs[cid] ? MAP.defs[cid].name : cid; }

/* flags + avatars everywhere (batch 3) */
const ISO = {
  'Egypt': 'EG', 'Libya': 'LY', 'Sudan': 'SD', 'Israel': 'IL', 'Palestine': 'PS', 'Jordan': 'JO',
  'Saudi Arabia': 'SA', 'Syria': 'SY', 'Lebanon': 'LB', 'Iraq': 'IQ', 'Turkey': 'TR', 'Greece': 'GR',
  'Cyprus': 'CY', 'Algeria': 'DZ', 'Morocco': 'MA', 'Tunisia': 'TN', 'Yemen': 'YE', 'Oman': 'OM',
  'Kuwait': 'KW', 'Qatar': 'QA', 'UAE': 'AE', 'United Arab Emirates': 'AE', 'Bahrain': 'BH',
  'United States of America': 'US', 'USA': 'US', 'Canada': 'CA', 'Mexico': 'MX', 'Brazil': 'BR',
  'Argentina': 'AR', 'Chile': 'CL', 'Colombia': 'CO', 'Peru': 'PE', 'Venezuela': 'VE',
  'United Kingdom': 'GB', 'Ireland': 'IE', 'France': 'FR', 'Germany': 'DE', 'Spain': 'ES',
  'Portugal': 'PT', 'Italy': 'IT', 'Netherlands': 'NL', 'Belgium': 'BE', 'Switzerland': 'CH',
  'Austria': 'AT', 'Sweden': 'SE', 'Norway': 'NO', 'Denmark': 'DK', 'Finland': 'FI', 'Poland': 'PL',
  'Czechia': 'CZ', 'Czech Rep.': 'CZ', 'Slovakia': 'SK', 'Hungary': 'HU', 'Romania': 'RO',
  'Bulgaria': 'BG', 'Serbia': 'RS', 'Croatia': 'HR', 'Bosnia and Herz.': 'BA', 'Albania': 'AL',
  'Ukraine': 'UA', 'Belarus': 'BY', 'Russia': 'RU', 'Lithuania': 'LT', 'Latvia': 'LV',
  'Estonia': 'EE', 'Moldova': 'MD', 'Georgia': 'GE', 'Armenia': 'AM', 'Azerbaijan': 'AZ',
  'Kazakhstan': 'KZ', 'Uzbekistan': 'UZ', 'Turkmenistan': 'TM', 'Kyrgyzstan': 'KG', 'Tajikistan': 'TJ',
  'Afghanistan': 'AF', 'Pakistan': 'PK', 'India': 'IN', 'Bangladesh': 'BD', 'Nepal': 'NP',
  'Sri Lanka': 'LK', 'China': 'CN', 'Mongolia': 'MN', 'Japan': 'JP', 'South Korea': 'KR',
  'North Korea': 'KP', 'Taiwan': 'TW', 'Vietnam': 'VN', 'Thailand': 'TH', 'Myanmar': 'MM',
  'Cambodia': 'KH', 'Laos': 'LA', 'Malaysia': 'MY', 'Singapore': 'SG', 'Indonesia': 'ID',
  'Philippines': 'PH', 'Brunei': 'BN', 'Australia': 'AU', 'New Zealand': 'NZ', 'Fiji': 'FJ',
  'Papua New Guinea': 'PG', 'South Africa': 'ZA', 'Nigeria': 'NG', 'Kenya': 'KE', 'Ethiopia': 'ET',
  'Somalia': 'SO', 'Eritrea': 'ER', 'Djibouti': 'DJ', 'Chad': 'TD', 'Niger': 'NE', 'Mali': 'ML',
  'Mauritania': 'MR', 'Senegal': 'SN', 'Gambia': 'GM', 'Guinea': 'GN', 'Guinea-Bissau': 'GW',
  'Sierra Leone': 'SL', 'Liberia': 'LR', "Côte d'Ivoire": 'CI', 'Ivory Coast': 'CI', 'Ghana': 'GH',
  'Togo': 'TG', 'Benin': 'BJ', 'Burkina Faso': 'BF', 'Cameroon': 'CM', 'Central African Rep.': 'CF',
  'Gabon': 'GA', 'Congo': 'CG', 'Dem. Rep. Congo': 'CD', 'Angola': 'AO', 'Zambia': 'ZM',
  'Zimbabwe': 'ZW', 'Mozambique': 'MZ', 'Tanzania': 'TZ', 'Uganda': 'UG', 'Rwanda': 'RW',
  'Burundi': 'BI', 'Malawi': 'MW', 'Botswana': 'BW', 'Namibia': 'NA', 'Madagascar': 'MG',
  'W. Sahara': 'EH', 'Cuba': 'CU', 'Haiti': 'HT', 'Dominican Rep.': 'DO', 'Jamaica': 'JM',
  'Panama': 'PA', 'Costa Rica': 'CR', 'Nicaragua': 'NI', 'Honduras': 'HN', 'Guatemala': 'GT',
  'El Salvador': 'SV', 'Belize': 'BZ', 'Ecuador': 'EC', 'Bolivia': 'BO', 'Paraguay': 'PY',
  'Uruguay': 'UY', 'Guyana': 'GY', 'Suriname': 'SR', 'Trinidad and Tobago': 'TT', 'Greenland': 'GL',
  'Iceland': 'IS', 'Luxembourg': 'LU', 'Malta': 'MT', 'Montenegro': 'ME', 'North Macedonia': 'MK',
  'Slovenia': 'SI', 'Kosovo': 'XK', 'Bhutan': 'BT', 'Timor-Leste': 'TL', 'Solomon Is.': 'SB',
  'Vanuatu': 'VU', 'New Caledonia': 'NC', 'Falkland Is.': 'FK', 'Fr. S. Antarctic Lands': 'TF',
  'Antarctica': 'AQ', 'Puerto Rico': 'PR', 'Bahamas': 'BS', 'Barbados': 'BB',
};
function flag(cid) {
  const iso = ISO[cid];
  if (!iso) return '';
  const l = iso.toLowerCase();
  return `<img class="flag" src="https://flagcdn.com/w20/${l}.png" srcset="https://flagcdn.com/w40/${l}.png 2x" alt="${iso}" loading="lazy">`;
}
function av(name, cls = 'xs') {
  return `<span class="favatar ${cls}">${esc(String(name || '?').trim()[0].toUpperCase())}</span>`;
}

let mktFilter = 'all', mktSort = 'cheap';
const RARITY = [{ n: 'عادي', c: 'r0' }, { n: 'جيد', c: 'r1' }, { n: 'نادر', c: 'r2' }, { n: 'ملحمي', c: 'r3' }, { n: 'أسطوري', c: 'r4' }];
const WICON = [ART.knife, ART.pistol, ART.rifle, ART.sniper, ART.tank, ART.jet];
const AICON = [ART.clothes, ART.leather, ART.vest, ART.field, ART.adv, ART.legend];
function rarityOf(kind, idx) {
  const list = kind === 'weapon' ? S.shop.weapons : S.shop.armors;
  const n = Math.max(1, (list.length || 1) - 1);
  return Math.max(0, Math.min(4, Math.round((Number(idx) || 0) / n * 4)));
}
function itemIcon(kind, idx) { return kind === 'weapon' ? (WICON[idx] || I.gun) : (AICON[idx] || I.shield); }
function rarityChip(kind, idx) {
  const r = RARITY[rarityOf(kind, idx)];
  return `<span class="pill rar ${r.c}">${r.n}</span>`;
}
function mktTime(ts) { return ts ? ago(ts) : 'منذ قليل'; }

function renderMarket() {
  const el = $('#tab-market'), y = S.you, sh = S.shop;
  const inv = y.inv || { weapons: {}, armors: {} };
  const M = S.market || [];
  const myC = S.countries[y.country] || {};
  const taxPct = myC.marketTax != null ? myC.marketTax : 5;
  const items = M.filter(l => l.kind === 'weapon' || l.kind === 'armor');
  const goods = M.filter(l => l.kind === 'good');

  let h = `<div class="rtoggle mistoggle">
    <button data-mkt="inv" class="${mktTab === 'inv' ? 'on' : ''}" type="button">${I.backpack} مخزونك</button>
    <button data-mkt="mkt" class="${mktTab === 'mkt' ? 'on' : ''}" type="button">${I.cart} السوق <b>${items.length}</b></button>
    <button data-mkt="goods" class="${mktTab === 'goods' ? 'on' : ''}" type="button">${I.pick} خامات <b>${goods.length}</b></button>
    <button data-mkt="cases" class="${mktTab === 'cases' ? 'on' : ''}" type="button">${I.box} صناديق</button>
  </div>`;

  if (mktTab === 'mkt') {
    const shown = items
      .filter(l => mktFilter === 'all' || l.kind === mktFilter)
      .sort((a, b) => mktSort === 'new' ? (b.ts || 0) - (a.ts || 0)
        : mktSort === 'dear' ? b.price - a.price : a.price - b.price);
    const prices = items.map(l => l.price);
    const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;
    h += `<div class="mkt-stats">
      <div class="mstat"><span>عروض مفتوحة</span><b>${items.length}</b></div>
      <div class="mstat"><span>أرخص سعر</span><b>${prices.length ? fmt(Math.min(...prices)) : '—'}</b></div>
      <div class="mstat"><span>متوسط السعر</span><b>${prices.length ? fmt(avg) : '—'}</b></div>
    </div>
    <div class="chiprow">
      ${[['all', 'الكل'], ['weapon', 'أسلحة'], ['armor', 'دروع']].map(([k, t]) =>
        `<button class="fchip ${mktFilter === k ? 'on' : ''}" data-mfilter="${k}" type="button">${t}</button>`).join('')}
      <span class="chiprow-sep"></span>
      ${[['cheap', 'الأرخص'], ['dear', 'الأغلى'], ['new', 'الأحدث']].map(([k, t]) =>
        `<button class="fchip sm ${mktSort === k ? 'on' : ''}" data-msort="${k}" type="button">${t}</button>`).join('')}
    </div>`;

    const card = l => {
      const r = rarityOf(l.kind, l.idx);
      const shop = l.shopPrice || 0;
      const diff = shop ? l.price - shop : 0;
      const mine = l.seller === y.name;
      const poor = y.money < l.price;
      return `<div class="mcard ${RARITY[r].c}">
        <div class="mc-top">
          <span class="mc-art">${itemIcon(l.kind, l.idx)}</span>
          ${rarityChip(l.kind, l.idx)}
        </div>
        <b class="mc-name">${esc(l.name)}</b>
        <span class="mc-stat">${esc(l.stat)}${l.kind === 'weapon' ? ` · كريت ${sh.weapons[l.idx].crit}%` : ''}</span>
        <div class="mc-price"><b>${fmt(l.price)} ج</b>${shop ? `<s>${fmt(shop)}</s>` : ''}</div>
        ${shop ? `<span class="mc-diff ${diff < 0 ? 'good' : diff > 0 ? 'bad' : 'flat'}">${diff < 0 ? `أرخص من المحل بـ ${fmt(-diff)} ج` : diff > 0 ? `أغلى من المحل بـ ${fmt(diff)} ج` : 'بنفس سعر المحل'}</span>` : ''}
        <div class="mc-foot">
          <span class="mc-seller">${av(l.seller)}<b>${esc(l.seller)}</b><i>${mktTime(l.ts)}</i></span>
          ${mine ? `<button class="ghost" data-mcancel="${l.id}" type="button">إلغاء</button>`
            : `<button class="cyan" data-mbuy="${l.id}" type="button" ${poor ? 'disabled' : ''}>اشتري</button>`}
        </div>
      </div>`;
    };
    const mineL = shown.filter(l => l.seller === y.name);
    const othersL = shown.filter(l => l.seller !== y.name);
    h += othersL.length
      ? `<div class="mgrid">${othersL.map(card).join('')}</div>`
      : (items.length ? `<p class="hint" style="margin:10px 0">مفيش عروض في الفلتر ده — جرّب «الكل».</p>`
        : empty(I.cart, 'السوق فاضي دلوقتي', 'محدش عارض سلاح أو درع. اعرض انت الأول وخد السوق قبل غيرك.'));
    if (mineL.length) h += `<h3>عروضك المعروضة</h3><div class="mgrid">${mineL.map(card).join('')}</div>`;

    // sell panel
    const sellable = [];
    for (const [i, n] of Object.entries(inv.weapons)) {
      const cnt = n - (y.weapon === Number(i) ? 1 : 0);
      if (cnt > 0) sellable.push({ v: 'weapon:' + i, label: `${sh.weapons[i].name} ×${cnt}` });
    }
    for (const [i, n] of Object.entries(inv.armors)) {
      const cnt = n - (y.armorGear === Number(i) ? 1 : 0);
      if (cnt > 0) sellable.push({ v: 'armor:' + i, label: `${sh.armors[i].name} ×${cnt}` });
    }
    h += `<div class="card sellcard">
      <div class="cardhead"><h4>${I.tag} اعرض حاجة للبيع</h4><span class="pill">عمولة السوق ${taxPct}%</span></div>
      ${sellable.length ? `<div class="sellrow">
        <select id="sell-item">${sellable.map(s => `<option value="${s.v}">${esc(s.label)}</option>`).join('')}</select>
        <input id="sell-price" type="number" min="1" inputmode="numeric" placeholder="سعرك">
      </div>
      <div class="hint">صافي اللي هيوصلك: <b id="sell-net">—</b> بعد العمولة</div>
      <button class="cyan wide" id="btn-sell" type="button">اعرض في السوق</button>`
      : `<p class="hint">مفيش حاجة زيادة تعرضها — كل اللي في مخزونك لابسه. اشترِ قطعة إضافية أو افتح صندوق وارجع.</p>`}
    </div>`;
    const acts = (S.log || []).filter(l => l.msg && l.msg.includes('السوق')).slice(0, 6);
    h += `<h3>آخر حركة في السوق</h3>` + (acts.length
      ? `<div class="acts">${acts.map(l => `<div class="actrow"><span>${esc(l.msg)}</span><small>${ago(l.ts)}</small></div>`).join('')}</div>`
      : `<p class="hint">لسه مفيش حركة — أول بيعة هتظهر هنا.</p>`);
  } else if (mktTab === 'goods') {
    const myG = goods.filter(l => l.seller === y.name);
    const otherG = goods.filter(l => l.seller !== y.name).sort((a, b) => a.price - b.price);
    const ironP = otherG.filter(l => l.good === 'iron');
    const wheatP = otherG.filter(l => l.good === 'wheat');
    h += `<div class="mkt-stats">
      <div class="mstat"><span>عروض الخامات</span><b>${goods.length}</b></div>
      <div class="mstat"><span>أرخص حديد</span><b>${ironP.length ? fmt(Math.min(...ironP.map(l => l.price))) : '—'}</b></div>
      <div class="mstat"><span>أرخص قمح</span><b>${wheatP.length ? fmt(Math.min(...wheatP.map(l => l.price))) : '—'}</b></div>
    </div>
    <div class="card mini"><div class="cardhead"><b>${I.pick} مخزونك</b><span class="pill">حديد ${fmt(y.goods.iron)} · قمح ${fmt(y.goods.wheat)}</span></div>
      <div class="sellrow">
        <select id="gsell-good"><option value="iron">${I.pick} حديد</option><option value="wheat">${I.wheat} قمح</option></select>
        <input type="number" id="gsell-qty" min="1" inputmode="numeric" placeholder="الكمية">
        <input type="number" id="gsell-price" min="1" inputmode="numeric" placeholder="سعر الوحدة">
      </div>
      <button class="cyan wide" id="btn-gsell" type="button">اعرض الخام</button>
      <p class="hint">الضريبة (${taxPct}%) بتتخصم من البائع وتروح لخزينة الدولة.</p>
    </div>`;
    const gcard = l => {
      const isIron = l.good === 'iron';
      const mine = l.seller === y.name;
      const poor = y.money < l.price * l.qty;
      return `<div class="mcard g ${isIron ? 'iron' : 'wheat'}">
        <div class="mc-top"><span class="mc-art">${isIron ? ART.iron : ART.wheat}</span><span class="pill rar">${isIron ? 'حديد' : 'قمح'}</span></div>
        <b class="mc-name">${esc(l.name)}</b>
        <span class="mc-stat">${l.qty} وحدة · ${fmt(l.price)} ج للوحدة</span>
        <div class="mc-price"><b>${fmt(l.price * l.qty)} ج</b></div>
        <span class="mc-diff flat">${l.qty} × ${fmt(l.price)} ج</span>
        <div class="mc-foot">
          <span class="mc-seller">${av(l.seller)}<b>${esc(l.seller)}</b><i>${mktTime(l.ts)}</i></span>
          ${mine ? `<button class="ghost" data-mcancel="${l.id}" type="button">إلغاء</button>`
            : `<button class="cyan" data-gbuy="${l.id}" type="button" ${poor ? 'disabled' : ''}>اشتري</button>`}
        </div>
      </div>`;
    };
    h += otherG.length ? `<div class="mgrid">${otherG.map(gcard).join('')}</div>`
      : empty(I.pick, 'مفيش خامات معروضة', 'اعرض حديد أو قمح من مخزونك وكن أول واحد في السوق.');
    if (myG.length) h += `<h3>عروضك</h3><div class="mgrid">${myG.map(gcard).join('')}</div>`;
  } else if (mktTab === 'inv') {
    h += `<h3>المجهّز حاليًا</h3><div class="grid2">
      <div class="card mini eqcard"><span class="mc-art sm">${itemIcon('weapon', y.weapon)}</span>
        <div><b>${esc(sh.weapons[y.weapon].name)}</b><span class="have">${sh.weapons[y.weapon].atk} ضرر · كريت ${sh.weapons[y.weapon].crit}%</span></div></div>
      <div class="card mini eqcard"><span class="mc-art sm">${itemIcon('armor', y.armorGear)}</span>
        <div><b>${esc(sh.armors[y.armorGear].name)}</b><span class="have">${sh.armors[y.armorGear].armor}% درع</span></div></div>
    </div>
    <h3>مخزونك <span class="pill">بيع أي قطعة مش لابسها بسعرك</span></h3>`;
    const rows = [];
    for (const [i, n] of Object.entries(inv.weapons)) {
      if (!n) continue;
      const d = sh.weapons[i], eq = y.weapon === Number(i);
      rows.push(`<div class="invrow ${RARITY[rarityOf('weapon', i)].c}">
        <span class="mc-art sm">${itemIcon('weapon', i)}</span>
        <div class="inv-main"><b>${esc(d.name)}</b>
          <span class="have">${d.atk} ضرر · كريت ${d.crit}% · ×${n}</span>
          ${rarityChip('weapon', i)}</div>
        <div class="invacts">${eq ? '<span class="pill">لابسه</span>' : `<button class="cyan" data-equip="weapon:${i}" type="button">جهّز</button>`}
        ${n > (eq ? 1 : 0) ? `<span class="sellbox"><input type="number" min="1" placeholder="السعر" data-price="weapon:${i}"><button data-sell="weapon:${i}" type="button">بيع</button></span>` : ''}</div>
      </div>`);
    }
    for (const [i, n] of Object.entries(inv.armors)) {
      if (!n) continue;
      const d = sh.armors[i], eq = y.armorGear === Number(i);
      rows.push(`<div class="invrow ${RARITY[rarityOf('armor', i)].c}">
        <span class="mc-art sm">${itemIcon('armor', i)}</span>
        <div class="inv-main"><b>${esc(d.name)}</b>
          <span class="have">${d.armor}% درع · ×${n}</span>
          ${rarityChip('armor', i)}</div>
        <div class="invacts">${eq ? '<span class="pill">لابسه</span>' : `<button class="cyan" data-equip="armor:${i}" type="button">جهّز</button>`}
        ${n > (eq ? 1 : 0) ? `<span class="sellbox"><input type="number" min="1" placeholder="السعر" data-price="armor:${i}"><button data-sell="armor:${i}" type="button">بيع</button></span>` : ''}</div>
      </div>`);
    }
    h += rows.length ? rows.join('') : empty(I.backpack, 'مخزونك فاضي', 'اشتري سلاح أو افتح صندوق، وهتلاقي اللي مش لابسه هنا للبيع.');
  } else {
    h += `<h3>الصناديق <span class="pill">حظك ممكن يجيب سلاح نادر</span></h3>
    <div class="cgrid">${(S.cases || []).map(c => {
      const odds = c.odds || [];
      const total = odds.reduce((a, o) => a + o.w, 0) || 1;
      return `<div class="casebox">
        <div class="cb-top"><span class="mc-art big">${ART.case(c.id)}</span>
          <div class="cb-id"><b>${esc(c.name)}</b><span class="have">${odds.length} نتيجة محتملة</span></div></div>
        <div class="cb-odds">${odds.slice().sort((a, b) => b.w - a.w).map(o =>
          `<div class="cb-odd"><span>${esc(o.label)}</span><span class="cb-track"><i style="width:${Math.round(o.w / total * 100)}%"></i></span><b>${Math.round(o.w / total * 100)}%</b></div>`).join('')}</div>
        <button class="cyan wide" data-case="${c.id}" type="button" ${y.money < c.price ? 'disabled' : ''}>افتح بـ ${fmt(c.price)} ج</button>
      </div>`;
    }).join('')}</div>
    <p class="hint">الجوايز بتطلع عشوائي حسب النسب فوق — الذهبي أغلى بس فرصه في النادر أعلى.</p>
    <div id="case-result"></div>`;
  }

  el.innerHTML = h;
  el.querySelectorAll('[data-mkt]').forEach(b => b.onclick = () => { mktTab = b.dataset.mkt; renderMarket(); });
  el.querySelectorAll('[data-mfilter]').forEach(b => b.onclick = () => { mktFilter = b.dataset.mfilter; renderMarket(); });
  el.querySelectorAll('[data-msort]').forEach(b => b.onclick = () => { mktSort = b.dataset.msort; renderMarket(); });
  el.querySelectorAll('[data-equip]').forEach(b => b.onclick = async () => {
    const [kind, idx] = b.dataset.equip.split(':');
    try { await api('/api/equip', { kind, idx: Number(idx) }); flash('اتجهّز', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-sell]').forEach(b => b.onclick = async () => {
    const [kind, idx] = b.dataset.sell.split(':');
    const inp = el.querySelector(`[data-price="${kind}:${idx}"]`);
    const price = Number(inp && inp.value);
    if (!price || price < 1) { flash('حط سعر الأول', 'miss'); return; }
    try { await api('/api/market/sell', { kind, idx: Number(idx), price }); flash('اتعرض في السوق', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-mbuy]').forEach(b => b.onclick = async () => {
    try { await api('/api/market/buy', { id: Number(b.dataset.mbuy) }); flash('اتشتري!', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-mcancel]').forEach(b => b.onclick = async () => {
    try { await api('/api/market/cancel', { id: Number(b.dataset.mcancel) }); flash('اتلغى العرض', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-gbuy]').forEach(b => b.onclick = async () => {
    try { await api('/api/market/buy', { id: Number(b.dataset.gbuy) }); flash('اتشترى', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-case]').forEach(b => b.onclick = async () => {
    try { const r = await api('/api/case', { caseId: b.dataset.case }); flash('طلعلك: ' + r.got + '!', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  const priceIn = $('#sell-price');
  if (priceIn) {
    const net = () => {
      const v = Number(priceIn.value) || 0;
      const out = $('#sell-net');
      if (out) out.textContent = v ? `${fmt(Math.round(v * (1 - taxPct / 100)))} ج` : '—';
    };
    priceIn.oninput = net;
    net();
    $('#btn-sell').onclick = async () => {
      const [kind, idx] = ($('#sell-item').value || '').split(':');
      const price = Number(priceIn.value);
      if (!price || price < 1) { flash('حط سعر الأول', 'miss'); return; }
      try { await api('/api/market/sell', { kind, idx: Number(idx), price }); flash('اتعرض في السوق', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
    };
  }
  const gsell = $('#btn-gsell');
  if (gsell) gsell.onclick = async () => {
    try {
      await api('/api/market/sell', { kind: 'good', good: $('#gsell-good').value, qty: Number($('#gsell-qty').value), price: Number($('#gsell-price').value) });
      flash('اتعرض في الخامات', 'good'); refresh();
    } catch (e) { flash(e.message, 'miss'); }
  };
}

/* ---------- overlay panels: notifications / news+events / chat / profile ---------- */
function openPanel(kind, arg) {
  panelKind = kind;
  if (kind === 'profile') { profileName = arg || S.you.name; profileData = null; loadProfile(); }
  if (kind === 'notifs') { api('/api/notifs/read', {}).then(() => refresh()).catch(() => {}); }
  renderPanel();
}
function closePanel() { panelKind = null; renderPanel(); }
async function loadProfile() {
  try { const r = await fetch('/api/profile?name=' + encodeURIComponent(profileName), { headers: { 'x-token': token } }).then(r2 => r2.json()); if (r.ok) { profileData = r.profile; renderPanel(); } } catch (e) {}
}
function renderPanel() {
  const ov = $('#panel');
  if (!panelKind) { ov.classList.add('hidden'); return; }
  const y = S.you;
  let h = '';
  if (panelKind === 'notifs') {
    h = `<h3>${I.bell} التنبيهات</h3>` + ((S.notifs || []).length ? (S.notifs || []).map(n => `
      <div class="notifline ${n.read ? '' : 'unread'}"><span>${esc(n.text)}</span><small>${ago(n.ts)}</small></div>`).join('')
      : '<p class="hint">مفيش تنبيهات لسه — لما حد يعيّنك وزير أو يشتري منك أو تتعلن حرب على دولتك هتلاقيه هنا</p>');
  } else if (panelKind === 'news') {
    h = `<div class="rtoggle mistoggle">
      <button data-newstab="news" class="${newsTab === 'news' ? 'on' : ''}" type="button">${I.news} الأخبار</button>
      <button data-newstab="events" class="${newsTab === 'events' ? 'on' : ''}" type="button">${I.hourglass} الأحداث</button></div>`;
    if (newsTab === 'news') {
      h += (S.log || []).length ? (S.log || []).map(l => `<div class="notifline"><span>${esc(l.msg)}</span><small>${ago(l.ts)}</small></div>`).join('') : '<p class="hint">العالم هادي… لسه</p>';
    } else {
      const evs = [];
      for (const w of S.wars) {
        const mins = Math.max(0, Math.round((w.endsAt - Date.now()) / 60000));
        evs.push({ icon: I.sword, text: `حرب ${esc(nm(w.from))} × ${esc(nm(w.to))} على ${esc(rn(w.regionId))} — جولة ${Math.min(w.round, 3)}/3`, when: mins > 60 ? Math.floor(mins / 60) + ' س و' + (mins % 60) + ' د' : mins + ' د', urgent: mins < 60 });
        if (w.peaceOffer) evs.push({ icon: I.dove, text: `عرض سلام معروض في حرب ${esc(rn(w.regionId))} — مستني رد الطرف التاني`, when: 'دلوقتي', urgent: true });
      }
      for (const c of Object.values(S.countries)) {
        if (c.election && c.election.endsAt) {
          const mins = Math.max(0, Math.round((c.election.endsAt - Date.now()) / 60000));
          evs.push({ icon: I.ballot, text: `انتخابات رئاسة في ${esc(c.name || '')} — التصويت شغال`, when: mins > 60 ? Math.floor(mins / 60) + ' س' : mins + ' د', urgent: mins < 30 });
        }
      }
      h += evs.length ? evs.map(e => `<div class="notifline ${e.urgent ? 'unread' : ''}"><span>${sic(e.icon)} ${e.text}</span><small>${e.when}</small></div>`).join('') : '<p class="hint">مفيش أحداث شغالة دلوقتي</p>';
    }
  } else if (panelKind === 'chat') {
    const msgs = (S.chat && S.chat[chatChan]) || [];
    const myC = S.countries[y.country] || {};
    const inUnit = myC.unit && myC.unit.members && myC.unit.members.includes(y.name);
    h = `<div class="rtoggle mistoggle">
      <button data-chan="global" class="${chatChan === 'global' ? 'on' : ''}" type="button">${I.globe} عالمي</button>
      <button data-chan="country" class="${chatChan === 'country' ? 'on' : ''}" type="button">${I.home} دولتي</button>
      <button data-chan="unit" class="${chatChan === 'unit' ? 'on' : ''}" type="button" ${inUnit ? '' : 'disabled'}>${I.medal} الوحدة</button></div>
      <div class="chatbox"><div class="chatlist">${msgs.length ? msgs.slice().reverse().map(m => `
        <div class="chatline ${m.name === y.name ? 'me' : ''}">${av(m.name)}<button class="chatname" data-prof="${esc(m.name)}" type="button">${esc(m.name)}</button><small>${m.lvl}</small><span>${esc(m.text)}</span></div>`).join('')
        : '<p class="hint">ابدأ الكلام — الشات ده حي بين اللاعبين</p>'}</div></div>
      <div class="chatsend"><input id="chat-in" maxlength="200" placeholder="اكتب رسالتك…" type="text"><button id="chat-go" class="cyan" type="button">ابعت</button></div>`;
  } else if (panelKind === 'profile') {
    if (!profileData) h = '<p class="hint">بيجيب البروفايل…</p>';
    else {
      const pr = profileData, rk = (S.ranks || [])[pr.rank] || {};
      const cn = MAP.defs[pr.country] ? MAP.defs[pr.country].name : pr.country;
      h = `<div class="profhero">
        <span class="avatar big">${esc(pr.name[0] || '?')}</span>
        <b>${esc(pr.name)} ${pr.admin ? '★' : ''}</b>
        <small>${rk.icon || ''} ${esc(rk.name || '')} · لفل ${pr.level} · ${esc(cn)}${pr.president ? ' · ' + I.crown + ' الرئيس' : ''}${pr.office ? ' · ' + esc(pr.office) : ''}</small>
        ${pr.party ? `<span class="pill">${I.flag} ${esc(pr.party)}</span>` : ''}
      </div>
      <div class="grid2">
        <div class="card mini"><b dir="ltr">${fmt(pr.totalDamage)}</b><small>${I.sword} إجمالي الضرر</small></div>
        <div class="card mini"><b dir="ltr">${fmt(pr.stats.hits)}</b><small>${I.target} ضربات مصيبة</small></div>
        <div class="card mini"><b dir="ltr">${fmt(pr.stats.work)}</b><small>${I.hammer} مرة شغل</small></div>
        <div class="card mini"><b dir="ltr">${fmt(pr.stats.goods)}</b><small>${I.factory} خامات منتجة</small></div>
        <div class="card mini"><b>${pr.factories}</b><small>مصانع</small></div>
        <div class="card mini"><b>${pr.companies}</b><small>شركات</small></div>
      </div>`;
    }
  }
  ov.innerHTML = `<div class="panelcard"><div class="panelhead"><button id="panel-x" class="ghost" type="button">✕</button></div>${h}</div>`;
  ov.classList.remove('hidden');
  $('#panel-x').onclick = closePanel;
  ov.onclick = e => { if (e.target === ov) closePanel(); };
  ov.querySelectorAll('[data-newstab]').forEach(b => b.onclick = () => { newsTab = b.dataset.newstab; renderPanel(); });
  ov.querySelectorAll('[data-chan]').forEach(b => b.onclick = () => { chatChan = b.dataset.chan; renderPanel(); });
  ov.querySelectorAll('[data-prof]').forEach(b => b.onclick = () => openPanel('profile', b.dataset.prof));
  const go = $('#chat-go');
  if (go) {
    const send = async () => {
      const inp = $('#chat-in'); const text = inp.value.trim();
      if (!text) return;
      try { await api('/api/chat', { channel: chatChan, text }); inp.value = ''; refresh(); } catch (e) { flash(e.message, 'miss'); }
    };
    go.onclick = send;
    $('#chat-in').onkeydown = e => { if (e.key === 'Enter') send(); };
  }
}

function lawsCard(pub, isOwn) {
  const laws = pub.laws || [];
  const open = laws.find(l => l.status === 'open');
  const hist = laws.filter(l => l.status !== 'open').slice(0, 5);
  const types = S.lawTypes || {};
  let h = `<div class="card"><div class="cardhead"><h4>القوانين</h4><span class="pill">تصويت 24 ساعة</span></div>`;
  if (open) {
    const mins = Math.max(0, Math.round((open.closesAt - Date.now()) / 60000));
    const total = open.yes + open.no;
    const yp = total ? Math.round(open.yes / total * 100) : 0;
    const myv = open.voters ? open.voters[S.you.name] : null;
    h += `<div class="lawopen">
      <div class="cardhead"><b>${esc(open.name)}</b><span class="pill">${mins >= 60 ? Math.floor(mins / 60) + ' س ' + (mins % 60) + ' د' : mins + ' د'} باقي</span></div>
      <p class="hint">${esc(open.desc)} — قدّمه ${esc(open.by)}</p>
      <div class="votebar"><div class="yes" style="width:${yp}%"></div></div>
      <div class="kv"><span>موافق ${open.yes}</span><b>رافض ${open.no}</b></div>
      ${isOwn ? `<div class="row"><button class="cyan" data-law-vote="${open.id}:yes" type="button">${myv === 'yes' ? '✓ موافق' : 'موافق'}</button>
        <button class="ghost" data-law-vote="${open.id}:no" type="button">${myv === 'no' ? '✓ رافض' : 'رافض'}</button></div>` : ''}
    </div>`;
  } else if (isOwn) {
    h += `<p class="hint">مفيش قانون مفتوح. قدّم قانون — كل مواطن يصوّت، وبيعدّي بعد 24 ساعة لو الموافقين أكتر من الرافضين وعلى الأقل ثلث المواطنين صوّتوا.</p>
      <div class="lawgrid">${Object.entries(types).map(([k, t]) => `<button class="lawchip" data-law-propose="${k}" type="button"><b>${esc(t.name)}</b><span>${esc(t.tag)}</span></button>`).join('')}</div>`;
  }
  if (hist.length) h += `<h4 style="margin-top:10px">آخر القوانين</h4>` + hist.map(l => `<div class="regionrow"><span>${esc(l.name)} <span class="lvl">${esc(l.by)}</span></span><span class="pill ${l.status}">${l.status === 'passed' ? 'عدّى ✓' : 'سقط ✕'} ${l.yes}/${l.no}</span></div>`).join('');
  return h + '</div>';
}

function renderGov() {
  const el = $('#tab-gov'), y = S.you;
  let h = `<div class="govswitch">
    <button class="${govMode === 'country' ? 'on' : ''}" data-gmode="country" type="button">${I.home} صفحة الدولة</button>
    <button class="${govMode === 'list' ? 'on' : ''}" data-gmode="list" type="button">${I.globe} كل الدول</button>
  </div>`;
  if (govMode === 'list') h += renderCountryList();
  else h += renderCountryPage(govCid || y.country);
  el.innerHTML = h;
  el.querySelectorAll('[data-gmode]').forEach(b => b.onclick = () => { govMode = b.dataset.gmode; renderGov(); });
  el.querySelectorAll('[data-gtab]').forEach(b => b.onclick = () => { govTab = b.dataset.gtab; renderGov(); });
  el.querySelectorAll('[data-open-country]').forEach(b => b.onclick = () => { govMode = 'country'; govCid = b.dataset.openCountry; govTab = 'home'; renderGov(); });
  const gs = $('#gov-search');
  if (gs) gs.oninput = () => { govSearch = gs.value; renderGov(); const n = $('#gov-search'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); };
  el.querySelectorAll('[data-gsort]').forEach(b => b.onclick = () => { govSort = b.dataset.gsort; renderGov(); });
  bindGovActions(el);
}

function renderCountryList() {
  const y = S.you;
  let rows = (S.world || []).map(w => {
    const pub = S.countries[w.id];
    const al = (S.alliances || []).find(a => a.members.includes(w.id));
    return { id: w.id, name: cname(w.id), president: w.president, citizens: w.citizens, alliance: al ? al.name : null, rel: relationTo(w.id), treasury: pub ? pub.treasury : 0 };
  });
  if (govSearch.trim()) rows = rows.filter(r => r.name.includes(govSearch.trim()) || (r.president || '').includes(govSearch.trim()));
  if (govSort === 'pop') rows.sort((a, b) => b.citizens - a.citizens);
  else if (govSort === 'name') rows.sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  else if (govSort === 'treasury') rows.sort((a, b) => b.treasury - a.treasury);
  let h = `<div class="card">
    <input type="text" id="gov-search" placeholder="ابحث عن دولة أو رئيس..." value="${esc(govSearch)}">
    <div class="chips">
      <button class="${govSort === 'pop' ? 'on' : ''}" data-gsort="pop" type="button">السكان</button>
      <button class="${govSort === 'treasury' ? 'on' : ''}" data-gsort="treasury" type="button">الخزينة</button>
      <button class="${govSort === 'name' ? 'on' : ''}" data-gsort="name" type="button">أبجدي</button>
    </div>`;
  for (const r of rows) {
    h += `<div class="crow" data-open-country="${esc(r.id)}">
      <span class="cflagdot ${r.rel ? r.rel[1] : 'me'}"></span>
      <div class="crow-main"><b>${flag(r.id)}${esc(r.name)}</b>${r.id === y.country ? ' <span class="pill">دولتك</span>' : ''}<span class="crow-sub">${esc(r.president || 'بدون رئيس')}</span></div>
      <span class="crow-n">${I.people} ${r.citizens}</span>
      ${r.alliance ? `<span class="pill albadge">${esc(r.alliance)}</span>` : ''}
      ${r.rel ? `<span class="relchip ${r.rel[1]}">${r.rel[0]}</span>` : ''}
    </div>`;
  }
  return h + '</div>';
}

function renderCountryPage(cid) {
  const y = S.you, pub = S.countries[cid];
  const isOwn = cid === y.country;
  if (!pub) return `<div class="card"><h4>${esc(cname(cid))}</h4>
    <div class="kv"><span>الرئيس</span><b>— منصب شاغر —</b></div>
    <div class="kv"><span>المواطنين</span><b>محدش هنا لسه</b></div>
    <p class="hint">الدولة دي لسه مفيهاش نشاط. أول مواطن يختارها يفتح خزينتها وحكومتها.</p></div>`;
  const myPub = S.countries[y.country] || {};
  const isPrez = isOwn && pub.president === y.name;
  const can = (...offs) => isOwn && (isPrez || offs.some(o => pub.offices && pub.offices[o] && pub.offices[o].name === y.name));
  const al = (S.alliances || []).find(a => a.members.includes(cid));
  const rel = relationTo(cid);
  const st = pub.stats || {};
  const filled = 1 + Object.keys(pub.offices || {}).length;
  let h = `<div class="card chead">
    <div class="chead-top">
      <div class="cflagbig">${ISO[govCid || S.you.country] ? flag(govCid || S.you.country) : esc(pub.name.slice(0, 2))}</div>
      <div class="chead-name"><h4>${esc(pub.name)}</h4><span class="hint">${rel ? `<span class="relchip ${rel[1]}">${rel[0]}</span>` : 'دولتك'}${pub.swornEnemy ? ` — عدو لدود: ${esc(cname(pub.swornEnemy))}` : ''}</span></div>
      <span class="pill">المناصب ${filled}/6</span>
    </div>
    <div class="cfacts">
      <div><span>${I.coin} الدخل اليومي</span><b>${fmt(pub.dailyIncome)} ج</b></div>
      <div><span>${I.scale} الحكومة</span><b>جمهورية</b></div>
      <div><span>${I.handshake} التحالف</span><b>${al ? esc(al.name) : '—'}</b></div>
    </div>
    <div class="ctabs">${GOV_TABS.map(([t, ic, lbl]) => `<button class="${govTab === t ? 'on' : ''}" data-gtab="${t}" type="button">${ic}${lbl}</button>`).join('')}</div>
  </div>`;

  if (govTab === 'home') {
    const hd = (st.hist || []);
    const card = (label, icon, val, rk, pts, color) => `<div class="statcard" style="--sc:${color}">
      <span class="sc-label">${icon} ${label}</span>
      <div class="sc-mid"><b>${val}</b>${spark(pts, color)}</div>
      ${rankChip(rk)}
    </div>`;
    h += `<div class="statgrid">
      ${card('الضرر الأسبوعي', I.fire, fmt(st.weeklyDmg || 0), st.rankWeek, hd.map(x => x.dmg), '#ff7a90')}
      ${card('الأسبوعي/مواطن', I.fire, fmt(st.weeklyDmgCit || 0), st.rankWeek, hd.map(x => x.dmg), '#ffb300')}
      ${card('إجمالي الضرر', I.sword, fmt(st.totalDmg || 0), st.rankDmg, hd.map(x => x.dmg), '#b9a3ff')}
      ${card('السكان', I.people, st.pop || 0, st.rankPop, hd.map(x => x.pop), '#00e5ff')}
    </div>
    <div class="statcard wide" style="--sc:#4dff88">
      <span class="sc-label">${I.hammer} التنمية</span>
      <div class="sc-mid"><b>${fmt(st.dev || 0)}</b>${spark(hd.map(x => x.dev), '#4dff88')}${rankChip(st.rankDev)}</div>
      <div class="devchips">${pub.regions.map(r => `<span class="pill">${esc(r.name)} <b>${fmt((pub.dev && pub.dev[r.id]) || 0)}</b></span>`).join('')}</div>
      <span class="hint">كل 100 ج تنمية = نقطة تطوير للدولة في الترتيب.</span>
    </div>`;
    if (pub.clogs && pub.clogs.length) h += `<div class="card ministrip"><h4>${I.megaphone} آخر قرارات الدولة</h4>` +
      pub.clogs.slice(0, 5).map(l => `<div class="clogline">${esc(l.msg)}</div>`).join('') + `</div>`;
    h += `<div class="card"><h4>الأقاليم (${pub.regions.filter(r => r.owner === cid).length}/${pub.regions.length})</h4>` +
      pub.regions.map(r => `<div class="regionrow"><span>${esc(r.name)}${r.owner !== cid ? ` <span class="pill">محتل: ${esc(cname(r.owner))}</span>` : ''}${pub.resist && pub.resist[r.id] > 0 ? ` <span class="pill res">مقاومة ${Math.floor(pub.resist[r.id])}%</span>` : ''}</span><span class="hint">${r.income} ج/س</span></div>`).join('') + `</div>`;
  }

  if (govTab === 'eco') {
    h += `<div class="card"><h4>الخزينة والضرايب</h4>
      <div class="kv"><span>الخزينة</span><b>${fmt(pub.treasury)} ج</b></div>
      <div class="kv"><span>ضريبة الدخل</span><b>${pub.taxRate}%</b></div>
      <div class="kv"><span>الدخل اليومي</span><b>${fmt(pub.dailyIncome)} ج</b></div>`;
    if (can('economy')) h += `<div class="hint">غيّر الضريبة (بتتطبق على شغل المواطنين فورًا):</div>
      <div class="chips">${[0, 5, 10, 15, 20, 25, 30].map(r2 => `<button data-tax="${r2}" class="${pub.taxRate === r2 ? 'on' : ''}" type="button">${r2}%</button>`).join('')}</div>`;
    h += `</div><div class="card"><h4>ميزانية التنمية</h4><p class="hint">كل 100 ج تنمية = نقطة تطوير للدولة في الترتيب.</p>`;
    for (const r of pub.regions) {
      h += `<div class="regionrow"><span>${esc(r.name)} <span class="pill">تنمية ${fmt((pub.dev && pub.dev[r.id]) || 0)}</span></span>
        ${can('economy') && r.owner === cid ? `<span class="chips-inline"><button class="cyan" data-devfund="${esc(r.id)}:50" type="button">+50 ج</button><button class="cyan" data-devfund="${esc(r.id)}:250" type="button">+250 ج</button></span>` : ''}</div>`;
    }
    h += `</div><div class="card"><h4>حيطان الدفاع</h4>`;
    for (const r of pub.regions) {
      const wall = (pub.defenseBonus && pub.defenseBonus[r.id]) || 0;
      h += `<div class="regionrow"><span>${esc(r.name)} <span class="pill">حائط ${fmt(wall)}</span></span>
        ${can('defense', 'interior') && r.owner === cid ? `<span class="chips-inline"><button class="cyan" data-deffund="${esc(r.id)}:100" type="button">+100 ج</button><button class="cyan" data-deffund="${esc(r.id)}:500" type="button">+500 ج</button></span>` : ''}</div>`;
    }
    h += `<p class="hint">الحائط بيتحول لأرض للمدافع في أول جولة لو اتهاجم الإقليم. التكلفة بتتخصم من الخزينة قدامك قبل ما تدوس.</p></div>`;
  }

  if (govTab === 'pop') {
    h += `<div class="card"><h4>المواطنين (${pub.citizens.length})</h4>`;
    const partyOf = n => { const pt = (pub.congress.seats || []).find(pt => pt.members.includes(n)); return pt ? pt.name : null; };
    for (const n of pub.citizens) {
      const off = Object.entries(pub.offices || {}).find(([, o]) => o.name === n);
      const pt = partyOf(n);
      h += `<div class="regionrow"><span>${av(n)}${pub.president === n ? I.crown : ''}${esc(n)}
        ${off ? `<span class="pill">${OFFICES_C.find(o => o[0] === off[0])[2]}</span>` : ''}
        ${pt ? `<span class="pill albadge">${esc(pt)}</span>` : ''}</span></div>`;
    }
    h += `</div>`;
  }

  if (govTab === 'mil') {
    h += `<div class="card"><h4>${I.medal} ${esc(pub.unit.name)}</h4>
      <div class="kv"><span>الأعضاء</span><b>${pub.unit.members.length ? pub.unit.members.map(m => esc(m)).join('، ') : 'فاضية'}</b></div>
      <div class="kv"><span>التركيز الحالي</span><b>${pub.unit.focusWar ? 'معركة #' + pub.unit.focusWar : '—'}</b></div>`;
    if (can('staff')) {
      const warOpts = S.wars.filter(w => w.from === cid || w.to === cid).map(w => `<option value="${w.id}">#${w.id} ${esc(w.regionName || '')}</option>`).join('');
      const czOpts = pub.citizens.filter(n => !pub.unit.members.includes(n)).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
      h += `<div class="row"><input type="text" id="unit-name" placeholder="اسم الوحدة"><button class="cyan" id="btn-unit-name" type="button">سمّي</button></div>`;
      if (warOpts) h += `<div class="row"><select id="unit-focus">${warOpts}</select><button class="cyan" id="btn-unit-focus" type="button">وجّه الوحدة</button></div>`;
      if (czOpts) h += `<div class="row"><select id="unit-inv">${czOpts}</select><button class="cyan" id="btn-unit-inv" type="button">ضمّ</button></div>`;
      if (pub.unit.members.length) h += `<div class="chips">${pub.unit.members.map(m => `<button data-unit-kick="${esc(m)}" type="button">اطرد ${esc(m)}</button>`).join('')}</div>`;
    }
    h += `</div><div class="card"><h4>حروب الدولة</h4>`;
    const cw = S.wars.filter(w => w.from === cid || w.to === cid);
    h += cw.length ? cw.map(w => `<div class="regionrow"><span>${esc(cname(w.from))} × ${esc(cname(w.to))} — ${esc(w.regionName || '')}</span><button class="cyan" data-open-war="${w.id}" type="button">افتح المعركة</button></div>`).join('') : '<p class="hint">لا حروب حاليًا.</p>';
    h += `</div>`;
  }

  if (govTab === 'gov') {
    h += `<div class="card"><h4>الحكومة</h4>
      <div class="ministers">
        <div class="mincard ${pub.president ? '' : 'empty'}"><span class="mi-icon">${I.star}</span><span class="mi-title">الرئيس</span>
          ${pub.president ? `<div class="favatar sm">${esc(pub.president[0].toUpperCase())}</div><b>${esc(pub.president)}</b>` : '<div class="favatar sm empty-slot"></div><b class="hint">شاغر</b>'}
        </div>
        ${OFFICES_C.map(([k, ic, title]) => {
          const o = (pub.offices || {})[k];
          return `<div class="mincard ${o ? '' : 'empty'}"><span class="mi-icon">${ic}</span><span class="mi-title">${title}</span>
            ${o ? `<div class="favatar sm">${esc(o.name[0].toUpperCase())}<span class="flvl">${o.level}</span></div><b>${esc(o.name)}</b>
              ${isPrez ? `<button class="mini danger" data-dismiss="${k}" type="button">إقالة</button>` : ''}` : '<div class="favatar sm empty-slot"></div><b class="hint">شاغر</b>'}
          </div>`;
        }).join('')}
      </div>`;
    if (isPrez) {
      const czOpts = pub.citizens.filter(n => n !== pub.president && !Object.values(pub.offices || {}).some(o => o.name === n)).map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('');
      if (czOpts) h += `<div class="row"><select id="appoint-office">${OFFICES_C.filter(([k]) => !(pub.offices || {})[k]).map(([k, , t]) => `<option value="${k}">${t}</option>`).join('')}</select>
        <select id="appoint-name">${czOpts}</select><button class="cyan" id="btn-appoint" type="button">عيّن</button></div>`;
    }
    h += `<div class="hint" style="margin-top:6px">${OFFICES_C.map(([k, ic, t, pw]) => `${ic} <b>${t}</b>: ${pw}`).join('<br>')}</div></div>`;

    const cg = pub.congress || { seats: [], majority: 0, total: 20 };
    h += `<div class="card"><h4>الكونجرس — الأغلبية ${cg.majority} / ${cg.total} مقعد</h4>
      <div class="majbar">${cg.seats.map(s => `<div style="width:${s.seats / cg.total * 100}%;background:${s.color}" title="${esc(s.name)}"></div>`).join('')}</div>`;
    for (const s of cg.seats) {
      h += `<div class="regionrow"><span><span class="pdot" style="background:${s.color}"></span> ${esc(s.name)}
        <span class="pav">${s.members.slice(0, 5).map(m => `<span class="favatar xs">${esc(m[0].toUpperCase())}</span>`).join('')}</span></span>
        <b>${s.seats} (${Math.round(s.seats / cg.total * 100)}%)</b></div>`;
    }
    const myParty = cg.seats.find(s => s.members.includes(y.name));
    if (isOwn) {
      h += myParty ? `<p class="hint">حزبك: «${esc(myParty.name)}»</p>` :
        `<div class="row"><input type="text" id="party-name" placeholder="اسم حزب جديد (500 ج)"><button class="cyan" id="btn-party-found" type="button">أسّس</button></div>`;
      const others = cg.seats.filter(s => !s.members.includes(y.name));
      if (others.length) h += `<div class="chips">${others.map(s => `<button data-party-join="${s.id}" type="button">انضم لـ«${esc(s.name)}»</button>`).join('')}</div>`;
    }
    h += `</div>`;

    const ele = pub.election;
    h += `<div class="card"><h4>الرئاسة</h4>
      <div class="kv"><span>الرئيس الحالي</span><b>${esc(pub.president || '— منصب شاغر —')}</b></div>`;
    if (ele && ele.closesAt) {
      const mins = Math.max(0, Math.round((ele.closesAt - Date.now()) / 60000));
      h += `<div class="kv"><span>انتخابات مفتوحة</span><b>تقفل خلال ${mins >= 60 ? Math.floor(mins / 60) + ' س ' + mins % 60 + ' د' : mins + ' دقيقة'}</b></div>`;
      for (const c of ele.candidates) {
        const votes = Object.values(ele.votes || {}).filter(v => v === c).length;
        h += `<div class="regionrow"><span>${esc(c)} <span class="pill">${votes} صوت</span></span>
          ${isOwn ? `<button class="cyan" data-vote="${esc(c)}" type="button">انتخب</button>` : ''}</div>`;
      }
      if (isOwn && !ele.candidates.includes(y.name)) h += `<button class="bigbtn" id="btn-run" type="button">رشّح نفسك</button>`;
    } else if (isOwn && pub.president !== y.name) {
      h += `<p class="hint">لو رشّحت نفسك ومفيش حد ضدك، تبقى رئيس فورًا.</p>
        <button class="bigbtn" id="btn-run" type="button">رشّح نفسك للرئاسة</button>`;
    }
    h += `</div>`;
    h += lawsCard(pub, isOwn);
  }

  if (govTab === 'dip') {
    const invites = (S.alliances || []).filter(a => a.pending.includes(cid));
    h += `<div class="card"><h4>التحالفات</h4>`;
    if (al) {
      h += `<div class="kv"><span>التحالف</span><b>«${esc(al.name)}»</b></div>
        <div class="kv"><span>الأعضاء</span><b>${al.members.map(m => esc(cname(m)) + (m === al.leader ? ' ' + I.crown + '' : '')).join('، ')}</b></div>`;
      if (al.pending.length) h += `<div class="kv"><span>دعوات مرسلة</span><b>${al.pending.map(m => esc(cname(m))).join('، ')}</b></div>`;
      if (can('foreign')) {
        const opts = (S.world || []).filter(w => w.id !== cid && !al.members.includes(w.id) && !al.pending.includes(w.id) && !(S.alliances || []).some(a => a.members.includes(w.id)))
          .map(w => `<option value="${esc(w.id)}">${esc(cname(w.id))}</option>`).join('');
        if (opts) h += `<div class="row"><select id="al-inv">${opts}</select><button class="cyan" id="btn-al-invite" type="button">ادعُ</button></div>`;
        h += `<button class="bigbtn" id="btn-al-leave" type="button" style="margin-top:8px">اخرج من التحالف</button>`;
      }
    } else {
      if (invites.length && can('foreign')) {
        for (const a of invites) h += `<div class="regionrow"><span>دعوة من «${esc(a.name)}»</span>
          <button class="cyan" data-al-accept="${a.id}" type="button">اقبل</button>
          <button data-al-decline="${a.id}" type="button">ارفض</button></div>`;
      }
      if (can('foreign')) h += `<div class="row"><input type="text" id="al-name" placeholder="اسم التحالف"><button class="cyan" id="btn-al-create" type="button">أسّس تحالف</button></div>`;
      else h += `<p class="hint">الدولة مش في تحالف.</p>`;
    }
    h += `</div><div class="card"><h4>العدو اللدود</h4>
      <div class="kv"><span>الحالي</span><b>${pub.swornEnemy ? esc(cname(pub.swornEnemy)) : '—'}</b></div>`;
    if (can('foreign')) {
      const opts = (S.world || []).filter(w => w.id !== cid).map(w => `<option value="${esc(w.id)}">${esc(cname(w.id))}</option>`).join('');
      h += `<div class="row"><select id="enemy-sel">${opts}</select><button class="danger" id="btn-enemy" type="button">أعلن عدوًا لدودًا</button></div>
        ${pub.swornEnemy ? '<button id="btn-enemy-clear" type="button">اسحب الإعلان</button>' : ''}`;
    }
    h += `</div><div class="card"><h4>السلام</h4>`;
    const cw = S.wars.filter(w => w.from === cid || w.to === cid);
    h += cw.length && can('foreign') ? cw.map(w => `<div class="regionrow"><span>حرب ${esc(w.regionName || '')}</span><button class="cyan" data-peace="${w.id}" type="button">اعرض / اقبل السلام</button></div>`).join('')
      : '<p class="hint">' + (cw.length ? 'حروب جارية — قرارات السلام للرئيس أو وزير الخارجية.' : 'لا حروب حاليًا.') + '</p>';
    h += `</div>`;
  }

  if (isOwn) h += `<div class="card"><h4>منطقة المالك</h4>
    <p class="hint">لو انت صاحب اللعبة وحسابك مش واخد الإدارة: اكتب كود المالك هنا.</p>
    <div class="row"><input type="text" id="claim-secret" placeholder="كود المالك"><button class="cyan" id="btn-claim" type="button">استلم الملكية</button></div>
  </div>`;
  return h;
}

function bindGovActions(el) {
  const y = S.you;
  const run = $('#btn-run');
  if (run) run.onclick = async () => { try { await api('/api/run'); flash('تم', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const claim = $('#btn-claim');
  if (claim) claim.onclick = async () => { try { await api('/api/claim', { secret: $('#claim-secret').value }); flash('انت المالك دلوقتي ★', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => {
    try { await api('/api/vote', { candidate: b.dataset.vote }); flash('صوتك اتحسب', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-tax]').forEach(b => b.onclick = async () => {
    try { await api('/api/country/tax', { rate: Number(b.dataset.tax) }); flash('الضريبة اتغيرت لـ ' + b.dataset.tax + '%', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-devfund]').forEach(b => b.onclick = async () => {
    const [regionId, amount] = b.dataset.devfund.split(':');
    try { await api('/api/country/devfund', { regionId, amount: Number(amount) }); flash(`اتخصص ${amount} ج للتنمية`, 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-deffund]').forEach(b => b.onclick = async () => {
    const [regionId, amount] = b.dataset.deffund.split(':');
    try { await api('/api/defense', { regionId, amount: Number(amount) }); flash(`الحائط اتموّل بـ ${amount} ج`, 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-dismiss]').forEach(b => b.onclick = async () => {
    try { await api('/api/country/dismiss', { office: b.dataset.dismiss }); flash('اتقال', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  const ap = $('#btn-appoint');
  if (ap) ap.onclick = async () => {
    try { await api('/api/country/appoint', { office: $('#appoint-office').value, name: $('#appoint-name').value }); flash('اتعيّن', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  };
  const pf = $('#btn-party-found');
  if (pf) pf.onclick = async () => { try { await api('/api/party/found', { name: $('#party-name').value }); flash('الحزب اتأسس', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-party-join]').forEach(b => b.onclick = async () => {
    try { await api('/api/party/join', { partyId: Number(b.dataset.partyJoin) }); flash('انضممت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  const un = $('#btn-unit-name');
  if (un) un.onclick = async () => { try { await api('/api/unit/name', { name: $('#unit-name').value }); flash('اتسمت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const uf = $('#btn-unit-focus');
  if (uf) uf.onclick = async () => { try { await api('/api/unit/focus', { warId: Number($('#unit-focus').value) }); flash('الوحدة اتحجزت على المعركة', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const ui = $('#btn-unit-inv');
  if (ui) ui.onclick = async () => { try { await api('/api/unit/invite', { name: $('#unit-inv').value }); flash('اتضمّ', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-unit-kick]').forEach(b => b.onclick = async () => {
    try { await api('/api/unit/kick', { name: b.dataset.unitKick }); flash('اتطرد', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-law-propose]').forEach(b => b.onclick = async () => {
    try { await api('/api/law/propose', { type: b.dataset.lawPropose }); flash('القانون اتقدّم — التصويت 24 ساعة', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-law-vote]').forEach(b => b.onclick = async () => {
    const [id, vote] = b.dataset.lawVote.split(':');
    try { await api('/api/law/vote', { id: Number(id), vote }); flash('صوتك اتحسب', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-open-war]').forEach(b => b.onclick = () => { battleView = Number(b.dataset.openWar); curTab = 'war'; render(true); });
  const en = $('#btn-enemy');
  if (en) en.onclick = async () => { try { await api('/api/country/enemy', { country: $('#enemy-sel').value }); flash('اتعلن العدو اللدود', 'dmg'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const enc = $('#btn-enemy-clear');
  if (enc) enc.onclick = async () => { try { await api('/api/country/enemy', { country: '' }); flash('اتسحب الإعلان', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-peace]').forEach(b => b.onclick = async () => {
    try { const d = await api('/api/war/peace', { warId: Number(b.dataset.peace) }); flash(d.peace ? 'تم السلام!' : 'عرض السلام اتبعت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  const alCreate = $('#btn-al-create');
  if (alCreate) alCreate.onclick = async () => { try { await api('/api/alliance/create', { name: $('#al-name').value }); flash('التحالف اتأسس', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const alInv = $('#btn-al-invite');
  if (alInv) alInv.onclick = async () => { try { await api('/api/alliance/invite', { country: $('#al-inv').value }); flash('الدعوة اتبعتت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  const alLeave = $('#btn-al-leave');
  if (alLeave) alLeave.onclick = async () => { try { await api('/api/alliance/leave'); flash('خرجت من التحالف', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } };
  el.querySelectorAll('[data-al-accept]').forEach(b => b.onclick = async () => {
    try { await api('/api/alliance/accept', { id: b.dataset.alAccept }); flash('انضممت للتحالف', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
  el.querySelectorAll('[data-al-decline]').forEach(b => b.onclick = async () => {
    try { await api('/api/alliance/decline', { id: b.dataset.alDecline }); flash('رفضت الدعوة', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
}

/* --- admin tab --- */
function renderAdmin() {
  const el = $('#tab-admin'), y = S.you;
  if (!y.admin) { el.innerHTML = ''; return; }
  const countryOpts = Object.entries(MAP.defs).map(([id, d]) => `<option value="${esc(id)}">${esc(d.name)}</option>`).join('');
  const regionOpts = Object.entries(MAP.defs).flatMap(([id, d]) => d.regions.map(r => `<option value="${esc(r.id)}">${esc(d.name)} — ${esc(r.name)}</option>`)).join('');
  el.innerHTML = `<div class="card"><h4>لوحة الإدارة — حسابك بس</h4>
    <div class="kv"><span>سرعة العالم</span><b>×${S.speed}</b></div>
    <div class="row"><input type="number" id="adm-speed" placeholder="0.1 إلى 100" step="0.5" min="0.1" max="100"><button id="adm-speed-go" type="button">غيّر</button></div>
  </div>
  <div class="card"><h4>نسخة احتياطية من العالم</h4>
    <p class="hint">نزّل ملف فيه كل حالة العالم — اعملها كل فترة لو السيرفر اتمسح.</p>
    <button id="adm-export" type="button" style="width:100%">نزّل نسخة من العالم</button>
  </div>
  <div class="card"><h4>كود الغش السريع</h4>
    <div class="row"><input type="text" id="adm-cheat" placeholder="الكود"><button class="cyan" id="adm-cheat-go" type="button">نفّذ</button></div>
    <p class="hint">يديك 100k فلوس + ذخيرة وأكل وبارات مليانة. الكود: raad raad</p>
  </div>
  <div class="card"><h4>امنح لاعب</h4>
    <input type="text" id="adm-give-name" placeholder="اسم اللاعب">
    <input type="number" id="adm-give-money" placeholder="فلوس">
    <div class="row"><button id="adm-give-go" type="button">امنح فلوس</button><button class="cyan" id="adm-give-bars" type="button">املأ باراته</button></div>
  </div>
  <div class="card"><h4>نقل ملكية إقليم</h4>
    <select id="adm-region">${regionOpts}</select>
    <select id="adm-region-to">${countryOpts}</select>
    <button id="adm-region-go" type="button" style="width:100%">انقل الملكية</button>
  </div>
  <div class="card"><h4>الرؤساء</h4>
    <select id="adm-prez-country">${countryOpts}</select>
    <input type="text" id="adm-prez-name" placeholder="اسم اللاعب">
    <div class="row"><button id="adm-prez-go" type="button">عيّن رئيس</button><button class="danger" id="adm-prez-del" type="button">أزل الرئيس</button></div>
  </div>
  <div class="card"><h4>طرد لاعب</h4>
    <div class="row"><input type="text" id="adm-kick-name" placeholder="اسم اللاعب"><button class="danger" id="adm-kick-go" type="button">اطرده</button></div>
  </div>
  <div class="card"><h4>إعلان حرب إداري</h4>
    <select id="adm-war-from">${countryOpts}</select>
    <select id="adm-war-to">${countryOpts}</select>
    <button class="danger" id="adm-war-go" type="button" style="width:100%">أعلن الحرب على عاصمة الهدف</button>
  </div>`;
  const go = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  const val = id => $(id).value;
  go('#adm-export', () => { window.open('/api/admin/export?token=' + encodeURIComponent(token), '_blank'); });
  go('#adm-speed-go', async () => { try { await api('/api/admin/speed', { speed: Number(val('#adm-speed')) }); flash('اتغيّرت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-cheat-go', async () => { try { await api('/api/cheat', { code: val('#adm-cheat') }); flash('اتنفّذ', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-give-go', async () => { try { await api('/api/admin/give', { name: val('#adm-give-name'), money: Number(val('#adm-give-money')) }); flash('اتبعت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-give-bars', async () => { try { await api('/api/admin/give', { name: val('#adm-give-name'), bars: true }); flash('اتملّت', 'good'); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-region-go', async () => { try { await api('/api/admin/region', { regionId: val('#adm-region'), to: val('#adm-region-to') }); flash('اتنقلت', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-prez-go', async () => { try { await api('/api/admin/president', { country: val('#adm-prez-country'), name: val('#adm-prez-name') }); flash('اتعيّن', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-prez-del', async () => { try { await api('/api/admin/president', { country: val('#adm-prez-country'), name: '' }); flash('اتشال', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-kick-go', async () => { try { await api('/api/admin/kick', { name: val('#adm-kick-name') }); flash('اتطرد', 'good'); refresh(); } catch (e) { flash(e.message, 'miss'); } });
  go('#adm-war-go', async () => {
    const to = val('#adm-war-to');
    try { await api('/api/admin/war', { from: val('#adm-war-from'), to, regionId: MAP.defs[to].regions[0].id }); flash('أُعلنت الحرب', 'dmg'); refresh(); } catch (e) { flash(e.message, 'miss'); }
  });
}

/* ---------- polling ---------- */
let refreshing = false;
async function refresh() {
  if (refreshing || $('#game').classList.contains('hidden')) return;
  refreshing = true;
  try { S = await api('/api/state'); stampVersion(S.version); detectFlips(); render(); } catch {}
  refreshing = false;
}
setInterval(refresh, 3000);

/* ---------- version footer + self-healing refresh ---------- */
function stampVersion(sv) {
  let el = document.getElementById('verstamp');
  if (!el) { el = document.createElement('div'); el.id = 'verstamp'; document.body.appendChild(el); }
  el.textContent = 'v' + CLIENT_VERSION + (sv && sv !== CLIENT_VERSION ? ' — في تحديث جديد، بحدّث...' : '');
  if (sv && sv !== CLIENT_VERSION && !sessionStorage.getItem('ver_reload')) {
    sessionStorage.setItem('ver_reload', '1');
    setTimeout(() => location.reload(true), 800);
  }
}

/* ---------- start ---------- */
const qp = new URLSearchParams(location.search);
if (qp.get('token')) { token = qp.get('token'); localStorage.setItem('raad_token', token); }
if (qp.get('tab')) curTab = qp.get('tab');
if (qp.get('battle')) battleView = Number(qp.get('battle'));
if (qp.get('ranks')) ranksOpen = true;
if (qp.get('mk')) mktTab = qp.get('mk');
if (qp.get('gmode')) govMode = qp.get('gmode');
if (qp.get('gcountry')) { govMode = 'country'; govCid = qp.get('gcountry'); }
if (qp.get('gtab')) govTab = qp.get('gtab');
if (qp.get('selc')) selCountry = qp.get('selc');
if (qp.get('mmode')) mapMode = qp.get('mmode');
if (qp.get('scroll')) setTimeout(() => { const s = $('#sheet-scroll'); if (s) s.scrollTop = Number(qp.get('scroll')); }, 1400);
if (qp.get('panel')) setTimeout(() => openPanel(qp.get('panel')), 900);
if (token) boot(); else show('auth');

