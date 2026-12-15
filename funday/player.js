/* FUN DAY - server-synced player bar. Loaded by index.html. */
(() => {
  if (window.__fundayPlayer) return;

  const CSS = `
  .np{position:fixed;top:22px;right:112px;z-index:9;display:flex;align-items:center;gap:12px;
    padding:9px 14px 9px 12px;border-radius:13px;max-width:min(46vw,340px);
    background:rgba(16,9,32,.62);border:1px solid rgba(139,92,255,.42);
    backdrop-filter:blur(9px);box-shadow:0 0 18px rgba(139,92,255,.18) inset,0 0 22px rgba(0,0,0,.35);
    font-family:"IBM Plex Mono",monospace;color:#e8e0ff;transition:opacity .3s ease}
  .np .eq{display:flex;align-items:flex-end;gap:3px;height:22px;width:26px;flex:0 0 auto}
  .np .eq i{display:block;width:4px;border-radius:2px;height:4px;
    background:linear-gradient(180deg,var(--pink),var(--violet));box-shadow:0 0 10px rgba(255,47,208,.85);
    transition:height .12s linear}
  .np.paused .eq i{height:3px !important;opacity:.4}
  .np .txt{min-width:0}
  .np .tt{font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;
    letter-spacing:.02em;color:#fff;text-shadow:0 0 14px rgba(255,47,208,.35)}
  .np .ss{font-size:10px;letter-spacing:.14em;color:#b7a6ff;margin-top:3px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .np .ss b{color:var(--cyan);font-weight:700}
  .np .bright{display:inline-flex;align-items:center;justify-content:center;gap:4px;width:auto;padding:0 8px}
  .np .blvl{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:10px;font-weight:700;color:#ffe9b8;direction:rtl}
  .np .qual{display:inline-flex;align-items:center;justify-content:center;gap:4px;width:auto;padding:0 8px}
  .np .qlvl{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:10px;font-weight:700;color:#9ff3ff;direction:rtl}
  .np button{pointer-events:auto;flex:0 0 auto;width:30px;height:30px;border-radius:9px;border:1px solid rgba(34,230,255,.45);
    background:rgba(34,230,255,.1);color:#9cf3ff;font-size:13px;line-height:1;cursor:pointer;
    display:grid;place-items:center}
  .np button:hover{background:rgba(34,230,255,.22)}
  .np .sound{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:40;
    padding:16px 22px;border-radius:14px;pointer-events:auto;cursor:pointer;
    background:rgba(20,10,40,.9);border:1px solid rgba(255,47,208,.6);
    font-family:"IBM Plex Mono",monospace;font-size:13px;letter-spacing:.08em;color:#fff;
    box-shadow:0 0 40px rgba(255,47,208,.45)}
  body.touch .np{top:10px;right:82px;left:auto;bottom:auto;max-width:52vw;padding:6px 9px;gap:7px;border-radius:10px}
  body.touch .np .ss{display:none}
  body.touch .np .tt{font-size:10.5px}
  body.touch .np .eq{height:14px;width:16px}
  body.touch .np button{width:24px;height:24px;font-size:11px}
  body.touch .beat{display:none}
  @media (max-width:760px){
    .np{top:12px;right:82px;left:auto;bottom:auto;max-width:54vw;padding:6px 9px;gap:7px;border-radius:10px}
    body.touch .beat{display:none}
    .np .tt{font-size:10.5px;max-width:34vw}
    .np .ss{display:none}
    .np .eq{height:14px;width:16px}
    .np .eq i{width:3px}
    .np button{width:24px;height:24px;font-size:11px}
    .np .bright{width:auto;padding:0 6px;gap:3px}
    .np .blvl{font-size:9.5px}
  }
  body.touch .np .ss{display:none}
  /* playlist panel */
  .np .plist{order:-1}
  .yt-wrap{position:fixed;z-index:37;left:10px;top:54px;width:148px;height:84px;
    border-radius:9px;overflow:hidden;display:none;background:#05030a;
    border:1px solid rgba(255,47,208,.45);box-shadow:0 0 10px rgba(255,47,208,.22)}
  .yt-wrap::after{content:'YT';position:absolute;right:4px;top:3px;font:800 6px "IBM Plex Mono",monospace;
    letter-spacing:.1em;color:#ffb6ee;background:rgba(8,4,16,.6);padding:0 3px;border-radius:4px;pointer-events:none}
  body.touch .yt-wrap{top:52px;left:8px;width:140px;height:79px}
  @media (max-width:760px){ .yt-wrap{top:50px;left:6px;width:132px;height:75px} }
  .yt-wrap.on{display:block}
  .yt-wrap iframe{width:100%;height:100%;border:0;display:block}
  .ytadd{display:none;gap:6px;padding:6px 8px;border-top:1px solid rgba(160,120,255,.28);align-items:center}
  .plist-panel.dj .ytadd{display:flex}
  .ytadd input{flex:1;min-width:0;background:rgba(20,8,34,.9);border:1px solid rgba(160,120,255,.45);
    border-radius:8px;color:#fff;font-size:11px;padding:5px 7px;font-family:inherit}
  .ytadd button{background:linear-gradient(180deg,#ff2fd0,#a51d8f);border:0;border-radius:8px;color:#fff;
    font-size:11px;font-weight:700;padding:5px 9px;font-family:inherit}
  .ytadd .msg{font-size:10px;color:#ffb6ee;font-weight:700}
  .plist-panel{position:fixed;z-index:38;top:64px;right:10px;width:min(258px,64vw);
    max-height:min(58vh,300px);display:none;flex-direction:column;overflow:hidden;
    border-radius:12px;border:1px solid rgba(139,92,255,.5);
    background:rgba(14,8,28,.94);backdrop-filter:blur(10px);
    box-shadow:0 10px 34px rgba(0,0,0,.55),0 0 20px rgba(139,92,255,.16) inset;
    font-family:"IBM Plex Sans Arabic",sans-serif;direction:rtl;color:#efe7ff}
  .plist-panel.on{display:flex}
  .plist-panel .ph{display:flex;align-items:center;justify-content:space-between;gap:8px;
    padding:7px 10px;border-bottom:1px solid rgba(139,92,255,.26);flex:0 0 auto}
  .plist-panel .ph b{font-size:11.5px;font-weight:700;letter-spacing:.02em;color:#fff}
  .plist-panel .ph span{font-family:"IBM Plex Mono",monospace;font-size:9px;letter-spacing:.12em;color:#9d8ccf}
  .plist-panel .pl{overflow-y:auto;overscroll-behavior:contain;padding:4px 0 6px;-webkit-overflow-scrolling:touch}
  .plist-panel .row{display:flex;align-items:center;gap:8px;padding:5px 9px;cursor:pointer;
    font-size:11.5px;line-height:1.25;border-bottom:1px solid rgba(255,255,255,.045)}
  .plist-panel .row:last-child{border-bottom:0}
  .plist-panel .row:active{background:rgba(255,47,208,.16)}
  .plist-panel .row .n{flex:0 0 auto;width:16px;text-align:center;font-family:"IBM Plex Mono",monospace;
    font-size:9.5px;color:#8d7cbf}
  .plist-panel .row .nm{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .plist-panel .row .ar{flex:0 0 auto;font-size:9.5px;color:#a294c9;max-width:34%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .plist-panel .row .tag{flex:0 0 auto;font-size:8.5px;letter-spacing:.06em;padding:2px 5px;border-radius:5px;
    font-family:"IBM Plex Mono",monospace;color:#7dffb0;background:rgba(125,255,176,.14);border:1px solid rgba(125,255,176,.4)}
  .plist-panel .row.now{background:linear-gradient(90deg,rgba(255,47,208,.2),rgba(139,92,255,.12))}
  .plist-panel .row.now .nm{color:#fff;font-weight:700;text-shadow:0 0 12px rgba(255,47,208,.5)}
  .plist-panel .row.now .n{color:#ff8fe4}
  .plist-panel .row.soon{opacity:.46}
  .plist-panel .row.soon .tag{color:#c9b8ff;background:rgba(139,92,255,.16);border-color:rgba(139,92,255,.4)}
  .plist-panel .empty{padding:12px 10px;font-size:11px;color:#a294c9;text-align:center}
  .plist-panel .row .lk{flex:0 0 auto;opacity:.55;display:inline-flex}
  .plist-panel .row.locked{cursor:default}
  .plist-panel .row.locked:active{background:rgba(139,92,255,.12)}
  .plist-panel .foot{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:6px 9px;
    border-top:1px solid rgba(139,92,255,.26);font-size:10px;color:#b9a9e6;background:rgba(139,92,255,.08)}
  .plist-panel .foot .lk2{display:inline-flex;flex:0 0 auto;opacity:.8}
  .plist-panel .foot .ft{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .plist-panel .foot.warn{background:rgba(255,47,208,.18);color:#ffd6f5}
  .plist-panel .foot .ub{flex:0 0 auto;padding:3px 7px;border-radius:6px;cursor:pointer;
    border:1px solid rgba(34,230,255,.45);background:rgba(34,230,255,.12);color:#9cf3ff;
    font-family:"IBM Plex Sans Arabic",sans-serif;font-size:10px;font-weight:700}
  .plist-panel .foot.open{background:rgba(125,255,176,.1);color:#c9ffdf}
  .plist-panel .foot.open .ub{border-color:rgba(125,255,176,.45);background:rgba(125,255,176,.12);color:#a8ffcd}
  .plist-panel .code{flex:0 0 auto;display:none;gap:6px;padding:7px 9px;border-top:1px solid rgba(139,92,255,.26)}
  .plist-panel .code.on{display:flex}
  .plist-panel .code input{flex:1 1 auto;min-width:0;padding:5px 7px;border-radius:7px;
    border:1px solid rgba(139,92,255,.5);background:rgba(8,4,18,.9);color:#fff;
    font-family:"IBM Plex Mono",monospace;font-size:11px;direction:ltr;text-align:center;outline:none}
  .plist-panel .code button{flex:0 0 auto;padding:5px 10px;border-radius:7px;cursor:pointer;
    border:1px solid rgba(34,230,255,.45);background:rgba(34,230,255,.14);color:#9cf3ff;
    font-family:"IBM Plex Sans Arabic",sans-serif;font-size:11px;font-weight:700}
  body.touch .plist-panel{top:50px;right:8px;width:min(244px,62vw);max-height:min(54vh,250px)}
  body.touch .plist-panel .row{font-size:11px;padding:5px 8px}
  @media (max-width:760px){
    .plist-panel{top:52px;right:8px;width:min(240px,62vw);max-height:min(54vh,240px)}
  }
  `;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const bar = document.createElement('div');
  bar.className = 'np paused';
  bar.innerHTML = `
    <div class="eq"><i></i><i></i><i></i><i></i></div>
    <div class="txt">
      <div class="tt">FUN DAY · الموسيقى</div>
      <div class="ss">LIVE SYNC · <b>OFFLINE</b></div>
    </div>
    <button type="button" class="plist" title="playlist" aria-label="playlist"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9cf3ff" stroke-width="2" stroke-linecap="round"><path d="M4 7h11M4 12h11M4 17h7"/><circle cx="18.5" cy="16.5" r="2.6"/><path d="M21.1 16.5V9.4l-4.2 1.1"/></svg></button>
    <button type="button" class="mute" title="mute">&#128266;</button>
    <button type="button" class="qual" title="quality"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#9ff3ff" stroke-width="2" stroke-linecap="round"><path d="M4 16V9M9 16V5M14 16v-5M19 16V7"/></svg><span class="qlvl">عالي</span></button>
    <button type="button" class="bright" title="brightness"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ffe9b8" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/></svg><span class="blvl">عادي</span></button>`;
  document.body.appendChild(bar);

  const eq = [...bar.querySelectorAll('.eq i')];
  const titleEl = bar.querySelector('.tt');
  const subEl = bar.querySelector('.ss');
  const muteBtn = bar.querySelector('.mute');
  const brightBtn = bar.querySelector('.bright');
  const blvl = bar.querySelector('.blvl');
  const qualBtn = bar.querySelector('.qual');
  const qlvl = bar.querySelector('.qlvl');
  function paintQual() {
    const k = (window.__getQuality && window.__getQuality()) || 'high';
    if (qlvl) qlvl.textContent = k === 'high' ? 'عالي' : 'متوسط';
  }
  if (qualBtn) qualBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cur = (window.__getQuality && window.__getQuality()) || 'high';
    const next = cur === 'high' ? 'medium' : 'high';
    localStorage.setItem('fundayQuality', next);
    if (window.__setQuality) window.__setQuality(next);
    paintQual();
  });
  paintQual();
  setInterval(paintQual, 2500);
  const BKEYS = ['calm', 'normal', 'bright'];
  const BNAMES = { calm: 'هادي', normal: 'عادي', bright: 'منوّر' };
  function paintBright() {
    const k = (window.__getBright && window.__getBright()) || localStorage.getItem('fundayBright') || 'normal';
    if (blvl) blvl.textContent = BNAMES[k] || 'عادي';
    bar.dataset.bright = k;
  }
  if (brightBtn) brightBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const cur = (window.__getBright && window.__getBright()) || 'normal';
    const next = BKEYS[(BKEYS.indexOf(cur) + 1) % BKEYS.length];
    localStorage.setItem('fundayBright', next);
    if (window.__setBright) window.__setBright(next);
    paintBright();
  });
  paintBright();
  setInterval(paintBright, 2000);

  const audio = new Audio();
  // iOS is happier playing a media element that is actually in the document
  try { audio.style.display = 'none'; audio.setAttribute('playsinline', ''); document.body.appendChild(audio); } catch (_) {}
  audio.preload = 'auto';
  audio.volume = 0.85;
  audio.crossOrigin = 'anonymous';
  audio.muted = localStorage.getItem('fundayMuted') === '1';
  window.__fundayPlayer = { audio, state: null, wantPlay: () => wantPlay, gate: () => !!soundBtn };

  // YouTube tracks are switched off for tonight: the code stays, the iframe never gets built
  const YT_ENABLED = false;

  /* ---------------- YouTube tracks ----------------
     A DJ-added YouTube track plays in its own iframe. It never touches the audio
     element or the sync maths for local tracks: while a YouTube track is current
     the element is stopped, and switching back reloads the local file as usual. */
  const ytWrap = document.createElement('div');
  ytWrap.className = 'yt-wrap';
  try { document.body.appendChild(ytWrap); } catch (_) {}
  let ytFrame = null, ytId = null, ytPausedSent = null;

  /* ---------------- cinema mode ----------------
     One <video> element sitting over the scene. No post-processing, no texture
     uploads: a phone pays for the decode only. The DJ starts, pauses and seeks;
     every client follows the same room clock, and the music element stands down
     while the film runs. */
  const cineStyle = document.createElement('style');
  cineStyle.textContent = [
    '.cine{position:fixed;left:50%;top:46%;transform:translate(-50%,-50%);width:min(86vw,calc(84vh * 16 / 9));',
    'aspect-ratio:16/9;z-index:36;display:none;border-radius:10px;overflow:hidden;background:#000;',
    'box-shadow:0 18px 60px rgba(0,0,0,.62),0 0 0 1px rgba(190,170,255,.28)}',
    '.cine.on{display:block}',
    '.cine.cine-off{display:block;left:-40px;top:auto;bottom:-40px;width:6px;height:6px;opacity:.02;transform:none;pointer-events:none;z-index:-1}',
    '.cine video{width:100%;height:100%;object-fit:contain;background:#000;display:block}',
    '.cine-tag{position:absolute;left:8px;top:6px;font:800 7px "IBM Plex Mono",monospace;letter-spacing:.18em;',
    'color:#e2d8ff;background:rgba(10,6,24,.62);padding:3px 6px;border-radius:4px;pointer-events:none}',
    'body.touch .cine{width:min(92vw,calc(88vh * 16 / 9));top:47%}',
    '.plist-panel .cineadd{display:none}',
    '.plist-panel.djmode .cineadd{display:block;border-top:1px solid rgba(160,140,220,.22);padding:6px 8px 8px}',
    '.cineadd .crow,.cineadd .crow2{display:flex;gap:4px}',
    '.cineadd .crow2{margin-top:4px}',
    '.cineadd .crow2 button{flex:1}',
    '.cineadd input{flex:1;min-width:0;background:rgba(12,8,26,.9);border:1px solid rgba(150,130,210,.35);',
    'border-radius:6px;color:#e8e0ff;font:600 9px "IBM Plex Mono",monospace;padding:5px 6px}',
    '.cineadd button{background:rgba(140,110,255,.28);border:1px solid rgba(170,140,255,.45);color:#efe9ff;',
    'border-radius:6px;font:700 9px "IBM Plex Mono",monospace;padding:5px 7px;cursor:pointer}',
    '.cineadd .msg{display:block;font:700 8px "IBM Plex Mono",monospace;color:#ffd9a8;margin-top:3px;min-height:9px}'
  ].join('');
  try { document.head.appendChild(cineStyle); } catch (_) {}
  const cineEl = document.createElement('div');
  cineEl.className = 'cine';
  cineEl.innerHTML = '<video class="cine-v" playsinline preload="metadata"></video><div class="cine-tag">CINEMA</div>';
  try { document.body.appendChild(cineEl); } catch (_) {}
  const cineV = cineEl.querySelector('video');
  cineV.addEventListener('error', () => { if (typeof filmFailed === 'function') filmFailed(); });
  let cineOn = false, cineUrl = '', hallMode = 'party', cineStallSince = 0, cineLastNudge = 0, cineStallNudges = 0;
  window.__cinema = {
    on: () => cineOn, url: () => cineUrl, t: () => (cineV.currentTime || 0),
    paused: () => cineV.paused, ready: () => cineV.readyState, el: () => cineEl
  };

  function ytCmd(func, args) {
    try { ytFrame && ytFrame.contentWindow && ytFrame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*'); } catch (_) {}
  }
  function ytShow(vid) {
    if (!YT_ENABLED) return;
    const origin = encodeURIComponent(location.origin);
    ytWrap.innerHTML = '';
    ytFrame = document.createElement('iframe');
    ytFrame.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
    ytFrame.setAttribute('allowfullscreen', '');
    ytFrame.setAttribute('title', 'YouTube track');
    // vq=tiny asks for 144p; the player is asked again through the API once it is ready
    ytFrame.src = 'https://www.youtube.com/embed/' + vid + '?enablejsapi=1&playsinline=1&rel=0&modestbranding=1&iv_load_policy=3&disablekb=1&vq=tiny&origin=' + origin;
    ytWrap.appendChild(ytFrame);
    ytWrap.classList.add('on');
    ytId = vid;
    ytPausedSent = null;
    window.__ytQuality = null;
    setTimeout(ytForceQuality, 1500);
    setTimeout(ytForceQuality, 4000);
  }
  let ytLastQualityAsk = 0;
  function ytForceQuality() {
    if (!ytFrame) return;
    ytLastQualityAsk = Date.now();
    try {
      ytCmd('setPlaybackQualityRange', ['tiny', 'tiny']);
      ytCmd('setPlaybackQuality', ['tiny']);
    } catch (_) {}
    // if it refuses tiny, ask for small (240p) once, and record what it says
    setTimeout(() => {
      const q = window.__ytQuality;
      if (q && q !== 'tiny' && q !== 'small') {
        try { ytCmd('setPlaybackQuality', ['small']); } catch (_) {}
      }
    }, 1600);
  }
  // read back what YouTube actually chose
  addEventListener('message', (e) => {
    const org = String(e.origin || '');
    if (!/^https?:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(org)) return;
    let d = e.data;
    try { if (typeof d === 'string') d = JSON.parse(d); } catch (_) { return; }
    if (!d || d.event !== 'infoDelivery' || !d.info) return;
    if (d.info.playbackQuality) {
      window.__ytQuality = d.info.playbackQuality;
      window.__ytQualityAt = Date.now();
    }
    if (d.info.playerState === 1 && Date.now() - ytLastQualityAsk > 3000) ytForceQuality();
  });
  function ytHide() {
    ytWrap.classList.remove('on');
    ytWrap.innerHTML = '';
    ytFrame = null; ytId = null; ytPausedSent = null;
  }
  function ytApply(vid, posMs, paused) {
    if (!YT_ENABLED) { if (ytId) ytHide(); return; }
    if (ytId !== vid) ytShow(vid);
    // let the player boot before commanding it
    const go = () => {
      if (ytPausedSent !== paused) {
        ytCmd(paused ? 'pauseVideo' : 'playVideo');
        ytPausedSent = paused;
      }
      if (!paused && posMs > 2000) ytCmd('seekTo', [posMs / 1000, true]);
    };
    setTimeout(go, 900);
    setTimeout(go, 2200);
  }
  window.__yt = { id: () => ytId, visible: () => ytWrap.classList.contains('on'), frame: () => !!ytFrame, quality: () => window.__ytQuality || null, forceQuality: ytForceQuality };

  let offset = 0;            // serverNow - clientNow
  let cur = null;            // current state snapshot
  let curTrackId = null;
  let wantPlay = false;      // user gesture already happened
  let soundBtn = null;

  const now = () => Date.now() + offset;

  function targetMs(s) {
    if (!s) return 0;
    if (s.paused) return s.positionMs;
    return s.positionMs + Math.max(0, now() - s.serverNow);
  }

  function fmt(ms) {
    if (!isFinite(ms) || ms < 0) ms = 0;
    const s = Math.floor(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  let gateDismissed = false;      // once it is dismissed it never covers the film again this session
  let unmuteBtn = null;           // the small corner button that stands in for it
  function askSound() {
    if (soundBtn || gateDismissed) return;
    // a YouTube track has no audio element to unlock: never show the gate over it
    if (cur && cur.current && cur.current.yt) return;
    // the entry card covers the phone only when it is actually painted: a fixed element has no
    // offsetParent, so ask the computed style instead
    const entryEl = document.getElementById('entry');
    const entryShown = entryEl && !entryEl.classList.contains('gone') && getComputedStyle(entryEl).display !== 'none';
    if (entryShown) return;
    soundBtn = document.createElement('div');
    soundBtn.className = 'soundGate';
    ensureGateStyle();
    soundBtn.innerHTML = '<span class="sgIcon">🔊</span><span class="sgBig">اضغط للصوت</span>';
    soundBtn.addEventListener('click', (e) => { e.stopPropagation(); unlockSound(); });
    document.body.appendChild(soundBtn);
  }
  function hideSound() {
    if (soundBtn) { soundBtn.remove(); soundBtn = null; }
  }
  // a small corner button, never over the picture, for a phone that refuses sound
  function showUnmute() {
    if (unmuteBtn) return;
    unmuteBtn = document.createElement('button');
    unmuteBtn.type = 'button';
    unmuteBtn.textContent = '🔇';
    unmuteBtn.title = 'تشغيل الصوت';
    unmuteBtn.style.cssText = 'position:fixed;left:12px;bottom:14px;z-index:20;width:40px;height:40px;border-radius:50%;' +
      'border:1px solid rgba(255,180,240,.55);background:rgba(10,4,22,.88);color:#fff;font-size:17px;cursor:pointer;' +
      'pointer-events:auto;box-shadow:0 6px 20px rgba(0,0,0,.5)';
    unmuteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (cineOn) { try { cineV.muted = false; } catch (_) {} cineV.play().catch(() => {}); }
      try { audio.muted = false; audio.play().catch(() => {}); } catch (_) {}
      setTimeout(() => {
        const ok = cineOn ? (!cineV.muted && !cineV.paused) : (!audio.muted && !audio.paused);
        if (ok && unmuteBtn) { unmuteBtn.remove(); unmuteBtn = null; }
      }, 900);
    });
    document.body.appendChild(unmuteBtn);
  }
  // The card is dismissed by the tap that answers it, whatever the phone then allows: it must
  // never sit over the film. If sound is still refused, the corner button carries the job.
  function unlockSound() {
    gateDismissed = true;
    hideSound();
    wantPlay = true;
    try { initGraph(); } catch (_) {}
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    if (cineOn) {
      try { cineV.muted = false; } catch (_) {}
      cineV.play().catch(() => { try { cineV.muted = true; } catch (_) {} cineV.play().catch(() => {}); showUnmute(); });
      setTimeout(() => { if (cineOn && cineV.muted) showUnmute(); }, 900);
      return;
    }
    try { audio.muted = false; audio.play().catch(() => showUnmute()); } catch (_) {}
  }
  // any gesture anywhere retries playback: iOS only allows play() inside a gesture,
  // and the first gesture often happens before the track has loaded.
  let lastTry = 0;
  function tryPlay() {
    if (soundBtn) { unlockSound(); return; }
    const now = Date.now();
    if (now - lastTry < 400) return;
    lastTry = now;
    wantPlay = true;
    initGraph();
    if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
    if (cineOn) { try { cineV.muted = false; cineV.play().then(hideSound).catch(() => {}); } catch (_) {} return; }
    if (!cur || cur.paused) { hideSound(); return; }
    audio.play().then(hideSound).catch(() => { askSound(); });
  }

  function render() {
    const s = cur;
    if (!s) return;
    if (!s.current) {
      titleEl.textContent = 'لا يوجد موسيقى بعد';
      subEl.innerHTML = 'WAITING FOR THE DJ';
      bar.classList.add('paused');
      return;
    }
    titleEl.textContent = s.current.title + (s.current.artist ? ' — ' + s.current.artist : '');
    const pos = targetMs(s);
    const dur = s.current.duration ? fmt(s.current.duration * 1000) : '--:--';
    subEl.innerHTML = (s.paused ? 'PAUSED' : 'LIVE') + ' · <b>' + fmt(pos) + '</b> / ' + dur;
    bar.classList.toggle('paused', s.paused);
    const playing = !s.paused && (s.current.yt ? true : !audio.paused);
    eq.forEach((el, i) => {
      el.style.height = playing ? (5 + Math.random() * 17).toFixed(0) + 'px' : '4px';
    });
  }

  // YouTube is off for tonight. If the room's current track is a YouTube link, every
  // client falls back to the local playlist on a clock derived from the same published
  // doc: same elapsed time, same walk through the local durations, no publishing.
  function ytFallback(s) {
    if (!s || !s.current || !s.current.yt) return s;
    const locals = (s.playlist || []).filter(x => !x.yt && x.url && x.duration > 0);
    if (!locals.length) return s;
    const total = locals.reduce((n, x) => n + x.duration * 1000, 0);
    if (!(total > 0)) return s;
    let at = Math.max(0, Number(s.positionMs) || 0) % total;
    let i = 0;
    while (i < locals.length - 1 && at >= locals[i].duration * 1000) { at -= locals[i].duration * 1000; i++; }
    return Object.assign({}, s, { current: locals[i], positionMs: at, serverNow: now(), ytFallback: true });
  }

  let wasPaused = true, partyFired = false;
  function apply(s, fromEvent) {
    s = ytFallback(s);
    cur = s;
    // the moment the room goes from paused to playing, everyone fires the same burst
    if (s && s.current && !s.paused && !partyFired) {
      partyFired = true;
      try { if (window.__fireworks) window.__fireworks(); } catch (_) {}
    }
    if (s.hall) {
      hallMode = s.hall;
      if (window.__hall && window.__hall.setMode) window.__hall.setMode(s.hall);
    }
    // the film only exists inside the hall: a stale cinema doc must never hold the
    // music hostage in party mode (that is how a room goes silent)
    applyCinema(hallMode === 'cinema' ? s.cinema : null);
    if (cineOn) {
      // the film owns the sound: the music element stands down, its clock keeps running
      if (!audio.paused) { try { audio.pause(); } catch (_) {} }
      render();
      return;
    }
    wasPaused = !s || !s.current ? true : !!s.paused;
    window.__fundayPlayer.state = s;
    const t = s.current;
    if (!t) {
      audio.pause();
      audio.removeAttribute('src');
      if (ytId) ytHide();
      curTrackId = null;
      render();
      return;
    }
    if (t.yt) {
      // the iframe is the source for this track: keep the local element out of it
      if (curTrackId !== t.id) {
        try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (_) {}
        curTrackId = t.id;
      }
      ytApply(t.yt, targetMs(s), !!s.paused);
      hideSound();
      render();
      return;
    }
    if (ytId) ytHide();
    if (t.id !== curTrackId) {
      curTrackId = t.id;
      audio.playbackRate = 1;
      audio.preload = 'auto';
      audio.src = t.url;
      audio.load();
      const want = targetMs(s);
      const seekAndPlay = () => {
        try { audio.currentTime = Math.max(0, want / 1000); lastSeekAt = performance.now(); } catch (_) {}
        if (!s.paused && wantPlay) audio.play().then(hideSound).catch(askSound);
      };
      // wait until the browser says it can play through before starting:
      // never start a phone from a half-buffered file
      if (audio.readyState >= 3) seekAndPlay();
      else {
        audio.addEventListener('canplaythrough', seekAndPlay, { once: true });
        audio.addEventListener('loadeddata', () => { if (audio.readyState >= 3) seekAndPlay(); }, { once: true });
      }
      render();
      return;
    }

    const want = targetMs(s) / 1000;
    if (s.paused) {
      if (!audio.paused) audio.pause();
      if (Math.abs(audio.currentTime - want) > 1.5) { hardSeek(want); }
    } else {
      if (audio.paused && wantPlay) {
        if (audio.readyState >= 3) audio.play().then(hideSound).catch(askSound);
        else audio.addEventListener('canplaythrough', () => { if (wantPlay && !cur.paused) audio.play().then(hideSound).catch(askSound); }, { once: true });
      }
      if (audio.paused && !wantPlay) askSound();
      // the DJ's own player is the source of truth: correcting it against its own
      // published clock just makes it seek against itself, which sounds like stutter
      if (window.FundayRelay && FundayRelay.isDj && FundayRelay.isDj()) {
        if (audio.playbackRate !== 1) audio.playbackRate = 1;
      } else {
        correctDrift(want);
      }
    }
    render();
  }


  // the crowd's vote decides what plays next; fall back to the playlist order
  function voteWinner() {
    try {
      const v = window.FundayRelay && FundayRelay.getVotes && FundayRelay.getVotes();
      const pl = (cur && cur.playlist) || [];
      if (!v || !v.items || !v.items.length) return null;
      const ranked = v.items.slice().sort((a, b) => (b.votes || []).length - (a.votes || []).length);
      const top = ranked[0];
      if (!top || !top.votes || !top.votes.length) return null;
      return pl.some(t => t.id === top.id) ? top.id : null;
    } catch (_) { return null; }
  }
  window.__voteWinner = voteWinner;

  audio.addEventListener('ended', () => {
    if (!cur || !cur.current) return;
    // auto-advance is the DJ's job only: otherwise every listener publishes a different "next"
    if (window.FundayRelay && FundayRelay.isDj && !FundayRelay.isDj()) return;
    if (window.__fundayMode === 'relay' && window.FundayRelay) {
      const w = voteWinner();
      if (w) FundayRelay.adminCommand({ action: 'play', id: w }, '');
      else FundayRelay.adminCommand({ action: 'next' }, '');
      return;
    }
    fetch('/api/ended', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cur.current.id, positionMs: Math.round(audio.currentTime * 1000) })
    }).catch(() => {});
  });

  muteBtn.addEventListener('click', () => {
    if (audio.paused) { wantPlay = true; initGraph(); if (actx && actx.state === 'suspended') actx.resume().catch(() => {}); audio.play().then(hideSound).catch(() => {}); return; }
    audio.muted = !audio.muted;
    localStorage.setItem('fundayMuted', audio.muted ? '1' : '0');
    muteBtn.innerHTML = audio.muted ? '&#128263;' : '&#128266;';
  });

  const unlock = () => {
    if (window.__fundayFullscreen) { try { window.__fundayFullscreen(); } catch (_) {} }
    tryPlay();
  };
  // never removed: a blocked autoplay must be recoverable on any later tap
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  const enterBtn = document.getElementById('enterBtn');
  if (enterBtn) enterBtn.addEventListener('click', unlock);


  /* ---- drift correction that does not fight the buffer ----
     hard-seek only when the gap is big, nudge the rate for small gaps,
     and stay out of the way while the track is buffering or just seeked. */
  const HARD_SEEK = 1.6;        // seconds of drift before we jump
  const SOFT_DRIFT = 0.35;      // above this we bend the rate instead
  let lastSeekAt = 0;
  let lastCorrection = 0;
  window.__audioDiag = { seeks: 0, rateNudges: 0, skippedBuffering: 0 };

  function hardSeek(sec) {
    try {
      audio.currentTime = Math.max(0, sec);
      lastSeekAt = performance.now();
      window.__audioDiag.seeks++;
    } catch (_) {}
  }

  function correctDrift(want) {
    const t = performance.now();
    if (t - lastCorrection < 1200) return;
    lastCorrection = t;
    if (t - lastSeekAt < 3500) return;
    if (audio.seeking || audio.readyState < 3 || audio.networkState === 2) { window.__audioDiag.skippedBuffering++; return; }
    const drift = audio.currentTime - want;
    if (Math.abs(drift) > HARD_SEEK) { hardSeek(want); audio.playbackRate = 1; return; }
    if (Math.abs(drift) > SOFT_DRIFT) {
      audio.playbackRate = drift > 0 ? 0.97 : 1.03;
      window.__audioDiag.rateNudges++;
    } else if (audio.playbackRate !== 1) {
      audio.playbackRate = 1;
    }
  }


  /* ---------------- spatial audio + ambience ---------------- */
  const STAGE = { x: 0, z: -16.5 };
  let actx = null, srcNode = null, musicGain = null, musicFilter = null, wetGain = null, conv = null;
  let ambGain = null, ambFilter = null, cheerGain = null, peopleGain = null, peopleAnalyser = null;
  let graphReady = false;
  window.__audioSpatial = { ready: false, distance: 0, gain: 1, cutoff: 18000, wet: 0.1, ambience: 0 };

  function makeImpulse(seconds, decay) {
    const rate = actx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = actx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function noiseBuffer(seconds) {
    const rate = actx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = actx.createBuffer(1, len, rate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  let elementMode = false;

  function ensureGateStyle() {
    if (document.getElementById('soundGateStyle')) return;
    const st = document.createElement('style');
    st.id = 'soundGateStyle';
    st.textContent = `
    .soundGate{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:24;
      display:flex;align-items:center;gap:9px;cursor:pointer;pointer-events:auto;
      padding:9px 18px;border-radius:999px;background:rgba(10,4,22,.9);
      border:2px solid rgba(255,47,208,.85);box-shadow:0 0 26px rgba(255,47,208,.5);
      font-family:"IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;color:#fff;text-align:center;
      animation:sgPulse 1.6s ease-in-out infinite}
    .soundGate .sgIcon{font-size:18px;line-height:1}
    .soundGate .sgBig{font-size:15px;font-weight:800;white-space:nowrap}
    @keyframes sgPulse{0%,100%{box-shadow:0 0 18px rgba(255,47,208,.38)}50%{box-shadow:0 0 34px rgba(255,47,208,.72)}}
    @media (max-width:760px){ .soundGate{bottom:84px;padding:8px 14px} .soundGate .sgBig{font-size:14px} }
    `;
    document.head.appendChild(st);
  }

  function initGraph() {
    if (graphReady) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // phones: the music element stays plain (a MediaElementSource can silence iOS),
    // but the people/crowd layer is still built so the mix works away from the stage.
    const coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    // lowest preset: play the element on its own, no graph attached at all
    const storedQ = localStorage.getItem('fundayQuality');
    const lowest = storedQ === 'low' || (!storedQ && (coarse || Math.min(window.innerWidth, window.innerHeight) < 720));
    if (lowest) {
      elementMode = true;
      graphReady = true;
      audio.volume = 1;
      audio.muted = localStorage.getItem('fundayMuted') === '1';
      window.__audioSpatial = { ready: true, mode: 'element-only', distance: 0, gain: 1, people: 0 };
      return;
    }
    try {
      actx = new AC();
      if (coarse) {
        elementMode = true;
        audio.volume = 1;
        audio.muted = localStorage.getItem('fundayMuted') === '1';
      } else {
        srcNode = actx.createMediaElementSource(audio);
        musicFilter = actx.createBiquadFilter();
        musicFilter.type = 'lowpass';
        musicFilter.frequency.value = 18000;
        musicFilter.Q.value = 0.4;
        musicGain = actx.createGain();
        musicGain.gain.value = 0.9;

        conv = actx.createConvolver();
        conv.buffer = makeImpulse(1.9, 2.6);
        wetGain = actx.createGain();
        wetGain.gain.value = 0.12;

        srcNode.connect(musicFilter);
        musicFilter.connect(musicGain);
        musicGain.connect(actx.destination);
        musicFilter.connect(conv);
        conv.connect(wetGain);
        wetGain.connect(actx.destination);
      }

      // ---- ambience: crowd murmur + occasional cheers
      const murmur = actx.createBufferSource();
      murmur.buffer = noiseBuffer(4);
      murmur.loop = true;
      ambFilter = actx.createBiquadFilter();
      ambFilter.type = 'bandpass';
      ambFilter.frequency.value = 480;
      ambFilter.Q.value = 0.8;
      ambGain = actx.createGain();
      ambGain.gain.value = 0.0;
      murmur.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(actx.destination);
      murmur.start();

      // slow swell on the murmur so it breathes
      const lfo = actx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = actx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain);
      lfoGain.connect(ambGain.gain);
      lfo.start();

      cheerGain = actx.createGain();
      cheerGain.gain.value = 0;
      const cheerSrc = actx.createBufferSource();
      cheerSrc.buffer = noiseBuffer(3);
      cheerSrc.loop = true;
      const cheerFilter = actx.createBiquadFilter();
      cheerFilter.type = 'bandpass';
      cheerFilter.frequency.value = 1100;
      cheerFilter.Q.value = 1.1;
      cheerSrc.connect(cheerFilter);
      cheerFilter.connect(cheerGain);
      cheerGain.connect(actx.destination);
      cheerSrc.start();

      // people bus: everything another player makes goes through this one gain,
      // which runs the inverse of the music curve
      peopleGain = actx.createGain();
      peopleGain.gain.value = 0.3;
      peopleAnalyser = actx.createAnalyser();
      peopleAnalyser.fftSize = 2048;
      peopleGain.connect(peopleAnalyser);
      peopleAnalyser.connect(actx.destination);

      graphReady = true;
      window.__audioSpatial.ready = true;
      scheduleCheer();
      updateSpatial(true);
    } catch (_) {
      // no graph: at least keep the music element audible
      if (coarse) { elementMode = true; graphReady = true; audio.volume = 1; }
    }
  }

  function scheduleCheer() {
    const wait = 7000 + Math.random() * 12000;
    setTimeout(() => {
      if (!graphReady || !actx) return;
      const now = actx.currentTime;
      const peak = 0.05 + Math.random() * 0.07;
      cheerGain.gain.cancelScheduledValues(now);
      cheerGain.gain.setValueAtTime(0.0001, now);
      cheerGain.gain.exponentialRampToValueAtTime(peak, now + 0.5);
      cheerGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2 + Math.random() * 1.4);
      scheduleCheer();
    }, wait);
  }

  function stageDistance() {
    const pl = window.__plaza && window.__plaza.player;
    if (!pl) return 22;
    const dx = pl.position.x - STAGE.x;
    const dz = pl.position.z - STAGE.z;
    return Math.sqrt(dx * dx + dz * dz);
  }

  function updateSpatial(force) {
    if (!graphReady) return;
    const d = stageDistance();
    // music: full at the stage, floor of 0.26 so it is never silent
    const gain = Math.max(0.26, Math.min(1, 1.06 - d * 0.017));
    const cutoff = Math.max(900, Math.min(18000, 18000 * Math.exp(-d / 20)));
    const wet = Math.min(0.42, 0.1 + d * 0.006);
    // people: the inverse curve - quiet by the stage, full out on the floor
    const people = Math.max(0.3, Math.min(1, 0.3 + d * 0.018));
    const amb = Math.min(0.12, 0.04 + d * 0.002);
    if (elementMode) audio.volume = Math.min(1, gain * 1.05);
    if (!actx) {
      window.__audioSpatial = { ready: true, mode: elementMode ? 'element' : 'none', distance: +d.toFixed(1), gain: +gain.toFixed(3), music: +gain.toFixed(3), people: +people.toFixed(3) };
      return;
    }
    const now = actx.currentTime;
    const k = force ? 0.02 : 0.35;
    if (!elementMode && musicGain) {
      musicGain.gain.setTargetAtTime(gain, now, k);
      musicFilter.frequency.setTargetAtTime(cutoff, now, k);
      wetGain.gain.setTargetAtTime(wet, now, k);
    }
    const kp = force ? 0.05 : 0.12;
    if (ambGain) ambGain.gain.setTargetAtTime(amb * people, now, kp);
    if (peopleGain) peopleGain.gain.setTargetAtTime(people, now, kp);
    const pl = window.__plaza && window.__plaza.player;
    window.__audioSpatial = { ready: true, mode: elementMode ? 'element' : 'graph', distance: +d.toFixed(1), gain: +gain.toFixed(3), music: +gain.toFixed(3), people: +people.toFixed(3), cutoff: Math.round(cutoff), wet: +wet.toFixed(3), ambience: +(amb * people).toFixed(4),
      actxState: actx.state, musicNode: musicGain ? +musicGain.gain.value.toFixed(3) : null, peopleNode: peopleGain ? +peopleGain.gain.value.toFixed(3) : null,
      x: pl ? +pl.position.x.toFixed(1) : null, z: pl ? +pl.position.z.toFixed(1) : null };
  }

  // a short two-tone blip for anything another player does; it rides the people bus,
  // so it is full level away from the stage and quiet next to the speakers
  function playPeopleSound(kind) {
    if (!actx || !peopleGain) return 0;
    try {
      const t = actx.currentTime;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'triangle';
      const f0 = kind === 'heart' ? 640 : kind === 'wave' ? 470 : 540;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.45, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.45, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g);
      g.connect(peopleGain);
      o.start(t);
      o.stop(t + 0.26);
      window.__lastPeopleSound = { at: Date.now(), kind: kind || 'blip', bus: +peopleGain.gain.value.toFixed(3) };
      return peopleGain.gain.value;
    } catch (_) { return 0; }
  }
  window.__peopleSound = playPeopleSound;
  // measured level on the people bus, so a blip can be compared at two spots
  window.__peoplePeak = function (ms) {
    if (!peopleAnalyser) return Promise.resolve(-1);
    const buf = new Float32Array(peopleAnalyser.fftSize);
    let peak = 0;
    const t0 = performance.now();
    return new Promise(res => {
      const iv = setInterval(() => {
        peopleAnalyser.getFloatTimeDomainData(buf);
        for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > peak) peak = v; }
        if (performance.now() - t0 > (ms || 600)) { clearInterval(iv); res(+peak.toFixed(4)); }
      }, 30);
    });
  };

  // ---------------------------------------------------------------- playlist panel
  const plBtn = bar.querySelector('.plist');
  const panel = document.createElement('div');
  panel.className = 'plist-panel';
  panel.innerHTML = '<div class="ph"><b>قائمة الأغاني</b><span>PLAYLIST</span></div><div class="pl"></div>' +
    '<div class="foot" id="plFoot"><span class="lk2"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#c9b8ff" stroke-width="2.2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9"/></svg></span><span class="ft">الدي جي بس يغيّر الأغاني</span><span class="ub">اكتب الكود</span></div>' +
    '<div class="code" id="plCodeRow"><input id="plCode" type="password" placeholder="كود الدي جي" autocomplete="off"><button type="button" id="plGo">فتح</button></div>';
  panel.insertAdjacentHTML('beforeend', '<div class="cineadd" id="cineAdd">' +
    '<div class="crow2"><button type="button" id="hallParty">حفلة</button><button type="button" id="hallCinema">سينما</button></div>' +
    '<div class="crow"><input id="cineUrl" type="url" placeholder="لينك الفيلم mp4"><button type="button" id="cineSet">شغّل</button></div>' +
    '<div class="crow"><select id="cineQ" style="flex:1;background:#120e1c;color:#ffd9a0;border:1px solid #3a2a55;border-radius:8px;padding:6px">' +
      '<option value="orig">فيلمنا: الأصلي</option><option value="360">فيلمنا: 360p</option>' +
      '<option value="480">فيلمنا: 480p</option></select></div>' +
    '<span class="msg" id="cineQMsg" style="font-size:9px;opacity:.7">يوتيوب: كل واحد يختار الجودة من إعدادات الفيديو</span>' +
    '<div class="crow2"><button type="button" id="cinePlay">▶</button><button type="button" id="cinePause">❚❚</button><button type="button" id="cineB10">-10</button><button type="button" id="cineF10">+10</button><button type="button" id="cineOff">قفل</button></div>' +
    '<span class="msg" id="cineMsg"></span></div>');
  panel.insertAdjacentHTML('beforeend', '<div class="ytadd" id="ytAdd"><input id="ytUrl" type="url" inputmode="url" placeholder="الصق لينك يوتيوب"><button type="button" id="ytGo">زود الأغنية</button><span class="msg" id="ytMsg"></span></div>');
  document.body.appendChild(panel);
  const plBody = panel.querySelector('.pl');
  const plFoot = panel.querySelector('#plFoot');
  const plCodeRow = panel.querySelector('#plCodeRow');
  const plCode = panel.querySelector('#plCode');
  const plGo = panel.querySelector('#plGo');
  const plFt = panel.querySelector('#plFoot .ft');
  const plUb = panel.querySelector('#plFoot .ub');
  const plLk2 = panel.querySelector('#plFoot .lk2');
  const LOCK_SVG = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#c9b8ff" stroke-width="2.2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9"/></svg>';
  const OPEN_SVG = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#a8ffcd" stroke-width="2.2" stroke-linecap="round"><rect x="4.5" y="10.5" width="15" height="10" rx="2.2"/><path d="M8 10.5V7.6a4 4 0 0 1 7.6-1.6"/></svg>';
  const DJ_HASH = '09c39198187139aee24a82979ddef10d8edbe02a5ed1ed233e303379c45a1ea4';
  let djOpen = false;

  async function sha256(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (_) { return ''; }
  }
  function paintLock() {
    if (!plFoot) return;
    plFoot.classList.toggle('open', djOpen);
    panel.classList.toggle('dj', djOpen && YT_ENABLED);
    panel.classList.toggle('djmode', djOpen);
    plFoot.classList.remove('warn');
    plLk2.innerHTML = djOpen ? OPEN_SVG : LOCK_SVG;
    plFt.textContent = djOpen ? 'الدي جي مفتوح · اضغط أي أغنية' : 'الدي جي بس يغيّر الأغاني';
    plUb.textContent = djOpen ? 'قفل' : 'اكتب الكود';
    if (djOpen) plCodeRow.classList.remove('on');
    plBody.dataset.sig = '';
  }
  (async function restoreDj() {
    let saved = '';
    try { saved = localStorage.getItem('fundayDj') || ''; } catch (_) {}
    if (saved && (await sha256(saved)) === DJ_HASH) { djOpen = true; }
    paintLock();
    paintPanel();
  })();
  function unlockDj() {
    const v = (plCode.value || '').trim();
    if (!v) return;
    sha256(v).then(h => {
      if (h === DJ_HASH) {
        djOpen = true;
        try { localStorage.setItem('fundayDj', v); } catch (_) {}
        plCode.value = '';
        paintLock();
        paintPanel();
      } else {
        plFoot.classList.add('warn');
        plFt.textContent = 'كود غلط · جرّب تاني';
        plCode.value = '';
        setTimeout(() => { if (!djOpen) { plFoot.classList.remove('warn'); plFt.textContent = 'الدي جي بس يغيّر الأغاني'; } }, 2200);
      }
    });
  }
  if (plGo) plGo.addEventListener('click', (e) => { e.stopPropagation(); unlockDj(); });
  if (plCode) {
    plCode.addEventListener('click', e => e.stopPropagation());
    plCode.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); unlockDj(); } });
  }
  if (plUb) plUb.addEventListener('click', (e) => {
    e.stopPropagation();
    if (djOpen) {
      djOpen = false;
      try { localStorage.removeItem('fundayDj'); } catch (_) {}
      paintLock();
      paintPanel();
      return;
    }
    plCodeRow.classList.toggle('on');
    if (plCodeRow.classList.contains('on')) setTimeout(() => { try { plCode.focus(); } catch (_) {} }, 60);
  });

  // ---- DJ pastes a YouTube link: resolve the id, add it to the room playlist
  const ytUrl = panel.querySelector('#ytUrl');
  const ytGo = panel.querySelector('#ytGo');
  const ytMsg = panel.querySelector('#ytMsg');
  function parseYtId(v) {
    const str = String(v || '').trim();
    let m = str.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{6,})/);
    if (!m) m = str.match(/^([A-Za-z0-9_-]{11})$/);
    return m ? m[1] : '';
  }
  function ytSay(text) {
    if (!ytMsg) return;
    ytMsg.textContent = text;
    setTimeout(() => { if (ytMsg.textContent === text) ytMsg.textContent = ''; }, 2600);
  }
  async function addYtTrack() {
    if (!djOpen || !YT_ENABLED) return;
    const vid = parseYtId(ytUrl.value);
    if (!vid) { ytSay('لينك مش مفهوم'); return; }
    let title = 'YouTube';
    try {
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + vid));
      if (r.ok) { const j = await r.json(); if (j && j.title) title = String(j.title).slice(0, 90); }
    } catch (_) {}
    wantPlay = true;
    tryPlay();
    try {
      const res = await FundayRelay.adminCommand({ action: 'addyt', videoId: vid, title: title });
      ytSay(res && res.error ? 'مش راضي يزود' : 'اتزودت');
    } catch (_) { ytSay('مش راضي يزود'); }
    ytUrl.value = '';
    plBody.dataset.sig = '';
    paintPanel();
  }
  if (ytGo) ytGo.addEventListener('click', (e) => { e.stopPropagation(); addYtTrack(); });
  if (ytUrl) {
    ytUrl.addEventListener('click', e => e.stopPropagation());
    ytUrl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); addYtTrack(); } });
  }

  function trackList() {
    const all = (cur && cur.playlist) ? cur.playlist : [];
    return YT_ENABLED ? all : all.filter(t => !t.yt);
  }
  function paintPanel() {
    if (!panel.classList.contains('on')) return;
    const list = trackList();
    const curId = cur && cur.current ? cur.current.id : null;
    if (!list.length) {
      plBody.innerHTML = '<div class="empty">القائمة لسه فاضية · DJ هيزود الأغاني</div>';
      return;
    }
    const sig = list.map(t => t.id + ':' + (t.title || '') + ':' + (t.url ? 1 : (t.yt ? 2 : 0))).join('|') + '#' + curId + (djOpen ? '@open' : '@lock');
    if (plBody.dataset.sig === sig) return;
    plBody.dataset.sig = sig;
    const html = list.map((t, i) => {
      const now = t.id === curId;
      const soon = !t.url;
      return '<div class="row' + (now ? ' now' : '') + (soon ? ' soon' : '') + (djOpen ? '' : ' locked') + '" data-id="' + String(t.id).replace(/"/g, '') + '">' +
        '<span class="n">' + (now ? '▶' : (i + 1)) + '</span>' +
        '<span class="nm">' + (t.title || 'بدون اسم') + '</span>' +
        (t.artist ? '<span class="ar">' + t.artist + '</span>' : '') +
        (soon ? '<span class="tag">قريباً</span>' : (t.yt ? '<span class="tag">YT</span>' : '')) +
        (djOpen ? '' : '<span class="lk">' + LOCK_SVG + '</span>') +
        '</div>';
    }).join('');
    plBody.innerHTML = html;
  }
  plBody.addEventListener('click', (e) => {
    const row = e.target.closest('.row');
    if (!row) return;
    e.stopPropagation();
    if (!djOpen) {
      // read-only for everyone else: say so plainly instead of a dead tap
      plFoot.classList.add('warn');
      plFt.textContent = 'مش من هنا · كود الدي جي يغيّر الأغنية';
      plCodeRow.classList.add('on');
      try { plCode.focus(); } catch (_) {}
      setTimeout(() => { if (!djOpen) { plFoot.classList.remove('warn'); plFt.textContent = 'الدي جي بس يغيّر الأغاني'; } }, 2600);
      return;
    }
    const id = row.dataset.id;
    const t = trackList().find(x => String(x.id) === id);
    if (!t || (!t.url && !t.yt)) return;
    wantPlay = true;
    tryPlay();
    try {
      if (window.FundayRelay && FundayRelay.adminCommand) FundayRelay.adminCommand({ action: 'play', id: t.id });
    } catch (_) {}
  });
  function togglePanel(force) {
    const on = typeof force === 'boolean' ? force : !panel.classList.contains('on');
    panel.classList.toggle('on', on);
    if (plBtn) plBtn.classList.toggle('act', on);
    if (on) { plBody.dataset.sig = ''; paintPanel(); }
  }
  if (plBtn) plBtn.addEventListener('click', (e) => { e.stopPropagation(); togglePanel(); });
  setInterval(paintPanel, 900);
  window.__playlistPanel = togglePanel;

  /* ---------------- cinema: follow the room clock ---------------- */
  // A YouTube link is a legal film source inside the hall only. Party music never goes through it.
  // A film we host ourselves can be encoded at more than one size. The room doc names the
  // size, and the page loads that file: `film.mp4` at 360 becomes `film-360.mp4`. If that
  // file is not there, the page falls back to the original rather than showing nothing.
  function hostedVariant(url, q) {
    if (!q || q === 'orig') return url;
    const m = /^(.*?)(\.[a-z0-9]+)(\?.*)?$/i.exec(String(url || ''));
    if (!m) return url;
    return m[1] + '-' + q + m[2] + (m[3] || '');
  }
  let cineFallbackDone = '';
  let cineDocUrl = '';                      // the url the room asked for, before any local fix
  const cineFix = Object.create(null);       // room url -> the url that actually plays on this phone
  // the film we host in this repo (Sintel, Blender Foundation, CC BY 3.0): the last resort, so a
  // dead link, a share page or a format the phone cannot decode never leaves the hall black
  const HOUSE_FILM = 'films/sintel.mp4';
  function filmFailed() {
    const bad = cineUrl || '';
    // the room asked for a size we do not have: play the original instead of nothing
    const m = /^(.*)-[0-9]{3,4}(\.[a-z0-9]+)(\?.*)?$/i.exec(bad);
    if (m && cineFallbackDone !== bad) {
      cineFallbackDone = bad;
      const fixed = m[1] + m[2] + (m[3] || '');
      cineFix[cineDocUrl || bad] = fixed;
      cineUrl = fixed;
      try { cineV.src = fixed; cineV.load(); } catch (_) {}
      return;
    }
    // nothing playable at that link: put the house film up rather than sit on a black screen.
    // The room doc repeats the same bad url on every state push, so the fix is remembered:
    // a link that failed here is never retried until the room names a different film.
    if (bad && bad.indexOf(HOUSE_FILM) < 0) {
      cineFix[cineDocUrl || bad] = HOUSE_FILM;
      cineUrl = HOUSE_FILM;
      try { cineV.src = HOUSE_FILM; cineV.preload = 'auto'; cineV.load(); } catch (_) {}
    }
  }
  // Landing a film on the room's second.
  // A film served by someone else (Wikimedia and friends) will not honour a bare
  // currentTime jump while it is streaming: the element keeps pulling from the first
  // byte, the clock runs on, and the picture stays frozen on the old frame. So a jump
  // is a small state machine: ask once, leave the element completely alone until it
  // arrives, and only then play. Asking again while the ask is in flight is what kept
  // a late joiner on a black screen.
  let cineLandTarget = -1, cineLandAt = 0, cineLandTries = 0, cineLandProg = -1;
  function cineLanding() { return cineLandTarget >= 0 && Date.now() - cineLandAt < 30000; }
  function cineLandStop() { cineLandTarget = -1; cineLandAt = 0; cineLandTries = 0; cineLandProg = -1; }
  function cineLandStart(t, reload) {
    cineLandTarget = t; cineLandAt = Date.now(); cineLandProg = -1;
    if (reload) { cineLandTries++; try { cineV.load(); } catch (_) {} }
    const seekNow = () => {
      if (cineLandTarget < 0) return;
      try { cineV.currentTime = cineLandTarget; } catch (_) {}
    };
    if (cineV.readyState >= 1) seekNow();
    const once = () => { cineV.removeEventListener('loadedmetadata', once); seekNow(); };
    cineV.addEventListener('loadedmetadata', once);
    setTimeout(() => { cineV.removeEventListener('loadedmetadata', once); seekNow(); }, 1500);
  }
  const YT_FILM_RE = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{11})/;
  function ytFilmId(url) { const m = YT_FILM_RE.exec(String(url || '')); return m ? m[1] : null; }
  // ---- one film field, any link: a direct media file plays in the <video> element, a host's
  // share page is embedded in its own preview, and a link we cannot play says so on the screen.
  // Nothing is downloaded, mirrored or re-hosted: the hall only embeds what the DJ pasted.
  function filmLinkKind(url) {
    const u = String(url || '').trim();
    if (!u) return { kind: 'error', title: 'اللينك ده مش فيديو', sub: 'الصق لينك mp4 مباشر أو لينك Drive مفتوح' };
    const drv = /drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})/i.exec(u) ||
                /drive\.google\.com\/open\?id=([A-Za-z0-9_-]{10,})/i.exec(u) ||
                /drive\.usercontent\.google\.com\/download\?id=([A-Za-z0-9_-]{10,})/i.exec(u);
    if (drv) return { kind: 'embed', src: 'https://drive.google.com/file/d/' + drv[1] + '/preview',
                      note: 'لو الشاشة بتطلب تسجيل دخول: اللينك مش مفتوح — لازم Anyone with the link' };
    const yid = ytFilmId(u);
    if (yid) return { kind: 'embed', src: 'https://www.youtube.com/embed/' + yid + '?rel=0&playsinline=1&controls=0&modestbranding=1', note: '' };
    if (/dropbox\.com\/(s|scl)\//i.test(u)) {
      const base = u.replace(/[?&](dl|raw)=\d/gi, '');
      return { kind: 'embed', src: base + (base.indexOf('?') > -1 ? '&' : '?') + 'raw=1',
               note: 'لو الشاشة بتطلب تسجيل دخول: اللينك مش مفتوح — لازم Anyone with the link' };
    }
    if (/1drv\.ms\//i.test(u) || /onedrive\.live\.com\//i.test(u) || /sharepoint\.com\//i.test(u)) {
      return { kind: 'blocked', title: 'اللينك مش مفتوح — لازم Anyone with the link',
               sub: 'ون درايف: شارك الملف Anyone with the link وابعت اللينك المباشر' };
    }
    if (/mediafire\.com\//i.test(u)) {
      return { kind: 'blocked', title: 'اللينك ده مش بيتشغّل هنا',
               sub: 'ميديا فاير مابيدعمش التشغيل المباشر — لينك mp4 أو Drive' };
    }
    if (/\.(mp4|webm|m4v|ogv|ogg|mov)(\?|#|$)/i.test(u)) return { kind: 'video', src: u };
    return { kind: 'error', title: 'اللينك ده مش فيديو', sub: 'استخدم mp4 مباشر أو لينك Drive مفتوح' };
  }

  function applyCinema(c) {
    const on = !!(c && c.on && c.url);
    if (!on) {
      if (cineOn) {
        cineOn = false;
        cineEl.classList.remove('on');
        try { cineV.pause(); } catch (_) {}
        if (window.__hall && window.__hall.setFilm) window.__hall.setFilm(null);
        if (window.__hall && window.__hall.clearYT) window.__hall.clearYT();
        if (window.__hall && window.__hall.clearEmbed) window.__hall.clearEmbed();
      }
      return;
    }
    const link = filmLinkKind(c.url);
    if (link.kind === 'error' || link.kind === 'blocked') {
      // nothing playable behind that link: say it in plain Arabic on the screen, never a black one
      cineOn = true; cineUrl = String(c.url || '');
      cineEl.classList.remove('on'); cineEl.classList.add('cine-off');
      try { cineV.pause(); } catch (_) {}
      if (window.__hall) {
        if (window.__hall.clearYT) window.__hall.clearYT();
        if (window.__hall.clearEmbed) window.__hall.clearEmbed();
        if (window.__hall.setFilm) window.__hall.setFilm(null);
        if (window.__hall.screenMessage) window.__hall.screenMessage(link.title, link.sub);
      }
      hideSound();
      return;
    }
    if (link.kind === 'embed') {
      // the host's own player sits on the same quad as the film; the room clock does not apply
      cineOn = true; cineUrl = String(c.url || '');
      cineEl.classList.remove('on'); cineEl.classList.add('cine-off');
      try { cineV.pause(); } catch (_) {}
      if (window.__hall) {
        if (window.__hall.clearYT) window.__hall.clearYT();
        if (window.__hall.setFilm) window.__hall.setFilm(null);
        if (window.__hall.setEmbed) window.__hall.setEmbed(link.src, link.note);
      }
      hideSound();
      return;
    }
    if (window.__hall && window.__hall.clearEmbed) window.__hall.clearEmbed();
    const yid = ytFilmId(c.url);
    if (yid) {
      // YouTube film: the iframe is the screen. Nothing here touches party music.
      cineOn = true;
      cineUrl = c.url;
      cineEl.classList.remove('on');
      cineEl.classList.add('cine-off');
      try { cineV.pause(); } catch (_) {}
      if (window.__hall && window.__hall.setFilm) window.__hall.setFilm(null);
      if (window.__hall && window.__hall.setYT) window.__hall.setYT(yid);
      const yTarget = Math.max(0, ((Number(c.positionMs) || 0) + ((Date.now() + offset) - (Number(c.serverNow) || Date.now()))) / 1000);
      const yDrift = yTarget - (window.__hall.ytTime ? window.__hall.ytTime() : 0);
      if (c.paused) {
        if (window.__hall.ytPause) window.__hall.ytPause();
        if (window.__hall.ytRate) window.__hall.ytRate(1);
        hideSound();
        return;
      }
      if (window.__hall.ytPlay) window.__hall.ytPlay();
      if (Math.abs(yDrift) > 1.5) { if (window.__hall.ytSeek) window.__hall.ytSeek(yTarget); }
      else if (window.__hall.ytRate) window.__hall.ytRate(Math.abs(yDrift) > 0.4 ? (yDrift > 0 ? 1.04 : 0.96) : 1);
      return;
    }
    if (window.__hall && window.__hall.clearYT) window.__hall.clearYT();
    const docUrl = hostedVariant(c.url, c.quality);
    const wantUrl = cineFix[docUrl] || docUrl;
    cineDocUrl = docUrl;
    if (wantUrl !== cineUrl) {
      cineUrl = wantUrl;
      try {
        // a film on another host must be CORS-clean or it cannot become a texture
        const same = !/^https?:\/\//i.test(wantUrl) || wantUrl.indexOf(location.origin) === 0;
        cineV.crossOrigin = same ? null : 'anonymous';
        cineV.src = wantUrl;
        // start pulling bytes the moment the page knows a film is on: a late joiner should
        // already have data in hand before they ask to be carried to the room's second
        cineV.preload = 'auto';
        cineV.load();
        cineLandStop(); cineStallSince = 0;
      } catch (_) {}
    }
    cineOn = true;
    if (window.__hall && window.__hall.setFilm) {
      // the hall has a real screen: the element moves off-screen and feeds it
      window.__hall.setFilm(cineV);
      cineEl.classList.add('cine-off');
      cineEl.classList.remove('on');
    } else {
      cineEl.classList.remove('cine-off');
      cineEl.classList.add('on');
    }
    const target = ((Number(c.positionMs) || 0) + ((Date.now() + offset) - (Number(c.serverNow) || Date.now()))) / 1000;
    let tSec = Math.max(0, target);
    // the house film runs on a loop: an unattended hall must not go dark after the credits,
    // so the room clock wraps around the film's own length (every client computes the same
    // wrap from the same metadata, so the room stays on one second)
    if (cineUrl.indexOf(HOUSE_FILM) > -1 && isFinite(cineV.duration) && cineV.duration > 5) {
      tSec = tSec % cineV.duration;
    }
    // a landing in progress owns the element: nothing else may touch its clock or
    // start it playing, or the ask in flight is thrown away and it never arrives
    if (cineLandTarget >= 0 && Date.now() - cineLandAt >= 15000) cineLandStop();   // never wait forever
    if (cineLanding()) {
      const landed = cineV.readyState >= 2 && Math.abs((cineV.currentTime || 0) - cineLandTarget) < 3;
      // anything arriving counts: a fetch that is working must never be thrown away, because
      // that is exactly what made a late joiner wait half a minute for a picture
      const prog = cineV.readyState * 1e6 + (cineV.buffered.length ? cineV.buffered.end(0) : 0);
      if (prog > cineLandProg) { cineLandProg = prog; cineLandAt = Date.now(); }
      if (landed) {
        cineLandStop();
      } else if (Date.now() - cineLandAt > 12000 && cineLandTries < 1 && cineV.readyState === 0) {
        cineLandStart(tSec, true);   // nothing at all has arrived: one clean retry
        return;
      } else if (Date.now() - cineLandAt > 25000) {
        cineLandStop();              // stop waiting and let the normal path play from here
      } else {
        // let it pull data while it lands: a paused element barely fetches anything, and
        // a landing that never gets data is a black screen forever. Only its clock is
        // off limits until it arrives.
        if (!c.paused && cineV.paused) cineV.play().catch(() => {});
        if (c.paused && !cineV.paused) { try { cineV.pause(); } catch (_) {} }
        return;
      }
    }
    const off = Math.abs((cineV.currentTime || 0) - tSec);
    if (off > 4 && !cineV.seeking) {
      // far from the room's second: land on it first, play afterwards
      cineLandStart(tSec, off > 30 && cineV.readyState >= 1);
      return;
    }
    if (cineV.readyState >= 1 && off > 1.2 && !cineV.seeking && Date.now() - cineSeekAt > 3000) {
      cineSeekAt = Date.now();
      try { cineV.currentTime = tSec; } catch (_) {}
    }
    if (c.paused) {
      if (!cineV.paused) { try { cineV.pause(); } catch (_) {} }
      if (cineV.playbackRate !== 1) cineV.playbackRate = 1;
      hideSound();
      return;
    }
    if (cineV.paused) cineV.play().then(hideSound).catch(() => {
      // the phone will not start a film with sound until someone taps: run the picture muted
      // so the hall is never a still frame, and ask for the tap that turns the sound on
      try { cineV.muted = true; } catch (_) {}
      cineV.play().then(() => askSound()).catch(() => askSound());
    });
    // a film that never loads must not sit there black: land it again, harder, and if it
    // still has no data at all after the retry, swap in the house film
    if (cineV.readyState >= 2) { cineStallSince = 0; cineStallNudges = 0; }
    else if (cineV.readyState === 0 && Date.now() - cineLastNudge > 8000) {
      cineLastNudge = Date.now();
      cineStallNudges++;
      if (cineStallNudges > 2) { cineStallNudges = 0; filmFailed(); return; }
      cineLandStart(tSec, true);
    } else { cineStallSince = 0; }
    // small drift is corrected with the rate, never with a seek; the DJ never corrects
    const dj = !!(window.FundayRelay && FundayRelay.isDj && FundayRelay.isDj());
    const drift = tSec - (cineV.currentTime || 0);
    const rate = dj ? 1 : (Math.abs(drift) > 0.35 ? (drift > 0 ? 1.04 : 0.96) : 1);
    if (Math.abs(cineV.playbackRate - rate) > 0.001) cineV.playbackRate = rate;
  }

  // ---- cinema controls, DJ only: a normal player can watch but never drive
  const cineMsgEl = panel.querySelector('#cineMsg');
  const cineUrlEl = panel.querySelector('#cineUrl');
  function cineSay(t) {
    if (!cineMsgEl) return;
    cineMsgEl.textContent = t;
    setTimeout(() => { if (cineMsgEl.textContent === t) cineMsgEl.textContent = ''; }, 2600);
  }
  function cineCmd(cmd) {
    if (!djOpen) return Promise.resolve({ error: 'dj only' });
    if (!window.FundayRelay || !FundayRelay.cinemaCommand) return Promise.resolve({ error: 'no relay' });
    return FundayRelay.cinemaCommand(cmd).catch(() => ({ error: 'failed' }));
  }
  function cineStart() {
    const u = ((cineUrlEl && cineUrlEl.value) || '').trim();
    if (!u) { cineSay('الصق لينك الأول'); return; }
    wantPlay = true;
    tryPlay();
    cineCmd({ action: 'set', url: u }).then(r => cineSay(r && r.error ? 'مش راضي' : 'السينما شغالة'));
    cineUrlEl.value = '';
  }
  const cineBtn = (id, fn) => { const el = panel.querySelector('#' + id); if (el) el.addEventListener('click', e => { e.stopPropagation(); fn(); }); };
  cineBtn('hallParty', () => { if (window.FundayRelay && FundayRelay.setHall) FundayRelay.setHall('party').then(r => cineSay(r && r.error ? 'مش راضي' : 'رجعنا للحفلة')); });
  const cineQEl = panel.querySelector('#cineQ');
  if (cineQEl) cineQEl.addEventListener('change', () => {
    if (!window.FundayRelay || !FundayRelay.cinemaCommand) return;
    const cur = FundayRelay.getCinema ? FundayRelay.getCinema() : null;
    if (cur && cur.url && ytFilmId(cur.url)) { cineSay('يوتيوب: الجودة من إعدادات الفيديو'); return; }
    FundayRelay.cinemaCommand({ action: 'quality', quality: cineQEl.value })
      .then(r => cineSay(r && r.error ? 'مش راضي' : 'جودة الفيلم: ' + cineQEl.value));
  });
  cineBtn('hallCinema', () => { if (window.FundayRelay && FundayRelay.setHall) FundayRelay.setHall('cinema').then(r => cineSay(r && r.error ? 'مش راضي' : 'دخلنا السينما')); });
  cineBtn('cineSet', cineStart);
  cineBtn('cinePlay', () => { cineCmd({ action: 'play' }); });
  cineBtn('cinePause', () => { cineCmd({ action: 'pause' }); });
  cineBtn('cineB10', () => { cineCmd({ action: 'seek', positionMs: Math.max(0, (cineV.currentTime - 10) * 1000) }); });
  cineBtn('cineF10', () => { cineCmd({ action: 'seek', positionMs: Math.max(0, (cineV.currentTime + 10) * 1000) }); });
  cineBtn('cineOff', () => { cineCmd({ action: 'off' }); cineSay('رجعت للحفلة'); });
  if (cineUrlEl) {
    cineUrlEl.addEventListener('click', e => e.stopPropagation());
    cineUrlEl.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); cineStart(); } });
  }

  function hook() {
    if (!window.FundayRelay) { setTimeout(hook, 150); return; }
    FundayRelay.on('state', s => {
      if (!s || !s.serverNow) return;
      offset = s.serverNow - Date.now();
      apply(s);
      paintPanel();
    });
    FundayRelay.ready.then(m => { window.__fundayMode = m; });
  }
  hook();
  setInterval(render, 500);
  setInterval(updateSpatial, 700);
})();
