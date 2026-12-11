/* FUN DAY - live chat + presence. Speech bubbles above avatars, same SSE channel as the music. */
import * as THREE from 'three';

(() => {
  const CSS = `
  .ch{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:12;display:flex;gap:8px;
    width:min(520px,72vw);pointer-events:auto}
  .chbtn{position:fixed;left:14px;bottom:16px;z-index:13;width:46px;height:46px;border-radius:50%;
    display:none;place-items:center;font-size:19px;cursor:pointer;pointer-events:auto;
    background:linear-gradient(160deg,rgba(255,47,208,.9),rgba(139,92,255,.9));color:#0a0416;
    box-shadow:0 0 20px rgba(255,47,208,.5);border:none}
  body.touch .chbtn{display:grid}
  body.touch .ch{display:none}
  body.touch .ch.open{display:flex;bottom:16px;width:calc(100% - 28px)}
  .ch input{flex:1;min-width:0;padding:11px 14px;border-radius:12px;font-size:14px;
    border:1px solid rgba(139,92,255,.45);background:rgba(10,5,22,.78);color:#fff;outline:none;
    backdrop-filter:blur(9px);font-family:"IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;
    box-shadow:0 0 18px rgba(139,92,255,.16) inset}
  .ch input::placeholder{color:#8b7cc0}
  .ch input:focus{border-color:var(--cyan);box-shadow:0 0 0 3px rgba(34,230,255,.14)}
  .ch button{pointer-events:auto;padding:0 16px;border-radius:12px;border:none;cursor:pointer;
    font-family:"IBM Plex Mono",monospace;font-weight:700;font-size:12px;letter-spacing:.1em;color:#0a0416;
    background:linear-gradient(160deg,var(--pink),var(--violet));box-shadow:0 0 20px rgba(255,47,208,.5)}
  .ch button:active{transform:scale(.96)}
  .feed{position:fixed;left:22px;bottom:76px;z-index:11;display:flex;flex-direction:column;gap:5px;
    max-width:min(360px,46vw);pointer-events:none;padding:9px 12px;border-radius:16px;
    background:linear-gradient(160deg,rgba(18,10,36,.86),rgba(10,5,22,.74));
    border:1px solid rgba(139,92,255,.38);backdrop-filter:blur(12px);
    box-shadow:0 10px 34px rgba(0,0,0,.5),0 0 22px rgba(139,92,255,.14)}
  .feed:empty{display:none}
  .feed .m{font-size:12.5px;line-height:1.45;padding:2px 0;color:#f3ecff;font-weight:600;
    font-family:"IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;unicode-bidi:plaintext;
    opacity:0;transform:translateY(6px);transition:opacity .25s,transform .25s;word-break:break-word}
  .feed .m.on{opacity:1;transform:none}
  .feed .m b{color:#ff5fd9;font-weight:800;margin-inline-end:6px}
  .feed .m.own b{color:#22e6ff}
  .feed .m.own{background:linear-gradient(90deg,rgba(34,230,255,.13),rgba(34,230,255,0));
    border-inline-start:2px solid rgba(34,230,255,.7);padding-inline-start:9px;border-radius:0 9px 9px 0}
  .feed .m.sys b{color:#ffd23f}
  .emobtn{position:fixed;left:70px;bottom:16px;z-index:13;width:38px;height:38px;border-radius:50%;
    display:grid;place-items:center;font-size:16px;cursor:pointer;pointer-events:auto;border:1px solid rgba(139,92,255,.45);
    background:rgba(16,9,32,.72);color:#ffe9fb;box-shadow:0 0 12px rgba(139,92,255,.25);backdrop-filter:blur(9px)}
  body.touch .emobtn{bottom:20px;left:70px;width:38px;height:38px;font-size:16px}
  .emopanel{position:fixed;left:14px;bottom:66px;z-index:14;display:none;flex-direction:column;gap:8px;
    padding:10px;border-radius:16px;background:rgba(10,5,22,.92);border:1px solid rgba(139,92,255,.45);
    backdrop-filter:blur(12px);box-shadow:0 8px 40px rgba(0,0,0,.5);pointer-events:auto;max-width:min(320px,80vw)}
  .emopanel.on{display:flex}
  .emorow{display:flex;gap:6px;flex-wrap:wrap}
  .emo{width:44px;height:44px;border-radius:12px;display:grid;place-items:center;font-size:21px;cursor:pointer;
    border:1px solid rgba(139,92,255,.35);background:rgba(255,255,255,.06);pointer-events:auto}
  .emo:active{transform:scale(.93);background:rgba(255,47,208,.28)}
  .emo.dance{border-color:currentColor;box-shadow:0 0 10px rgba(255,255,255,.06) inset}
  .emo.stop{opacity:.8}
  .emo.fw.cool{opacity:.35}
  .qph{font-family:"IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;font-size:12px;font-weight:700;color:#120a1f;
    background:#fff;border:1px solid rgba(20,10,40,.2);border-radius:11px;padding:9px 11px;cursor:pointer;
    text-align:right;direction:rtl;pointer-events:auto;box-shadow:0 4px 14px rgba(0,0,0,.35)}
  .qph:active{transform:scale(.97);background:#f3ecff}
  .starb{position:fixed;right:14px;top:64px;z-index:12;display:none;flex-direction:column;gap:3px;padding:8px 10px;
    border-radius:12px;background:rgba(10,5,22,.8);border:1px solid rgba(255,210,63,.4);backdrop-filter:blur(9px);
    min-width:126px;pointer-events:none}
  .starb.on{display:flex}
  .starb .sbt{font:800 10px "IBM Plex Sans Arabic",sans-serif;color:#ffd23f;margin-bottom:2px;direction:rtl}
  .starb .sbr{display:flex;align-items:center;gap:6px;font:700 11px "IBM Plex Sans Arabic",sans-serif;color:#efe8ff;direction:rtl}
  .starb .sbr span{color:#9b8bc4;font-size:9.5px;width:8px}
  .starb .sbr b{flex:1;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .starb .sbr i{color:#ffd23f;font-style:normal}
  .votebar{position:fixed;left:50%;transform:translateX(-50%);bottom:74px;z-index:11;display:none;gap:6px;
    max-width:min(620px,74vw);overflow-x:auto;overflow-y:hidden;pointer-events:auto;padding:2px;
    scrollbar-width:none}
  .votebar::-webkit-scrollbar{display:none}
  .vcard{flex:0 0 auto;display:flex;align-items:center;gap:5px;padding:5px 9px;border-radius:10px;cursor:pointer;
    background:rgba(10,5,22,.78);border:1px solid rgba(139,92,255,.42);backdrop-filter:blur(9px);
    color:#efe8ff;font-family:"IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;font-size:11px;font-weight:700;
    white-space:nowrap;max-width:150px;box-shadow:0 0 12px rgba(139,92,255,.16)}
  .vcard .vt{overflow:hidden;text-overflow:ellipsis;max-width:130px}
  .vcard .vn{background:rgba(255,47,208,.22);border-radius:8px;padding:1px 7px;font-family:"IBM Plex Mono",monospace;font-size:11px;color:#ffd6f6}
  .vcard.on{border-color:rgba(255,47,208,.95);box-shadow:0 0 18px rgba(255,47,208,.45)}
  .vcard:active{transform:scale(.97)}
  body.touch .votebar{bottom:66px;max-width:calc(100% - 140px);left:96px;transform:none}
  .rxbar{position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:12;display:flex;gap:7px;pointer-events:auto}
  .rxbtn{width:38px;height:38px;border-radius:50%;border:1px solid rgba(139,92,255,.42);
    background:rgba(10,5,22,.72);backdrop-filter:blur(8px);cursor:pointer;padding:0;
    display:grid;place-items:center;font-size:18px;line-height:1;box-shadow:0 0 14px rgba(139,92,255,.22)}
  .rxbtn:active{transform:scale(.92)}
  body.touch .rxbar{left:calc(12px + env(safe-area-inset-left));right:auto;bottom:74px;transform:none;
    flex-direction:column;gap:6px}
  body.touch .rxbtn{width:34px;height:34px;font-size:16px}
  @media (max-width:760px){
    .ch{width:calc(100% - 28px);bottom:16px}
    .ch input{padding:8px 12px;font-size:12.5px}
    .ch button{padding:0 12px;font-size:11px}
    .rxbar{bottom:66px;gap:5px}
    .rxbtn{width:32px;height:32px;font-size:15px}
    .feed{left:12px;bottom:72px;max-width:56vw;padding:7px 9px;border-radius:13px}
    .feed .m{font-size:10.5px;padding:1px 0}
  }

  /* The chat lives at the top-left of the screen, in the party and in the hall, and the
     emote dock sits directly under it. Fixed offsets so the three never drift apart. */
  .ch{left:calc(14px + env(safe-area-inset-left));right:auto;top:calc(14px + env(safe-area-inset-top));bottom:auto;
    transform:none;width:min(420px,52vw)}
  .rxbar{left:calc(14px + env(safe-area-inset-left));right:auto;top:calc(66px + env(safe-area-inset-top));bottom:auto;
    transform:none;justify-content:flex-start;flex-wrap:wrap;max-width:min(420px,52vw)}
  .feed{left:calc(14px + env(safe-area-inset-left));right:auto;top:calc(114px + env(safe-area-inset-top));bottom:auto;
    max-width:min(360px,46vw);max-height:34vh;overflow:hidden;justify-content:flex-end}
  .chbtn{left:calc(14px + env(safe-area-inset-left));top:calc(14px + env(safe-area-inset-top));bottom:auto}
  .emobtn{left:calc(14px + env(safe-area-inset-left));right:auto;top:calc(68px + env(safe-area-inset-top));bottom:auto}
  .emopanel{left:calc(14px + env(safe-area-inset-left));top:calc(114px + env(safe-area-inset-top));bottom:auto}
  body.touch .emobtn{left:calc(12px + env(safe-area-inset-left));right:auto;top:calc(64px + env(safe-area-inset-top));bottom:auto}
  body.touch .emopanel{left:calc(12px + env(safe-area-inset-left));top:calc(108px + env(safe-area-inset-top));bottom:auto}
  body.touch .ch{left:calc(12px + env(safe-area-inset-left));right:auto;top:calc(12px + env(safe-area-inset-top));bottom:auto;
    width:calc(100% - 130px);transform:none}
  body.touch .ch.open{left:calc(12px + env(safe-area-inset-left));top:calc(12px + env(safe-area-inset-top));bottom:auto;
    width:calc(100% - 24px)}
  body.touch .rxbar{left:calc(12px + env(safe-area-inset-left));right:auto;top:calc(64px + env(safe-area-inset-top));bottom:auto;
    transform:none;flex-direction:row;flex-wrap:wrap;max-width:calc(100% - 24px)}
  body.touch .feed{left:calc(12px + env(safe-area-inset-left));top:calc(112px + env(safe-area-inset-top));bottom:auto;
    max-width:calc(100% - 60px);max-height:30vh}
  @media (max-width:760px){
    .ch{left:12px;top:12px;bottom:auto;width:calc(100% - 130px)}
    .rxbar{left:12px;top:64px;bottom:auto}
    .feed{left:12px;top:112px;bottom:auto;max-width:calc(100% - 60px);max-height:30vh}
  }

  /* ---- the chat is one small pill at the bottom-left ----
     It opens when tapped, closes itself again, and never sits across the film. */
  .chbtn{display:grid;left:calc(14px + env(safe-area-inset-left));right:auto;top:auto;
    bottom:calc(16px + env(safe-area-inset-bottom));width:86px;height:38px;padding:0 12px;border-radius:999px;
    grid-auto-flow:column;align-items:center;justify-content:center;gap:6px;z-index:16;
    font:800 12px "IBM Plex Sans Arabic","IBM Plex Mono",sans-serif;color:#12061f;
    background:linear-gradient(160deg,rgba(255,47,208,.96),rgba(139,92,255,.96));
    box-shadow:0 0 20px rgba(255,47,208,.45);border:none;cursor:pointer}
  .chbtn svg{width:17px;height:17px;stroke:#12061f}
  .ch{display:none;left:calc(14px + env(safe-area-inset-left));right:auto;top:auto;
    bottom:calc(64px + env(safe-area-inset-bottom));transform:none;width:min(420px,74vw);z-index:17}
  .ch.open{display:flex}
  .feed{display:none;left:calc(14px + env(safe-area-inset-left));right:auto;top:auto;
    bottom:calc(116px + env(safe-area-inset-bottom));max-width:min(420px,74vw);max-height:36vh;
    overflow:hidden;justify-content:flex-end;z-index:17}
  body.chat-open .feed{display:flex}
  body.touch .chbtn{display:grid}
  body.touch .ch{display:none}
  body.touch .ch.open{display:flex;bottom:calc(64px + env(safe-area-inset-bottom));width:min(420px,74vw)}
  body.touch .feed{left:calc(14px + env(safe-area-inset-left));top:auto;bottom:calc(116px + env(safe-area-inset-bottom));
    max-width:min(420px,74vw);max-height:34vh}
  /* in the hall it keeps well clear of the film and dims while the film runs */
  body.hall-cinema .chbtn{bottom:calc(12px + env(safe-area-inset-bottom));height:34px;width:78px}
  body.showtime .chbtn{opacity:.5}
  body.showtime .chbtn:hover{opacity:1}
  /* the emote button sits beside the pill, and its panel opens above them */
  html body .emobtn{left:calc(108px + env(safe-area-inset-left));right:auto;top:auto;
    bottom:calc(16px + env(safe-area-inset-bottom));width:38px;height:38px;z-index:16}
  html body .emopanel{left:calc(14px + env(safe-area-inset-left));right:auto;top:auto;
    bottom:calc(64px + env(safe-area-inset-bottom));z-index:18}
  body.hall-cinema .emobtn{bottom:calc(12px + env(safe-area-inset-bottom));width:34px;height:34px}
  body.showtime .emobtn{opacity:.5}
  `;
  const st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  const ui = document.createElement('div');
  ui.className = 'ch';
  ui.innerHTML = `<input id="chatInput" maxlength="120" placeholder="اكتب حاجة للروم · say something" autocomplete="off" />
    <button id="chatSend">SEND</button>`;
  document.body.appendChild(ui);
  const feed = document.createElement('div');
  feed.className = 'feed';
  document.body.appendChild(feed);


  const input = ui.querySelector('#chatInput');
  const sendBtn = ui.querySelector('#chatSend');
  const chatBtn = document.createElement('button');
  chatBtn.className = 'chbtn';
  chatBtn.type = 'button';
  chatBtn.title = 'chat';
  chatBtn.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#12061f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.9 8.9 0 0 1-3.8-.8L3 21l1.9-5.6A8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/></svg>';
  document.body.appendChild(chatBtn);
  let chatCloseTimer = 0;
  function openChat(ms) {
    const stay = Number(ms) || 5000;
    ui.classList.add('open');
    document.body.classList.add('chat-open');
    chatBtn.style.display = 'none';
    clearTimeout(chatCloseTimer);
    chatCloseTimer = setTimeout(closeChat, stay);   // five seconds after the last message
    if (!input.value) setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) input.focus(); }, 50);
  }
  function closeChat() {
    clearTimeout(chatCloseTimer);
    ui.classList.remove('open');
    document.body.classList.remove('chat-open');
    chatBtn.style.display = '';
    try { input.blur(); } catch (_) {}
  }
  window.__chatOpen = openChat;
  window.__chatClose = closeChat;
  chatBtn.addEventListener('click', openChat);
  input.addEventListener('input', () => { clearTimeout(chatCloseTimer); chatCloseTimer = setTimeout(closeChat, 8000); });
  input.addEventListener('blur', () => {
    setTimeout(() => { if (!input.value.trim()) closeChat(); }, 220);
  });

  const pid = (() => {
    let v = '';
    try { v = localStorage.getItem('fundayPid') || ''; } catch (_) {}
    if (!v) {
      v = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      try { localStorage.setItem('fundayPid', v); } catch (_) {}
    }
    return v;
  })();

  function myName() {
    let n = '';
    try { n = localStorage.getItem('nightPlazaName') || ''; } catch (_) {}
    if (!n) {
      try { n = (new URLSearchParams(location.search).get('name') || '').trim(); } catch (_) {}
    }
    return (n || 'PLAYER').slice(0, 16);
  }

  /* ---------- bubble sprites ---------- */
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function makeBubble(text, name) {
    const W = 640, H = 300;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const body = String(text || '').slice(0, 120);
    // wrap
    g.font = 'bold 40px "IBM Plex Sans Arabic","IBM Plex Mono",monospace';
    const words = body.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > 520 && line) { lines.push(line); line = w; }
      else line = t;
    }
    if (line) lines.push(line);
    const shown = lines.slice(0, 3);
    const lh = 48;
    const boxH = Math.max(84, shown.length * lh + 44);
    const boxW = Math.min(560, Math.max(200, Math.max(...shown.map(l => g.measureText(l).width)) + 60));
    const x = (W - boxW) / 2, y = 20;

    g.shadowColor = 'rgba(0,0,0,.5)';
    g.shadowBlur = 22;
    g.fillStyle = '#ffffff';
    roundRect(g, x, y, boxW, boxH, 26);
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(20,10,40,.22)';
    g.lineWidth = 3;
    roundRect(g, x, y, boxW, boxH, 26);
    g.stroke();
    // tail
    g.beginPath();
    g.moveTo(W / 2 - 16, y + boxH - 2);
    g.lineTo(W / 2, y + boxH + 24);
    g.lineTo(W / 2 + 16, y + boxH - 2);
    g.closePath();
    g.fillStyle = '#ffffff';
    g.fill();

    g.fillStyle = '#6b3bd6';
    g.font = 'bold 24px "IBM Plex Mono",monospace';
    g.fillText(String(name || '').slice(0, 16), W / 2, y + 30);
    g.fillStyle = '#120a1f';
    g.font = 'bold 40px "IBM Plex Sans Arabic","IBM Plex Mono",monospace';
    shown.forEach((l, i) => g.fillText(l, W / 2, y + 74 + i * lh));

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(3.2, 1.5, 1);
    sp.position.y = 3.35;
    sp.renderOrder = 10;
    return sp;
  }

  /* ---------- remote avatars ---------- */
  const remote = new Map();

  function makeAvatar(name, colorHex, look, vip) {
    const g = new THREE.Group();
    const col = new THREE.Color(colorHex);
    const lk = look || {};
    const jacket = new THREE.MeshStandardMaterial({ color: lk.col || 0xe7edff, roughness: 0.45, metalness: 0.2, emissive: col.clone().multiplyScalar(0.35), emissiveIntensity: 1 });
    const neon = new THREE.MeshBasicMaterial({ color: col });
    const dark = new THREE.MeshBasicMaterial({ color: 0x101426 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe6b389, roughness: 0.8 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.34), jacket);
    torso.position.y = 1.0; g.add(torso);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.06, 0.36), neon);
    belt.position.y = 1.32; g.add(belt);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.42), skin);
    head.position.y = 1.62; g.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.46), dark);
    hair.position.y = 1.84; g.add(hair);
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.62, 0.22), dark);
      leg.position.set(0.15 * s, 0.34, 0); g.add(leg);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), jacket);
      arm.position.set(0.4 * s, 1.0, 0); g.add(arm);
    }
    if (lk.glasses) {
      for (const s2 of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.03), dark);
        lens.position.set(0.1 * s2, 1.68, 0.23); g.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.03), dark);
      bridge.position.set(0, 1.68, 0.23); g.add(bridge);
    }
    if (lk.glow) {
      const glowRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.5, 0.045, 10, 28),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(lk.col || colorHex), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      glowRing.position.y = 1.0;
      glowRing.rotation.x = Math.PI / 2;
      g.add(glowRing);
    }
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.78, 32),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);

    // name tag
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 128;
    const g2 = cv.getContext('2d');
    g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.shadowColor = '#' + col.getHexString(); g2.shadowBlur = 16;
    g2.fillStyle = '#e8f6ff';
    let size = 60;
    g2.font = 'bold ' + size + 'px "IBM Plex Sans Arabic","IBM Plex Mono",monospace';
    while (g2.measureText(name).width > 460 && size > 24) { size -= 4; g2.font = 'bold ' + size + 'px "IBM Plex Sans Arabic","IBM Plex Mono",monospace'; }
    g2.fillText(name, 256, 66);
    if (vip) {
      g2.font = 'bold 34px "IBM Plex Mono",monospace';
      g2.fillStyle = '#ffd23f';
      g2.shadowColor = '#ffd23f'; g2.shadowBlur = 12;
      g2.textAlign = 'left';
      g2.fillText('VIP', 12, 22);
      g2.textAlign = 'center';
      g2.shadowColor = '#' + col.getHexString();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    tag.scale.set(2.0, 0.5, 1);
    tag.position.y = 2.25;
    g.add(tag);
    return g;
  }

  const COLORS = ['#22e6ff', '#ff2fd0', '#8b5cff', '#ffd23f', '#3dffa2', '#ff7a3d', '#7ad7ff'];

  function ensureRemote(p) {
    let a = remote.get(p.id);
    if (!a) {
      let h = 0;
      for (let i = 0; i < p.id.length; i++) h = (h * 31 + p.id.charCodeAt(i)) % 9973;
      const crewCol = p.mu && window.__crewColour ? window.__crewColour(p.mu) : null;
      a = { group: makeAvatar(p.name || 'PLAYER', crewCol || COLORS[h % COLORS.length], p.lk, p.vip), bubble: null, bubbleUntil: 0, last: 0, mu: p.mu || null };
      plaza.scene.add(a.group);
      remote.set(p.id, a);
    }
    return a;
  }

  /* ---------- own bubble ---------- */
  let ownBubble = null;
  let ownBubbleUntil = 0;

  function showBubble(target, text, name, isOwn) {
    const sp = makeBubble(text, name);
    if (isOwn) {
      if (ownBubble) { plaza.player.remove(ownBubble); ownBubble.material.map.dispose(); ownBubble.material.dispose(); }
      ownBubble = sp;
      plaza.player.add(sp);
      ownBubbleUntil = performance.now() + 7000;
    } else {
      const a = target;
      if (a.bubble) { a.group.remove(a.bubble); a.bubble.material.map.dispose(); a.bubble.material.dispose(); }
      a.bubble = sp;
      a.group.add(sp);
      a.bubbleUntil = performance.now() + 7000;
    }
  }

  function pushFeed(name, text, kind) {
    const el = document.createElement('div');
    el.className = 'm' + (kind === 'own' ? ' own' : kind === 'sys' ? ' sys' : '');
    const b = document.createElement('b');
    b.textContent = name;
    el.appendChild(b);
    el.appendChild(document.createTextNode(' ' + text));
    feed.appendChild(el);
    requestAnimationFrame(() => el.classList.add('on'));
    while (feed.children.length > 4) feed.removeChild(feed.firstChild);
    // a new message opens the chat, and it folds away five seconds after the last one
    try { if (typeof openChat === 'function') openChat(5000); } catch (_) {}
    setTimeout(() => {
      el.classList.remove('on');
      setTimeout(() => el.remove(), 400);
    }, 7000);
  }

  /* ---------- moderation overlay ---------- */
  let kicked = false;
  function modOverlay(text, sub) {
    let el = document.getElementById('modOverlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'modOverlay';
      el.style.cssText = 'position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(4,2,10,.94);text-align:center;padding:24px';
      document.body.appendChild(el);
    }
    el.innerHTML = '<div style="max-width:520px"><div style="font:700 34px \'IBM Plex Sans Arabic\',sans-serif;color:#fff;margin-bottom:10px"></div>' +
                   '<div style="font:500 16px \'IBM Plex Sans Arabic\',sans-serif;color:#b9a9e6"></div></div>';
    el.firstChild.firstChild.textContent = text;
    el.firstChild.lastChild.textContent = sub || '';
    el.style.display = 'grid';
    document.querySelectorAll('.ch,.chbtn,.rxbar,.feed,.djbtn,.fsbtn').forEach(n => { n.style.display = 'none'; });
  }

  /* ---------- song voting ---------- */
  const voteBar = document.createElement('div');
  voteBar.className = 'votebar';
  document.body.appendChild(voteBar);
  let votesDoc = null;
  let lastPlaylistSig = '';
  function voteOpen() {
    if (!votesDoc || !votesDoc.open) return false;
    if (votesDoc.ends && Date.now() > votesDoc.ends) return false;
    return true;
  }
  setInterval(() => { try { renderVotes(); } catch (_) {} }, 4000);

  function renderVotes() {
    const st = state;
    if (!st) return;
    const cur = st.current ? st.current.id : null;
    const items = (st.playlist || []).filter(t => t.id !== cur).slice(0, 12);
    const sig = items.map(t => t.id + ':' + t.title).join('|') + '#' + (cur || '');
    const tally = {};
    if (votesDoc && votesDoc.items) for (const it of votesDoc.items) tally[it.id] = it.votes || [];
    if (sig !== lastPlaylistSig) {
      lastPlaylistSig = sig;
      voteBar.innerHTML = '';
      for (const t of items) {
        const card = document.createElement('div');
        card.className = 'vcard';
        card.dataset.id = t.id;
        const nm = document.createElement('span');
        nm.className = 'vt';
        nm.textContent = t.title || 'Track';
        const ct = document.createElement('span');
        ct.className = 'vn';
        ct.textContent = '0';
        card.appendChild(nm); card.appendChild(ct);
        card.addEventListener('click', () => {
          if (window.FundayRelay) FundayRelay.castVote(t.id, { title: t.title, artist: t.artist }, pid);
        });
        voteBar.appendChild(card);
      }
    }
    for (const card of voteBar.children) {
      const id = card.dataset.id;
      const v = tally[id] || [];
      card.querySelector('.vn').textContent = String(v.length);
      card.classList.toggle('on', v.indexOf(pid) > -1);
    }
    voteBar.style.display = (items.length && voteOpen()) ? 'flex' : 'none';
  }

  /* ---------- reactions floating above avatars ---------- */
  const rxCache = new Map();
  const rxLive = [];
  function rxTexture(emoji) {
    if (rxCache.has(emoji)) return rxCache.get(emoji);
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const g = cv.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '96px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",system-ui,sans-serif';
    g.fillText(emoji, 64, 68);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    rxCache.set(emoji, tex);
    return tex;
  }
  function popReaction(host, emoji) {
    if (!host) return;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: rxTexture(emoji), transparent: true, depthWrite: false }));
    sp.scale.set(1.0, 1.0, 1);
    sp.position.set((Math.random() - 0.5) * 0.5, 2.6, 0);
    host.add(sp);
    rxLive.push({ sp, host, born: performance.now(), drift: (Math.random() - 0.5) * 0.5 });
  }
  let lastReact = 0;
  function react(emoji) {
    const now = Date.now();
    if (now - lastReact < 400) return;
    lastReact = now;
    if (window.FundayRelay) FundayRelay.sendEvent({ type: 'react', name: myName(), emoji });
    if (plaza) popReaction(plaza.player, emoji);
  }

  /* ---------- sync ---------- */
  let plaza = null;
  let state = null;

  function apply(s) {
    state = s;
    try { renderVotes(); } catch (_) {}
    const msgs = s.chat || [];
    if (!initializedChat) {
      initializedChat = true;
      lastSeenTs = msgs.length ? msgs[msgs.length - 1].ts : 0;
    } else {
      const fresh = msgs.filter(m => m.ts > lastSeenTs);
      for (const m of fresh) {
        lastSeenTs = Math.max(lastSeenTs, m.ts);
        if (m.pid === pid) {
          showBubble(null, m.text, m.name || 'PLAYER', true);
        } else {
          pushFeed(m.name || 'PLAYER', m.text);
          const target = remote.get(m.pid);
          if (target) showBubble(target, m.text, m.name || 'PLAYER', false);
        }
      }
    }
    // players
    const seen = new Set();
    for (const p of s.players || []) {
      if (p.id === pid) continue;
      if (window.FundayRelay && FundayRelay.isBanned && FundayRelay.isBanned(p.name)) continue;
      const fresh = !seen.has(p.id) && !known.has(p.id);
      seen.add(p.id);
      if (fresh) {
        known.add(p.id);
        if (performance.now() - joinedAt > 8000) {
          announce('\u0648\u0635\u0644 ' + (p.name || 'PLAYER'), 'ON THE FLOOR', '#ff2fd0', true);
        }
      }
      const a = ensureRemote(p);
      if (dancing.has(p.id)) { a.group.position.x = p.x; a.group.position.z = p.z; } else { a.group.position.set(p.x, 0, p.z); }
      a.group.rotation.y = p.ry || 0;
      a.last = Date.now();
    }
    for (const [id, a] of remote) {
      // a missed presence tick is not a goodbye: keep the avatar for a while so emotes still land on it
      if (!seen.has(id) && Date.now() - (a.last || 0) > 12000) { plaza.scene.remove(a.group); remote.delete(id); }
    }
  }

  let lastSeenTs = 0;
  let initializedChat = false;
  const known = new Set();
  const joinedAt = performance.now();

  function connect() {
    if (!window.FundayRelay) { setTimeout(connect, 150); return; }
    FundayRelay.on('state', apply);
    FundayRelay.on('event', onEvent);
    FundayRelay.on('star', st => { if (st && st.name) window.__star = { name: st.name, week: st.ts }; });
    FundayRelay.on('votes', v => { votesDoc = v; renderVotes(); });
    votesDoc = FundayRelay.getVotes ? FundayRelay.getVotes() : null;
    FundayRelay.on('mod', m => {
      if (m && m.bans && FundayRelay.isBanned(myName())) {
        kicked = true;
        modOverlay('\u0627\u0646\u062a \u0645\u062a\u0634\u0627\u0644 \u0645\u0646 \u0627\u0644\u062d\u0641\u0644\u0629', 'You were removed from this room');
      }
    });
    if (FundayRelay.isBanned && FundayRelay.isBanned(myName())) {
      kicked = true;
      modOverlay('\u0627\u0646\u062a \u0645\u062a\u0634\u0627\u0644 \u0645\u0646 \u0627\u0644\u062d\u0641\u0644\u0629', 'You were removed from this room');
    }
  }

  function announce(text, sub, color, big) {
    window.__stageMsg = { text, sub: sub || '', color: color || '#ff2fd0', big: !!big, until: performance.now() + 5200 };
    if (window.__flash) window.__flash(0.5);
    pushFeed('FUN DAY', text + (sub ? ' · ' + sub : ''), 'sys');
  }

  function onEvent(d) {
    if (!d || !d.type) return;
    if (d.type === 'react') {
      if (d.id === pid) return;                 // we already drew ours
      const a = remote.get(d.id);
      if (a) popReaction(a.group, d.emoji);
      if (window.__peopleSound) window.__peopleSound('react');
      return;
    }
    if (d.type === 'show') {
      if (window.__setShow) window.__setShow(d.v);
      return;
    }
    if (d.type === 'stars') {
      if (window.__startStars) window.__startStars(d.seconds || 120);
      return;
    }
    if (d.type === 'star') {
      if (d.id && d.id !== pid) starTally(d.id, d.name);
      return;
    }
    if (d.type === 'lava') {
      if (window.__setLava) window.__lavaBroadcast = false, window.__setLava(d.on, d.seconds);
      window.__lavaBroadcast = true;
      return;
    }
    if (d.type === 'fireworks') {
      if (d.id === pid) return;
      try { if (window.__fireworks) window.__fireworks(); } catch (_) {}
      return;
    }
    if (d.type === 'dance') {
      if (d.id === pid) return;
      setDance(d.id, d.kind || null);
      return;
    }
    if (d.type === 'emote') {
      if (d.id === pid) return;
      let a = remote.get(d.id);
      if (!a && window.FundayRelay && FundayRelay.state) {
        // build the sender's avatar from their last known spot, so the emoji floats over them
        try {
          const st = FundayRelay.state() || {};
          const pl = (st.players || []).find(x => x.id === d.id);
          if (pl) { a = ensureRemote({ id: pl.id, name: pl.name, x: pl.x, z: pl.z, ry: pl.ry }); a.group.position.set(pl.x, 0, pl.z); a.last = Date.now(); }
        } catch (_) {}
      }
      if (a) { a.last = Date.now(); floatEmoji(a.group, d.kind); animateBody(a.group, d.kind); }
      // another player's sound rides the people bus: audible anywhere on the floor
      if (window.__peopleSound) window.__peopleSound(d.kind);
      if (window.__bumpHype) window.__bumpHype(4);
      return;
    }
    if (d.type === 'gphoto') {
      if (window.__groupPhoto) window.__groupPhoto();
      return;
    }
    if (d.type === 'spot') {
      if (window.__spotPlayer) window.__spotPlayer(d.id, d.name);
      return;
    }
    if (d.type === 'kick') {
      if (d.id === pid) {
        kicked = true;
        modOverlay('\u0627\u062a\u0634\u0627\u0644\u062a \u0645\u0646 \u0627\u0644\u062d\u0641\u0644\u0629', 'You were removed from the room');
        return;
      }
      const a = remote.get(d.id);
      if (a) { plaza.scene.remove(a.group); remote.delete(d.id); }
      if (d.name) pushFeed('FUN DAY', '\u0637\u0644\u0639 ' + d.name);
      return;
    }
    if (d.type === 'join') {
      if (d.id === pid) return;
      announce('\u0648\u0635\u0644 ' + (d.name || 'PLAYER'), 'ON THE FLOOR', '#ff2fd0', true);
      return;
    }
  }

  let lastPos = 0, lastPX = 1e9, lastPZ = 1e9;
  function presence() {
    if (!plaza || kicked) return;
    const p = plaza.player;
    const now = Date.now();
    // send on movement, not on a slow clock: everyone else should see you move, not teleport
    const moved = Math.abs(p.position.x - lastPX) + Math.abs(p.position.z - lastPZ) > 0.3;
    if (!moved && now - lastPos < 1600) return;
    if (now - lastPos < 300) return;
    lastPos = now; lastPX = p.position.x; lastPZ = p.position.z;
    if (window.FundayRelay) {
      const crew = window.__myCrew ? window.__myCrew() : null;
      FundayRelay.sendPresence({ id: pid, name: myName(), mu: crew ? crew.id : '', lk: window.__look || null, vip: window.__vipOn ? window.__vipOn() : false, x: +p.position.x.toFixed(2), z: +p.position.z.toFixed(2), ry: +p.rotation.y.toFixed(2) });
    }
  }

  let lastSend = 0;

  function send() {
    if (kicked) return;
    const text = input.value.trim();
    if (!text) return;
    const now = Date.now();
    if (now - lastSend < 900) { pushFeed('FUN DAY', 'بالراحة شوية · slow down'); return; }
    lastSend = now;
    // the sender sees their own message at once; the room can lag, the sender cannot
    pushFeed(myName(), text, 'own');
    try { if (plaza) showBubble(null, text, myName(), true); } catch (_) {}
    input.value = '';
    closeChat();   // sent: fold back into the pill
    if (window.FundayRelay) {
      FundayRelay.sendChat({ id: pid, name: myName(), text }).then(r => {
        if (r && r.ok === false && r.status === 429) pushFeed('FUN DAY', 'بالراحة شوية · slow down');
      }).catch(() => {});
    }
  }

  sendBtn.addEventListener('click', send);
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); send(); }
    e.stopPropagation();
  });
  input.addEventListener('keyup', e => e.stopPropagation());
  input.addEventListener('keypress', e => e.stopPropagation());

  // wait for the 3D scene, then animate bubbles
  const wait = setInterval(() => {
    if (window.__plaza) {
      plaza = window.__plaza;
      clearInterval(wait);
      connect();
      setInterval(presence, 400);
      presence();
      tick();
    }
  }, 120);

  /* ---------- emotes + quick chat ---------- */
  const ICON = {
    dance: '<path d="M9 18V6l9-2v11"/><circle cx="6.5" cy="18" r="2.6"/><circle cx="15.5" cy="15" r="2.6"/>',
    clap: '<path d="M7 13.5 10.5 4M12 13 15 3.5M16.5 13.5 19 6"/><path d="M5.5 14.5c1.5 4 5 5.5 7 5.5s4-1 5-3"/>',
    wave: '<path d="M8 12V6.5a1.6 1.6 0 0 1 3.2 0V11M11.2 11V5.5a1.6 1.6 0 0 1 3.2 0V11M14.4 11.2V7a1.6 1.6 0 0 1 3.2 0v7.5A6 6 0 0 1 12 20.5h-.6a5 5 0 0 1-4.4-2.6L5 14.4a1.7 1.7 0 0 1 2.9-1.7z"/>',
    heart: '<path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9z"/>',
    fire: '<path d="M12 3c3 4 5 5.5 5 9a5 5 0 0 1-10 0c0-2 1-3.2 2.4-4.6C10.8 6 12 4.6 12 3z"/><path d="M12 12c1.2 1.4 2 2.2 2 3.6a2 2 0 1 1-4 0c0-1.4.8-2.2 2-3.6z"/>'
  };
  /* ---------------- dances ----------------
     Four blocky moves on the avatar root (no new materials, no allocations per frame).
     A dance stops the moment the player moves, so it never fights the walk animation. */
  const DANCES = [
    { k: 'bounce', label: 'bounce', col: '#ff2fd0' },
    { k: 'sway', label: 'sway', col: '#22e6ff' },
    { k: 'jump', label: 'jump', col: '#ffd23f' },
    { k: 'clap', label: 'clap', col: '#a8ffcd' }
  ];
  const dancing = new Map();     // id -> { kind, t0, x, z }
  const DANCE_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="5.4" r="2.1"/><path d="M12 7.8v6.2M12 14l-2.6 6M12 14l2.6 6M6.6 10.4 12 9.4l5.4 1"/></svg>';
  const STOP_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><rect x="7" y="7" width="10" height="10" rx="1.6"/></svg>';

  function setDance(id, kind) {
    if (!kind) { dancing.delete(id); return; }
    const g = id === pid ? (plaza && plaza.player) : (remote.get(id) || {}).group;
    dancing.set(id, { kind: kind, t0: performance.now(), x: g ? g.position.x : 0, z: g ? g.position.z : 0 });
  }
  function dancePose(group, st, now) {
    const p = (now - st.t0) / 1000;
    let y = 0, rz = 0, sy = 1;
    if (st.kind === 'bounce') { y = Math.abs(Math.sin(p * 7)) * 0.24; rz = Math.sin(p * 7) * 0.07; }
    else if (st.kind === 'sway') { y = 0.05 + Math.sin(p * 3) * 0.05; rz = Math.sin(p * 3) * 0.22; }
    else if (st.kind === 'jump') { const j = Math.max(0, Math.sin(p * 4)); y = j * 0.45; sy = 1 - Math.max(0, 0.12 - j * 0.12); }
    else if (st.kind === 'clap') { y = Math.abs(Math.sin(p * 11)) * 0.1; rz = Math.sin(p * 11) * 0.13; }
    group.position.y = y;
    group.rotation.z = rz;
    group.scale.y = sy;
  }
  function stopDance(id, quiet) {
    const had = dancing.has(id);
    dancing.delete(id);
    const g = id === pid ? (plaza && plaza.player) : (remote.get(id) || {}).group;
    if (g) { g.position.y = 0; g.rotation.z = 0; g.scale.y = 1; }
    if (had && !quiet && id === pid && window.FundayRelay) {
      try { FundayRelay.sendEvent({ type: 'dance', id: pid, kind: null }); } catch (_) {}
    }
  }
  function doDance(kind) {
    if (!plaza) return;
    if (dancing.get(pid) && dancing.get(pid).kind === kind) { stopDance(pid); return; }   // tap again = stop
    setDance(pid, kind);
    if (window.FundayRelay) { try { FundayRelay.sendEvent({ type: 'dance', id: pid, kind: kind }); } catch (_) {} }
  }
  window.__dance = { doDance: doDance, stop: () => stopDance(pid), get active() { return dancing.size; }, get mine() { return (dancing.get(pid) || {}).kind || null; } };
  // fireworks on demand: same burst the party opens with, for the whole room, 15 s cooldown
  let lastFw = 0;
  const FW_MS = 15000;
  function doFireworks() {
    const now = Date.now();
    if (now - lastFw < FW_MS) return false;
    lastFw = now;
    try { if (window.__fireworks) window.__fireworks(); } catch (_) {}
    if (window.FundayRelay) { try { FundayRelay.sendEvent({ type: 'fireworks', id: pid }); } catch (_) {} }
    const b = document.querySelector('.emo.fw');
    if (b) { b.classList.add('cool'); setTimeout(() => b.classList.remove('cool'), FW_MS); }
    return true;
  }
  window.__fireworksButton = doFireworks;

  const EMOTES = [
    { k: 'dance' }, { k: 'clap' }, { k: 'wave' }, { k: 'heart' }, { k: 'fire' }
  ];
  const PHRASES = [
    { t: 'أهلاً يا شباب' },
    { t: 'الأغنية دي جامدة', icon: 'fire' },
    { t: 'تعالوا عند الاستيج' }
  ];

  const emoBtn = document.createElement('div');
  emoBtn.className = 'emobtn';
  emoBtn.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffe9fb" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M8.4 14.2c.9 1.5 2.2 2.2 3.6 2.2s2.7-.7 3.6-2.2"/><path d="M9.2 9.6h.01M14.8 9.6h.01"/></svg>';
  document.body.appendChild(emoBtn);

  const emoPanel = document.createElement('div');
  emoPanel.className = 'emopanel';
  const emoRow = document.createElement('div');
  emoRow.className = 'emorow';
  for (const em of EMOTES) {
    const b = document.createElement('div');
    b.className = 'emo';
    b.title = em.k;
    b.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffd9f6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + ICON[em.k] + '</svg>';
    b.addEventListener('click', () => { doEmote(em.k); emoPanel.classList.remove('on'); });
    emoRow.appendChild(b);
  }
  const phraseRow = document.createElement('div');
  phraseRow.className = 'emorow';
  for (const ph of PHRASES) {
    const b = document.createElement('div');
    b.className = 'qph';
    b.textContent = ph.t;
    if (ph.icon) {
      const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      sv.setAttribute('width', '13'); sv.setAttribute('height', '13');
      sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('fill', 'none');
      sv.setAttribute('stroke', '#ff7a1f'); sv.setAttribute('stroke-width', '1.9');
      sv.setAttribute('stroke-linejoin', 'round'); sv.style.marginRight = '5px';
      sv.innerHTML = ICON[ph.icon];
      b.prepend(sv);
    }
    b.addEventListener('click', () => { quickSay(ph.t); emoPanel.classList.remove('on'); });
    phraseRow.appendChild(b);
  }
  const danceRow = document.createElement('div');
  danceRow.className = 'emorow';
  for (const d of DANCES) {
    const b = document.createElement('div');
    b.className = 'emo dance';
    b.title = d.label;
    b.style.color = d.col;
    b.innerHTML = DANCE_ICON;
    b.addEventListener('click', () => { doDance(d.k); });
    danceRow.appendChild(b);
  }
  const stopB = document.createElement('div');
  stopB.className = 'emo stop';
  stopB.title = 'stop';
  stopB.style.color = '#ff9ad5';
  stopB.innerHTML = STOP_ICON;
  stopB.addEventListener('click', () => { stopDance(pid); });
  danceRow.appendChild(stopB);
  const fwB = document.createElement('div');
  fwB.className = 'emo fw';
  fwB.title = 'fireworks';
  fwB.style.color = '#ffd23f';
  fwB.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3v3.4M12 17.6V21M3 12h3.4M17.6 12H21M5.6 5.6l2.4 2.4M16 16l2.4 2.4M18.4 5.6 16 8M8 16l-2.4 2.4"/><circle cx="12" cy="12" r="2.6"/></svg>';
  fwB.addEventListener('click', (e) => { e.stopPropagation(); doFireworks(); });
  danceRow.appendChild(fwB);
  emoPanel.appendChild(emoRow);
  emoPanel.appendChild(danceRow);
  emoPanel.appendChild(phraseRow);
  document.body.appendChild(emoPanel);
  emoBtn.addEventListener('click', () => emoPanel.classList.toggle('on'));

  // a big icon that floats up and fades, drawn with paths so no emoji font is needed
  const floatTex = new Map();
  function drawIcon(kind) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 256;
    const g = cv.getContext('2d');
    const P = new Path2D(ICON[kind] || ICON.heart);
    g.save();
    g.translate(128, 128);
    g.scale(9, 9);
    g.translate(-12, -12);
    g.lineWidth = 1.6; g.lineJoin = 'round'; g.lineCap = 'round';
    const col = kind === 'heart' ? '#ff3d7f' : kind === 'fire' ? '#ff8a1f' : kind === 'clap' ? '#ffd23f' : kind === 'wave' ? '#3dffa2' : '#22e6ff';
    g.shadowColor = col; g.shadowBlur = 10;
    g.strokeStyle = col; g.stroke(P);
    g.fillStyle = col + '55'; g.fill(P);
    g.restore();
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }
  function floatEmoji(host, kind) {
    if (!host) return;
    if (!floatTex.has(kind)) floatTex.set(kind, drawIcon(kind));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: floatTex.get(kind), transparent: true, depthWrite: false }));
    sp.scale.set(2.0, 2.0, 1);
    sp.position.set(0, 2.7, 0);
    host.add(sp);
    rxLive.push({ sp, host, born: performance.now(), drift: (Math.random() - 0.5) * 0.3, big: true });
  }

  // short body animation on an avatar group
  const anims = [];
  function animateBody(group, kind) {
    if (!group) return;
    anims.push({ group, kind, born: performance.now(), base: group.position.y });
  }
  function tickAnims(now) {
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i];
      const t = (now - a.born) / 1200;
      if (t >= 1) { a.group.position.y = a.base; a.group.rotation.z = 0; anims.splice(i, 1); continue; }
      const w = Math.sin(t * Math.PI * (a.kind === 'dance' ? 6 : 4));
      if (a.kind === 'dance') { a.group.position.y = a.base + Math.abs(w) * 0.18; a.group.rotation.z = w * 0.14; }
      else if (a.kind === 'clap') { a.group.position.y = a.base + Math.abs(w) * 0.06; a.group.rotation.z = 0; }
      else if (a.kind === 'wave') { a.group.rotation.z = w * 0.22; a.group.position.y = a.base; }
      else { a.group.position.y = a.base + Math.max(0, w) * 0.26; }
    }
  }

  let lastEmote = 0;
  function doEmote(kind) {
    const now = Date.now();
    if (now - lastEmote < 500) return;
    lastEmote = now;
    if (window.FundayRelay) FundayRelay.sendEvent({ type: 'emote', id: pid, name: myName(), kind });
    if (plaza) { floatEmoji(plaza.player, kind); animateBody(plaza.player, kind); }
    if (window.__bumpHype) window.__bumpHype(7);
  }

  let lastQuick = 0;
  function quickSay(text) {
    const now = Date.now();
    if (now - lastQuick < 1200) return;
    lastQuick = now;
    showBubble(null, text, myName(), true);
    pushFeed(myName(), text, 'own');
    if (window.FundayRelay) FundayRelay.sendChat({ id: pid, name: myName(), text }).catch(() => {});
  }

  /* ---------- star leaderboard ---------- */
  const tally = new Map();
  const board = document.createElement('div');
  board.className = 'starb';
  document.body.appendChild(board);
  let boardUntil = 0;
  function renderBoard() {
    const rows = [...tally.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    if (!rows.length) { board.classList.remove('on'); return; }
    board.innerHTML = '<div class="sbt">⭐ نجوم الحفلة</div>' + rows.map(([, v], i) =>
      '<div class="sbr"><span>' + (i + 1) + '</span><b>' + String(v.name).slice(0, 14) + '</b><i>' + v.n + '</i></div>').join('');
    board.classList.add('on');
  }
  function starTally(id, name) {
    const e = tally.get(id) || { name: name || 'PLAYER', n: 0 };
    e.n++; e.name = name || e.name;
    tally.set(id, e);
    renderBoard();
    clearTimeout(boardUntil);
    boardUntil = setTimeout(() => board.classList.remove('on'), 9000);
  }
  window.__starTally = starTally;

  window.__chat = { remote, rx: rxLive, get count() { return remote.size; }, pid, doEmote, quickSay, starTally };

  function tick() {
    const t = performance.now();
    try { tickAnims(t); } catch (_) {}
    // dances: pose them each frame, and end a dance as soon as its player moves
    try {
      for (const [id, st] of dancing) {
        const g = id === pid ? (plaza && plaza.player) : (remote.get(id) || {}).group;
        if (!g) { dancing.delete(id); continue; }
        if (Math.abs(g.position.x - st.x) + Math.abs(g.position.z - st.z) > 0.16) { stopDance(id); continue; }
        dancePose(g, st, t);
      }
    } catch (_) {}
    if (ownBubble && t > ownBubbleUntil) {
      plaza.player.remove(ownBubble);
      ownBubble.material.map.dispose();
      ownBubble.material.dispose();
      ownBubble = null;
    }
    for (let i = rxLive.length - 1; i >= 0; i--) {
      const r = rxLive[i];
      const age = (t - r.born) / 1000;
      r.sp.position.y = 2.6 + age * 0.75;
      r.sp.position.x += r.drift * 0.006;
      const fade = age < 1.6 ? 1 : Math.max(0, 1 - (age - 1.6) / 1.1);
      r.sp.material.opacity = fade;
      if (age > 2.8) {
        r.host.remove(r.sp);
        r.sp.material.dispose();
        rxLive.splice(i, 1);
      }
    }
    for (const a of remote.values()) {
      if (a.bubble && t > a.bubbleUntil) {
        a.group.remove(a.bubble);
        a.bubble.material.map.dispose();
        a.bubble.material.dispose();
        a.bubble = null;
      }
    }
    requestAnimationFrame(tick);
  }
})();
