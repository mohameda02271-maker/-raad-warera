/* FUNDAY transport.
   Uses the plaza server (/api/*) when one is serving the page.
   Falls back to a public MQTT relay (HiveMQ, no account) on static hosting.
   Emits one normalized state object either way:
   { serverNow, paused, positionMs, current, playlist, chat[], players[] } */
window.FundayRelay = (function () {
  const listeners = {};
  const params = new URLSearchParams(location.search);
  const ROOM = (params.get('room') || 'plaza-01').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const BASE = 'funday/v2/' + ROOM;
  const YT_ENABLED = false;   // YouTube tracks off for tonight; the code stays behind this flag
  const RELAY_URL = 'wss://broker.hivemq.com:8884/mqtt';   // public fallback, always last

  // Brokers to try, in order. A private broker is set by localStorage `fundayBroker`
  // or window.FUNDAY_BROKER; the public relay stays at the end as the safety net.
  function brokerList() {
    const out = [];
    try {
      const raw = localStorage.getItem('fundayBroker');
      if (raw) { const c = JSON.parse(raw); if (c && c.url) out.push(c); }
    } catch (_) {}
    if (window.FUNDAY_BROKER && window.FUNDAY_BROKER.url) out.push(window.FUNDAY_BROKER);
    // the broker that worked last time goes first: a cold Railway edge can take ~8s
    // on the first handshake, so anything already proven gets no waiting behind it
    try {
      const good = localStorage.getItem('fundayBrokerGood');
      // never let the public safety net become the remembered favourite: that would
      // make one bad handshake permanent, and the private broker would never come back
      if (good && good !== RELAY_URL) out.sort((a, b) => (b.url === good ? 1 : 0) - (a.url === good ? 1 : 0));
      else if (good === RELAY_URL) localStorage.removeItem('fundayBrokerGood');
    } catch (_) {}
    // one relay, tried once: the dead private host is not in the list at all, and the
    // same url never appears twice, so nothing can wait behind a broker that is gone
    const DEAD = ['wss://funday-broker-production.up.railway.app/'];
    const seen = new Set();
    const clean = [];
    for (const b of out) {
      if (!b || !b.url || DEAD.indexOf(b.url) >= 0 || seen.has(b.url)) continue;
      seen.add(b.url); clean.push(b);
    }
    if (!seen.has(RELAY_URL)) clean.push({ url: RELAY_URL });
    return clean;
  }
  const BROKERS = brokerList();
  let brokerIdx = 0;
  let privateRetry = null;

  let mode = 'probe';
  const bans = new Set();
  let client = null;
  let offset = 0;              // relay clock - local clock
  let lastMusic = null;
  let lastRev = -1, lastAt = 0;
  let lastCinema = null;                  // cinema mode: one film for the whole room
  let lastInter = null, lastRate = null;
  let lastSeats = {};                    // who sits where in the hall: id -> seat index
  let lastHall = null;                    // which room the whole party is in: party | cinema
  let lastHallRev = -1, lastHallAt = 0;
  let lastCineRev = -1, lastCineAt = 0;          // monotonic ordering: older state never wins
  // exactly one source of truth: only the DJ client (the one that unlocked with the code) publishes track state
  function isDj() { try { return !!localStorage.getItem('fundayDj'); } catch (_) { return false; } }
  let lastVotes = null;
  let chatLog = [];
  const players = new Map();
  let myId = '';

  function on(kind, fn) { (listeners[kind] = listeners[kind] || []).push(fn); return fn; }
  function emit(kind, v) { (listeners[kind] || []).forEach(f => { try { f(v); } catch (_) {} }); }

  function setOffset(relayNow) {
    const d = Number(relayNow) - Date.now();
    if (isFinite(d) && Math.abs(d) < 86400000) offset = d;
  }

  function activePlayers() {
    const now = Date.now();
    const out = [];
    for (const p of players.values()) if (now - p.ts < 20000) out.push(p);
    return out;
  }

  function musicPosition(m) {
    if (!m) return 0;
    if (m.paused) return Math.max(0, Number(m.positionMs) || 0);
    return Math.max(0, (Number(m.positionMs) || 0) + (Date.now() + offset) - (Number(m.at) || Date.now()));
  }

  // The room's playlist lives in the retained doc. If that doc is ever missing (a new broker,
  // a wiped volume, a fresh room) the page still has the full list instead of silence.
  // The house film: a feature hosted in this repo, free-licensed (Sintel, Blender Foundation,
  // CC BY 3.0). It is what the hall opens on when nobody has set a film, and what the player
  // falls back to when a link cannot play. No film is downloaded or mirrored from anywhere.
  const HOUSE_FILM = 'films/sintel.mp4';

  const DEFAULT_PLAYLIST = [
    {"id": "t1", "title": "هنا القاهرة", "artist": "عنبة", "url": "audio/hena-elqahira.mp3", "duration": 190},
    {"id": "t2", "title": "أنا مش ديلار يا حكومة", "artist": "إسلام كابونجا", "url": "audio/ana-mesh-dellar.mp3", "duration": 277},
    {"id": "t3", "title": "بعبع دايرتي", "artist": "مصطفى الجن وهادي الصغير", "url": "audio/bob3-dairty.mp3", "duration": 201},
    {"id": "t4", "title": "ستاموني", "artist": "شهاب ودي جي توتي", "url": "audio/satamoni.mp3", "duration": 225},
    {"id": "t5", "title": "نانو", "artist": "توليت مع ساينت ليفانت", "url": "audio/nano.mp3", "duration": 261},
    {"id": "t7", "title": "الحظ", "artist": "ويجز", "url": "audio/el-hazz.mp3", "duration": 164},
    {"id": "t8", "title": "الشباب نباره علي الحصنه", "artist": "حمو المرشدي", "url": "audio/el-shabab-nara.mp3", "duration": 146},
    {"id": "t9", "title": "طب بحبك", "artist": "حمو المرشدي", "url": "audio/tab-bahebak.mp3", "duration": 161},
    {"id": "t10", "title": "امارة (لايف)", "artist": "Lege-Cy x POLYYY", "url": "audio/amara-live.mp3", "duration": 244.84},
    {"id": "t12", "title": "مراية الحب", "artist": "تامر عاشور", "url": "audio/merayt-el-hob.mp3", "duration": 243.01},
    {"id": "t11", "title": "لو تعرف", "artist": "رامي صبري", "url": "audio/law-tearaf.mp3", "duration": 204.47},
  ];

  function snapshot() {
    const m = lastMusic;
    const pl = (m && m.playlist && m.playlist.length) ? m.playlist : DEFAULT_PLAYLIST;
    const cur = m && m.trackId ? pl.find(t => t.id === m.trackId) || null : null;
    return {
      serverNow: Date.now() + offset,
      rev: (m && m.rev) || 0,
      paused: m ? !!m.paused : true,
      positionMs: musicPosition(m),
      current: cur,
      playlist: pl,
      hall: (lastHall && lastHall.mode) || 'party',   // a plain string: every client switches on it
      cinema: cinemaSnapshot(),
      chat: chatLog.slice(-12),
      players: activePlayers(),
      mode: mode
    };
  }

  function cinemaPosition(c) {
    if (!c) return 0;
    if (c.paused) return Math.max(0, Number(c.positionMs) || 0);
    return Math.max(0, (Number(c.positionMs) || 0) + (Date.now() + offset) - (Number(c.at) || Date.now()));
  }

  function hallSnapshot() {
    return { hall: (lastHall && lastHall.mode) || 'party', rev: (lastHall && lastHall.rev) || 0 };
  }

  function cinemaSnapshot() {
    const c = lastCinema;
    return {
      on: c ? !!c.on : false,
      url: (c && c.url) || '',
      paused: c ? !!c.paused : true,
      positionMs: cinemaPosition(c),
      serverNow: Date.now() + offset,
      quality: (c && c.quality) || 'orig',
      rev: (c && c.rev) || 0
    };
  }

  let lastPush = 0;
  function pushState(force) {
    const t = Date.now();
    if (!force && t - lastPush < 250) return;   // other players' avatars move smoothly, not in steps
    lastPush = t;
    emit('state', snapshot());
  }

  /* ---------------- server mode ---------------- */
  function startServer() {
    fetchState();
    setInterval(fetchState, 4000);
    try {
      const es = new EventSource('/api/events');
      es.onmessage = ev => {
        try {
          const s = JSON.parse(ev.data);
          offset = s.serverNow - Date.now();
          emit('state', s);
        } catch (_) {}
      };
    } catch (_) {}
    pushState();
  }
  async function fetchState() {
    try {
      const r = await fetch('/api/state', { cache: 'no-store' });
      if (!r.ok) return;
      const s = await r.json();
      offset = s.serverNow - Date.now();
      emit('state', s);
    } catch (_) {}
  }

  /* ---------------- relay mode ---------------- */
  function startRelay() {
    if (typeof mqtt === 'undefined') { console.warn('mqtt client missing'); return; }
    const cfg = BROKERS[brokerIdx] || { url: RELAY_URL };
    const opts = {
      clientId: 'fd_' + Math.random().toString(16).slice(2, 10),
      keepalive: 30,
      reconnectPeriod: 2500,
      connectTimeout: 30000,
      clean: true
    };
    if (cfg.user) opts.username = cfg.user;
    if (cfg.pass) opts.password = cfg.pass;
    client = mqtt.connect(cfg.url, opts);
    // if this broker never answers, fall through to the next one (the public relay last)
    let settled = false;
    const giveUp = setTimeout(() => {
      if (settled) return;
      if (brokerIdx < BROKERS.length - 1) {
        brokerIdx++;
        try { client.end(true); } catch (_) {}
        console.warn('funday: broker ' + cfg.url + ' did not answer, trying the next one');
        startRelay();
      }
    }, 32000);   // measured: 8.5s idle, 14s+ while the 3D scene is loading; the client's own timeout must not fire first
    client.on('connect', () => {
      settled = true; clearTimeout(giveUp);
      try { if (cfg.url !== RELAY_URL) localStorage.setItem('fundayBrokerGood', cfg.url); } catch (_) {}
      // a page that fell back to the public relay keeps trying the private broker in the
      // background: a slow handshake must not split the room in two for the whole night
      if (cfg.url === RELAY_URL && BROKERS.length > 1 && !privateRetry) {
        privateRetry = setTimeout(() => {
          privateRetry = null;
          if (mode !== 'relay' || brokerIdx !== BROKERS.length - 1) return;
          try { client.end(true); } catch (_) {}
          brokerIdx = 0;
          startRelay();
        }, 45000);
      }
      emit('status', { connected: true, mode: 'relay', broker: cfg.url });
      client.subscribe(BASE + '/#', { qos: 0 });
      // A room nobody has set up yet still opens on a film, so the hall plays a picture
      // without anyone typing the DJ code: the retained docs are only written when the room
      // has none at all. Once a film is chosen (or deliberately switched off) the retained
      // doc is the truth and this never fires again.
      setTimeout(() => {
        if (!client || !client.connected) return;
        if (!lastCinema) {
          publishCinema({ on: true, url: HOUSE_FILM, paused: false, positionMs: 0,
                          quality: 'orig', rev: Date.now(), at: Date.now() });
        }
        if (!lastHall) {
          const doc = { mode: 'cinema', rev: Date.now(), at: Date.now() };
          lastHall = doc; lastHallRev = doc.rev; lastHallAt = doc.at;
          client.publish(BASE + '/hall', JSON.stringify(doc), { qos: 0, retain: true });
          pushState(true);
        }
      }, 4000);
      client.publish(BASE + '/hello', JSON.stringify({ t: 'hello', id: myId }), { qos: 0 });
    });
    client.on('close', () => emit('status', { connected: false, mode: 'relay' }));
    client.on('error', (err) => {
      if (settled) return;
      // a real rejection (wrong password, unknown user) will never fix itself: move on now.
      // anything else waits for the giveUp timer, so a slow handshake is not mistaken for a dead broker.
      const hard = /not authorized|unauthor|bad user|bad username|password/i.test(String(err && err.message || ''));
      if (!hard) return;
      if (brokerIdx < BROKERS.length - 1) {
        brokerIdx++;
        clearTimeout(giveUp);
        try { client.end(true); } catch (_) {}
        startRelay();
      }
    });
    client.on('message', (topic, payload) => {
      let d;
      try { d = JSON.parse(payload.toString()); } catch (_) { return; }
      const leaf = topic.split('/').pop();
      if (leaf === 'presence' && d.id) {
        players.set(d.id, { id: d.id, name: d.name, x: d.x, z: d.z, ry: d.ry, ts: Date.now() });
      } else if (leaf === 'hype' && typeof d.v === 'number') {
        emit('hype', d);
      } else if (leaf === 'chat' && d.text) {
        chatLog.push({ id: d.mid || String(Math.random()).slice(2), pid: d.id, name: d.name, text: d.text, ts: Number(d.ts) || Date.now() });
        if (chatLog.length > 200) chatLog.splice(0, chatLog.length - 200);
        emit('chat', d);
      } else if (leaf === 'evt' && d.type) {
        emit('event', d);
      } else if (leaf === 'vote' && d.items) {
        lastVotes = d;
        emit('votes', d);
      } else if (leaf === 'bill' && d.imgs) {
        lastBill = d;
        emit('bill', d);
      } else if (leaf === 'star' && d.name) {
        emit('star', d);
      } else if (leaf === 'kick' && d.id) {
        emit('event', { type: 'kick', id: d.id, name: d.name, ts: d.ts });
      } else if (leaf === 'ban' && d.names) {
        bans.clear();
        for (const n of d.names) bans.add(String(n).toLowerCase());
        emit('mod', { bans: [...bans] });
        pushState();
      } else if (leaf === 'music' && d.playlist) {
        const rv = Number(d.rev) || 0, at = Number(d.at) || 0;
        if (rv < lastRev || (rv === lastRev && at <= lastAt)) return;   // stale or out of order: ignore
        lastRev = rv; lastAt = at;
        lastMusic = d;
        if (Date.now() - at < 5000) setOffset(d.at);   // only a fresh publish carries the relay clock
      } else if (leaf === 'inter') {
        lastInter = d;
        emit('inter', d);
      } else if (leaf === 'rate' && d.votes) {
        lastRate = d;
        emit('rate', d);
      } else if (leaf === 'seats' && d.seats) {
        lastSeats = d.seats;
        emit('seats', d.seats);
      } else if (leaf === 'hall' && d.mode) {
        const rv = Number(d.rev) || 0, at = Number(d.at) || 0;
        if (rv < lastHallRev || (rv === lastHallRev && at <= lastHallAt)) return;
        lastHallRev = rv; lastHallAt = at;
        lastHall = d;
      } else if (leaf === 'cinema' && d.url !== undefined) {
        const rv = Number(d.rev) || 0, at = Number(d.at) || 0;
        if (rv < lastCineRev || (rv === lastCineRev && at <= lastCineAt)) return;   // stale never wins
        lastCineRev = rv; lastCineAt = at;
        lastCinema = d;
        if (Date.now() - at < 5000) setOffset(d.at);   // a stale retained doc must not shift our clock
      } else if (leaf === 'timeq') {
        // a client asked for the relay clock
        if (d.to && d.to !== myId && d.from) {
          client.publish(BASE + '/timer', JSON.stringify({ t: 'timer', to: d.from, t0: d.t0, t1: Date.now() }), { qos: 0 });
        }
      } else if (leaf === 'timer' && d.to === myId) {
        const rtt = Date.now() - d.t0;
        setOffset(Number(d.t1) + rtt / 2);
      }
      pushState();
    });
    setInterval(() => pushState(true), 2000);
    setInterval(() => {
      if (client && client.connected && myId) {
        client.publish(BASE + '/timeq', JSON.stringify({ t: 'timeq', from: myId, to: '*', t0: Date.now() }), { qos: 0 });
      }
    }, 25000);
    pushState();
  }

  /* ---------------- public API ---------------- */
  const ready = fetch('/api/state', { cache: 'no-store' })
    .then(r => (r.ok ? r.json() : null))
    .then(j => {
      if (j && j.serverNow) { mode = 'server'; startServer(); }
      else { mode = 'relay'; startRelay(); }
      emit('ready', mode);
      return mode;
    })
    .catch(() => { mode = 'relay'; startRelay(); emit('ready', mode); return mode; });

  function publishHype(v, reset) {
    const payload = { t: 'h', v: Math.max(0, Math.min(100, Number(v) || 0)), reset: !!reset, at: Date.now(), pid: myId };
    if (client && client.connected) client.publish(BASE + '/hype', JSON.stringify(payload), { qos: 0 });
  }

  function sendPresence(p) {
    myId = p.id;
    if (mode === 'server') {
      fetch('/api/presence', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) }).catch(() => {});
    } else if (client && client.connected) {
      client.publish(BASE + '/presence', JSON.stringify(Object.assign({ t: 'p' }, p)), { qos: 0 });
    }
  }

  function sendEvent(o) {
    const ev = Object.assign({ t: 'e', id: o.id || myId, ts: Date.now() }, o);
    if (mode === 'server') {
      return fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ev) }).catch(() => {});
    }
    if (client && client.connected) client.publish(BASE + '/evt', JSON.stringify(ev), { qos: 0 });
    return Promise.resolve(ev);
  }

  function castVote(trackId, meta, pid) {
    const doc = lastVotes ? JSON.parse(JSON.stringify(lastVotes)) : { items: [], rev: 0 };
    if (!doc.items) doc.items = [];
    let it = doc.items.find(x => x.id === trackId);
    if (!it) {
      it = { id: trackId, title: (meta && meta.title) || trackId, artist: (meta && meta.artist) || '', votes: [] };
      doc.items.push(it);
    }
    const i = it.votes.indexOf(pid);
    if (i > -1) it.votes.splice(i, 1); else it.votes.push(pid);
    doc.rev = (doc.rev || 0) + 1;
    doc.t = 'v';
    doc.at = Date.now();
    lastVotes = doc;
    if (mode === 'server') {
      fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'vote' }, doc)) }).catch(() => {});
    } else if (client && client.connected) {
      client.publish(BASE + '/vote', JSON.stringify(doc), { qos: 0, retain: true });
    }
    emit('votes', doc);
    return doc;
  }

  function getVotes() { return lastVotes; }

  // open or close a voting round (admin); retained so late joiners see the same state
  function setVoteOpen(open, minutes) {
    const doc = lastVotes ? JSON.parse(JSON.stringify(lastVotes)) : { items: [], rev: 0 };
    doc.open = !!open;
    doc.ends = open ? Date.now() + Math.max(1, minutes || 3) * 60000 : 0;
    doc.rev = (doc.rev || 0) + 1;
    doc.t = 'v';
    doc.at = Date.now();
    lastVotes = doc;
    if (mode === 'server') {
      fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'vote' }, doc)) }).catch(() => {});
    } else if (client && client.connected) {
      client.publish(BASE + '/vote', JSON.stringify(doc), { qos: 0, retain: true });
    }
    emit('votes', doc);
    return doc;
  }

  let lastBill = null;

  // billboard images: a small list of data-URL images, retained so late joiners get them
  function publishBillboard(imgs) {
    const doc = { imgs: (imgs || []).slice(0, 3), at: Date.now() };
    lastBill = doc;
    if (mode === 'server') {
      fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'bill' }, doc)) }).catch(() => {});
    } else if (client && client.connected) {
      client.publish(BASE + '/bill', JSON.stringify(doc), { qos: 0, retain: true });
    }
    emit('bill', doc);
    return doc;
  }
  function getBillboard() { return lastBill; }

  function sendStar(name) {
    const msg = { t: 's', name: String(name || '').slice(0, 24), ts: Date.now() };
    if (mode === 'server') {
      return fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'star' }, msg)) }).catch(() => {});
    }
    if (client && client.connected) client.publish(BASE + '/star', JSON.stringify(msg), { qos: 0, retain: true });
    emit('star', msg);
    return Promise.resolve(msg);
  }

  function sendKick(id, name) {
    const msg = { t: 'k', id, name: name || '', ts: Date.now() };
    if (mode === 'server') {
      return fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'kick' }, msg)) }).catch(() => {});
    }
    if (client && client.connected) client.publish(BASE + '/kick', JSON.stringify(msg), { qos: 0 });
    return Promise.resolve(msg);
  }

  function sendBan(name) {
    const n = String(name || '').trim();
    if (!n) return Promise.resolve({ error: 'empty' });
    bans.add(n.toLowerCase());
    const msg = { t: 'b', names: [...bans], ts: Date.now() };
    if (mode === 'server') {
      return fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'ban' }, msg)) }).catch(() => {});
    }
    if (client && client.connected) client.publish(BASE + '/ban', JSON.stringify(msg), { qos: 0, retain: true });
    emit('mod', { bans: [...bans] });
    return Promise.resolve(msg);
  }

  function isBanned(name) { return bans.has(String(name || '').trim().toLowerCase()); }
  function getBans() { return [...bans]; }

  function sendChat(p) {
    myId = p.id;
    if (mode === 'server') {
      return fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) })
        .then(r => r.json().catch(() => ({})).then(j => ({ ok: r.ok, status: r.status, body: j })));
    }
    const msg = { t: 'c', mid: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), id: p.id, name: p.name, text: p.text, ts: Date.now() };
    if (client && client.connected) client.publish(BASE + '/chat', JSON.stringify(msg), { qos: 0 });
    return Promise.resolve({ ok: true, status: 200, body: msg });
  }

  // admin publishes the whole music document; clients read it retained
  function publishMusic(doc) {
    if (!isDj()) return Promise.resolve({ error: 'dj only' });
    const rev = Math.max(Date.now(), lastRev + 1);   // wall-clock rev: comparable across clients
    const payload = Object.assign({}, doc, { at: Date.now(), rev: rev, t: 'm' });
    lastRev = rev; lastAt = payload.at;
    lastMusic = payload;
    offset = 0;
    if (mode === 'server') {
      return fetch('/api/admin/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-admin-code': doc.code || '' },
        body: JSON.stringify(doc.cmd || {})
      }).then(r => r.json());
    }
    if (client && client.connected) {
      client.publish(BASE + '/music', JSON.stringify(payload), { qos: 0, retain: true });
    }
    pushState();
    return Promise.resolve(snapshot());
  }

  function adminCommand(cmd, code) {
    if (mode === 'relay' && !isDj()) return Promise.resolve({ error: 'dj only' });
    if (mode === 'server') {
      return fetch('/api/admin/command', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-admin-code': code },
        body: JSON.stringify(cmd)
      }).then(r => r.json());
    }
    // relay: derive the next doc from the last retained one.
    // Never invent an empty doc: publishing one would wipe the room's playlist.
    if (!lastMusic) return Promise.resolve({ error: 'music not loaded yet' });
    const m = lastMusic;
    const pl = (m.playlist || []).slice();
    const pos = musicPosition(m);
    const doc = { playlist: pl, trackId: m.trackId, paused: m.paused, positionMs: pos, rev: m.rev || 0 };
    const a = cmd.action;
    if (a === 'play') {
      const t = pl.find(x => x.id === cmd.id);
      if (!t) return Promise.resolve({ error: 'no such track' });
      doc.trackId = t.id; doc.paused = false; doc.positionMs = 0;
    } else if (a === 'pause') {
      doc.paused = true; doc.positionMs = pos;
    } else if (a === 'resume') {
      if (doc.trackId) { doc.paused = false; doc.positionMs = pos; }
      else if (pl.length) { doc.trackId = pl[0].id; doc.paused = false; doc.positionMs = 0; }
    } else if (a === 'next' || a === 'prev') {
      const i = pl.findIndex(x => x.id === doc.trackId);
      const j = i === -1 ? 0 : (i + (a === 'next' ? 1 : -1) + pl.length) % pl.length;
      if (pl[j]) { doc.trackId = pl[j].id; doc.paused = false; doc.positionMs = 0; }
    } else if (a === 'quality') {
      // the picture quality is a room decision, not a per-phone one: it rides in the same doc
      doc.quality = String(cmd.quality || 'orig').slice(0, 12);
      doc.on = !!doc.url;
    } else if (a === 'seek') {
      doc.positionMs = Math.max(0, Number(cmd.positionMs) || 0);
    } else if (a === 'move') {
      const i = pl.findIndex(x => x.id === cmd.id);
      if (i > -1) {
        const [it] = pl.splice(i, 1);
        pl.splice(Math.max(0, Math.min(pl.length, Number(cmd.index) || 0)), 0, it);
      }
    } else if (a === 'addyt') {
      if (!YT_ENABLED) return Promise.resolve({ error: 'youtube disabled' });
      // a YouTube track lives beside the local files: same playlist, its own player
      const vid = String(cmd.videoId || '').replace(/[^A-Za-z0-9_-]/g, '');
      if (vid.length < 6) return Promise.resolve({ error: 'bad video id' });
      const id = 'yt-' + vid;
      if (!pl.some(x => x.id === id)) {
        pl.push({ id: id, title: cmd.title || 'YouTube', artist: 'YouTube', yt: vid, duration: 0 });
      }
      doc.trackId = id; doc.paused = false; doc.positionMs = 0;
    } else if (a === 'remove') {
      const i = pl.findIndex(x => x.id === cmd.id);
      if (i > -1) pl.splice(i, 1);
      if (doc.trackId === cmd.id) { doc.trackId = pl[0] ? pl[0].id : null; doc.paused = !pl.length; doc.positionMs = 0; }
    }
    doc.playlist = pl;
    return publishMusic(doc);
  }

  // cinema: retained doc so a late joiner lands on the same second of the film
  function publishCinema(doc) {
    lastCinema = doc;
    lastCineRev = Number(doc.rev) || 0; lastCineAt = Number(doc.at) || 0;
    if (mode === 'server') {
      fetch('/api/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ type: 'cinema' }, doc)) }).catch(() => {});
    } else if (client && client.connected) {
      client.publish(BASE + '/cinema', JSON.stringify(doc), { qos: 0, retain: true });
    }
    pushState(true);
    return Promise.resolve(snapshot());
  }

  // only the DJ client may drive the film: everyone else can only watch
  function cinemaCommand(cmd) {
    if (mode === 'relay' && !isDj()) return Promise.resolve({ error: 'dj only' });
    const c = lastCinema || { on: false, url: '', paused: true, positionMs: 0, rev: 0 };
    // `at` is stamped with the publishing client's own clock, so elapsed time is
    // measured against Date.now(), not against the relay offset (which can be stale)
    const pos = c.paused ? Math.max(0, Number(c.positionMs) || 0)
      : Math.max(0, (Number(c.positionMs) || 0) + (Date.now() - (Number(c.at) || Date.now())));
    const doc = { on: !!c.on, url: c.url || '', paused: !!c.paused, positionMs: pos, quality: c.quality || 'orig', rev: Date.now(), at: Date.now() };
    const a = cmd && cmd.action;
    if (a === 'set') {
      const u = String(cmd.url || '').trim();
      if (!u) return Promise.resolve({ error: 'no url' });
      doc.url = u; doc.on = true; doc.paused = false; doc.positionMs = 0;
    } else if (a === 'on') {
      if (!doc.url) return Promise.resolve({ error: 'no film' });
      doc.on = true; doc.paused = false;
    } else if (a === 'off') {
      doc.on = false; doc.paused = true; doc.positionMs = 0;
    } else if (a === 'play') {
      if (!doc.url) return Promise.resolve({ error: 'no film' });
      doc.on = true; doc.paused = false;
    } else if (a === 'pause') {
      doc.on = true; doc.paused = true;
    } else if (a === 'quality') {
      // the picture quality is a room decision, not a per-phone one: it rides in the same doc
      doc.quality = String(cmd.quality || 'orig').slice(0, 12);
      doc.on = !!doc.url;
    } else if (a === 'seek') {
      doc.positionMs = Math.max(0, Number(cmd.positionMs) || 0);
    } else {
      return Promise.resolve({ error: 'bad action' });
    }
    return publishCinema(doc);
  }

  // intermission: one retained doc, so everyone sees the same break and the same clock
  function setIntermission(minutes) {
    const m = Number(minutes) || 0;
    const doc = m > 0 ? { on: true, ends: Date.now() + m * 60000, rev: Date.now() } : { on: false, ends: 0, rev: Date.now() };
    lastInter = doc;
    if (client && client.connected) client.publish(BASE + '/inter', JSON.stringify(doc), { qos: 0, retain: true });
    emit('inter', doc);
    return Promise.resolve(doc);
  }
  const getInter = () => lastInter;

  // star rating: one vote per person per film, in the same retained pattern
  function rateFilm(filmId, stars, pid) {
    const doc = { film: String(filmId || ''), votes: Object.assign({}, (lastRate && lastRate.votes) || {}), rev: Date.now() };
    if (lastRate && lastRate.film && lastRate.film !== doc.film) doc.votes = {};
    doc.votes[pid] = Math.max(1, Math.min(5, Number(stars) || 0));
    lastRate = doc;
    if (client && client.connected) client.publish(BASE + '/rate', JSON.stringify(doc), { qos: 0, retain: true });
    emit('rate', doc);
    return Promise.resolve(doc);
  }
  const getRate = () => lastRate;

  // seat picking: a viewer's seat rides in one retained doc, so a late joiner
  // sees who is sitting where without anyone repeating it
  function pickSeat(index) {
    const i = Number(index);
    if (!isFinite(i) || i < 0) return Promise.resolve(lastSeats);
    lastSeats = Object.assign({}, lastSeats);
    lastSeats[myId] = i;
    if (client && client.connected) {
      client.publish(BASE + '/seats', JSON.stringify({ seats: lastSeats, rev: Date.now() }), { qos: 0, retain: true });
    }
    emit('seats', lastSeats);
    return Promise.resolve(lastSeats);
  }
  function getSeats() { return lastSeats; }

  // the admin picks the room everyone is in: the plaza, or the cinema hall
  function setHall(which) {
    if (which !== 'cinema' && which !== 'party') return Promise.resolve({ error: 'bad mode' });
    if (mode === 'relay' && !isDj()) return Promise.resolve({ error: 'dj only' });
    const doc = { mode: which, rev: Date.now(), at: Date.now() };
    lastHall = doc; lastHallRev = doc.rev; lastHallAt = doc.at;
    if (client && client.connected) client.publish(BASE + '/hall', JSON.stringify(doc), { qos: 0, retain: true });
    // going back to the party must stop the film for everyone, not just hide it:
    // the doc keeps its url and place, so the DJ can resume where it stopped
    if (which === 'party' && lastCinema && lastCinema.on) {
      const c = lastCinema;
      const pos = c.paused ? Math.max(0, Number(c.positionMs) || 0)
        : Math.max(0, (Number(c.positionMs) || 0) + (Date.now() - (Number(c.at) || Date.now())));
      publishCinema({ on: false, url: c.url || '', paused: true, positionMs: pos,
                      quality: c.quality || 'orig', rev: Date.now(), at: Date.now() });
    }
    pushState(true);
    return Promise.resolve({ ok: true, hall: which });
  }

  function state() { return snapshot(); }
  function getMode() { return mode; }
  function getRoom() { return ROOM; }
  function getClient() { return client; }
  function getBroker() { return (BROKERS[brokerIdx] || {}).url || RELAY_URL; }

  // A measuring client reports its own numbers into the room so they can be read
  // back without a browser sitting on the page. Nothing else uses this topic.
  function reportMetrics(m) {
    if (!client || !client.connected) return false;
    try {
      client.publish(BASE + '/metrics', JSON.stringify(Object.assign({ id: myId, t: Date.now() }, m || {})), { qos: 0 });
      return true;
    } catch (_) { return false; }
  }

  return { on, ready, isDj, publishHype, sendPresence, sendChat, sendEvent, sendKick, sendBan, sendStar, castVote, getVotes, setVoteOpen, publishBillboard, getBillboard, isBanned, getBans, publishMusic, publishCinema, cinemaCommand, setHall, pickSeat, getSeats, setIntermission, getInter, rateFilm, getRate, getHall: () => hallSnapshot(), getCinema: () => cinemaSnapshot(), adminCommand, state, getMode, getRoom, getClient, getBroker, reportMetrics, getOffset: () => offset };
})();
