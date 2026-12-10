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
  }
  body.touch .np .ss{display:none}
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
    <button type="button" class="mute" title="mute">&#128266;</button>`;
  document.body.appendChild(bar);

  const eq = [...bar.querySelectorAll('.eq i')];
  const titleEl = bar.querySelector('.tt');
  const subEl = bar.querySelector('.ss');
  const muteBtn = bar.querySelector('.mute');

  const audio = new Audio();
  audio.preload = 'auto';
  audio.volume = 0.85;
  audio.crossOrigin = 'anonymous';
  window.__fundayPlayer = { audio, state: null };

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

  function askSound() {
    if (soundBtn) return;
    soundBtn = document.createElement('div');
    soundBtn.className = 'sound';
    soundBtn.textContent = 'اضغط للصوت · TAP FOR SOUND';
    soundBtn.addEventListener('click', () => {
      wantPlay = true;
      audio.play().then(hideSound).catch(() => {});
    });
    document.body.appendChild(soundBtn);
  }
  function hideSound() {
    if (soundBtn) { soundBtn.remove(); soundBtn = null; }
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
    const playing = !s.paused && !audio.paused;
    eq.forEach((el, i) => {
      el.style.height = playing ? (5 + Math.random() * 17).toFixed(0) + 'px' : '4px';
    });
  }

  function apply(s, fromEvent) {
    cur = s;
    window.__fundayPlayer.state = s;
    const t = s.current;
    if (!t) {
      audio.pause();
      audio.removeAttribute('src');
      curTrackId = null;
      render();
      return;
    }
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
      if (audio.readyState >= 1) seekAndPlay();
      else audio.addEventListener('loadedmetadata', seekAndPlay, { once: true });
      render();
      return;
    }

    const want = targetMs(s) / 1000;
    if (s.paused) {
      if (!audio.paused) audio.pause();
      if (Math.abs(audio.currentTime - want) > 1.5) { hardSeek(want); }
    } else {
      if (audio.paused && wantPlay) audio.play().then(hideSound).catch(askSound);
      if (audio.paused && !wantPlay) askSound();
      correctDrift(want);
    }
    render();
  }


  audio.addEventListener('ended', () => {
    if (!cur || !cur.current) return;
    if (window.__fundayMode === 'relay' && window.FundayRelay) {
      FundayRelay.adminCommand({ action: 'next' }, '');
      return;
    }
    fetch('/api/ended', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cur.current.id, positionMs: Math.round(audio.currentTime * 1000) })
    }).catch(() => {});
  });

  muteBtn.addEventListener('click', () => {
    if (audio.paused) { wantPlay = true; audio.play().then(hideSound).catch(() => {}); return; }
    audio.muted = !audio.muted;
    muteBtn.innerHTML = audio.muted ? '&#128263;' : '&#128266;';
  });

  const unlock = () => {
    wantPlay = true;
    if (window.__fundayFullscreen) { try { window.__fundayFullscreen(); } catch (_) {} }
    if (cur && !cur.paused) audio.play().then(hideSound).catch(() => {});
    document.removeEventListener('pointerdown', unlock);
    document.removeEventListener('keydown', unlock);
  };
  document.addEventListener('pointerdown', unlock);
  document.addEventListener('keydown', unlock);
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

  function hook() {
    if (!window.FundayRelay) { setTimeout(hook, 150); return; }
    FundayRelay.on('state', s => {
      if (!s || !s.serverNow) return;
      offset = s.serverNow - Date.now();
      apply(s);
    });
    FundayRelay.ready.then(m => { window.__fundayMode = m; });
  }
  hook();
  setInterval(render, 500);
})();
