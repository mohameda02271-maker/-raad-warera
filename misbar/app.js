/* build stamp + stale-tab guard: a phone browser that kept an old app.js would
   keep showing old bugs, so every load checks a tiny uncached file and, if the
   deployed build is newer, reloads once with a cache-busting parameter. */
const BUILD = "20270101-2055";
(async () => {
  try {
    const r = await fetch("ver.txt", { cache: "no-store" });
    if (!r.ok) return;
    const remote = (await r.text()).trim();
    if (!remote || remote === BUILD) return;
    const u = new URL(location.href);
    if (u.searchParams.get("_b") === remote) return;
    u.searchParams.set("_b", remote);
    location.replace(u.toString());
  } catch (_) { /* offline or blocked: the page runs as loaded */ }
})();
/* MISBAR v2 — slice 1: engine core + لاعبك
   Data: WarEra Dev API only (apidev.warera.io). No main-server reads.
   Every number shown is either returned by the API or derived from API values,
   and each derived number names the API value it was checked against. */

const API = "https://apidev.warera.io/trpc";
const state = { player: null, gear: null, config: null, reqs: 0, procs: 0 };

/* ---------- api: one batched request per tick ----------------------------
   Contract checked against @wareraprojects/api 0.5.0 and the endpoint explorer
   (warera.realmarijn.nl/api-explorer), then against the live Dev server:
   - every read is a GET; a batch is /trpc/a,b?batch=1&input={"0":..,"1":..}
     and answers one array of {result:{data}} / {error:{...}} in call order;
   - a void-input procedure is sent with no input key at all (the server answers
     400 "Expected void, received object" if it gets one);
   - the server reports its window in ratelimit-limit / ratelimit-policy (w=60) /
     ratelimit-remaining / ratelimit-reset, and counts a batch as one request;
     this layer follows those headers instead of a fixed local bucket. */
const VOID_PROCS = new Set([
  "gameConfig.getGameConfig", "gameStat.getPpMoneyValue", "country.getAllCountries",
  "region.getRegionsObject", "itemTrading.getPrices",
]);
const rl = { limit: 100, windowSec: 60, remaining: 100, resetAt: 0, holdUntil: 0, winStart: Date.now(), winCount: 0 };
const BATCH_WAIT_MS = 14;
const MAX_BATCH = 50;   /* the server rejects a batch over 50 ("Batch size too large (max 50)") */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Per-procedure response cache, kept above the client the way the SDK's own
   usage guide recommends when batches differ between reads: keyed by procedure
   and input, with a short TTL per procedure. Player and battle reads stay short
   so a reload is still a fresh read; explicit reloads clear the cache. */
const CACHE_TTL = {
  "gameConfig.getGameConfig": 600000,
  "country.getAllCountries": 600000,
  "region.getRegionsObject": 600000,
  "gameStat.getPpMoneyValue": 300000,
  "itemTrading.getItemTrading": 300000,
  "itemTrading.getPrices": 60000,
  "user.getUserLite": 120000,
  "inventory.fetchCurrentEquipment": 600000,
  "battleRanking.getRanking": 60000,
  "battle.getBattles": 30000,
  "user.getUserById": 30000,
  "mu.getById": 120000,
  "muMember.getByMu": 60000,
  "muLeague.getMuLeague": 60000,
  "ranking.getRankingPage": 60000,
  "war.getById": 60000,
  "company.getCompanies": 120000,
  "company.getById": 120000,
  "country.getCountryById": 120000,
};
const apiCache = new Map();
function clearApiCache(prefix) {
  if (!prefix) { apiCache.clear(); return; }
  for (const k of [...apiCache.keys()]) if (k.startsWith(prefix)) apiCache.delete(k);
}

let pendingCalls = [];
let flushTimer = null;
const inflight = new Map();

function paintReq() {
  const pill = document.getElementById("reqPill");
  if (pill) {
    pill.textContent = "REQ " + state.reqs;
    pill.title = `${state.procs} نداء في ${state.reqs} طلب`;
  }
}

/* a failed read must not look like an empty answer: this stamps the last time
   the API itself could not be reached, so a card can say "مش قادر أوصل" instead
   of a confident "مفيش" for a read that never happened. */
let netErrAt = 0;
const netRecent = () => Date.now() - netErrAt < 20000;
const isNetErr = (e) => {
  const m = String((e && e.message) || e || "");
  if (/Failed to fetch|NetworkError|network|abort|Load failed/i.test(m)) return true;
  return Number(e && e.status) >= 500;
};
function trpc(proc, input) {
  const clean = VOID_PROCS.has(proc) ? undefined : (input === undefined ? {} : input);
  const key = proc + "|" + (clean === undefined ? "" : JSON.stringify(clean));
  const ttl = CACHE_TTL[proc] || 0;
  if (ttl) {
    const hit = apiCache.get(key);
    if (hit && hit.at + ttl > Date.now()) {
      const copy = typeof structuredClone === "function" ? structuredClone(hit.data) : hit.data;
      return Promise.resolve(copy);
    }
  }
  const hit = inflight.get(key);
  if (hit) return hit;
  const p = new Promise((resolve, reject) => {
    pendingCalls.push({
      proc,
      input: clean,
      resolve: (data) => { if (ttl) apiCache.set(key, { at: Date.now(), data }); resolve(data); },
      reject,
    });
    if (pendingCalls.length >= MAX_BATCH) flush();
    else if (!flushTimer) flushTimer = setTimeout(flush, BATCH_WAIT_MS);
  });
  inflight.set(key, p);
  p.then(() => inflight.delete(key), (e) => { inflight.delete(key); if (isNetErr(e)) netErrAt = Date.now(); });
  return p;
}

function noteRate(res) {
  const n = (h) => { const v = Number(res.headers.get(h)); return isFinite(v) ? v : null; };
  const lim = n("ratelimit-limit"); if (lim) rl.limit = lim;
  const pol = res.headers.get("ratelimit-policy");
  const w = pol && /w=(\d+)/.exec(pol); if (w) rl.windowSec = Number(w[1]);
  const rem = n("ratelimit-remaining"); if (rem != null) rl.remaining = rem;
  const reset = n("ratelimit-reset"); if (reset != null) rl.resetAt = Date.now() + reset * 1000;
}

function windowWait() {
  const now = Date.now();
  if (now - rl.winStart > rl.windowSec * 1000) { rl.winStart = now; rl.winCount = 0; }
  const hold = Math.max(rl.holdUntil, rl.remaining <= 0 ? rl.resetAt + 200 : 0);
  if (hold > now) return hold - now;
  if (rl.winCount >= rl.limit - 2) return rl.windowSec * 1000 - (now - rl.winStart) + 150;
  return 0;
}

async function sendBatch(jobs) {
  const wait = windowWait();
  if (wait > 0) await sleep(wait);
  const procs = jobs.map((j) => j.proc);
  let url;
  if (jobs.length === 1) {
    url = jobs[0].input === undefined ? `${API}/${procs[0]}` : `${API}/${procs[0]}?input=${encodeURIComponent(JSON.stringify(jobs[0].input))}`;
  } else {
    const inputs = {};
    jobs.forEach((j, i) => { if (j.input !== undefined) inputs[i] = j.input; });
    url = `${API}/${procs.join(",")}?batch=1&input=${encodeURIComponent(JSON.stringify(inputs))}`;
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 25000);
  try {
    /* the API key (if the player saved one on this device) travels as a header to
       the WarEra host only; it is never part of the URL, a log line or an error. */
    const headers = { accept: "application/json" };
    const k = apiKey();
    if (k) headers["x-api-key"] = k;
    const res = await fetch(url, { headers, signal: ctl.signal });
    noteRate(res);
    rl.winCount += 1;
    state.reqs += 1;
    state.procs += jobs.length;
    paintReq();
    const body = await res.json().catch(() => null);
    return { res, body };
  } finally { clearTimeout(timer); }
}

async function flush() {
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  const jobs = pendingCalls;
  pendingCalls = [];
  if (!jobs.length) return;
  let out;
  try { out = await sendBatch(jobs); }
  catch (e) { jobs.forEach((j) => j.reject(e)); return; }
  if (out.res.status === 429 || out.res.status === 503) {
    const reset = Number(out.res.headers.get("ratelimit-reset"));
    const retry = Number(out.res.headers.get("retry-after"));
    const wait = retry > 0 ? retry * 1000 : (reset > 0 ? reset * 1000 + 200 : 2000);
    rl.holdUntil = Date.now() + wait;
    await sleep(wait);
    try { out = await sendBatch(jobs); }
    catch (e) { jobs.forEach((j) => j.reject(e)); return; }
  }
  const items = Array.isArray(out.body) ? out.body : [out.body];
  jobs.forEach((job, i) => {
    const item = items[i] || items[0];
    if (item && item.error) {
      const path = item.error.data && item.error.data.path;
      const err = new Error((path ? path + ": " : "") + (item.error.message || "API error"));
      err.code = item.error.data && item.error.data.code;
      err.status = item.error.data && item.error.data.httpStatus;
      job.reject(err);
      return;
    }
    if (item && item.result) { job.resolve(item.result.data); return; }
    const err = new Error(`Request failed (${out.res.status}).`);
    err.status = out.res.status;
    job.reject(err);
  });
}
async function tryTrpc(proc, input) { try { return await trpc(proc, input); } catch (_) { return null; } }

/* ---------- format ------------------------------------------------------- */
const $ = (id) => document.getElementById(id);
/* every card is bound on its own page now, so a binding for a card that is not
   on this page is a no-op instead of an error that would stop the script */
const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* one short Arabic line for any failure - never a raw API body */
function humanErr(e) {
  const raw = String((e && e.message) || e || "");
  /* a message we threw ourselves is already written for the user - keep it */
  if (/[\u0600-\u06FF]/.test(raw) && !/^[a-zA-Z_.]+:/.test(raw)) return raw.replace(/\s+/g, " ").trim();
  if (/invalid_type|Required|expected .*received|userId/i.test(raw)) return "اكتب اسم اللاعب أو الـ ID بتاعه.";
  if (/not found|404|NotFound/i.test(raw)) return "مفيش حاجة بالـ ID ده على سيرفر المطورين.";
  if (/429|rate|too many/i.test(raw)) return "السيرفر مشغول شوية، استنى لحظة وجرب تاني.";
  if (/abort|Failed to fetch|NetworkError|network/i.test(raw)) return "مش قادر أوصل للسيرفر، جرب تاني.";
  return "القراءة فشلت، جرب تاني.";
}

/* real item artwork: media.warera.io serves one PNG per tradable item code.
   No icon exists for a code that 404s, so the <img> hides itself instead of
   showing a broken image, and no substitute is drawn in its place. */
const ITEM_ICON = (code) => `https://media.warera.io/images/items/${String(code || "")}.png`;
/* at-a-glance marker for a number the formula can only estimate: names the
   modifier the API does not publish, so an estimate never reads as a measured
   value. Used on ready damage and on hits-to-flip. */
const estTag = (missing) => `<span class="est">تقدير${missing ? " · " + missing : ""}</span>`;

function itemIcon(code, label) {
  if (!code) return "";
  return `<img class="ic" src="${ITEM_ICON(code)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'">${label || ""}`;
}

function num(v, d) { const n = Number(v); return isFinite(n) ? n.toLocaleString("en-GB", { maximumFractionDigits: d == null ? 0 : d }) : "—"; }
function big(v) {
  const n = Number(v);
  if (!isFinite(n)) return "—";
  const a = Math.abs(n);
  if (a >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (a >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (a >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(Math.round(n));
}
function ago(iso) {
  if (!iso) return "—";
  const ms = Date.now() - Date.parse(iso);
  if (!isFinite(ms)) return "—";
  const m = Math.floor(ms / 60000);
  if (m < 60) return m + " د";
  const h = Math.floor(m / 60);
  if (h < 24) return h + " س";
  return Math.floor(h / 24) + " ي";
}

/* ---------- pill / buff state ------------------------------------------- */
/* The badge state comes from the player document itself: buffs.buffEndAt /
   buffs.debuffEndAt and skills.attack.buffsPercent / debuffsPercent. Nothing
   here reads the local calendar. */
function pillState(u) {
  const st = buffState(u);
  const now = Date.now();
  if (st.buff) return { txt: "باف", cls: "ok", mins: Math.round((st.buffEnd - now) / 60000), pct: st.buffPct };
  if (st.debuff) return { txt: "ديبف", cls: "bad", mins: Math.round((st.debEnd - now) / 60000), pct: -st.debPct };
  return { txt: "بدون", cls: "", mins: 0, pct: 0 };
}

/* ---------- damage model ------------------------------------------------
   Attack total comes from the API (skills.attack.total). The hit formula uses
   the API's own precision / crit chance / crit damage totals. The page shows
   the API total next to the recomputed one so the reader can see they agree. */
function attackParts(u) {
  const a = (u.skills && u.skills.attack) || {};
  const value = Number(a.value || 0);
  const overflow = Number(a.overflow || 0);
  const rank = Number(a.militaryRankPercent || 0) / 100;
  const ammo = Number(a.ammoPercent || 0) / 100;
  const buffs = Number(a.buffsPercent || 0) / 100;
  const debuffs = Number(a.debuffsPercent || 0) / 100;
  const recomputed = (value + overflow) * (1 + rank) * (1 + ammo) * (1 + buffs + debuffs);
  return { value, overflow, rank, ammo, buffs, debuffs, apiTotal: Number(a.total || 0), recomputed };
}
function hitModel(u, battlePct) {
  const ap = attackParts(u);
  const sk = u.skills || {};
  const prc = Number((sk.precision && sk.precision.total) || 0);
  const crit = Math.min(100, Number((sk.criticalChance && sk.criticalChance.total) || 0));
  const critD = Number((sk.criticalDamages && sk.criticalDamages.total) || 0);
  const landed = Math.min(1, Math.max(0, prc / 100));
  const battle = 1 + Number(battlePct || 0) / 100;
  const perHit = ap.apiTotal * (0.5 + 0.5 * landed + landed * (crit / 100) * (critD / 100)) * battle;
  return { ap, prc, crit, critD, landed, battle, perHit };
}

/* ---------- finding a player by part of the name --------------------------
   search.searchUsers matches from the start of the raw username only: on the
   live Dev server "ayyubi" answers nothing while "_Ayyubi_" answers him, and
   search.searchAnything behaves the same (wildcards too). So when the server
   search comes back empty we match inside the player lists the API does
   publish: user.getUsersByCountry gives the ids of a country's players
   (limit max 100, paginated by nextCursor) and user.getUserLite gives the name.
   The scan is bounded and cached, never per keystroke:
   - the alliance + the viewer's own country first (a handful of requests),
     warmed in the background once the page is open;
   - the whole server only when that misses, capped at NAME_INDEX_CAP names;
   - the result lives in localStorage for six hours, so the second search of a
     session is instant, and the page says how many names it actually read. */
/* The tool remembers the player and the simulation he ran last, so a bare link,
   another tab or a reload does not start from an empty page. One place stores it,
   one place reads it: the player id rides in ?player= as before, and this is the
   fallback when the address does not carry it. */
const PLAYER_KEY = "misbar.player.v1";
const SIM_KEY = "misbar.sim.v1";
const SIM_LAST_KEY = "misbar.simLast.v1";
function savedPlayer() {
  try { const j = JSON.parse(localStorage.getItem(PLAYER_KEY) || "null"); return j && j.id ? j : null; } catch (_) { return null; }
}
function savePlayer(id, name) {
  try { if (id) localStorage.setItem(PLAYER_KEY, JSON.stringify({ id: String(id), name: name || "", at: Date.now() })); } catch (_) {}
}
function forgetPlayer() { try { localStorage.removeItem(PLAYER_KEY); } catch (_) {} }
function saveSimSettings() {
  try { localStorage.setItem(SIM_KEY, JSON.stringify({ food: sim.food, pill: sim.pill, battle: sim.battle })); } catch (_) {}
}
const NAME_INDEX_KEY = "misbar.nameIndex.v1";
const NAME_INDEX_TTL = 6 * 3600 * 1000;
const NAME_INDEX_CAP = 2500;
let nameIndex = new Map();      /* id -> {u: username, l: level, c: countryId} */
let nameScanned = new Set();    /* country ids whose player list is already read */
let nameIndexAt = 0;
let nameBusy = null;

function loadNameIndex() {
  try {
    const raw = localStorage.getItem(NAME_INDEX_KEY);
    if (!raw) return;
    const o = JSON.parse(raw);
    if (!o || !o.at || Date.now() - o.at > NAME_INDEX_TTL) return;
    nameIndex = new Map(o.entries || []);
    nameScanned = new Set(o.scanned || []);
    nameIndexAt = o.at;
  } catch (_) {}
}
function saveNameIndex() {
  try {
    const entries = [...nameIndex].slice(0, NAME_INDEX_CAP);
    localStorage.setItem(NAME_INDEX_KEY, JSON.stringify({ at: nameIndexAt || Date.now(), scanned: [...nameScanned], entries }));
  } catch (_) {}
}
function normName(v) { return String(v || "").toLowerCase().replace(/^[\s_]+/, "").trim(); }

async function scanCountryNames(countryId) {
  const id = String(countryId || "");
  if (!id || nameScanned.has(id) || nameIndex.size >= NAME_INDEX_CAP) return;
  let cursor = null, pages = 0;
  const ids = [];
  do {
    const page = await tryTrpc("user.getUsersByCountry", cursor ? { countryId: id, limit: 100, cursor } : { countryId: id, limit: 100 });
    for (const it of (page && page.items) || []) if (it && it._id) ids.push(it._id);
    cursor = page && page.nextCursor;
    pages += 1;
  } while (cursor && pages < 3 && ids.length < 300);
  const fresh = ids.filter((x) => !nameIndex.has(x));
  let failed = 0;
  if (fresh.length) {
    const lites = await Promise.all(fresh.map((x) => tryTrpc("user.getUserLite", { userId: x })));
    lites.forEach((u, i) => {
      if (!u || !u.username) { failed += 1; return; }
      nameIndex.set(fresh[i], { u: u.username, l: Number((u.leveling && u.leveling.level) || 0), c: String(u.country || "") });
    });
  }
  /* a country whose names partly failed is left unscanned so a later search can retry it */
  if (!failed) nameScanned.add(id);
  nameIndexAt = Date.now();
}

async function scanNameScope(countryIds, onTick) {
  const list = [...new Set((countryIds || []).filter(Boolean))];
  const todo = list.filter((c) => !nameScanned.has(c));
  for (let i = 0; i < todo.length; i += MAX_BATCH) {
    if (nameIndex.size >= NAME_INDEX_CAP) break;
    const chunk = todo.slice(i, i + MAX_BATCH);
    await Promise.all(chunk.map((c) => scanCountryNames(c)));
    if (onTick) onTick(Math.min(i + MAX_BATCH, todo.length), todo.length, nameIndex.size);
  }
  saveNameIndex();
  return nameIndex.size;
}

function matchNames(q, limit) {
  const n = normName(q);
  const out = { count: 0, list: [] };
  if (n.length < 2) return out;
  const exact = [], starts = [], inner = [];
  for (const [id, e] of nameIndex) {
    const nm = normName(e.u);
    if (nm === n) exact.push([id, e]);
    else if (nm.startsWith(n)) starts.push([id, e]);
    else if (nm.includes(n)) inner.push([id, e]);
  }
  const byLevel = (a, b) => (b[1].l || 0) - (a[1].l || 0);
  const all = [...exact.sort(byLevel), ...starts.sort(byLevel), ...inner.sort(byLevel)];
  out.count = all.length;
  out.list = all.slice(0, limit || 12).map(([id, e]) => ({ id, username: e.u, level: e.l, country: e.c }));
  return out;
}

function pickRowsHtml(rows) {
  return rows.map((r) => {
    const cn = r.country ? cName(r.country) : "—";
    const lv = r.level ? ` · L${num(r.level)}` : "";
    return `<button class="pickrow" data-pick="${esc(r.id)}" type="button"><span>${esc(r.username)}<i>${esc(cn)}${lv}</i></span><b><bdi dir="ltr">${esc(String(r.id).slice(-6))}</bdi><i>اضغط للتحميل</i></b></button>`;
  }).join("");
}
function bindPicks(body) {
  body.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => loadPlayer(b.dataset.pick)));
}

/* the countries the tool can already see: Egypt's alliance + the viewer's own */
function nameScopeIds() {
  const out = [];
  const al = state.alliance;
  if (al && Array.isArray(al.members)) out.push(...al.members);
  if (state.viewerCountry) out.push(state.viewerCountry);
  if (state.player && state.player.country) out.push(state.player.country);
  return [...new Set(out.filter(Boolean))];
}
function nameScopeLabel() {
  const al = state.alliance;
  if (al && al.members && al.members.length) return `حلف ${al.name || "مصر"}`;
  return "دولتك";
}

/* warm the alliance index in the background, so a partial search is instant */
function warmNameIndex() {
  const scope = nameScopeIds();
  if (!scope.length) return;
  if (nameIndex.size && Date.now() - nameIndexAt < NAME_INDEX_TTL / 2) return;
  if (nameBusy) return;
  nameBusy = scanNameScope(scope).catch(() => {}).then(() => { nameBusy = null; });
}

/* a pick list is not a player: clear the cards that belong to the last loaded
   one, so nothing on screen reads as if it were about the player we list */
function clearPlayerCards() {
  const set = (id, html) => { const el = $(id); if (el) el.innerHTML = html; };
  set("watchBody", '<div class="hint">ضيف لاعبين تتابعهم، وأنا أسجل ضررهم اليومي كل مرة تفتح الصفحة.</div>');
  set("txBody", '<div class="hint">المعاملات محتاجة مفتاح الـ API بتاعك (من إعدادات حسابك في وار ايرا). المفتاح بيتخزن في المتصفح ده بس، ومبيتبعتش لأي حد غير سيرفر وار ايرا.</div>');
  set("coBody", '<div class="hint">بيقرا مصانع الحساب وإنتاجها من الـ API.</div>');
  ["playerHint", "watchHint", "txHint", "coHint"].forEach((id) => { const el = $(id); if (el) el.textContent = ""; });
}

async function findByPartOfName(q, body) {
  clearPlayerCards();
  const scope = nameScopeIds();
  const scopeLabel = nameScopeLabel();
  body.innerHTML = `<div class="hint"><span class="loader"></span> بحث السيرفر بيدور من أول الاسم بس — بدور جوه لاعبي ${esc(scopeLabel)}…</div>`;
  await scanNameScope(scope);
  let found = matchNames(q);
  if (!found.count) {
    const all = Object.keys(countryMap || {});
    if (all.length > scope.length) {
      await scanNameScope(all, (done, total, n) => {
        body.innerHTML = `<div class="hint"><span class="loader"></span> بدور في كل لاعبي السيرفر… ${num(done)}/${num(total)} دولة · ${num(n)} لاعب</div>`;
      });
      found = matchNames(q);
    }
  }
  const countries = Object.keys(countryMap || {}).length;
  const full = countries > 0 && nameScanned.size >= countries;
  const where = full ? "كل دول السيرفر" : scopeLabel;
  const capped = nameIndex.size >= NAME_INDEX_CAP ? ` · وقفت عند ${num(NAME_INDEX_CAP)} لاعب` : "";
  const line = `دورت في ${num(nameIndex.size)} لاعب من ${esc(where)}${capped}`;
  if (!found.count) {
    body.innerHTML = `<div class="hint">مفيش لاعب اسمه فيه "${esc(q)}" — ${line}. جرّب حروف أكتر من الاسم.</div>`;
    return;
  }
  body.innerHTML = `<div class="hint" style="margin-bottom:8px">${num(found.count)} لاعب اسمه فيه "${esc(q)}" — ${line}:</div>${pickRowsHtml(found.list)}`;
  bindPicks(body);
}

/* ---------- the list that fills while he types ----------------------------
   From three characters the list under the box is filled from the index that
   is already in the page, so no keystroke waits on the network. Only when that
   index has nothing does one debounced call widen it (alliance first, then the
   whole server); whatever was on screen stays while it waits, and sugSeq drops
   the paint of any answer that a later keystroke has made stale. */
const SUG_MIN = 3;
let sugTimer = null;
let sugSeq = 0;

function sugHide() {
  const el = $("qSug");
  if (el) el.style.display = "none";
}
function sugHead(html) { const el = $("sugHead"); if (el) el.innerHTML = html; }
function sugRows(html) {
  const el = $("sugRows");
  if (!el) return;
  el.innerHTML = html;
  el.querySelectorAll("[data-sug]").forEach((b) => {
    /* mousedown keeps the input from blurring away before the click lands */
    b.addEventListener("mousedown", (ev) => ev.preventDefault());
    b.addEventListener("click", () => { sugHide(); $("q").value = b.dataset.sug; loadPlayer(b.dataset.sug); });
  });
}
function sugWhere() {
  const countries = Object.keys(countryMap || {}).length;
  const full = countries > 0 && nameScanned.size >= countries;
  return full ? `كل دول السيرفر · ${num(nameIndex.size)} لاعب` : `${nameScopeLabel()} · ${num(nameIndex.size)} لاعب`;
}
function sugResult(q, found) {
  const el = $("qSug");
  if (!el) return;
  const rowsEl = $("sugRows");
  if (rowsEl) rowsEl.classList.remove("stale");
  const where = sugWhere();
  if (!found.count) {
    sugHead(`مفيش لاعب اسمه فيه "${esc(q)}" — دورت في ${esc(where)}. جرّب حروف أكتر.`);
    sugRows("");
  } else {
    sugHead(`${num(found.count)} لاعب اسمه فيه "${esc(q)}" — دورت في ${esc(where)}`);
    sugRows(found.list.map((r) => {
      const cn = r.country ? cName(r.country) : "—";
      const lv = r.level ? ` · L${num(r.level)}` : "";
      return `<button class="sugrow" data-sug="${esc(r.id)}" type="button"><span class="nm">${esc(r.username)}</span><span class="meta">${esc(cn)}${lv}</span><span class="sid" dir="ltr">${esc(String(r.id).slice(-6))}</span></button>`;
    }).join(""));
  }
  el.style.display = "";
}
function sugBusy(text) {
  const el = $("qSug");
  if (!el) return;
  sugHead(`<span class="loader"></span> ${esc(text)}`);
  /* rows left over from the previous query stay, dimmed, until the answer lands */
  const rowsEl = $("sugRows");
  if (rowsEl && rowsEl.children.length) rowsEl.classList.add("stale");
  el.style.display = "";
}

async function sugWiden(q, seq) {
  if (seq !== sugSeq) return;
  sugBusy(`بدور جوه لاعبي ${nameScopeLabel()}…`);
  await scanNameScope(nameScopeIds());
  if (seq !== sugSeq) return;
  let found = matchNames(q, 8);
  if (!found.count) {
    const all = Object.keys(countryMap || {});
    if (all.length > nameScopeIds().length) {
      await scanNameScope(all, (done, total, n) => {
        if (seq !== sugSeq) return;
        sugBusy(`بدور في كل لاعبي السيرفر… ${num(done)}/${num(total)} دولة · ${num(n)} لاعب`);
      });
      if (seq !== sugSeq) return;
      found = matchNames(q, 8);
    }
  }
  if (seq !== sugSeq) return;
  sugResult(q, found);
}

function sugInput() {
  const q = String($("q").value || "").trim();
  clearTimeout(sugTimer);
  const seq = ++sugSeq;
  if (q.length < SUG_MIN) { sugHide(); return; }
  const local = matchNames(q, 8);
  if (local.count) { sugResult(q, local); return; }
  /* nothing in the page yet: leave what is on screen, and widen after a pause */
  sugTimer = setTimeout(() => { sugWiden(q, seq).catch(() => {}); }, 400);
}

/* ---------- player ------------------------------------------------------- */
async function loadPlayer(q) {
  /* on the split pages this card lives on player.html only, but every page
     needs state.player filled, so a missing body renders into a detached node */
  const body = $("playerBody") || document.createElement("div");
  const hint = $("playerHint");
  clearApiCache();
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيدور على اللاعب…</div>';
  if (hint) hint.textContent = "";
  try {
    let id = String(q || "").trim();
    if (!id) { body.innerHTML = '<div class="hint">اكتب اسم اللاعب أو الـ ID بتاعه.</div>'; return; }
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      /* searchUsers takes searchText only (an extra limit is accepted but ignored) */
      const found = await tryTrpc("search.searchUsers", { searchText: id });
      const list = Array.isArray(found) ? found : ((found && (found.items || found.users)) || []);
      const ids = list.map((x) => (typeof x === "string" ? x : x && (x._id || x.id || x.userId))).filter(Boolean);
      if (!ids.length) { await findByPartOfName(id, body); return; }
      if (ids.length === 1) { id = ids[0]; }
      else {
        const picked = ids.slice(0, 8);
        const [, lites] = await Promise.all([
          loadCountries(),
          Promise.all(picked.map((pid) => tryTrpc("user.getUserLite", { userId: pid }))),
        ]);
        const rows = picked.map((pid, i) => {
          const u = lites[i] || {};
          return { id: pid, username: u.username || "—", level: Number((u.leveling && u.leveling.level) || 0), country: u.country || "" };
        });
        clearPlayerCards();
        body.innerHTML = `<div class="hint" style="margin-bottom:8px">${num(ids.length)} لاعبين بالاسم ده — اختار واحد:</div>${pickRowsHtml(rows)}`;
        bindPicks(body);
        if (hint) hint.textContent = "";
        return;
      }
    }
    const [u, gear, cfg] = await Promise.all([
      trpc("user.getUserById", { userId: id }),
      tryTrpc("inventory.fetchCurrentEquipment", { userId: id }),
      tryTrpc("gameConfig.getGameConfig"),
      loadCountries(),
    ]);
    if (cfg) state.config = cfg;
    state.player = u;
    savePlayer(u && u._id, u && u.username);
    state.viewerCountry = String((u && u.country) || "");
    state.gear = gear || {};
    pillRecord(u);
    renderPlayer();
    state.extras = await loadExtras(id, u);
    state.muHtml = await muCountersCard(u);
    loadWatch();
    loadCompanies();
    if (state.player && state.player._id === id) renderPlayer();
    const cur = document.querySelector("section.view.on");
    if (cur) autoLoad(cur.id.replace("view-", ""));
    /* loading a player is not an order to simulate: the plan card waits for the
       button, so a phone never pays for the search on page load */
    if (document.getElementById("view-sim") && document.getElementById("view-sim").classList.contains("on")) {
      const pb = $("planBody");
      if (pb) pb.innerHTML = '<div class="hint">اضغط «محاكاة» تحسب الخطة: النقط والأكل والضرر، وخطتين على نفس نقطك.</div>';
      const gb = $("gearBody");
      if (gb) gb.innerHTML = '<div class="hint">شغّل المحاكاة الأول، وبعدها «جرّب قطع الجير».</div>';
      const gh = $("gearHint");
      if (gh) gh.textContent = "";
    }
  } catch (e) {
    const raw = (e && e.message) || "";
    const missing = /not found|404/i.test(raw);
    /* a saved link from before a reset points at an id that no longer exists:
       drop it from the address so a refresh does not repeat the same dead read */
    if (missing) {
      forgetPlayer();
      try {
        const url = new URL(location.href);
        if (url.searchParams.get("player")) { url.searchParams.delete("player"); history.replaceState(null, "", url); }
      } catch (_) {}
    }
    const msg = missing
      ? "اللاعب اللي في اللينك مش موجود على سيرفر المطورين دلوقتي — يا إما السيرفر اترستر والحساب اتمسح، يا إما الـID اتغير. اكتب اسم اللاعب أو الـID الجديد فوق."
      : (raw || "القراءة فشلت.");
    body.innerHTML = `<div class="hint">${esc(msg)}</div>`;
  }
}

/* The game publishes no per-hit damage formula: a hit's damage depends on the
   weapon, the gear, the buff window and the defender, and the config has no
   damage section at all. What it does publish is the hit log of a live round
   (round.getLastHits, capped at five per side). So the player card shows the
   API's own attack value, and a real average only when his own hits are in
   that log — never a damage number computed from skills alone. */
async function loadMyHits(u) {
  if (!u || !u._id) return null;
  const bl = await tryTrpc("battle.getBattles", { isActive: true, limit: 100 });
  const list = (bl && (bl.items || bl)) || [];
  const mine = u.country;
  const cand = list.filter((b) => b && ((b.attacker && b.attacker.country) === mine || (b.defender && b.defender.country) === mine));
  for (const b of cand.slice(0, 4)) {
    const cr = b.currentRound;
    const rid = cr && typeof cr === "object" ? cr._id : cr;
    if (!rid) continue;
    const h = await tryTrpc("round.getLastHits", { roundId: rid, limit: 5 });
    if (!h) continue;
    const own = [...(h.attacker || []), ...(h.defender || [])].filter((x) => x && x.user === u._id);
    if (own.length) return { hits: own, battleId: b._id, roundId: rid };
  }
  return null;
}

/* extras: daily ranking history (best day / week deltas) + military unit */
async function loadExtras(id, u) {
  const out = { hist: null, bounty: null, mu: null, member: null, myHits: null };
  const [hd, hb, mu, mem, myHits] = await Promise.all([
    tryTrpc("rankingSnapshot.getHistory", { entityId: id, rankingType: "userDamages", range: "90d" }),
    tryTrpc("rankingSnapshot.getHistory", { entityId: id, rankingType: "userBounty", range: "90d" }),
    u && u.mu ? tryTrpc("mu.getById", { muId: u.mu }) : null,
    u && u.mu ? tryTrpc("muMember.getByMu", { muId: u.mu }) : null,
    loadMyHits(u),
  ]);
  out.myHits = myHits || null;
  out.hist = Array.isArray(hd) ? hd : null;
  out.bounty = Array.isArray(hb) ? hb : null;
  out.mu = mu || null;
  if (mu && Array.isArray(mu.members) && mu.members.length > 1 && Array.isArray(mem)) out.member = mem.find((m) => m.user === id) || null;
  return out;
}
function deltas(rows) {
  const out = [];
  if (!Array.isArray(rows)) return out;
  for (let i = 1; i < rows.length; i += 1) {
    const d = Number(rows[i].value) - Number(rows[i - 1].value);
    if (isFinite(d) && d >= 0) out.push({ day: rows[i].day, v: d });
  }
  return out;
}
function bestDay(rows) { const d = deltas(rows); return d.length ? d.reduce((a, b) => (b.v > a.v ? b : a)) : null; }
function lastNDays(rows, n) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const last = rows[rows.length - 1];
  const idx = Math.max(0, rows.length - 1 - n);
  return Number(last.value) - Number(rows[idx].value);
}

/* the measured line under the hero: his own hits from the live round's log, or
   a plain statement that the number does not exist in the API. */
function measuredHitsLine(mh) {
  if (!mh || !Array.isArray(mh.hits) || !mh.hits.length) {
    return "ضرر الضربة الواحدة مش منشور في الـAPI — بيتوقف على السلاح والجير والحبة ودفاع الخصم، فمفيش رقم محسوب هنا.";
  }
  const live = mh.hits.filter((h) => !h.isMissed);
  if (!live.length) return "آخر ضرباتك في الجولة الشغالة كلها ميس — مفيش ضرر مقاس.";
  const sum = live.reduce((t, h) => t + Number(h.damages || 0), 0);
  const crit = live.filter((h) => h.isCriticalHit).length;
  return `متوسط ضربتك المقاس: ${num(Math.round(sum / live.length))} من ${num(live.length)} ضربة مسجّلة في جولة شغالة${crit ? " · منهم " + num(crit) + " كريت" : ""}`;
}

function renderPlayer() {
  const u = state.player;
  const body = $("playerBody");
  const hint = $("playerHint");
  if (!u) return;
  const sk = u.skills || {};
  const ex = state.extras || {};
  const pair = (k, fallbackMax) => {
    const o = sk[k] || {};
    const cur = Number(o.currentBarValue);
    const max = Number(o.total || o.value || fallbackMax);
    return { cur: isFinite(cur) ? cur : null, max: isFinite(max) ? max : fallbackMax, regen: Number(o.hourlyBarRegen || 0) };
  };
  const health = pair("health", 100);
  const hunger = pair("hunger", 10);
  const energy = pair("energy", 100);
  const stamina = pair("stamina", 100);
  const wealth = (u.stats && u.stats.wealth) || {};
  const lv = u.leveling || {};
  const pill = pillState(u);
  const hm = hitModel(u, 0);
  const rows = (list) => list.map(([k, v, sub]) => `<div class="r"><span>${k}${sub ? `<i>${sub}</i>` : ""}</span><b>${v}</b></div>`).join("");
  const bar = (pct, cls) => `<span class="mbar" style="display:block;width:100%;margin-top:6px"><i style="width:${Math.max(0, Math.min(100, pct))}%;background:${cls}"></i></span>`;

  const dmgTotal = Number((u.rankings && u.rankings.userDamages && u.rankings.userDamages.value) || (u.stats && u.stats.damagesCount) || 0);
  const dmgWeek = Number((u.rankings && u.rankings.weeklyUserDamages && u.rankings.weeklyUserDamages.value) || 0);
  const dmgBest = bestDay(ex.hist);
  const bTotal = Number((u.rankings && u.rankings.userBounty && u.rankings.userBounty.value) || 0);
  const bWeek = lastNDays(ex.bounty, 7);
  const bBest = bestDay(ex.bounty);

  const muName = ex.mu ? ex.mu.name : null;
  const muRole = ex.mu ? (ex.mu.user === u._id ? "قائد الوحدة" : "عضو") : null;
  const joined = u.createdAt ? new Date(u.createdAt) : null;
  const daysPlayed = joined ? Math.floor((Date.now() - joined.getTime()) / 86400000) : null;
  const reset = u.dates && u.dates.lastSkillsResetAt ? new Date(u.dates.lastSkillsResetAt) : null;
  const buffs = Number((sk.attack && sk.attack.buffsPercent) || 0);

  body.innerHTML = `
    <div class="hero">
      <div>
        <div class="cap">قوة الهجوم · من الـAPI</div>
        <div class="big">${num(hm.ap.apiTotal)}<small>قوة الهجوم</small></div>
        <div class="hint" style="margin-top:8px">${esc(u.username || "")} · L${num(lv.level)} · رتبة عسكرية ${num(u.militaryRank)}</div>
        <div class="hint" style="margin-top:6px">${measuredHitsLine(ex.myHits)}</div>
      </div>
    </div>
    ${freshNote()}

    <div class="card">
      <div class="card-title"><span class="t">الحالة</span><span class="hint">دلوقتي / الأقصى</span></div>
      ${[
        ["الصحة", `<bdi dir="ltr">${num(health.cur, 1)} / ${num(health.max)}</bdi>`, bar(health.max ? (health.cur / health.max) * 100 : 0, "linear-gradient(90deg,#ef4444,#f97316)")],
        ["الأكل", `<bdi dir="ltr">${num(hunger.cur, 1)} / ${num(hunger.max)}</bdi>`, bar(hunger.max ? (hunger.cur / hunger.max) * 100 : 0, "linear-gradient(90deg,#22c55e,#84cc16)")],
        ["الطاقة", `<bdi dir="ltr">${num(energy.cur)} / ${num(energy.max)}</bdi>`, bar(energy.max ? (energy.cur / energy.max) * 100 : 0, "linear-gradient(90deg,#3b82f6,#22d3ee)")],
        ["الستامينا", `<bdi dir="ltr">${num(stamina.cur)} / ${num(stamina.max)}</bdi>`, bar(stamina.max ? (stamina.cur / stamina.max) * 100 : 0, "linear-gradient(90deg,#a855f7,#6366f1)")],
      ].map(([k, v, b]) => `<div class="r"><span>${k}</span><b>${v}${b}</b></div>`).join("")}
    </div>

    ${skillsCard(u)}

    <div class="card">
      <div class="card-title"><span class="t">الضرر</span></div>
      <div class="kpis">
        <div class="kpi"><small>أفضل يوم</small><b>${dmgBest ? big(dmgBest.v) : "—"}</b><div class="sub">${dmgBest ? esc(dmgBest.day) : "مفيش سجل"}</div></div>
        <div class="kpi"><small>الأسبوع</small><b>${big(dmgWeek)}</b><div class="sub">من رتبة الأسبوع</div></div>
        <div class="kpi"><small>الضرر الكلي</small><b>${big(dmgTotal)}</b><div class="sub">من رتبة الضرر</div></div>
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span class="t">الغنيمة</span></div>
      <div class="kpis">
        <div class="kpi"><small>أفضل يوم</small><b>${bBest ? big(bBest.v) : "—"}</b><div class="sub">${bBest ? esc(bBest.day) : "مفيش سجل"}</div></div>
        <div class="kpi"><small>آخر ٧ أيام</small><b>${bWeek != null ? big(bWeek) : "—"}</b><div class="sub">من سجل الترتيب</div></div>
        <div class="kpi"><small>الغنيمة الكلية</small><b>${big(bTotal)}</b><div class="sub">من رتبة الغنيمة</div></div>
      </div>
    </div>

${pillsCard(u)}

    ${gearCard()}
    ${state.muHtml || ""}

    <div class="card">
      <div class="card-title"><span class="t">الحساب</span></div>
      ${rows([
        ["الخبرة", `${num(lv.totalXp)} XP`, `مستوى ${num(lv.level)} · برستيج ${num(lv.prestigeLevel)}`],
        ["أيام اللعب", `${num(daysPlayed)} يوم`, joined ? "من " + `<bdi dir="ltr">${joined.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}</bdi>` : ""],
        ["الوحدة", muName ? esc(muName) : "مفيش", muRole || ""],
        ["آخر تصفير مهارات", reset ? `<bdi dir="ltr">${reset.toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" })}</bdi>` : "—", ""],
        ["الفلوس", big(wealth.money), ""],
        ["إجمالي الثروة", big(wealth.total), ""],
        ["قيمة الجير", big(Number(wealth.equipments || 0) + Number(wealth.weapons || 0)), ""],
        ["آخر اتصال", ago(u.dates && u.dates.lastConnectionAt), ""],
      ])}
    </div>

    <details class="more"><summary>مصدر الأرقام</summary>
      <div class="card"><div class="hint">قوة الهجوم من skills.attack.total زي ما اللعبة بتحسبها. الصحة والأكل والطاقة والستامينا من skills.&lt;name&gt;.currentBarValue و total. الضرر الكلي من rankings.userDamages.value، والأسبوع من rankings.weeklyUserDamages.value، وأفضل يوم من سجل rankingSnapshot.getHistory (٩٠ يوم) بطرح كل يوم من اللي قبله. الغنيمة من rankings.userBounty.value وسجلها. الضربات المقاسة من round.getLastHits، والـAPI بيرجّع آخر ٥ ضربات لكل جانب في الجولة الشغالة بس. ضرر الضربة الواحدة ومعادلة إصابة الخصم مش منشورين، فمفيش تقدير ليهم في الكارت ده.</div></div>
    </details>`;
  if (hint) hint.textContent = "قراءة " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}


/* ---------- السوق: أسعار 30 يوم + أعلى ربح للمصنع ------------------------- */
const PRICE_ITEMS = [
  ["bread", "خبز"], ["steak", "ستيك"], ["cookedFish", "سمك مطبوخ"],
  ["grain", "قمح"], ["iron", "حديد"], ["steel", "صلب"],
  ["wood", "خشب"], ["concrete", "أسمنت"], ["lightAmmo", "ذخيرة خفيفة"], ["petroleum", "بترول"],
];
const econ = { prices: null, hist: {}, at: 0 };

async function marketPrices() {
  if (econ.prices && Date.now() - econ.at < 120000) return econ.prices;
  let p = await tryTrpc("itemTrading.getPrices");
  /* the price read is the first thing a fresh sim does and it is the one that
     gets throttled when the player document just used the window, so one short
     retry instead of painting «مفيش سعر» over a table that has prices */
  if (!p || !Object.keys(p).length) { await sleep(1500); p = await tryTrpc("itemTrading.getPrices"); }
  if (p && typeof p === "object" && Object.keys(p).length) { econ.prices = p; econ.at = Date.now(); }
  return econ.prices;
}
async function itemHistory(code) {
  if (econ.hist[code]) return econ.hist[code];
  const d = await tryTrpc("itemTrading.getItemTrading", { itemCode: code });
  const vals = ((d && d.values) || []).map((v) => Number(v.avgValue || 0)).filter((v) => v > 0);
  const qty = ((d && d.values) || []).reduce((t, v) => t + Number(v.totalQuantity || 0), 0);
  const out = vals.length ? { avg: vals.reduce((a, b) => a + b, 0) / vals.length, last: vals[vals.length - 1], n: vals.length, qty } : null;
  econ.hist[code] = out;
  return out;
}

async function loadMarket() {
  const body = $("marketBody");
  const hint = $("marketHint");
  if (!body) return;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيسحب الأسعار…</div>';
  try {
    const [pricesRaw, hist] = await Promise.all([
      marketPrices(),
      Promise.all(PRICE_ITEMS.map(([code]) => itemHistory(code))),
    ]);
    const prices = pricesRaw || {};
    const rows = [];
    PRICE_ITEMS.forEach(([code, label], i) => {
      const h = hist[i];
      const now = Number(prices[code] || (h && h.last) || 0);
      if (!now && !h) return;
      const avg = h ? h.avg : null;
      rows.push({ label, code, now, avg, n: h ? h.n : 0, qty: h ? h.qty : 0, gap: avg ? (now / avg - 1) * 100 : 0 });
    });
    if (!rows.length) {
      body.innerHTML = netRecent()
        ? '<div class="hint">مقدرتش أسحب الأسعار دلوقتي — قراءة فشلت، مش إن السوق فاضي. جرّب تاني.</div>'
        : '<div class="hint">السيرفر رجع من غير أسعار للسلع دي دلوقتي.</div>';
      return;
    }
    body.innerHTML = `<div class="rows">${rows.map((r) => {
      const tone = r.gap > 0.5 ? "var(--bad)" : r.gap < -0.5 ? "var(--ok)" : "var(--dim2)";
      return `<div class="r"><span>${itemIcon(r.code, esc(r.label))}</span><b><bdi dir="ltr">${num(r.now, 4)}</bdi><i>متوسط ${r.n} يوم ${r.avg != null ? num(r.avg, 4) : "—"} · <bdi dir="ltr" style="color:${tone}">${r.gap >= 0 ? "+" : ""}${r.gap.toFixed(1)}%</bdi></i></b></div>`;
    }).join("")}</div>
    <div class="note" style="margin-top:10px">السعر الحالي من دفتر التداول في الـ API، والمتوسط من متوسطات الأيام اللي رجعها السيرفر.</div>`;
    if (hint) hint.textContent = `${rows.length} سلعة · ${new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

async function loadBest() {
  const body = $("bestBody");
  const hint = $("bestHint");
  if (!body) return;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيقارن وصفات الإنتاج…</div>';
  try {
    const [cfg, pricesRaw, ppRaw] = await Promise.all([
      state.config || trpc("gameConfig.getGameConfig"),
      marketPrices(),
      tryTrpc("gameStat.getPpMoneyValue"),
    ]);
    state.config = cfg;
    const prices = pricesRaw || {};
    const ppVal = Number(ppRaw || 0);
    const items = (cfg && cfg.items) || {};
    const rows = [];
    for (const [code, it] of Object.entries(items)) {
      const pp = Number(it.productionPoints || 0);
      const price = Number(prices[code] || 0);
      if (!pp || !price) continue;
      const needs = it.productionNeeds || {};
      let cost = 0, missing = 0;
      for (const [ncode, qty] of Object.entries(needs)) {
        const p = Number(prices[ncode] || 0);
        if (!p) { missing += 1; continue; }
        cost += Number(qty || 0) * p;
      }
      if (missing) continue;
      const net = price - cost;
      rows.push({ code, pp, price, cost, net, perPP: net / pp, hasNeeds: Object.keys(needs).length > 0 });
    }
    rows.sort((a, b) => b.perPP - a.perPP);
    if (!rows.length) { body.innerHTML = '<div class="hint">مش قادر أطابق الأسعار مع وصفات الإنتاج دلوقتي.</div>'; return; }
    const best = rows[0];
    const top = rows.slice(0, 6);
    body.innerHTML = `
      <div class="hero" style="padding:0">
        <div>
          <div class="cap">أعلى صافي ربح لكل نقطة إنتاج</div>
          <div class="big"><bdi dir="ltr">${num(best.perPP, 3)}</bdi><small>لكل نقطة</small></div>
          <div class="hint" style="margin-top:8px">${itemIcon(best.code, esc(itemName(best.code)))} · سعره <bdi dir="ltr">${num(best.price, 4)}</bdi> · مواد <bdi dir="ltr">${num(best.cost, 4)}</bdi> · ${num(best.pp)} نقطة للوحدة</div>
        </div>
      </div>
      <div class="kpis" style="margin-top:14px">
        <div class="kpi"><small>قيمة النقطة</small><b><bdi dir="ltr">${ppVal > 0 ? num(ppVal, 4) : "—"}</bdi></b><div class="sub">${ppVal > 0 ? "من السيرفر" : "السيرفر لسه مطلعش قيمة"}</div></div>
        <div class="kpi"><small>منتجات مقارنة</small><b>${num(rows.length)}</b><div class="sub">بسعر ووصفة</div></div>
        <div class="kpi"><small>صافي الوحدة</small><b><bdi dir="ltr">${num(best.net, 3)}</bdi></b><div class="sub">سعر − مواد</div></div>
      </div>
      <div class="rows" style="margin-top:14px">${top.map((r, i) => `<div class="r"><span>${itemIcon(r.code, esc(itemName(r.code)))}</span><b><bdi dir="ltr">${num(r.perPP, 3)}</bdi><i>لكل نقطة · سعر ${num(r.price, 3)} · مواد ${num(r.cost, 3)} · ${num(r.pp)} نقطة</i></b></div>`).join("")}</div>
      <div class="note" style="margin-top:12px">الصافي = سعر السوق − تكلفة المواد الخام بأسعار السوق نفسها، والوصفة من إعدادات الإنتاج في الـ API.</div>`;
    if (hint) hint.textContent = `أساس السعر: السوق الحالي`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}


/* ---------- الحبات: قراءة لحظية على الجهاز نفسه (مفيش نشر) ------------- */
function dayKey(d) {
  const t = d ? new Date(d) : new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}
function buffState(u) {
  const b = (u && u.buffs) || {};
  const sk = (u && u.skills) || {};
  const now = Date.now();
  const buffEnd = b.buffEndAt ? Date.parse(b.buffEndAt) : 0;
  const debEnd = b.debuffEndAt ? Date.parse(b.debuffEndAt) : 0;
  const buffPct = Number((sk.attack && sk.attack.buffsPercent) || 0);
  const debPct = Number((sk.attack && sk.attack.debuffsPercent) || 0);
  const buff = buffEnd ? buffEnd > now : (Array.isArray(b.buffCodes) && b.buffCodes.length > 0);
  const debuff = debEnd ? debEnd > now : (Array.isArray(b.debuffCodes) && b.debuffCodes.length > 0);
  return {
    buff, debuff, buffPct, debPct,
    buffEnd: buffEnd || 0, debEnd: debEnd || 0,
    active: buff, pct: buff ? buffPct : (debuff ? -debPct : 0), end: buffEnd || 0,
  };
}
const PILL_KEY = (id) => "misbar.pills." + String(id || "");
function pillStore(id) {
  try { return JSON.parse(localStorage.getItem(PILL_KEY(id)) || "{}") || {}; } catch (_) { return {}; }
}
function pillSave(id, days) {
  try { localStorage.setItem(PILL_KEY(id), JSON.stringify(days)); } catch (_) {}
}
/* one snapshot per day: pilled = we saw an active buff; seen = a snapshot exists at all */
function pillRecord(u) {
  if (!u || !u._id) return;
  const st = buffState(u);
  const days = pillStore(u._id);
  const key = dayKey();
  const prev = days[key] || {};
  days[key] = {
    seen: true,
    pilled: Boolean(prev.pilled || st.active),
    buffPercent: st.active ? st.pct : Number(prev.buffPercent || 0),
    buffEnd: st.end || prev.buffEnd || null,
    reads: Number(prev.reads || 0) + 1,
    readAt: new Date().toISOString(),
  };
  pillSave(u._id, days);
}
function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (h ? h + ":" + String(m).padStart(2, "0") : String(m)) + ":" + String(sec).padStart(2, "0");
}
function tickCountdowns() {
  const now = Date.now();
  document.querySelectorAll("[data-countdown]").forEach((el) => {
    const end = Number(el.dataset.countdown);
    const left = end - now;
    el.textContent = left > 0 ? hms(left) : "خلص";
  });
}
setInterval(tickCountdowns, 1000);

function pillsCard(u) {
  /* current state: read from the player document, never from the local log */
  const st = buffState(u);
  const readAt = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  let bigTxt, smallTxt, stateLine;
  if (st.buff) {
    bigTxt = `باف +${num(st.buffPct)}%`;
    smallTxt = "شغالة دلوقتي";
    stateLine = st.buffEnd
      ? `باقي <bdi dir="ltr" data-countdown="${st.buffEnd}">${hms(st.buffEnd - Date.now())}</bdi> · بتخلص ${new Date(st.buffEnd).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
      : "شغالة، ومفيش وقت نهاية في رد الـ API";
  } else if (st.debuff) {
    bigTxt = `ديبف −${num(st.debPct)}%`;
    smallTxt = "شغال دلوقتي";
    stateLine = st.debEnd
      ? `باقي <bdi dir="ltr" data-countdown="${st.debEnd}">${hms(st.debEnd - Date.now())}</bdi> · بيخلص ${new Date(st.debEnd).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
      : "شغال، ومفيش وقت نهاية في رد الـ API";
  } else {
    bigTxt = "بدون حبة";
    smallTxt = "مفيش باف شغال";
    stateLine = `قراءة الـ API الساعة ${readAt} · مفيش باف ولا ديبف على الحساب`;
  }

  const days = pillStore(u && u._id);
  const keys = Object.keys(days).sort();
  const pilled = keys.filter((k) => days[k] && days[k].pilled).length;
  const today = dayKey();
  const since = keys[0] || today;

  const ref = keys.length ? new Date(keys[keys.length - 1] + "T12:00:00") : new Date();
  const y = ref.getFullYear(), m = ref.getMonth();
  const pad = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < pad; i += 1) cells.push('<span class="pcell empty"></span>');
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const rec = days[key];
    let cls = "up";
    if (rec) cls = rec.pilled ? "on" : "off";
    cells.push(`<span class="pcell ${cls}" title="${key}">${d}</span>`);
  }
  const monthName = ref.toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  const recorded = keys.length;

  return `
    <div class="card">
      <div class="card-title"><span class="t">الحبات</span><span class="hint">دلوقتي · من الـ API</span></div>
      <div class="hero" style="padding:0">
        <div>
          <div class="cap">حالة الحبة الحالية على الحساب</div>
          <div class="big"><bdi dir="ltr">${bigTxt}</bdi><small>${smallTxt}</small></div>
          <div class="hint" style="margin-top:8px">${stateLine}</div>
        </div>
      </div>
      <div class="r" style="margin-top:12px"><span>سجل التقويم<i>من المتصفح ده · من ${esc(since)}</i></span><b><bdi dir="ltr">${num(pilled)}/${num(recorded)}</bdi><i>يوم فيه حبة</i></b></div>
      <div class="card-title" style="margin-top:14px"><span class="t" style="font-size:12px">التقويم</span><span class="hint">${esc(monthName)}</span></div>
      <div class="pgrid">${cells.join("")}</div>
      <div class="plegend"><span><i class="sw on"></i> شوفنا حبة</span><span><i class="sw off"></i> قراءة من غير باف</span><span><i class="sw up"></i> لسه ما اتقراش</span></div>
      <div class="note" style="margin-top:10px">الحالة فوق من ملف اللاعب في الـ API كل مرة تفتح الصفحة. التقويم تحت سجل قراءات من المتصفح ده بس، مش سجل اللعبة: قراءة من غير باف معناها إننا مشوفناش حبة وقت القراءة — مش إنه ماخدش حبة النهاردة.</div>
    </div>`;
}

/* ---------- مهارات + جير + عدّادات الوحدة (منقولة لشكل v2) --------------- */
const SKILL_LABELS = {
  attack: "الهجوم", precision: "الدقة", criticalChance: "فرصة الكريت",
  criticalDamages: "ضرر الكريت", armor: "الدرع", dodge: "المراوغة",
  lootChance: "فرصة الغنيمة", energy: "الطاقة", stamina: "الستامينا",
  health: "الصحة", hunger: "الأكل", production: "الإنتاج",
  companies: "المصانع", management: "الإدارة",
};
function skillsCard(u) {
  const sk = (u && u.skills) || {};
  const list = [["attack", 400], ["precision", 100], ["criticalChance", 100], ["criticalDamages", 300], ["armor", 120], ["dodge", 120], ["lootChance", 60]];
  const rows = list.map(([key, cap]) => {
    const o = sk[key];
    if (!o) return "";
    const total = Number(o.total || 0);
    const parts = [`أساسي ${num(o.value, 1)}`];
    if (Number(o.equipment || 0)) parts.push(`جير <bdi dir="ltr">+${num(o.equipment, 1)}</bdi>`);
    if (Number(o.overflow || 0)) parts.push(`زيادة <bdi dir="ltr">+${num(o.overflow, 1)}</bdi>`);
    if (Number(o.limited || 0)) parts.push(`محدود <bdi dir="ltr">${Number(o.limited) > 0 ? "+" : "−"}${num(Math.abs(o.limited), 1)}</bdi>`);
    if (Number(o.mastery || 0)) parts.push(`ماستري ${num(o.mastery)}`);
    if (Number(o.militaryRankPercent || 0)) parts.push(`رتبة <bdi dir="ltr">+${num(o.militaryRankPercent)}%</bdi>`);
    if (Number(o.ammoPercent || 0)) parts.push(`ذخيرة <bdi dir="ltr">+${num(o.ammoPercent)}%</bdi>`);
    if (Number(o.buffsPercent || 0)) parts.push(`باف <bdi dir="ltr">+${num(o.buffsPercent)}%</bdi>`);
    if (Number(o.debuffsPercent || 0)) parts.push(`ديبف <bdi dir="ltr">−${num(o.debuffsPercent)}%</bdi>`);
    const pct = Math.max(0, Math.min(100, (total / cap) * 100));
    return `<div class="r"><span>${esc(SKILL_LABELS[key] || key)}<i>ليفل ${num(o.level)} · ${parts.join(" · ")}</i><span class="mbar" style="width:100%;margin-top:6px"><i style="width:${pct}%;background:linear-gradient(90deg,var(--violet),#22d3ee)"></i></span></span><b><bdi dir="ltr">${num(total, 1)}</bdi></b></div>`;
  }).join("");
  return `<details class="more"><summary>المهارات بالتفصيل · كل مهارة وتفكيكها</summary>
  <div class="card">
    <div class="card-title"><span class="t">المهارات</span><span class="hint">الرقم من ملف اللاعب</span></div>
    ${rows || '<div class="hint">مفيش مهارات في القراءة.</div>'}
  </div></details>`;
}
/* one small line drawing per slot: the API publishes no per-item art, so a slot
   reads as a slot rather than as a word */
const SLOT_ICONS = {
  weapon: '<path d="M12 2.8 9.8 6.2v7.3h4.4V6.2z"/><path d="M7.2 13.5h9.6"/><path d="M12 13.5v5.2"/><path d="M10.6 21h2.8"/>',
  helmet: '<path d="M4 14.5a8 8 0 0 1 16 0"/><path d="M3 14.5h18"/><path d="M12 6.5v8"/>',
  gloves: '<path d="M7.5 20.5v-6.2a4.2 4.2 0 0 1 8.4 0v6.2z"/><path d="M15.9 16.2c1.9-.5 2.9-1.6 2.9-3 0-1.1-.9-1.7-2-1.5"/><path d="M9.6 20.5v-3.6"/>',
  chest: '<path d="M12 3.5 5.5 6v6.5L8 20.5h8l2.5-8V6z"/><path d="M12 6.5v14"/>',
  pants: '<path d="M8 3.5h8v17h-3l-1-9-1 9H8z"/>',
  boots: '<path d="M8 3.5v11l-3 2V20h10a4 4 0 0 0 4-4l-7-1.5V3.5z"/>',
};
function slotIcon(kind) {
  const d = SLOT_ICONS[kind] || "";
  return `<svg class="gic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
}
/* ---------- أسماء عربية لكل حاجة على الشاشة ------------------------------
   الكود الإنجليزي للقطعة مكانه «مصدر الأرقام» المطوي، مش الكارت. اسم واحد
   لكل قطعة في كل الصفحات، من الدالة دي بس. */
const ITEM_AR = {
  knife: "سكينة", gun: "مسدس", rifle: "بندقية", sniper: "قناصة", tank: "دبابة",
  lightAmmo: "ذخيرة خفيفة", ammo: "ذخيرة", heavyAmmo: "ذخيرة ثقيلة",
  bread: "خبز", steak: "ستيك", cookedFish: "سمك مطبوخ", fish: "سمك",
  grain: "قمح", iron: "حديد", steel: "صلب", wood: "خشب", concrete: "أسمنت",
  limestone: "حجر جيري", livestock: "مواشي", oil: "زيت", petroleum: "بترول",
  coca: "كوكا", cocain: "حبة كوكايين", paper: "ورق", scraps: "خردة",
  lead: "رصاص", jet: "طائرة", toolScraps: "خردة أدوات", toolbox: "صندوق أدوات",
  woodenCase: "صندوق خشب", case1: "صندوق عادي", case2: "صندوق مميز",
};
const ITEM_TIERS = {
  helmet: "خوذة", chest: "درع صدر", pants: "بنطالون", boots: "جزمة", gloves: "جوانتي",
  hammer: "شاكوش", pickaxe: "فأس تعدين", sickle: "منجل", skillet: "طاسة",
  caliper: "فرجار", flask: "دورق",
};
function itemName(code) {
  const c = String(code || "");
  if (ITEM_AR[c]) return ITEM_AR[c];
  const m = c.match(/^([a-zA-Z]+?)(\d)$/);
  if (m && ITEM_TIERS[m[1]]) return `${ITEM_TIERS[m[1]]} ${m[2]}`;
  return c;
}
const BATTLE_TYPE_AR = { resistance: "مقاومة", battle: "معركة", invasion: "غزو" };
const battleTypeAr = (t) => BATTLE_TYPE_AR[String(t || "")] || "معركة";

function gearCard() {
  const gear = state.gear || {};
  const slots = [["weapon", "السلاح", "weapon"], ["helmet", "الخوذة", "helmet"], ["gloves", "الجوانتي", "gloves"], ["chest", "الصدر", "chest"], ["pants", "البنطالون", "pants"], ["boots", "الجزمة", "boots"]];
  const have = slots.filter(([k]) => gear[k]);
  const w = (state.player && state.player.stats && state.player.stats.wealth) || {};
  const money = Number(w.money || 0);
  const gearVal = Number(w.equipments || 0) + Number(w.weapons || 0);
  const head = `<div class="card-title"><span class="t">الفلوس والجير</span><span class="hint">${num(have.length)} من ${num(slots.length)} ملبوس</span></div>
    <div class="kpis" style="margin-bottom:12px">
      <div class="kpi"><small>الفلوس</small><b><bdi dir="ltr">${big(money)}</bdi></b><div class="sub">من ملف اللاعب</div></div>
      <div class="kpi"><small>قيمة الجير</small><b><bdi dir="ltr">${big(gearVal)}</bdi></b><div class="sub">قيمة القطع المتلبّسة</div></div>
      <div class="kpi"><small>الجودة الأعلى</small><b>${have.length ? (gearSummary(gear).top ? (RARITY[gearSummary(gear).top] || {}).ar || "—" : "—") : "—"}</b><div class="sub">من جودة القطعة</div></div>
    </div>`;
  const rows = slots.map(([k, label, icon]) => {
    const it = gear[k];
    const head = (extra) => `<span class="slothd">${slotIcon(icon)}${label}${extra || ""}</span>`;
    if (!it) return `<div class="r slot-empty"><span>${head()}<i>فاضي — مفيش قطعة متلبّسة</i></span><b><i>مش ملبوس</i></b></div>`;
    const sk = Object.entries(it.skills || {}).map(([kk, vv]) => `${SKILL_LABELS[kk] || kk} <bdi dir="ltr">+${num(vv)}</bdi>`).join(" · ") || "بدون بونص";
    const cond = it.maxState ? Math.round((Number(it.state || 0) / Number(it.maxState)) * 100) : null;
    return `<div class="r"><span>${head(" " + rarBadge(it.code))}<i>${esc(sk)}${cond != null ? " · حالة " + num(cond) + "%" : ""}</i></span><b>${esc(it.code ? itemName(it.code) : "—")}<i>${rarityOf(it.code) || "بدون جودة"}</i></b></div>`;
  }).join("");
  return `<div class="card">
    ${head}
    ${rows}
    <div class="note" style="margin-top:10px">جودة كل قطعة من جدول اللعبة الرسمي، من الأقل للأعلى: <span class="rar common">أساسي</span> <span class="rar uncommon">أخضر</span> <span class="rar rare">أزرق</span> <span class="rar epic">بنفسجي</span> <span class="rar legendary">دهبي</span> <span class="rar mythic">أحمر</span>.</div>
  </div>`;
}
async function muCountersCard(u) {
  if (!u || !u.mu) return "";
  const mu = state.extras && state.extras.mu;
  const mem = state.extras && state.extras.member;
  if (!mu) return "";
  const total = Number((mem && mem.totalDamagesCount) || 0);
  const month = Number((mem && mem.monthlyDamagesCount) || 0);
  const week = Number((mem && mem.weeklyDamagesCount) || 0);
  const help = Number((mem && mem.totalHelpCount) || 0);
  const rows = [
    ["ضرر داخل الوحدة · الكلي", big(total), ""],
    ["ضرر داخل الوحدة · الشهر", big(month), ""],
    ["ضرر داخل الوحدة · الأسبوع", big(week), ""],
    ["مساعدات للوحدة", num(help), ""],
  ].map(([k, v, sub]) => `<div class="r"><span>${k}${sub ? `<i>${sub}</i>` : ""}</span><b><bdi dir="ltr">${v}</bdi></b></div>`).join("");
  return `<div class="card">
    <div class="card-title"><span class="t">عدّادات الوحدة</span><span class="hint">${esc(mu.name || "")}</span></div>
    ${rows}
    <div class="note" style="margin-top:10px">العدّادات دي محسوبة داخل الوحدة نفسها، وممكن تختلف عن إجمالي اللاعب لأنها بتعد من تاريخ انضمامه للوحدة.</div>
  </div>`;
}

/* ---------- قلب الجولة + دوري الوحدة ------------------------------------- */
function renderFlip(cfg, r, side, gapToWin, perPoint) {
  const body = $("flipBody");
  const hint = $("flipHint");
  if (!body) return;
  const dmgToWin = perPoint > 0 ? gapToWin * perPoint : 0;
  const p = state.player;
  const perHit = p ? hitModel(p, 0).perHit : 0;
  const healthCost = Number((cfg && cfg.battle && cfg.battle.healthCost) || 0);
  const hits = perHit > 0 ? Math.ceil(dmgToWin / perHit) : 0;
  const hpCost = hits * healthCost;
  const hpNow = p ? Number((p.skills && p.skills.health && p.skills.health.currentBarValue) || 0) : 0;
  const hitsPossible = healthCost > 0 ? Math.floor(hpNow / healthCost) : 0;
  const kpi = (k, v, sub) => `<div class="kpi"><small>${k}</small><b><bdi dir="ltr">${v}</bdi></b><div class="sub">${sub}</div></div>`;
  body.innerHTML = `<div class="kpis">
      ${kpi("ضربات ناقصة", hits ? num(hits) : "—", perHit > 0 ? "تقدير · بضربة " + num(perHit, 0) : "حمّل لاعب")}
      ${kpi("صحة هتتصرف", hpCost ? num(hpCost) : "—", healthCost ? num(healthCost) + " صحة/ضربة" : "")}
      ${kpi("ضربات معاك دلوقتي", num(hitsPossible), hpNow ? "من صحة " + num(hpNow, 1) : "مفيش صحة")}
    </div>
    <div class="note" style="margin-top:12px">الضرر المطلوب = النقط الناقصة × سعر النقطة، والاتنين مقاسين من الجولة نفسها. عدد الضربات تقدير: قسمناه على ضربة محسوبة من مهاراتك، واللعبة مش بتنشر ضرر الضربة الواحدة ولا دفاع الخصم، فالرقم ده مش ضرر مقاس. سعر الصحة لكل ضربة من إعدادات المعركة.</div>`;
  if (hint) hint.innerHTML = `${hits && hitsPossible >= hits ? "ممكن لوحدك" : "محتاج مساعدة"}${estTag("ضربة محسوبة من مهاراتك")}`;
}

async function loadLeague() {
  const body = $("leagueBody");
  const hint = $("leagueHint");
  if (!body) return;
  const p = state.player;
  const muId = (p && p.mu) || (state.extras && state.extras.mu && state.extras.mu._id) || null;
  if (!muId) { body.innerHTML = '<div class="hint">حمّل لاعب عشان أعرف وحدته.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيقرا الدوري…</div>';
  try {
    const d = await tryTrpc("muLeague.getMuLeague", { muId });
    const rows = (d && d.rows) || [];
    const mine = rows.find((x) => x.mu === muId);
    if (!mine) { body.innerHTML = '<div class="hint">الوحدة مش في دوري هذا الأسبوع.</div>'; return; }
    const names = {};
    const top = rows.slice(0, 8);
    const mus = await Promise.all(top.map((r) => tryTrpc("mu.getById", { muId: r.mu })));
    top.forEach((r, i) => { names[r.mu] = (mus[i] && mus[i].name) || String(r.mu).slice(-6); });
    const divs = ["برونز ٣", "برونز ٢", "برونز ١", "فضي ٣", "فضي ٢", "فضي ١", "ذهبي ٣", "ذهبي ٢", "ذهبي ١", "بلاتين ٣", "بلاتين ٢", "بلاتين ١", "ماستر ٣", "ماستر ٢", "ماستر ١", "ماستر"];
    const move = { up: "بيطلع", down: "بينزل", stay: "ثابت" }[mine.move] || mine.move;
    body.innerHTML = `
      <div class="hero" style="padding:0">
        <div>
          <div class="cap">ترتيب ${esc(names[muId] || "وحدتك")} · ${esc(d.yearWeek || "")}</div>
          <div class="big"><bdi dir="ltr">#${num(mine.rank)}</bdi><small>${esc(divs[mine.division] || "")}</small></div>
          <div class="hint" style="margin-top:8px">${num(mine.points)} نقطة · ${esc(move)} · ${mine.isEligible ? "مؤهل" : "مش مؤهل"}</div>
        </div>
      </div>
      <div class="rows" style="margin-top:14px">${rows.slice(0, 6).map((r) => `<div class="r"><span>#${num(r.rank)} · ${esc(names[r.mu] || "")}</span><b><bdi dir="ltr">${num(r.points)}</bdi><i>${esc(divs[r.division] || "")} · ${num(r.seats)} عضو${r.mu === muId ? " · وحدتك" : ""}</i></b></div>`).join("")}</div>
      <div class="note" style="margin-top:12px">الترتيب والنقط والقسم من دوري الوحدات الأسبوعي في الـ API، والأسبوع بيخلص ${d.weekEndsAt ? new Date(d.weekEndsAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) : "—"}.</div>`;
    if (hint) hint.textContent = `${num(rows.length)} وحدة في القسم`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

/* ---------- قائمة المراقبة ---------------------------------------------- */
const WATCH_KEY = "misbar.v2.watch";
function watchList() { try { return JSON.parse(localStorage.getItem(WATCH_KEY) || "[]"); } catch (_) { return []; } }
function saveWatch(list) { try { localStorage.setItem(WATCH_KEY, JSON.stringify(list.slice(0, 12))); } catch (_) {} }

async function loadWatch() {
  const body = $("watchBody");
  const hint = $("watchHint");
  if (!body) return;
  const list = watchList();
  if (hint) hint.textContent = list.length ? `${num(list.length)} لاعب` : "";
  if (!list.length) {
    body.innerHTML = '<div class="hint">القايمة فاضية. حمّل لاعب واضغط «راقب اللاعب المحمّل».</div>';
    return;
  }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيسحب اللاعبين…</div>';
  const rows = [];
  const docs = await Promise.all(list.map((w) => tryTrpc("user.getUserById", { userId: w.id })));
  list.forEach((w, i) => {
    const u = docs[i];
    if (!u) { rows.push({ id: w.id, name: w.name || String(w.id).slice(-6), dead: true }); return; }
    const sk = u.skills || {};
    const hp = Number((sk.health && sk.health.currentBarValue) || 0);
    const hpMax = Number((sk.health && (sk.health.total || sk.health.value)) || 100);
    const weekly = Number((u.rankings && u.rankings.weeklyUserDamages && u.rankings.weeklyUserDamages.value) || 0);
    const p = pillState(u);
    rows.push({
      id: w.id, name: u.username || w.name, level: Number((u.leveling && u.leveling.level) || 0),
      pill: p, hpPct: hpMax ? Math.round((hp / hpMax) * 100) : 0,
      daily: weekly / 7, last: u.dates && u.dates.lastConnectionAt,
    });
  });
  rows.sort((a, b) => (b.daily || 0) - (a.daily || 0));
  const buffed = rows.filter((r) => r.pill && r.pill.pct > 0).length;
  const totalDaily = rows.reduce((t, r) => t + (r.daily || 0), 0);
  const line = (r) => r.dead
    ? `<div class="r"><span>${esc(r.name)}<i>مقدرناش نقراه دلوقتي</i></span><b>—<button class="xbtn" data-unwatch="${esc(r.id)}" type="button">×</button></b></div>`
    : `<div class="r"><span>${esc(r.name)}<i>L${num(r.level)} · ${num(r.hpPct)}% صحة · ${esc(r.pill ? r.pill.txt : "")} · آخر اتصال ${esc(ago(r.last))}</i></span><b><bdi dir="ltr">${big(r.daily)}</bdi><i>ضرر/يوم · الأسبوع ${big(r.daily * 7)}</i><button class="xbtn" data-unwatch="${esc(r.id)}" type="button">×</button></b></div>`;
  body.innerHTML = `<div class="kpis">
      <div class="kpi"><small>مراقَبين</small><b>${num(rows.length)}</b><div class="sub">حد أقصى ١٢</div></div>
      <div class="kpi"><small>حبتهم شغالة</small><b>${num(buffed)}</b><div class="sub">باف دلوقتي</div></div>
      <div class="kpi"><small>ضررهم اليومي</small><b>${big(totalDaily)}</b><div class="sub">مجموع القايمة</div></div>
    </div>
    <div class="rows" style="margin-top:12px">${rows.map(line).join("")}</div>
    <div class="note" style="margin-top:10px">الضرر اليومي = ضرر الأسبوع ÷ ٧ زي ما السيرفر بيرجعه، مش قراءة يومية.</div>`;
  body.querySelectorAll("[data-unwatch]").forEach((b) => b.addEventListener("click", () => {
    saveWatch(watchList().filter((w) => String(w.id) !== String(b.dataset.unwatch)));
    loadWatch();
    loadCompanies();
  }));
}

/* ---------- دول + حروب + أقوى وحدات -------------------------------------- */
let countryMap = null;
/* ---------- عمر السيرفر --------------------------------------------------
   ريست السيرفر بيعمل العالم من الأول: الدول بتتعمل من جديد، فتاريخ إنشاء
   الدولة هو تاريخ بداية العالم الحالي. بنستخدمه في حاجتين:
   ١) نطبع تحت الأرقام التراكمية إنها بتتحسب من الريست، مش من عمر الحساب.
   ٢) نمسح الكاش المحلي اللي بقى بيتكلم عن عالم قديم — فهرس الأسماء المبني
      بالمسح، والدبابيس اللي على دول ومعارك مش موجودة بعد الريست. */
const WORLD_KEY = "misbar.world.v1";
let worldStart = 0;
function worldStartOf(list) {
  let t = 0;
  for (const c of Array.isArray(list) ? list : []) {
    const d = c && c.createdAt ? Date.parse(c.createdAt) : 0;
    if (d && (!t || d < t)) t = d;
  }
  return t;
}
function noteWorld(list) {
  const t = worldStartOf(list);
  if (!t) return;
  worldStart = t;
  try {
    const prev = localStorage.getItem(WORLD_KEY);
    if (prev !== String(t)) {
      localStorage.removeItem(NAME_INDEX_KEY);
      localStorage.removeItem(ALC_PIN_KEY);
      localStorage.setItem(WORLD_KEY, String(t));
      nameIndex = new Map();
      nameScanned = new Set();
      nameIndexAt = 0;
    }
  } catch (_) {}
}
function freshNote() {
  if (!worldStart) return "";
  const days = (Date.now() - worldStart) / 86400000;
  if (!(days >= 0) || days > 14) return "";
  const d = new Date(worldStart);
  const day = d.toLocaleDateString("ar-EG", { day: "2-digit", month: "long" });
  const time = d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
  return `<div class="note" style="margin:10px 0 0">السيرفر اترستر <bdi>${esc(day)} · ${esc(time)}</bdi> — الأرقام التراكمية (الضرر، الغنيمة، ثروة الدولة) بتتحسب من الريست، مش من عمر الحساب.</div>`;
}

async function loadCountries() {
  if (countryMap) return countryMap;
  const list = await tryTrpc("country.getAllCountries");
  const map = {};
  for (const c of Array.isArray(list) ? list : []) if (c && c._id) map[c._id] = c;
  countryMap = map;
  noteWorld(list);
  return map;
}
function cName(id) {
  const c = countryMap && countryMap[String(id)];
  return c ? c.name : String(id || "").slice(-6);
}
/* flagcdn serves ISO codes; the API ships uk for the United Kingdom, so that one
   code is aliased. Any other code the CDN cannot serve just drops the image
   instead of showing a broken icon. */
const FLAG_ALIAS = { uk: "gb" };
const flagUrl = (code) => {
  const k = String(code || "").toLowerCase();
  return `https://flagcdn.com/w20/${FLAG_ALIAS[k] || k}.png`;
};
function cChip(id) {
  const c = countryMap && countryMap[String(id)];
  const flag = c && c.code ? `<img class="flag" src="${flagUrl(c.code)}" alt="" onerror="this.style.display='none'">` : "";
  return `<span class="cchip">${flag}${esc(cName(id))}</span>`;
}

async function loadWars() {
  const body = $("warsBody");
  const hint = $("warsHint");
  if (!body) return;
  const p = state.player;
  if (!p || !p.country) { body.innerHTML = '<div class="hint">حمّل لاعب عشان أعرف دولته.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيسحب حروب الدولة…</div>';
  try {
    const [, list] = await Promise.all([
      loadCountries(),
      tryTrpc("battle.getBattles", { countryId: p.country, limit: 60 }),
    ]);
    const battles = (list && list.items) || [];
    const byWar = {};
    for (const b of battles) if (b && b.war) (byWar[b.war] = byWar[b.war] || []).push(b);
    const ids = Object.keys(byWar);
    if (!ids.length) { body.innerHTML = '<div class="hint">مفيش حروب نشطة على الدولة دلوقتي.</div>'; return; }
    const wars = [];
    const warIds = ids.slice(0, 8);
    const wdocs = await Promise.all(warIds.map((id) => tryTrpc("war.getById", { warId: id })));
    warIds.forEach((id, i) => {
      const w = wdocs[i];
      const b0 = byWar[id][0] || {};
      const atk = (w && w.attacker && w.attacker.country) || (b0.attacker && b0.attacker.country);
      const dfn = (w && w.defender && w.defender.country) || (b0.defender && b0.defender.country);
      wars.push({
        atk, dfn,
        a: Number((w && w.attacker && w.attacker.damages) || 0),
        d: Number((w && w.defender && w.defender.damages) || 0),
        aw: Number((w && w.attacker && w.attacker.wonBattlesCount) || 0),
        dw: Number((w && w.defender && w.defender.wonBattlesCount) || 0),
        battles: byWar[id].length,
        active: byWar[id].filter((b) => b && b.isActive === true).length,
      });
    });
    wars.sort((x, y) => (y.a + y.d) - (x.a + x.d));
    const liveTotal = wars.reduce((t, w) => t + w.active, 0);
    body.innerHTML = `<div class="rows">${wars.map((w) => {
      const tot = Math.max(1, w.a + w.d);
      const pct = Math.min(95, Math.max(5, Math.round((w.a / tot) * 100)));
      const live = w.active ? `${num(w.active)} شغالة من ${num(w.battles)} مسجّلة` : `مفيش شغالة من ${num(w.battles)} مسجّلة`;
      return `<div class="r"><span>${cChip(w.atk)} <span style="color:var(--dim2)">ضد</span> ${cChip(w.dfn)}<i>${live} · فاز ${num(w.aw)}–${num(w.dw)}</i><span class="mbar" style="width:100%;margin-top:6px"><i style="width:${pct}%;background:linear-gradient(90deg,#f97316,#22d3ee)"></i></span></span><b><bdi dir="ltr">${big(w.a)}</bdi><i>ضرر المهاجم · ${num(pct)}%</i></b></div>`;
    }).join("")}</div>
    <div class="note" style="margin-top:10px">العدّ من قايمة معارك الدولة في الـAPI لآخر ${num(battles.length)} معركة مسجّلة — والـAPI بيرجّع الشغالة والمنتهية مع بعض، فالسطر بيقول كام منهم شغال دلوقتي وكام مسجّل. الضرر من بيانات كل حرب.</div>`;
    if (hint) hint.textContent = `${num(wars.length)} حرب · ${num(liveTotal)} معركة شغالة`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

async function loadTopMus() {
  const body = $("musBody");
  const hint = $("musHint");
  if (!body) return;
  const p = state.player;
  if (!p || !p.country) { body.innerHTML = '<div class="hint">حمّل لاعب عشان أعرف دولته.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيدور على وحدات الدولة…</div>';
  try {
    const page = await tryTrpc("ranking.getRankingPage", { rankingType: "muWeeklyDamages", limit: 50 });
    const items = (page && page.items) || [];
    const mine = [];
    let looked = 0;
    const probe = items.slice(0, 18);
    const mus = await Promise.all(probe.map((x) => tryTrpc("mu.getById", { muId: x.mu })));
    for (let i = 0; i < probe.length; i += 1) {
      if (mine.length >= 8 || looked >= 18) break;
      const m = mus[i];
      looked += 1;
      if (!m) continue;
      if (String(m.country) === String(p.country)) mine.push({ rank: probe[i].rank, value: probe[i].value, name: m.name, members: (m.members || []).length });
    }
    if (!mine.length) { body.innerHTML = `<div class="hint">مفيش وحدات من الدولة دي في أعلى ${num(items.length)} وحدة.</div>`; if (hint) hint.textContent = `فُحص ${num(looked)}`; return; }
    body.innerHTML = `<div class="rows">${mine.map((m, i) => `<div class="r"><span>${esc(m.name)}<i>${num(m.members)} عضو · مركز عالمي <bdi dir="ltr">#${num(m.rank)}</bdi></i></span><b><bdi dir="ltr">${big(m.value)}</bdi><i>ضرر الأسبوع</i></b></div>`).join("")}</div>
    <div class="note" style="margin-top:10px">الترتيب عالمي، والـ API مش بيرجع دولة الوحدة في صفحة الترتيب، فبنجيب أعلى ٥٠ وحدة ونفحص منهم ١٨ عشان نفضل تحت حد النداءات.</div>`;
    if (hint) hint.textContent = `فُحص ${num(looked)} وحدة`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

/* ---------- استخبارات الدولة + المعارك الحية + المصانع -------------------- */
let regionMap = null;
async function loadRegions() {
  if (regionMap) return regionMap;
  const r = await tryTrpc("region.getRegionsObject");
  if (r && typeof r === "object") regionMap = r;
  return regionMap || {};
}
function renderCountryIntel() {
  const body = $("intelBody");
  const hint = $("intelHint");
  if (!body) return;
  const c = (war && war.country) || null;
  if (!c || !c._id) { body.innerHTML = '<div class="hint">استنى غرفة الحرب تحمّل الدولة.</div>'; return; }
  const regs = Object.values(regionMap || {}).filter((r) => String(r.country) === String(c._id));
  const stat = (k, v, sub) => `<div class="r"><span>${k}${sub ? `<i>${sub}</i>` : ""}</span><b><bdi dir="ltr">${v}</bdi></b></div>`;
  const rk = c.rankings || {};
  body.innerHTML = `<div class="rows">
      ${stat("السكان", num(c.currentPopulation), "")}
      ${stat("ثروة الدولة", big(rk.countryWealth && rk.countryWealth.value), rk.countryWealth && rk.countryWealth.rank ? "مركز #" + num(rk.countryWealth.rank) + " عالميًا" : "")}
      ${stat("متوسط التطوير", num(c.averageDevelopment, 1), "")}
      ${stat("الاضطراب", `${num((c.unrest && c.unrest.bar) || 0)} / ${num((c.unrest && c.unrest.barMax) || 0)}`, "")}
      ${stat("ضرر الدولة · الأسبوع", big(rk.weeklyCountryDamages && rk.weeklyCountryDamages.value), "")}
      ${stat("ضرر الدولة · الكلي", big(rk.countryDamages && rk.countryDamages.value), "")}
      ${stat("الأقاليم", num(regs.length), regs.slice(0, 3).map((r) => esc(r.name)).join(" · ") + (regs.length > 3 ? ` · <bdi dir="ltr">+${num(regs.length - 3)}</bdi>` : ""))}
      ${stat("في حرب مع", num((c.warsWith || []).length), (c.warsWith || []).map((id) => esc(cName(id))).join(" · "))}
      ${stat("معاهدات دفاعية", num((c.defensivePacts || []).length), (c.defensivePacts || []).map((id) => esc(cName(id))).join(" · "))}
    </div>
    <div class="note" style="margin-top:10px">كل الأرقام من رد الدولة في الـ API، والأقاليم من خريطة الأقاليم مفلترة على الدولة.</div>`;
  if (hint) hint.textContent = `${esc(c.name || "")} · ${esc(c.govType || "")}`;
}

async function loadLiveBattles() {
  const body = $("liveBody");
  const hint = $("liveHint");
  if (!body) return;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيسحب المعارك الجارية…</div>';
  try {
    const [, , res] = await Promise.all([
      loadCountries(),
      loadRegions(),
      tryTrpc("battle.getBattles", { isActive: true, limit: 100 }),
    ]);
    const items = ((res && (res.items || res)) || []).filter((b) => b && b.isActive !== false);
    if (!items.length) { body.innerHTML = '<div class="hint">مفيش معارك جارية دلوقتي.</div>'; return; }
    const dmg = (b, side) => Number((b && b[side] && b[side].damages) || 0);
    const sorted = [...items].sort((a, b) => dmg(b, "attacker") + dmg(b, "defender") - (dmg(a, "attacker") + dmg(a, "defender"))).slice(0, 20);
    body.innerHTML = `<div class="rows">${sorted.map((b) => {
      const a = dmg(b, "attacker"), d = dmg(b, "defender");
      const tot = Math.max(1, a + d);
      const pct = Math.min(95, Math.max(5, Math.round((a / tot) * 100)));
      const reg = (regionMap || {})[(b.defender && b.defender.region) || (b.attacker && b.attacker.region)] || {};
      return `<div class="r"><span>${cChip(b.attacker && b.attacker.country)} <span style="color:var(--dim2)">ضد</span> ${cChip(b.defender && b.defender.country)}<i>${esc(reg.name || "إقليم")} · جولة ${num((b.currentRound && b.currentRound.number) || 1)} · المهاجم ${num(pct)}%</i><span class="mbar" style="width:100%;margin-top:6px"><i style="width:${pct}%;background:linear-gradient(90deg,#f97316,#22d3ee)"></i></span></span><b><bdi dir="ltr">${big(a + d)}</bdi><i>إجمالي الضرر</i></b></div>`;
    }).join("")}</div>
    <div class="note" style="margin-top:10px">أعلى ٢٠ معركة جارية بالضرر من ${num(items.length)} معركة على السيرفر.</div>`;
    if (hint) hint.textContent = `${num(items.length)} معركة`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

async function loadCompanies() {
  const body = $("coBody");
  const hint = $("coHint");
  if (!body) return;
  const p = state.player;
  if (!p) { body.innerHTML = '<div class="hint">حمّل لاعب الأول.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيسحب المصانع…</div>';
  try {
    const ids = await tryTrpc("company.getCompanies", { userId: p._id });
    const list = Array.isArray(ids) ? ids : (ids && (ids.items || ids.companies)) || [];
    const comps = [];
    const wanted = list.slice(0, 10).map((c) => (typeof c === "string" ? c : (c && (c._id || c.id)))).filter(Boolean);
    const docs = await Promise.all(wanted.map((id) => tryTrpc("company.getById", { companyId: id })));
    docs.forEach((d) => { if (d) comps.push(d.company || d); });
    if (!comps.length) { body.innerHTML = '<div class="hint">مفيش مصانع على الحساب ده.</div>'; if (hint) hint.textContent = "0"; return; }
    const perHour = comps.reduce((t, c) => t + Number(c.production || 0), 0);
    body.innerHTML = `<div class="kpis">
        <div class="kpi"><small>مصانع</small><b>${num(comps.length)}</b><div class="sub">على الحساب</div></div>
        <div class="kpi"><small>إنتاج/ساعة</small><b>${num(perHour, 1)}</b><div class="sub">مجموع المصانع</div></div>
        <div class="kpi"><small>في ٨ ساعات</small><b>${num(perHour * 8)}</b><div class="sub">لو فضلت شغالة</div></div>
      </div>
      <div class="rows" style="margin-top:12px">${comps.map((c) => `<div class="r"><span>${esc(c.itemCode || c.name || "—")}<i>${esc(c.name || "مصنع")} · ${c.isFull ? "مخزن مليان" : "بيشتغل"}</i></span><b><bdi dir="ltr">${num(c.production, 1)}</bdi><i>/ساعة · قيمة ${big(c.estimatedValue)}</i></b></div>`).join("")}</div>
      <div class="note" style="margin-top:10px">الإنتاج لكل مصنع زي ما رجع من الـ API من غير تقدير.</div>`;
    if (hint) hint.textContent = `${num(comps.length)} مصنع`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

/* ---------- سقف الغنيمة المقاس من معاركك المنتهية ------------------------ */
async function loadLootCeiling() {
  const body = $("lootBody");
  const hint = $("lootHint");
  if (!body) return;
  const p = state.player;
  if (!p) { body.innerHTML = '<div class="hint">حمّل لاعب الأول.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيقرا غنائم معاركك المنتهية…</div>';
  try {
    const list = await tryTrpc("battle.getBattles", { countryId: p.country, limit: 40 });
    const battles = ((list && list.items) || []).filter((b) => b && b.isActive === false).slice(0, 12);
    const rows = [];
    /* ask the battle ranking first: a summary only exists for battles he fought in,
       so this avoids probing (and logging) a 404 for every other finished battle.
       The rankings go out as one request, the summaries as a second one. */
    const rks = await Promise.all(battles.map((b) => tryTrpc("battleRanking.getRanking", { battleId: b._id, dataType: "damage", type: "user", side: "merged", limit: 50 })));
    const fought = battles.filter((b, i) => ((rks[i] && rks[i].items) || []).some((x) => String(x.user) === String(p._id)));
    const sums = await Promise.all(fought.map((b) => tryTrpc("battleLootSummary.getByBattleAndUser", { battleId: b._id, userId: p._id })));
    fought.forEach((b, i) => {
      const s = sums[i];
      if (!s) return;
      const money = Number(s.totalMoneyFromBounty || 0) + Number(s.totalMoneyFromContract || 0);
      rows.push({ ended: b.endedAt, dmg: Number(s.totalDmg || 0), hits: Number(s.hits || 0), money, c1: Number(s.case1Count || 0), c2: Number(s.case2Count || 0), loot: s.poolLoot || [] });
    });
    if (!rows.length) { body.innerHTML = '<div class="hint">مفيش معركة منتهية للاعب في آخر قايمة الدولة، فمفيش غنائم مقاسة.</div>'; if (hint) hint.textContent = "0"; return; }
    const rates = rows.filter((r) => r.dmg > 0).map((r) => (r.money / r.dmg) * 1000);
    const ceiling = rates.length ? Math.max(...rates) : 0;
    const dmgSum = rows.reduce((t, r) => t + r.dmg, 0);
    const moneySum = rows.reduce((t, r) => t + r.money, 0);
    const avg = dmgSum > 0 ? (moneySum / dmgSum) * 1000 : 0;
    const c1 = rows.reduce((t, r) => t + r.c1, 0);
    const c2 = rows.reduce((t, r) => t + r.c2, 0);
    body.innerHTML = `<div class="kpis">
        <div class="kpi"><small>سقف الغنيمة</small><b><bdi dir="ltr">${num(ceiling, 4)}</bdi></b><div class="sub">لكل 1000 ضرر · أعلى معركة</div></div>
        <div class="kpi"><small>المتوسط المقاس</small><b><bdi dir="ltr">${num(avg, 4)}</bdi></b><div class="sub">من ${num(rows.length)} معركة</div></div>
        <div class="kpi"><small>صناديق</small><b>${num(c1)}</b><div class="sub">${c2 ? num(c2) + " case2 · " : ""}${big(dmgSum)} ضرر</div></div>
      </div>
      <div class="rows" style="margin-top:12px">${rows.map((r) => {
        const when = r.ended ? new Date(r.ended).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) : "—";
        const drops = r.loot.map((l) => `${(l.item && l.item.code) || "—"} #${num(l.rank)}`).join(" · ") || "مفيش قطع";
        return `<div class="r"><span>${esc(when)}<i>${big(r.dmg)} ضرر · ${num(r.hits)} ضربة</i></span><b><bdi dir="ltr">${num(r.money, 3)}</bdi><i>فلوس · ${num(r.c1)} case1 · ${esc(drops)}</i></b></div>`;
      }).join("")}</div>
      <div class="note" style="margin-top:10px">مقاس من سجل معاركك: فلوس الغنيمة ÷ الضرر × 1000. السقف = أعلى معدل في معاركك، والمتوسط = مجموع الفلوس ÷ مجموع الضرر. المعارك اللي مش ظاهر فيها في ترتيب المعركة (تحت أعلى ٥٠ ضارب) مش داخلة في القياس.</div>`;
    if (hint) hint.textContent = `${num(rows.length)} معركة مقاسة`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}
/* ---------- استخبارات: من بره لجوه ----------------------------------------
   كل رقم هنا من الـ API: الضرر الجاهز = (صحة اللاعب ÷ صحة الضربة) × متوسط
   ضربته، بنفس حساب غرفة الحرب. النقط والتكت من قراءة الجولة الحية، وهدف
   الجولة من إعدادات المعركة. مفيش مقياس مخترع: لو حاجة مش قابلة للحساب
   من الـ API بنكتب إنها ناقصة بدل ما نحط رقم. */
const intel = { mode: "country", busy: false, battles: null };

function intelSwitch(mode) {
  intel.mode = mode === "battle" ? "battle" : "country";
  const cw = $("intelCountryWrap"), bw = $("intelBattleWrap");
  if (cw) cw.style.display = intel.mode === "country" ? "" : "none";
  if (bw) bw.style.display = intel.mode === "battle" ? "" : "none";
  if (intel.mode === "battle" && !intel.battles) fillIntelBattles();
}

async function fillIntelBattles() {
  const sel = $("intelBattle");
  if (!sel) return;
  try {
    const [, list] = await Promise.all([
      loadCountries(),
      tryTrpc("battle.getBattles", { isActive: true, limit: 100 }),
    ]);
    const items = ((list && list.items) || []).filter((b) => b && b.isActive !== false);
    const dmg = (b, s) => Number((b && b[s] && b[s].damages) || 0);
    items.sort((a, b) => (dmg(b, "attacker") + dmg(b, "defender")) - (dmg(a, "attacker") + dmg(a, "defender")));
    intel.battles = items;
    sel.innerHTML = items.slice(0, 40).map((b) => `<option value="${esc(b._id)}">${esc(cName(b.attacker && b.attacker.country))} ضد ${esc(cName(b.defender && b.defender.country))} · ${big(dmg(b, "attacker") + dmg(b, "defender"))}</option>`).join("")
      || '<option value="">مفيش معارك جارية</option>';
    /* a select whose value was ever set keeps its "dirty" flag when the options
       are replaced, and then it renders blank with 40 options in it. Set the
       index explicitly so the first battle always shows. */
    const shown = items.slice(0, 40);
    let want = 0;
    const mine = state.player && state.player.country;
    if (mine) {
      const idx = shown.findIndex((b) => (b.attacker && b.attacker.country === mine) || (b.defender && b.defender.country === mine));
      if (idx >= 0) want = idx;
    }
    sel.selectedIndex = shown.length ? want : -1;
  } catch (_) {
    sel.innerHTML = '<option value="">مقدرتش أقرا المعارك</option>';
  }
}

async function loadIntelCountry(q) {
  const body = $("intelBody");
  if (!body || intel.busy) return;
  intel.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بجمع الاستخبارات…</div>';
  try {
    const cfgP = loadConfig();
    const id = await findCountryId(q);
    const [, cdoc, page] = await Promise.all([
      loadCountries(),
      tryTrpc("country.getCountryById", { countryId: id }),
      trpc("user.getUsersByCountry", { countryId: id, limit: 100 }),
    ]);
    const c = (cdoc && (cdoc.country || cdoc)) || {};
    const ids = ((page && page.items) || []).map((x) => x._id);
    const readIds = ids.slice(0, 60);
    const cfg = await cfgP;
    const [docsRaw, gears] = await Promise.all([
      Promise.all(readIds.map((uid) => tryTrpc("user.getUserById", { userId: uid }))),
      Promise.all(readIds.map((uid) => tryTrpc("inventory.fetchCurrentEquipment", { userId: uid }))),
    ]);
    const gearById = {};
    readIds.forEach((uid, i) => { gearById[uid] = gears[i]; });
    const docs = docsRaw.filter(Boolean);
    const rows = docs.map((u) => ({
      ...readyRow(cfg, u),
      weekly: Number((u.rankings && u.rankings.weeklyUserDamages && u.rankings.weeklyUserDamages.value) || 0),
      muId: u.mu || null,
      money: Number((u.stats && u.stats.wealth && u.stats.wealth.money) || 0),
      gear: gearById[u._id] || null,
    }));
    const feed = await liveHits();
    const calInfo = applyExpected(rows, feed);
    const muIds = [...new Set(rows.map((r) => r.muId).filter(Boolean))].slice(0, 12);
    const [mus, actIds] = await Promise.all([
      Promise.all(muIds.map((m) => tryTrpc("mu.getById", { muId: m }))),
      tryTrpc("battle.getActiveBattlesByCountry", { countryId: id }),
    ]);
    const acts = await Promise.all(((actIds || [])).slice(0, 8).map((bid) => tryTrpc("battle.getById", { battleId: bid })));
    renderIntelCountry({ c, pop: Number(c.currentPopulation || 0), read: docs.length, total: ids.length, rows, mus: mus.filter(Boolean), acts: acts.filter(Boolean), calInfo });
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { intel.busy = false; }
}

function renderIntelCountry(d) {
  const body = $("intelBody");
  const hint = $("intelPickHint");
  if (!body) return;
  const { c, pop, read, total, rows, mus, acts, calInfo } = d;
  if (!rows.length) { body.innerHTML = '<div class="hint">مفيش لاعبين مقروءين للدولة دي دلوقتي.</div>'; return; }
  const ready = rows.reduce((t, r) => t + r.ready, 0);
  const hits = rows.reduce((t, r) => t + r.hits, 0);
  const buff = rows.filter((r) => r.pill.txt === "باف").length;
  const idle = rows.filter((r) => r.last === null || (r.idleDays !== null && r.idleDays >= 3)).length;
  const top = [...rows].sort((a, b) => (b.exp == null ? b.ready : b.exp) - (a.exp == null ? a.ready : a.exp)).slice(0, 10);
  rows.forEach((r) => intelRemember(r.id, { name: r.name, level: r.level, money: r.money, gear: r.gear, hpPct: r.hpPct, country: c._id }));
  const muRows = mus.map((m) => {
    const rk = (m.rankings && m.rankings.muWeeklyDamages) || {};
    const inside = rows.filter((r) => r.muId === m._id);
    return { name: m.name || String(m._id).slice(-6), members: (m.members || []).length, weekly: Number(rk.value || 0), rank: rk.rank, inside: inside.length, insideReady: inside.reduce((t, r) => t + r.ready, 0) };
  }).sort((a, b) => b.weekly - a.weekly);
  const battleRows = acts.map((b) => {
    const a = b.attacker || {}, df = b.defender || {};
    return { a, df, ad: Number(a.damages || 0), dd: Number(df.damages || 0), ah: Number(a.hitCount || 0), dh: Number(df.hitCount || 0), ar: Number(a.wonRoundsCount || 0), dr: Number(df.wonRoundsCount || 0), type: b.type || "battle" };
  }).sort((x, y) => (y.ad + y.dd) - (x.ad + x.dd));

  body.innerHTML = `
    <div class="hero" style="padding:0">
      <div>
        <div class="cap">ضربات متاحة دلوقتي · ${esc(c.name || "")} · ${num(read)} لاعب مقروء من ${num(pop || total)}</div>
        <div class="big">${num(hits)}<small>ضربات متاحة</small></div>
        <div class="hint" style="margin-top:8px">من صحة كل لاعب في الـAPI ÷ تكلفة الضربة · ${num(buff)} لاعب بباف شغال · قوة هجوم ${big(rows.reduce((t, r) => t + r.attack, 0))}</div>
      </div>
    </div>
    <div class="kpis" style="margin-top:14px">
      <div class="kpi"><small>وحدات</small><b>${num(muRows.length)}</b><div class="sub">من اللاعبين المقروئين</div></div>
      <div class="kpi"><small>معارك شغالة</small><b>${num(battleRows.length)}</b><div class="sub">من الـ API</div></div>
      <div class="kpi"><small>غايبين 3 أيام+</small><b>${num(idle)}</b><div class="sub">آخر اتصال</div></div>
    </div>

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">الوحدات</span><span class="hint">ضرر الأسبوع من عدّاد الوحدة</span></div>
    ${muRows.length ? `<div class="rows">${muRows.map((m) => `<div class="r"><span>${esc(m.name)}<i>${num(m.members)} عضو${m.rank ? " · #" + num(m.rank) : ""} · ${num(m.inside)} لاعب من الوحدة في القايمة</i></span><b>${big(m.weekly)}<i>ضرر الأسبوع</i></b></div>`).join("")}</div>` : '<div class="hint">مفيش وحدات في اللاعبين المقروئين.</div>'}

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">المعارك الشغالة</span><span class="hint">الضرر التراكمي في كل معركة</span></div>
    ${battleRows.length ? `<div class="rows">${battleRows.map((b) => `<div class="r"><span>${cChip(b.a.country)} <span style="color:var(--dim2)">ضد</span> ${cChip(b.df.country)}<i>${num(b.ah)} ضربة مقابل ${num(b.dh)} · جولات ${num(b.ar)}–${num(b.dr)} · ${esc(battleTypeAr(b.type))}</i></span><b><bdi dir="ltr">${big(b.ad)}</bdi><i>ضرر المهاجم · ${big(b.dd)} للمدافع</i></b></div>`).join("")}</div>` : '<div class="hint">مفيش معارك شغالة للدولة دي دلوقتي.</div>'}

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">أخطر الضاربين</span><span class="hint">مرتبين بالضرر الجاهز ${estTag("نفس الحساب")}</span></div>
    <div class="rows">${top.map((r) => `<div class="r" data-econ="${esc(r.id)}" data-econ-name="${esc(r.name)}" style="cursor:pointer"><span>${esc(r.name)} <span class="badge ${r.pill.cls}">${r.pill.txt}</span>${gearBadge(r.gear)}<i>L${num(r.level)} · صحة ${num(r.hpPct)}% · فلوس ${big(r.money)} · ضرر الأسبوع ${big(r.weekly)}</i></span><b>${big(r.exp == null ? r.ready : r.exp)}<i>${num(r.hits)} ضربة متاحة · هجوم ${num(r.attack)}</i></b></div>`).join("")}</div>
    <div class="note" style="margin-top:12px"><b>الضرر المتوقع = الضربات المتاحة × ضرر الضربة</b>، وكل لاعب جنبه ضرره لوحده. اللعبة مش بتنشر ضرر الضربة الواحدة، فمحسوب من قوة الهجوم والدقة والكريت × معامل ${calInfo && calInfo.feedHits ? `مقاس على ${num(calInfo.feedHits)} ضربة حقيقية من ${num(calInfo.feedBattles)} معركة شغالة` : "مقاس على ضربات حقيقية يوم ٢٩ ديسمبر"} — تقدير، مش وعد ضرر. <b>إزاي الرقم ده محسوب:</b> ضربات متاحة = صحة اللاعب ÷ تكلفة الضربة من إعدادات المعركة، وقوة الهجوم من الـAPI. الترتيب بالضرر المتوقع، مش بالضرر التاريخي. قرينا ${num(read)} من ${num(total)} لاعب رجّعهم السيرفر${pop && pop > total ? ` (سكان الدولة ${num(pop)}، والسيرفر بيرجّع 100 في الصفحة)` : ""} — اللي برّه القراءة مش داخل في المجموع.</div>`;
  if (hint) hint.textContent = `${esc(c.name || "")} · ${num(read)} لاعب`;
}

async function loadIntelBattle(id) {
  const body = $("intelBody");
  if (!body || intel.busy) return;
  if (!id) { body.innerHTML = '<div class="hint">اختار معركة من القايمة الأول.</div>'; return; }
  intel.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا المعركة…</div>';
  try {
    const [cfg, b, live] = await Promise.all([
      loadConfig(),
      trpc("battle.getById", { battleId: id }),
      tryTrpc("battle.getLiveBattleData", { battleId: id }),
    ]);
    const atkC = (b.attacker && b.attacker.country) || null;
    const defC = (b.defender && b.defender.country) || null;
    const mine = (state.player && state.player.country) || null;
    const inBattle = Boolean(mine && (mine === atkC || mine === defC));
    const mySide = inBattle ? (mine === atkC ? "attacker" : "defender") : null;
    const enemySide = mySide ? (mySide === "attacker" ? "defender" : "attacker") : null;
    /* both sides always: the round KPIs need each side's ready damage, and the
       enemy sheet is filtered from the same rows. One request for the pair. */
    const sides = ["attacker", "defender"];
    const rks = await Promise.all(sides.map((s) => tryTrpc("battleRanking.getRanking", { battleId: id, dataType: "damage", type: "user", side: s, limit: 50 })));
    const entries = [];
    sides.forEach((s, i) => {
      const items = (rks[i] && rks[i].items) || [];
      items.forEach((it) => entries.push({ side: s, user: it.user, value: Number(it.value || 0), rank: it.rank }));
    });
    const ids = [...new Set(entries.map((e) => e.user))];
    const [docs, gears] = await Promise.all([
      Promise.all(ids.map((uid) => tryTrpc("user.getUserById", { userId: uid }))),
      Promise.all(ids.map((uid) => tryTrpc("inventory.fetchCurrentEquipment", { userId: uid }))),
    ]);
    const byId = {};
    const gearById = {};
    ids.forEach((uid, i) => { if (docs[i]) byId[uid] = docs[i]; gearById[uid] = gears[i]; });
    const rows = entries.map((e) => {
      const u = byId[e.user];
      if (!u) return null;
      return {
        ...readyRow(cfg, u), side: e.side, battleDmg: e.value, battleRank: e.rank,
        money: Number((u.stats && u.stats.wealth && u.stats.wealth.money) || 0),
        gear: gearById[e.user] || null,
      };
    }).filter(Boolean);
    /* same expected-damage method as the الحلف card: real hits where we have
       them, the model × a factor measured from the live hit feed otherwise */
    const feed = await liveHits();
    const calInfo = applyExpected(rows, feed);
    const muIds = [...new Set([...((b.attacker && b.attacker.muOrders) || []), ...((b.defender && b.defender.muOrders) || [])])].slice(0, 12);
    const mus = await Promise.all(muIds.map((m) => tryTrpc("mu.getById", { muId: m })));
    renderIntelBattle({ b, live, rows, mySide, enemySide, mus: mus.filter(Boolean), atkC, defC, cfg, inBattle, calInfo });
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { intel.busy = false; }
}

function renderIntelBattle(d) {
  const body = $("intelBody");
  const hint = $("intelPickHint");
  if (!body) return;
  const { b, live, rows, mySide, enemySide, mus, atkC, defC, cfg, inBattle, calInfo } = d;
  const r = (live && live.round) || {};
  const atkPts = Number(r.attackerPoints || 0);
  const defPts = Number(r.defenderPoints || 0);
  const atkDmg = Number(r.attackerDamages || 0);
  const defDmg = Number(r.defenderDamages || 0);
  const need = Number((cfg && cfg.battle && cfg.battle.pointsToWinRound) || 0);
  const tick = r.nextTickAt ? new Date(r.nextTickAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—";
  const lead = atkPts - defPts;
  const readyOf = (side) => rows.filter((x) => x.side === side).reduce((t, x) => t + x.ready, 0);
  const dmgOf = (side) => rows.filter((x) => x.side === side).reduce((t, x) => t + (x.exp == null ? x.ready : x.exp), 0);
  const hitsOf = (side) => rows.filter((x) => x.side === side).reduce((t, x) => t + x.hits, 0);
  const atkOf = (side) => rows.filter((x) => x.side === side).reduce((t, x) => t + x.attack, 0);
  const enemyRows = enemySide ? rows.filter((x) => x.side === enemySide) : rows;
  const enemyReady = enemyRows.reduce((t, x) => t + x.ready, 0);
  const targets = [...enemyRows].sort((x, y) => y.ready - x.ready);
  const p = state.player;
  let flip = null;
  if (p && mySide) {
    const myPts = mySide === "attacker" ? atkPts : defPts;
    const myDmg = mySide === "attacker" ? atkDmg : defDmg;
    const gap = Math.max(0, need - myPts);
    const perPoint = myPts > 0 ? myDmg / myPts : 0;
    const myPerHit = hitModel(p, 0).perHit;
    const dmgNeeded = perPoint > 0 ? gap * perPoint : 0;
    flip = { gap, perPoint, dmgNeeded, myPerHit, hits: myPerHit > 0 && dmgNeeded > 0 ? Math.ceil(dmgNeeded / myPerHit) : 0 };
  }
  const sideTag = (s) => (s === "attacker" ? "مهاجم" : "مدافع");
  rows.forEach((x) => intelRemember(x.id, { name: x.name, level: x.level, money: x.money, gear: x.gear, hpPct: x.hpPct, country: x.side === "attacker" ? atkC : defC }));
  const roundNo = Number((b.currentRound && b.currentRound.number) || 0) || (Array.isArray(b.roundsHistory) ? b.roundsHistory.length + 1 : 1);
  const muRows = mus.map((m) => {
    const rk = (m.rankings && m.rankings.muWeeklyDamages) || {};
    const side = ((b.attacker && (b.attacker.muOrders || []).includes(m._id)) ? "attacker" : "defender");
    return { name: m.name || String(m._id).slice(-6), side, weekly: Number(rk.value || 0), members: (m.members || []).length };
  }).sort((a, b2) => b2.weekly - a.weekly);

  body.innerHTML = `
    <div class="hero">
      <div>
        <div class="cap">${esc(cName(atkC))} (مهاجم) ضد ${esc(cName(defC))} (مدافع) · جولة ${num(roundNo)} · التكت الجاي ${tick}</div>
        <div class="big" style="color:${lead >= 0 ? "var(--ok)" : "var(--bad)"}"><bdi dir="ltr">${lead >= 0 ? "+" : "−"}${num(Math.abs(lead))}</bdi><small>نقطة للمهاجم</small></div>
        <div class="segbar"><i class="seg-b" style="width:${atkPts + defPts > 0 ? (atkPts / (atkPts + defPts)) * 100 : 50}%"></i><i class="seg-d" style="width:${atkPts + defPts > 0 ? (defPts / (atkPts + defPts)) * 100 : 50}%"></i></div>
        <div class="segleg"><span><i class="seg-b"></i>مهاجم · ${num(atkPts)} نقطة · ${big(atkDmg)} ضرر</span><span><i class="seg-d"></i>مدافع · ${num(defPts)} نقطة · ${big(defDmg)} ضرر</span></div>
      </div>
      <div class="kpis">
        <div class="kpi"><small>ضرر متوقع · المهاجم</small><b>${big(dmgOf("attacker"))}</b><div class="sub">${num(hitsOf("attacker"))} ضربة · هجوم ${big(atkOf("attacker"))} · ${num(rows.filter((x) => x.side === "attacker").length)} لاعب</div></div>
        <div class="kpi"><small>ضرر متوقع · المدافع</small><b>${big(dmgOf("defender"))}</b><div class="sub">${num(hitsOf("defender"))} ضربة · هجوم ${big(atkOf("defender"))} · ${num(rows.filter((x) => x.side === "defender").length)} لاعب</div></div>
        <div class="kpi"><small>ضرباتك للقلب</small><b>${flip ? (flip.hits ? num(flip.hits) : "—") : "—"}</b><div class="sub">${flip ? estTag("الضربة محسوبة من مهاراتك") + (flip.gap ? " ناقص " + num(flip.gap) + " نقطة" : " الجولة معانا") : (inBattle ? "محتاج بيلد محمّل" : "لاعبك مش في المعركة")}</div></div>
      </div>
    </div>
    <div class="note" style="margin-top:10px"><b>الضرر الجاهز تقدير مش رقم مقاس</b> — اللعبة مش بتنشر ضرر الضربة الواحدة ولا دفاع الخصم.</div>
    ${flip ? `<div class="note" style="margin-top:12px"><b>قلب الجولة:</b> ناقص ${num(flip.gap)} نقطة × ${num(flip.perPoint, 1)} ضرر/نقطة = ${big(flip.dmgNeeded)} ضرر. النقط وسعر النقطة مقاسين من الجولة نفسها؛ عدد الضربات اللي تحت تقدير بس، لأن ضربتك محسوبة من مهاراتك واللعبة مش بتنشر ضرر الضربة الواحدة ولا دفاع الخصم — ${num(flip.hits)} ضربة على الحساب ده. الـ API مش بينشر إزاي الضرر بيتحول لنقط، فالمعدل مقاس من الجولة نفسها.${flip.perPoint > 0 ? "" : " لسه مفيش ضرر في الجولة من طرفك، فالمعدل مش معروف."}</div>` : ""}

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">وحدات مكلّفة في المعركة</span><span class="hint">من أوامر الطرفين</span></div>
    ${muRows.length ? `<div class="rows">${muRows.map((m) => `<div class="r"><span>${esc(m.name)} <span class="badge">${sideTag(m.side)}</span><i>${num(m.members)} عضو</i></span><b>${big(m.weekly)}<i>ضرر الأسبوع</i></b></div>`).join("")}</div>` : '<div class="hint">مفيش وحدات معلنة على المعركة دي.</div>'}

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">${enemySide ? "ورقة العدو" : "الطرفين"} · مرتبين بالضربات المتاحة</span><span class="hint">${num(enemyRows.length)} لاعب · أعلى 50 في الترتيب ${estTag("ضربة محسوبة من مهاراتك")}</span></div>
    <div class="rows">${targets.map((x, i) => `<div class="r" data-econ="${esc(x.id)}" data-econ-name="${esc(x.name)}" style="cursor:pointer"><span>${i + 1}. ${esc(x.name)} <span class="badge ${x.pill.cls}">${x.pill.txt}</span>${gearBadge(x.gear)}${enemySide ? "" : ` <span class="badge">${sideTag(x.side)}</span>`}<i>L${num(x.level)} · صحة ${num(x.hpPct)}% · فلوس ${big(x.money)} · ضرر المعركة ${big(x.battleDmg)} · ${num(x.hits)} ضربة</i></span><b>${big(x.exp == null ? x.ready : x.exp)}<i>${num(x.hits)} ضربة · هجوم ${num(x.attack)}</i></b></div>`).join("")}</div>
    <div class="note" style="margin-top:12px"><b>الضرر المتوقع = الضربات المتاحة × ضرر الضربة</b>، وكل صف بيحمل ضرره لوحده. اللعبة مش بتنشر ضرر الضربة الواحدة، فمحسوب من قوة الهجوم والدقة والكريت × معامل ${calInfo && calInfo.feedHits ? `مقاس على ${num(calInfo.feedHits)} ضربة حقيقية من ${num(calInfo.feedBattles)} معركة شغالة` : "مقاس على ضربات حقيقية يوم ٢٩ ديسمبر"} — تقدير، مش وعد ضرر. <b>إزاي الترتيب:</b> الترتيب بعدد الضربات المتاحة من الصحة الحالية (صحة ÷ تكلفة الضربة)، ومش ترتيب تاريخي. الضرر اللي جنبه من ترتيب المعركة نفسه. ${enemySide ? `الورقة دي للطرف ${sideTag(enemySide)} لأن لاعبك مع ${sideTag(mySide)}.` : "مفيش لاعب محمّل في المعركة، فالقايمة فيها الطرفين وعليها وسم كل طرف."} لو لاعب مش في ترتيب المعركة (تحت أعلى 50) مش ظاهر هنا ومش داخل في مجموع الضرر الجاهز. <b>علامة «تقدير»</b> معناها إن الـ API مش بينشر بونص المعركة/الدولة ولا الذخيرة اللي كانت وقت القتال، فالرقم محسوب من حالة اللاعب الحالية بالفورمولا الرسمية من غير البونص ده.</div>`;
  if (hint) hint.textContent = `${esc(cName(atkC))} ضد ${esc(cName(defC))}`;
}

function loadIntel() {
  if (intel.mode === "battle") return loadIntelBattle($("intelBattle") && $("intelBattle").value);
  return loadIntelCountry(($("qIntel") && $("qIntel").value) || (state.player && state.player.country) || "");
}

if ($("btnIntelGo")) on("btnIntelGo", "click", loadIntel);
if ($("intelMode")) on("intelMode", "change", (e) => intelSwitch(e.target.value));
if ($("qIntel")) on("qIntel", "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadIntel(); } });
if ($("intelBattle")) on("intelBattle", "change", () => { if (intel.mode === "battle") loadIntelBattle($("intelBattle").value); });

/* ---------- جودة الجير + المفتاح + المعاملات ------------------------------
   الجودة الحقيقية للقطعة في `gameConfig.items[code].rarity` (common / uncommon /
   rare / epic / legendary / mythic) - مش مستخرجة من اسم الكود. أسماء buildopt
   لنفس السلّم: basic / green / blue / purple / gold / red. */
const RARITY = {
  common: { ar: "أساسي", cls: "common", rank: 0 },
  uncommon: { ar: "أخضر", cls: "uncommon", rank: 1 },
  rare: { ar: "أزرق", cls: "rare", rank: 2 },
  epic: { ar: "بنفسجي", cls: "epic", rank: 3 },
  legendary: { ar: "دهبي", cls: "legendary", rank: 4 },
  mythic: { ar: "أحمر", cls: "mythic", rank: 5 },
};
function rarityOf(code) {
  const it = code && state.config && state.config.items && state.config.items[code];
  return (it && it.rarity) || null;
}
function rarBadge(code) {
  const r = rarityOf(code);
  if (!r) return "";
  const m = RARITY[r] || { ar: r, cls: "common" };
  return `<span class="rar ${m.cls}">${esc(m.ar)}</span>`;
}
/* أعلى جودة على اللاعب + عدد قطع كل جودة، من جيره المتلبّس */
function gearSummary(gear) {
  const items = Object.values(gear || {}).filter((x) => x && x.code && (x.type === "equipment" || x.type === "weapon"));
  const list = items.map((x) => rarityOf(x.code)).filter(Boolean);
  const top = list.slice().sort((a, b) => (RARITY[b] ? RARITY[b].rank : -1) - (RARITY[a] ? RARITY[a].rank : -1))[0] || null;
  return { n: items.length, top, gold: list.filter((r) => r === "legendary").length, red: list.filter((r) => r === "mythic").length };
}
function gearBadge(gear) {
  const g = gearSummary(gear);
  if (!g.n) return "";
  const parts = [];
  if (g.red) parts.push(`<span class="rar mythic">${num(g.red)} أحمر</span>`);
  if (g.gold) parts.push(`<span class="rar legendary">${num(g.gold)} دهبي</span>`);
  if (!parts.length && g.top) parts.push(rarBadge(Object.keys(state.config?.items || {}).find((c) => state.config.items[c].rarity === g.top) || ""));
  if (!parts.length) parts.push(`<span class="rar common">${num(g.n)} قطعة</span>`);
  return parts.join("");
}

/* المفتاح: على الجهاز بس، ومبيتبعتش غير في هيدر لسيرفر وار ايرا */
const KEY_LS = "misbar.wareraKey";
function apiKey() { try { return localStorage.getItem(KEY_LS) || ""; } catch (_) { return ""; } }
function setApiKey(v) {
  try { if (v) localStorage.setItem(KEY_LS, v); else localStorage.removeItem(KEY_LS); } catch (_) {}
  clearApiCache();
}

const TX_LABEL = {
  trading: "تداول", itemMarket: "سوق", craftItem: "تصنيع", dismantleItem: "تفكيك",
  openCase: "فتح صندوق", wage: "مرتب", donation: "تبرع", articleTip: "إكرامية مقال",
  battleLoot: "غنيمة معركة", countryMoneyTransfer: "تحويل دولة", applicationFee: "رسوم",
};

async function loadTx() {
  const body = $("txBody");
  const hint = $("txHint");
  if (!body) return;
  const p = state.player;
  if (!p) { body.innerHTML = '<div class="hint">حمّل لاعب الأول من فوق.</div>'; return; }
  if (!apiKey()) {
    body.innerHTML = '<div class="hint">محتاج مفتاح الـ API بتاعك عشان أقرا المعاملات — الصقه فوق واضغط حفظ، وهو بيتخزن على الجهاز ده بس.</div>';
    if (hint) hint.textContent = "محتاج مفتاح";
    return;
  }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا المعاملات…</div>';
  try {
    await loadConfig();
    const page = await trpc("transaction.getPaginatedTransactions", { userId: p._id, limit: 25 });
    const items = ((page && page.items) || []);
    if (!items.length) { body.innerHTML = '<div class="hint">السيرفر رجّع مفيش معاملات للحساب ده.</div>'; if (hint) hint.textContent = "0"; return; }
    const rows = items.map((t) => {
      const money = Number(t.money || 0);
      const qty = Number(t.quantity || 0);
      const when = t.createdAt ? new Date(t.createdAt) : null;
      const dir = t.buyerId === p._id ? "شراء" : (t.sellerId === p._id ? "بيع" : "");
      return { t, money, qty, when, dir };
    });
    body.innerHTML = `<div class="rows">${rows.map(({ t, money, qty, when, dir }) => {
      const label = TX_LABEL[t.transactionType] || t.transactionType || "—";
      const item = t.itemCode ? `${esc(t.itemCode)} ${rarBadge(t.itemCode)}` : "";
      return `<div class="r"><span>${esc(label)}${dir ? " · " + esc(dir) : ""} ${item}<i>${when ? when.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—"}${qty ? " · كمية " + num(qty) : ""}</i></span><b><bdi dir="ltr">${num(money, 4)}</bdi><i>فلوس</i></b></div>`;
    }).join("")}</div>
    <div class="note" style="margin-top:10px">المعاملات من سجل المعاملات بقراءة واحدة (آخر ${num(rows.length)}). الجودة على كل قطعة من جدول اللعبة: <span class="rar legendary">دهبي</span> = legendary و<span class="rar mythic">أحمر</span> = mythic.</div>`;
    if (hint) hint.textContent = `${num(rows.length)} معاملة`;
  } catch (e) {
    const raw = String((e && e.message) || "");
    body.innerHTML = /token|401|unauthor/i.test(raw)
      ? '<div class="hint">المفتاح مش مقبول أو مش متسجل — اتأكد منه أو امسحه وجرب تاني.</div>'
      : `<div class="hint">${esc(humanErr(e))}</div>`;
    if (hint) hint.textContent = "فشلت القراءة";
  }
}

if ($("btnTx")) on("btnTx", "click", loadTx);
if ($("btnKeySave")) on("btnKeySave", "click", () => {
  const v = String(($("qKey") && $("qKey").value) || "").trim();
  if (!v) return;
  setApiKey(v);
  if ($("qKey")) $("qKey").value = "";
  if ($("txHint")) $("txHint").textContent = "المفتاح اتحفظ على الجهاز";
  loadTx();
});
if ($("btnKeyClear")) on("btnKeyClear", "click", () => {
  setApiKey("");
  if ($("txHint")) $("txHint").textContent = "المفتاح اتمسح";
  const body = $("txBody");
  if (body) body.innerHTML = '<div class="hint">المفتاح اتمسح من الجهاز.</div>';
});

/* ---------- اقتصاد اللاعب: الأجزاء العلنية اللي متاحة فعلًا ----------------
   مفيش سجل معاملات لأي لاعب غير صاحبه (transaction.getPaginatedTransactions
   بيرفض من غير مفتاح صاحبه)، فالكارت ده بيعرض بس اللي السيرفر بينشره:
   أوامره المفتوحة، غنائمه من كل معركة قاتل فيها، وظهوره في سجل الهدايا والسحوبات. */
const econP = { id: null, busy: false };

function intelRemember(id, info) {
  intel.players = intel.players || {};
  intel.players[id] = { ...(intel.players[id] || {}), ...info };
}

async function loadPlayerEconomy(id, name) {
  const card = $("econCard");
  const body = $("econBody");
  const hint = $("econHint");
  if (!card || !body || econP.busy) return;
  econP.busy = true;
  econP.id = id;
  const info = (intel.players && intel.players[id]) || {};
  const label = info.name || name || String(id).slice(-6);
  card.style.display = "";
  body.innerHTML = '<div class="hint"><span class="loader"></span> بجمع اللي السيرفر بينشره عن اللاعب…</div>';
  if (hint) hint.textContent = label;
  card.scrollIntoView({ block: "start", behavior: "smooth" });
  try {
    const country = info.country || null;
    const [orders, gifts, giveaways, battles] = await Promise.all([
      tryTrpc("tradingOrder.getPublicOrdersByOwner", { userId: id }),
      tryTrpc("assetSale.getLastSkinGifts"),
      tryTrpc("giveaway.getManyPaginated", { limit: 50 }),
      country ? tryTrpc("battle.getBattles", { countryId: country, isActive: false, limit: 12 }) : null,
    ]);
    const list = ((battles && battles.items) || []).filter((b) => b && b.isActive === false);
    const loots = await Promise.all(list.map((b) => tryTrpc("battleLootSummary.getByBattleAndUser", { battleId: b._id, userId: id })));
    const lootRows = [];
    list.forEach((b, i) => {
      const s = loots[i];
      if (!s) return;
      lootRows.push({
        b,
        dmg: Number(s.totalDmg || 0),
        hits: Number(s.hits || 0),
        c1: Number(s.case1Count || 0),
        c2: Number(s.case2Count || 0),
        bounty: Number(s.totalMoneyFromBounty || 0),
        contract: Number(s.totalMoneyFromContract || 0),
        loot: (s.poolLoot || []).length,
      });
    });
    const failLine = (what) => `<div class="hint">مقدرتش أقرا ${what} دلوقتي — دي قراءة فشلت، مش إن مفيش. جرّب تاني.</div>`;
    const badOrders = orders == null, badBattles = battles == null, badGifts = gifts == null && giveaways == null;
    const buy = ((orders && orders.buyOrders) || []);
    const sell = ((orders && orders.sellOrders) || []);
    const giftRows = (Array.isArray(gifts) ? gifts : []).filter((g) => g && (g.buyer === id || g.giftedTo === id));
    const gvRows = ((giveaways && giveaways.items) || []).filter((g) => (g.participants || []).includes(id));

    const orderRows = [...buy.map((o) => ({ ...o, side: "شراء" })), ...sell.map((o) => ({ ...o, side: "بيع" }))];
    const slice = (title, note, rowsHtml, empty) => `
      <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">${title}</span><span class="hint">${note}</span></div>
      ${rowsHtml || `<div class="hint">مفيش — ${empty}</div>`}`;

    body.innerHTML = `
      <div class="hero" style="padding:0">
        <div>
          <div class="cap">${esc(label)} · ${info.level ? "L" + num(info.level) : ""} · ${esc(cName(country))}</div>
          <div class="big"><bdi dir="ltr">${big(info.money || 0)}</bdi><small>فلوس</small></div>
          <div class="hint" style="margin-top:8px">${info.gear ? gearBadge(info.gear) : ""} ${info.hpPct != null ? "· صحة " + num(info.hpPct) + "%" : ""}</div>
        </div>
      </div>
      <div class="note" style="margin-top:12px"><b>اقرا ده الأول:</b> دي أجزاء علنية من اقتصاد اللاعب، مش سجل معاملات. سجل المعاملات نفسه مش متاح لأي لاعب غير صاحبه — الـ API بيرفضه من غير مفتاح صاحبه، ومفيش نسخة علنية منه.</div>
      ${slice("أوامره المفتوحة دلوقتي", "tradingOrder.getPublicOrdersByOwner", badOrders ? failLine("أوامره") : orderRows.length ? `<div class="rows">${orderRows.map((o) => `<div class="r"><span>${itemIcon(o.itemCode, esc(o.itemCode))} <span class="badge">${esc(o.side)}</span><i>${num(o.quantity)} × ${num(o.price, 4)} · ${o.offerAt ? new Date(o.offerAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) : "—"}</i></span><b><bdi dir="ltr">${num(Number(o.quantity || 0) * Number(o.price || 0), 3)}</bdi><i>إجمالي</i></b></div>`).join("")}</div>` : "", "مفيش أوامر مفتوحة على السوق دلوقتي")}
      ${slice("غنائمه من المعارك", "battleLootSummary لكل معركة قاتل فيها", badBattles ? failLine("معاركه القديمة") : lootRows.length ? `<div class="rows">${lootRows.map((r) => `<div class="r"><span>${cChip(r.b.attacker && r.b.attacker.country)} <span style="color:var(--dim2)">ضد</span> ${cChip(r.b.defender && r.b.defender.country)}<i>${r.b.endedAt ? new Date(r.b.endedAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) : "—"} · ${big(r.dmg)} ضرر · ${num(r.hits)} ضربة · ${num(r.c1)} case1${r.c2 ? " · " + num(r.c2) + " case2" : ""}${r.loot ? " · " + num(r.loot) + " غنيمة" : ""}</i></span><b><bdi dir="ltr">${num(r.bounty + r.contract, 3)}</bdi><i>فلوس (bounty ${num(r.bounty, 2)} + عقد ${num(r.contract, 2)})</i></b></div>`).join("")}</div>` : "", "مفيش معركة منتهية ليه في آخر ١٢ معركة للدولة، أو مش ظاهر في ترتيبها")}
      ${slice("ظهر في سجل الهدايا والسحوبات", "assetSale.getLastSkinGifts · giveaway.getManyPaginated", badGifts ? failLine("سجل الهدايا والسحوبات") : (giftRows.length || gvRows.length) ? `<div class="rows">
        ${giftRows.map((g) => `<div class="r"><span>هدية سكين${g.giftedTo === id ? " · اتبعتت له" : ""}${g.buyer === id ? " · اشتراها" : ""}<i>${(g.skins || []).map((s) => esc(s.key)).join(" · ")} · ${g.createdAt ? new Date(g.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit" }) : "—"}</i></span><b>—<i>سكين</i></b></div>`).join("")}
        ${gvRows.map((g) => `<div class="r"><span>سحب (giveaway)<i>${num((g.participants || []).length)} مشارك · جوايز ${esc(Object.keys(g.prize || {}).join(" · ") || "—")}</i></span><b>—<i>مشارك</i></b></div>`).join("")}
      </div>` : "", "مش ظاهر في آخر هدايا ولا سحوبات")}
      <div class="note" style="margin-top:14px"><b>اللي مش موجود ومش هيتعرف:</b> الصناعة، سجل البيع، الرواتب، فتح الصناديق، والتحويلات — مفيش أي procedure علني بيرجّعها لأي لاعب غير صاحبه، فمش بنخمنها.</div>`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { econP.busy = false; }
}

if ($("btnEconOpen")) on("btnEconOpen", "click", () => {
  if (!econP.id) {
    const c = $("econCard"), b = $("econBody");
    if (c) c.style.display = "";
    if (b) b.innerHTML = '<div class="hint">اختار لاعب الأول — من تاب «استخبارات» دوس على اسمه في القايمة، وبعدها «افتح ملفه».</div>';
    return;
  }
  const id = econP.id;
  $("q").value = id;
  go("player");
  loadPlayer(id);
});
if ($("btnEconClose")) on("btnEconClose", "click", () => {
  const card = $("econCard");
  if (card) card.style.display = "none";
});
if ($("intelBody")) on("intelBody", "click", (e) => {
  const el = e.target.closest("[data-econ]");
  if (!el) return;
  loadPlayerEconomy(el.dataset.econ, el.dataset.econName || "");
});

/* ---------- وحدتي: ضرر كل عضو ---------------------------------------------
   The MU publishes its own counters per member (muMember.getByMu:
   weeklyDamagesCount / monthlyDamagesCount / totalDamagesCount), so the ranking
   is the game's own number, not a sum we invent. Names and last connection come
   from user.getUserLite. "نشط" is defined on the card as a last connection
   inside 24 hours, and the API's own isActive flag is shown beside it. The weekly
   counters reset at the week boundary - that is the game's counter, not a drop. */
const mu2 = { busy: false, data: null };
const MU_ACTIVE_MS = 24 * 3600 * 1000;

async function loadMu2(force) {
  const body = $("mu2Body");
  const hint = $("mu2Hint");
  if (!body || mu2.busy) return;
  if (mu2.data && !force) { mu2Render(); return; }
  const p = state.player;
  if (!p || !p.mu) { body.innerHTML = '<div class="hint">حمّل لاعب من تاب لاعبك وهو في وحدة، وبعدها اقرا الوحدة.</div>'; return; }
  mu2.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا أعضاء الوحدة…</div>';
  try {
    const [mu, mem] = await Promise.all([
      tryTrpc("mu.getById", { muId: p.mu }),
      tryTrpc("muMember.getByMu", { muId: p.mu }),
    ]);
    const list = (Array.isArray(mem) ? mem : ((mem && mem.items) || [])).filter((x) => x && x.user);
    const lites = await Promise.all(list.map((x) => tryTrpc("user.getUserLite", { userId: x.user })));
    const now = Date.now();
    const rows = list.map((x, i) => {
      const u = lites[i] || {};
      const last = u.dates && u.dates.lastConnectionAt ? Date.parse(u.dates.lastConnectionAt) : 0;
      return {
        id: String(x.user), name: u.username || String(x.user).slice(-6),
        level: Number((u.leveling && u.leveling.level) || 0),
        week: Number(x.weeklyDamagesCount || 0), month: Number(x.monthlyDamagesCount || 0), total: Number(x.totalDamagesCount || 0),
        help: Number(x.totalHelpCount || 0), last, active: last ? now - last <= MU_ACTIVE_MS : false, apiActive: Boolean(u.isActive),
      };
    }).sort((a, b) => b.week - a.week);
    mu2.data = { at: Date.now(), name: (mu && mu.name) || "", rows };
    mu2Render();
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { mu2.busy = false; }
}

function mu2Render() {
  const body = $("mu2Body");
  const hint = $("mu2Hint");
  if (!body || !mu2.data) return;
  const d = mu2.data;
  const rows = d.rows;
  const weekSum = rows.reduce((t, r) => t + r.week, 0);
  const active = rows.filter((r) => r.active).length;
  const top = rows[0];
  const topShare = weekSum > 0 && top ? Math.round((top.week / weekSum) * 100) : 0;
  const kpi = (k, v, sub) => `<div class="kpi"><small>${k}</small><b><bdi dir="ltr">${v}</bdi></b><div class="sub">${sub}</div></div>`;
  body.innerHTML = `
    <div class="kpis">
      ${kpi("أعضاء", num(rows.length), esc(d.name || "الوحدة"))}
      ${kpi("نشط", `${num(active)} / ${num(rows.length)}`, "آخر ظهور خلال ٢٤ ساعة")}
      ${kpi("ضرر الأسبوع", big(weekSum), top ? `أعلى عضو ${num(topShare)}% منه` : "")}
    </div>
    ${rows.map((r) => `<div class="r"><span>${esc(r.name)}${r.active ? "" : ' <span class="rar epic">واقف</span>'}
        <i>L${num(r.level)} · الأسبوع ${big(r.week)} · الشهر ${big(r.month)} · الكل ${big(r.total)}${r.help ? " · مساعدات " + num(r.help) : ""}</i>
        <i>${r.last ? "آخر ظهور " + ago(new Date(r.last).toISOString()) : "مفيش آخر ظهور في الـAPI"}${r.apiActive ? " · isActive: نعم" : ""}</i></span>
      <b style="min-width:64px;white-space:nowrap">${big(r.week)}<i>الأسبوع</i></b></div>`).join("")}
    <div class="note" style="margin-top:12px">الأرقام دي عدّادات الوحدة نفسها (أسبوعي / شهري / إجمالي)، مش مجموع من عندنا، والترتيب بضرر الأسبوع. عدّاد الأسبوع بيرجع صفر مع بداية الأسبوع في اللعبة، فلو رقم عضو نزل فجأة ده تصفير اللعبة مش خطأ. «نشط» هنا معناها آخر ظهور خلال ٢٤ ساعة، ومكتوب جنبها علم الـAPI <bdi dir="ltr">isActive</bdi> لو موجود — والنشاط الحقيقي مش منشور.</div>`;
  if (hint) hint.textContent = `${num(rows.length)} عضو · ${num(active)} نشط`;
}

/* ---------- كارت الحلف ----------------------------------------------------
   Every number on this card is read, not assumed:
   - the live battles and their sides: battle.getBattles({isActive:true})
   - the round points/damages and the round id: battle.getLiveBattleData
     (battle.getById().currentRound comes back in more than one shape, so it is
     not used here)
   - the last hits of the round: round.getLastHits — the server caps it at five
     per side, so "who has a buff and has not hit" is a lower bound and the card
     says so
   - members: user.getUsersByCountry per alliance country, then user.getUserById
     for the buff window and the health bar
   - the alliance itself: country.getAllCountries -> eg -> allianceId ->
     alliance.getById, the same read the gate does
   The importance score is four published facts with the reason written next to
   it; the cheapest-flip order is a separate ordering he can switch to. Pinned
   battles and countries stay on top, because he knows more than the score. */
const ALC_PIN_KEY = "misbar.pins.v1";
/* one constant: how close a round has to be to the points it needs before the
   card flags it «على وش الحسم». Change this number when he picks another basis. */
const ALC_SOON_PCT = 0.9;
const alc = { busy: false, sort: "importance", data: null, timer: null };
function alcPins() { try { return JSON.parse(localStorage.getItem(ALC_PIN_KEY) || "{}") || {}; } catch (_) { return {}; } }
function alcPinsSave(p) { try { localStorage.setItem(ALC_PIN_KEY, JSON.stringify(p)); } catch (_) {} }
function alcPinned(kind, id) { const p = alcPins(); return (Array.isArray(p[kind]) ? p[kind] : []).indexOf(id) >= 0; }
function alcPinToggle(kind, id) {
  const p = alcPins();
  const list = Array.isArray(p[kind]) ? p[kind] : [];
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1); else list.push(id);
  p[kind] = list; alcPinsSave(p);
  if (alc.data) alcRender();
}
const alcLink = () => location.origin + (window.MULTIPAGE ? location.pathname.replace(/[^/]*$/, "") : location.pathname);
/* one battle name, built from the API's own attacker/defender fields, attacker
   first, and rendered inside a fixed rtl run so the order cannot flip between
   the hero, the rows, the pinned list and the rally text */
const vsText = (aC, dC) => `${cName(aC)} ضد ${cName(dC)}`;
const vsHtml = (aC, dC) => `<span dir="rtl"><bdi>${esc(cName(aC))}</bdi> ضد <bdi>${esc(cName(dC))}</bdi></span>`;
const alcHHMM = (ms) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const alcHours = (h) => (h == null ? "—" : h < 1 ? `${num(Math.round(h * 60))} د` : `${num(Math.round(h * 10) / 10)} س`);

/* ---------- حلف بالاسم: roll-up for any alliance ---------------------------
   The API publishes no alliance search, so the index is built from the countries
   it does publish: every country carries its allianceId, and alliance.getByIds
   turns those into names. Cached for the session. Per member the card reads the
   fields that exist: buffs.buffEndAt / buffs.debuffEndAt for the pill window,
   skills.health and skills.hunger for the bars, rankings.userDamages for damage.
   A time left is the API's own end timestamp minus now, never a projection. */
const alx = { busy: false, idx: null, data: null };
const alxKpi = (k, v, sub) => `<div class="kpi"><small>${k}</small><b>${v}</b><div class="sub">${sub}</div></div>`;

async function allianceIndex() {
  if (alx.idx) return alx.idx;
  const list = await trpc("country.getAllCountries");
  const arr = Array.isArray(list) ? list : ((list && list.items) || []);
  const ids = [...new Set(arr.map((c) => (c && c.allianceId ? String(c.allianceId) : null)).filter(Boolean))];
  const docs = [];
  for (let i = 0; i < ids.length; i += MAX_BATCH) {
    const got = await trpc("alliance.getByIds", { ids: ids.slice(i, i + MAX_BATCH) });
    const items = Array.isArray(got) ? got : ((got && got.items) || []);
    for (const a of items) if (a && a._id) docs.push(a);
  }
  alx.idx = docs.map((a) => ({
    id: String(a._id),
    name: a.name || "",
    countries: (a.memberCountries || []).map((m) => String(m.country || m)).filter(Boolean),
  })).filter((a) => a.countries.length);
  return alx.idx;
}

function alxMatch(q) {
  const n = normName(q);
  if (!n) return [];
  const exact = [], starts = [], inner = [];
  for (const a of (alx.idx || [])) {
    const nm = normName(a.name);
    if (nm === n) exact.push(a);
    else if (nm.startsWith(n)) starts.push(a);
    else if (nm.includes(n)) inner.push(a);
  }
  return [...exact, ...starts, ...inner].slice(0, 10);
}

const ALX_CAP = 400;
/* the readiness pill: a dark rounded track, the fill inside it, the icon and the
   now/max number riding on the fill side. White numbers with a soft shadow stay
   readable when the fill is short and the number sits on the empty track. */
const ALX_STAT_ICON = {
  people: '<svg viewBox="0 0 24 24"><path d="M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z"/><path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5"/><path d="M16 5.2A3.3 3.3 0 0 1 16 11"/><path d="M18 14.6c2 .7 3.5 2.2 3.5 4.4"/></svg>',
  buff: '<svg viewBox="0 0 24 24"><path d="M12 3v18M5 10l7-7 7 7"/></svg>',
  debuff: '<svg viewBox="0 0 24 24"><path d="M12 21V3M5 14l7 7 7-7"/></svg>',
  damage: '<svg viewBox="0 0 24 24"><path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/></svg>',
};
const alxStat = (kind, value, label) => `<div class="rstat ${kind}">
    <span class="ico">${ALX_STAT_ICON[kind]}</span>
    <b>${value}</b>
    <small>${label}</small>
  </div>`;
const ALX_ICON = {
  health: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.35-7-9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7 3.5C19 15.65 12 20 12 20z"/></svg>',
  hunger: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v7a2 2 0 0 0 4 0V3M9 10v11M16.5 3c1.3 1.6 2 3.7 2 6s-.7 3.4-2 3.4V21"/></svg>',
};
const alxBar = (kind, cur, max, small) => {
  const pct = max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
  const label = `${num(cur)} / ${num(max)}`;
  return `<div class="rbar ${kind}${small ? " sm" : ""}">
    <span class="fill" style="width:${pct.toFixed(1)}%"></span>
    <span class="in"><span class="ico">${ALX_ICON[kind]}</span><bdi dir="ltr">${label}</bdi></span>
  </div>`;
};
async function loadAllianceRollup(a) {
  const body = $("alxBody");
  const hint = $("alxHint");
  if (!body) return;
  alx.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا دول الحلف ولاعبينهم…</div>';
  try {
    const countries = a.countries.slice();
    const lists = await Promise.all(countries.map((c) => tryTrpc("user.getUsersByCountry", { countryId: c, limit: 100 })));
    let ids = [];
    lists.forEach((l) => { for (const it of ((l && l.items) || [])) if (it && it._id) ids.push(String(it._id)); });
    const total = ids.length;
    ids = ids.slice(0, ALX_CAP);
    if (hint) hint.textContent = `\u2066${a.name}\u2069 · \u2066${num(countries.length)}\u2069 دولة · \u2066${num(total)}\u2069 لاعب`;
    const docs = await Promise.all(ids.map((id) => tryTrpc("user.getUserById", { userId: id })));
    const rows = [];
    let missDoc = 0;
    docs.forEach((u) => {
      if (!u) { missDoc += 1; return; }
      const sk = u.skills || {};
      const bs = buffState(u);
      const hp = Number((sk.health && sk.health.currentBarValue) || 0);
      const hpMax = Number((sk.health && (sk.health.total || sk.health.value)) || 0);
      const hg = Number((sk.hunger && sk.hunger.currentBarValue) || 0);
      const hgMax = Number((sk.hunger && (sk.hunger.total || sk.hunger.value)) || 0);
      const dmg = Number((u.rankings && u.rankings.userDamages && u.rankings.userDamages.value) || 0);
      rows.push({
        id: String(u._id), name: u.username || String(u._id).slice(-6), country: String(u.country || ""),
        dmg, hp, hpMax, hg, hgMax, hasBuff: bs.buff, hasDebuff: bs.debuff,
        buffEnd: bs.buffEnd, debEnd: bs.debEnd, hpKnown: hpMax > 0, hgKnown: hgMax > 0,
      });
    });
    rows.sort((x, y) => y.dmg - x.dmg);
    const buffCount = rows.filter((r) => r.hasBuff).length;
    const debuffCount = rows.filter((r) => r.hasDebuff).length;
    const sumHp = rows.reduce((t, r) => t + r.hp, 0), sumHpMax = rows.reduce((t, r) => t + r.hpMax, 0);
    const sumHg = rows.reduce((t, r) => t + r.hg, 0), sumHgMax = rows.reduce((t, r) => t + r.hgMax, 0);
    const sumDmg = rows.reduce((t, r) => t + r.dmg, 0);
    alx.data = { a, rows, at: Date.now() };
    const now = Date.now();
    const pillCell = (r) => {
      if (r.hasBuff) return `<span class="badge ok">باف</span> فاضل ${r.buffEnd > now ? alcHours((r.buffEnd - now) / 3600000) : "—"}`;
      if (r.hasDebuff) return `<span class="badge bad">ديبف</span> فاضل ${r.debEnd > now ? alcHours((r.debEnd - now) / 3600000) : "—"}`;
      return '<span class="badge">بدون</span> مفيش نافذة مسجلة';
    };
    body.innerHTML = `
      <div class="rstats">
        ${alxStat("people", num(rows.length), `الأعضاء المقروءين · ${num(countries.length)} دولة`)}
        ${alxStat("buff", num(buffCount), "عليهم باف شغال")}
        ${alxStat("debuff", num(debuffCount), "عليهم ديبف")}
        ${alxStat("damage", big(sumDmg), "الضرر الكلي")}
      </div>
      <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">الجاهزية للقتال</span><span class="hint">مجموع على ${num(rows.length)} عضو مقروء</span></div>
      <div class="rbarwrap">
        ${alxBar("health", sumHp, sumHpMax)}
        ${alxBar("hunger", sumHg, sumHgMax)}
      </div>
      <div class="rows" style="margin-top:12px">
        ${rows.map((r) => `<div class="r stack">
          <span>${esc(r.name)} <i>${esc(cName(r.country))}</i>
            ${r.hpKnown ? alxBar("health", r.hp, r.hpMax, true) : '<i>صحة مش منشورة</i>'}
            ${r.hgKnown ? alxBar("hunger", r.hg, r.hgMax, true) : '<i>جوع مش منشور</i>'}
          </span>
          <b>${big(r.dmg)}<i>ضرر · ${pillCell(r)}</i></b>
        </div>`).join("") || '<div class="hint">مفيش لاعبين مقروءين للحلف ده.</div>'}
      </div>
      <details class="more" style="margin-top:12px"><summary>مصدر الأرقام</summary>
      <div class="note" style="margin-top:10px"><b>من فين الأرقام:</b> الضرر من <bdi dir="ltr">rankings.userDamages.value</bdi> لكل عضو، والصحة والأكل من <bdi dir="ltr">skills.health / skills.hunger</bdi>، ونافذة الحبة من <bdi dir="ltr">buffs.buffEndAt / buffs.debuffEndAt</bdi> — الوقت الفاضل طرح مباشر لوقت النهاية من دلوقتي، مش تقدير. الإجراءات المقروءة: country.getAllCountries (الحلف وأعضاؤه)، user.getUsersByCountry + user.getUserById (ملف كل عضو)، وskills.attack.buffsPercent للحبة.${missDoc ? ` ملفات ${num(missDoc)} لاعب ما اتقراتش في القراءة دي.` : ""}${total > rows.length ? ` الحلف فيه ${num(total)} لاعب وقريت أول ${num(rows.length)}.` : ""}</div></details>`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { alx.busy = false; }
}

async function loadAllianceByName(q) {
  const body = $("alxBody");
  if (!body || alx.busy) return;
  const query = String(q || "").trim();
  if (!query) { body.innerHTML = '<div class="hint">اكتب اسم الحلف الأول.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بدور على الحلف…</div>';
  try {
    await allianceIndex();
    const hits = alxMatch(query);
    if (!hits.length) {
      body.innerHTML = `<div class="hint">مفيش حلف اسمه فيه «${esc(query)}» في قايمة الحلف اللي على السيرفر — جرّب جزء من الاسم.</div>`;
      return;
    }
    if (hits.length > 1) {
      body.innerHTML = `<div class="hint" style="margin-bottom:8px">${num(hits.length)} حلف — اختار واحد:</div>
        <div class="rows">${hits.map((a) => `<div class="r stack"><span>${esc(a.name)}<i>${num(a.countries.length)} دولة</i></span><b><button class="btn-sec" data-alx="${esc(a.id)}" type="button">اقرا الحلف ده</button></b></div>`).join("")}</div>`;
      body.querySelectorAll("[data-alx]").forEach((b) => b.addEventListener("click", () => {
        const a = hits.find((x) => x.id === b.dataset.alx);
        if (a) loadAllianceRollup(a);
      }));
      return;
    }
    await loadAllianceRollup(hits[0]);
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

async function loadAllianceCard(force) {
  const body = $("alcBody");
  const hint = $("alcHint");
  if (!body || alc.busy) return;
  if (alc.data && !force) { alcRender(); return; }
  alc.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا الحلف والمعارك والأعضاء…</div>';
  try {
    const cfg = await loadConfig();
    const need = Number((cfg && cfg.battle && cfg.battle.pointsToWinRound) || 0);
    await loadCountries();
    const al = state.alliance || (await allianceOfEgypt());
    state.alliance = al;
    if (!al || !Array.isArray(al.members) || !al.members.length) throw new Error(NO_ALLIANCE_MSG);
    const members = (al.members || []).slice();
    const blist = await tryTrpc("battle.getBattles", { isActive: true, limit: 100 });
    /* a null here is a failed read, not an empty battlefield */
    const battlesFailed = blist == null;
    const allB = ((blist && blist.items) || []);
    const pins0 = alcPins();
    const pinCountries = (pins0.countries || []).map(String);
    const inAlliance = (b) => members.includes(String((b.attacker && b.attacker.country) || "")) || members.includes(String((b.defender && b.defender.country) || ""));
    const inPinned = (b) => pinCountries.includes(String((b.attacker && b.attacker.country) || "")) || pinCountries.includes(String((b.defender && b.defender.country) || ""));
    const rel = allB.filter((b) => inAlliance(b) || inPinned(b)).slice(0, 14);
    const lives = await Promise.all(rel.map((b) => tryTrpc("battle.getLiveBattleData", { battleId: b._id })));
    const hits = await Promise.all(rel.map((b, i) => {
      const rid = lives[i] && lives[i].round && lives[i].round.roundId;
      return rid ? tryTrpc("round.getLastHits", { roundId: rid, limit: 5 }) : null;
    }));
    const hitUsers = new Set();
    const rows = [];
    rel.forEach((b, i) => {
      const lv = lives[i] || {};
      const r = lv.round || {};
      const aC = String((b.attacker && b.attacker.country) || "");
      const dC = String((b.defender && b.defender.country) || "");
      const allianceBattle = inAlliance(b);
      const weAttack = members.includes(aC) && !members.includes(dC);
      const side = weAttack ? "attacker" : "defender";
      const other = weAttack ? "defender" : "attacker";
      const mine = Number(r[side + "Points"] || 0), theirs = Number(r[other + "Points"] || 0);
      const myRound = Number(r[side + "Damages"] || 0), theirRound = Number(r[other + "Damages"] || 0);
      const perPoint = mine > 0 ? myRound / mine : 0;
      const gapPoints = Math.max(0, need - mine);
      const gapDmg = perPoint > 0 ? gapPoints * perPoint : null;
      const elapsedH = Math.max(0.05, (Date.now() - Date.parse(b.createdAt || Date.now())) / 3600000);
      const battleMine = Number((b[side] && b[side].damages) || 0);
      const battleTheirs = Number((b[other] && b[other].damages) || 0);
      /* a measured rate over the battle so far — a fact, not a forecast */
      const rateH = battleMine / elapsedH;
      const share = battleMine + battleTheirs > 0 ? battleMine / (battleMine + battleTheirs) : 0;
      const oppCountry = weAttack ? dC : aC;
      const opp = countryMap && countryMap[oppCountry];
      const oppAlliance = opp && opp.allianceId ? String(opp.allianceId) : null;
      const h = hits[i];
      for (const hh of ((h && h[side]) || [])) hitUsers.add(String(hh.user));
      /* four published facts, each worth a fixed weight, reason spelled out */
      const reasons = [];
      let score = 0;
      if (!allianceBattle) { reasons.push("معركة دولة مثبّتة — الحلف مش طرف فيها"); }
      else if (!weAttack) { score += 40; reasons.push("بندافع عن أرضنا"); }
      else { score += 20; reasons.push("بنهجم"); }
      const near = need > 0 ? Math.min(1, Math.max(mine, theirs) / need) : 0;
      score += Math.round(30 * near);
      reasons.push(`الجولة ${num(Math.max(mine, theirs))}/${num(need)}`);
      score += Math.round(20 * share);
      reasons.push(`نصيبنا ${num(Math.round(share * 100))}% من الضرر`);
      if (oppAlliance && oppAlliance !== String(al.id)) { score += 10; reasons.push(`الخصم في حلف (${esc((opp && opp.name) || "")})`); }
      else reasons.push("الخصم مش في حلف");
      rows.push({
        id: b._id, vs: vsText(aC, dC), vsH: vsHtml(aC, dC), weAttack, aC, dC, oppCountry, allianceBattle,
        mine, theirs, need, gapPoints, gapDmg, perPoint, rateH, share, battleMine, battleTheirs, elapsedH,
        tickAt: r.nextTickAt ? Date.parse(r.nextTickAt) : 0,
        decided: need > 0 && (mine >= need || theirs >= need), score, reasons,
      });
    });
    /* opponent alliance names, so the reason can name the enemy alliance */
    const oppIds = [...new Set(rows.map((r) => (countryMap && countryMap[r.oppCountry] && countryMap[r.oppCountry].allianceId) || null).filter(Boolean).map(String))];
    let oppNames = {};
    if (oppIds.length) {
      const ads = await tryTrpc("alliance.getByIds", { ids: oppIds });
      for (const a of (Array.isArray(ads) ? ads : ((ads && ads.items) || []))) if (a && a._id) oppNames[String(a._id)] = a.name || "";
    }
    rows.forEach((r) => {
      const c = countryMap && countryMap[r.oppCountry];
      const aid = c && c.allianceId ? String(c.allianceId) : null;
      r.oppAllianceName = aid && aid !== String(al.id) ? (oppNames[aid] || "") : null;
      if (r.oppAllianceName) {
        const i = r.reasons.findIndex((x) => x.indexOf("الخصم") === 0);
        if (i >= 0) r.reasons[i] = `الخصم في حلف (${r.oppAllianceName})`;
      }
    });
    /* paint what is already known: the hero and the battle list do not wait for
       the per-player reads below */
    alc.data = { at: Date.now(), need, alliance: al, members, battles: rows, battlesFailed, mem: null, active: [], buffNoHit: [], hitUsers, readBattles: rel.length, totalLive: allB.length, enemy: null, phase: 1 };
    alcRender();
    if (hint) hint.textContent = "المعارك جاهزة · بيقرا الأعضاء…";

    /* phase 2: members (buff window, health, what each can carry) */
    const lists = await Promise.all(members.map((id) => tryTrpc("user.getUsersByCountry", { countryId: id, limit: 100 })));
    const ids = [...new Set(lists.flatMap((p) => ((p && p.items) || []).map((x) => x._id)))];
    const docs = await Promise.all(ids.map((id) => tryTrpc("user.getUserById", { userId: id })));
    const mem = [];
    docs.forEach((u) => {
      if (!u || !u._id) return;
      const r = readyRow(cfg, u);
      const bs = buffState(u);
      mem.push({ id: u._id, name: u.username || String(u._id).slice(-6), level: r.level, ready: r.ready, perHit: r.perHit, attack: r.attack, hits: r.hits, buff: bs.buff, buffEnd: bs.buffEnd, buffPct: bs.buffPct, country: u.country });
    });
    mem.sort((x, y) => y.ready - x.ready);
    const active = mem.filter((m) => m.buff);
    const buffNoHit = active.filter((m) => !hitUsers.has(String(m.id)));
    Object.assign(alc.data, { mem, active, buffNoHit, phase: 2 });
    alcRender();
    if (hint) hint.textContent = "بيقرا جير الخصم…";
    let enemy = [];
    let partialError = "";
    try {
      enemy = await enemyBuilds(rows);
    } catch (e) {
      partialError = "قسم بناء الخصم/الأهداف ما قدرش يقرا: " + ((e && e.message) || "خطأ");
    }
    Object.assign(alc.data, { enemy, partialError, phase: 3, at: Date.now() });
    alcRender();
  } catch (e) {
    /* a failure before the first paint leaves nothing to keep; say which read it was */
    if (alc.data && alc.data.battles && alc.data.battles.length) {
      Object.assign(alc.data, { partialError: "قراءة الأعضاء ما تمتش: " + humanErr(e) });
      alcRender();
    } else {
      const noAl = String((e && e.message) || "") === NO_ALLIANCE_MSG;
      if (noAl && hint) hint.textContent = "مفيش حلف — اقرا حلف بالاسم فوق";
      body.innerHTML = noAl
        ? `<div class="hint">${esc(NO_ALLIANCE_MSG)} اكتب اسم أي حلف في «حلف بالاسم» فوق، واقرا كارت الحلف بتاعه من هناك.</div>`
        : `<div class="hint">قراءة كارت الحلف فشلت: ${esc(humanErr(e))}. جرّب «اقرا الحلف» تاني.</div>`;
    }
  } finally { alc.busy = false; }
}

/* enemy build distribution: for the alliance battles we read, take the enemy
   side's ranked players (battleRanking.getRanking), read their worn gear
   (inventory.fetchCurrentEquipment) and count how they are built. Armour and
   dodge are summed from the pieces' own published rolls; the percentage is the
   game's own x/(x+40) (buildopt computes armor/(armor+40) and dodge/(dodge+40)),
   and both stats cut the health each hit costs, so a side leaning one way
   sustains more swings - that is what the numbers say, no counter rule invented. */
async function enemyBuilds(battleRows) {
  const out = [];
  const picks = battleRows.filter((r) => r.allianceBattle).slice(0, 5);
  for (const r of picks) {
    const enemySide = r.weAttack ? "defender" : "attacker";
    const rk = await tryTrpc("battleRanking.getRanking", { battleId: r.id, dataType: "damage", type: "user", side: enemySide, limit: 25 });
    const items = ((rk && rk.items) || []).filter((x) => x && x.user);
    if (!items.length) { out.push({ vs: r.vsH, side: enemySide, players: 0 }); continue; }
    const ids = items.map((x) => String(x.user)).slice(0, 25);
    const [gears, lites] = await Promise.all([
      Promise.all(ids.map((id) => tryTrpc("inventory.fetchCurrentEquipment", { userId: id }))),
      Promise.all(ids.map((id) => tryTrpc("user.getUserLite", { userId: id }))),
    ]);
    const sideTotal = items.reduce((t, x) => t + Number(x.value || 0), 0);
    const players = [];
    gears.forEach((g, i) => {
      if (!g) return;
      const armor = Number((g.chest && g.chest.skills && g.chest.skills.armor) || 0) + Number((g.pants && g.pants.skills && g.pants.skills.armor) || 0);
      const dodge = Number((g.boots && g.boots.skills && g.boots.skills.dodge) || 0);
      const dmg = Number(items[i].value || 0);
      const u = lites[i] || {};
      players.push({ id: ids[i], name: u.username || String(ids[i]).slice(-6), armor, dodge, weapon: (g.weapon && g.weapon.code) || null, dmg, share: sideTotal > 0 ? dmg / sideTotal : 0 });
    });
    if (!players.length) { out.push({ vs: r.vsH, side: enemySide, players: 0 }); continue; }
    const armorLean = players.filter((p) => p.armor > p.dodge).length;
    const dodgeLean = players.filter((p) => p.dodge > p.armor).length;
    const even = players.length - armorLean - dodgeLean;
    const avg = (f) => players.reduce((t, p) => t + f(p), 0) / players.length;
    const pct = (x) => Math.round((x / (x + 40)) * 100);
    const weapons = {};
    for (const p of players) if (p.weapon) weapons[p.weapon] = (weapons[p.weapon] || 0) + 1;
    const topWeapon = Object.entries(weapons).sort((a, b) => b[1] - a[1])[0];
    const ranked = players.slice().sort((a, b) => b.dmg - a.dmg).slice(0, 6);
    out.push({
      vs: r.vsH, side: enemySide, players: players.length, armorLean, dodgeLean, even, ranked, sideTotal, battleId: r.id,
      armorAvg: Math.round(avg((p) => p.armor)), dodgeAvg: Math.round(avg((p) => p.dodge)),
      armorPct: pct(avg((p) => p.armor)), dodgePct: pct(avg((p) => p.dodge)),
      weapon: topWeapon ? `${topWeapon[0]} (${topWeapon[1]})` : null,
    });
  }
  return out;
}

function alcRender() {
  const body = $("alcBody");
  const hint = $("alcHint");
  if (!body || !alc.data) return;
  const d = alc.data;
  /* the card paints in phases: members and the enemy read land later, so every
     section has to render with them still missing */
  const memList = Array.isArray(d.mem) ? d.mem : null;
  const memArr = memList || [];
  const activeArr = Array.isArray(d.active) ? d.active : [];
  const buffArr = Array.isArray(d.buffNoHit) ? d.buffNoHit : [];
  const enemyArr = Array.isArray(d.enemy) ? d.enemy : [];
  const pinnedB = alcPins().battles || [];
  const pinnedC = alcPins().countries || [];
  /* pinned stays on top; a battle about to flip rises on its own — alliance
     battles only, which is the rule he settled */
  /* how close a round is to decision is published as points; there is no round
     clock in the API, so the flag rests on 90% of the points needed */
  const imminent = (r) => Boolean(r.allianceBattle && r.need > 0 && Math.max(r.mine, r.theirs) >= r.need * ALC_SOON_PCT && !r.decided);
  const isPinned = (r) => pinnedB.indexOf(r.id) >= 0 || pinnedC.indexOf(r.oppCountry) >= 0 || pinnedC.indexOf(r.aC) >= 0 || pinnedC.indexOf(r.dC) >= 0;
  const rows = d.battles.slice().sort((x, y) => {
    const px = isPinned(x) ? 1 : 0, py = isPinned(y) ? 1 : 0;
    if (px !== py) return py - px;
    const ix = imminent(x) ? 1 : 0, iy = imminent(y) ? 1 : 0;
    if (ix !== iy) return iy - ix;
    if (alc.sort === "cheap") return (x.gapDmg == null ? 1e18 : x.gapDmg) - (y.gapDmg == null ? 1e18 : y.gapDmg);
    return y.score - x.score;
  });
  /* the hero is the importance leader; the imminent flag reorders the list below it */
  const top = d.battles.slice().sort((x, y) => y.score - x.score)[0] || rows[0];
  const pool0 = activeArr.length ? activeArr : memArr;
  const avgHits = pool0.length ? pool0.reduce((t, m) => t + m.hits, 0) / pool0.length : 0;
  const avgAtk = pool0.length ? pool0.reduce((t, m) => t + m.attack, 0) / pool0.length : 0;
  const avg = avgHits * avgAtk;
  const needPlayers = top && top.gapDmg != null && avg > 0 ? Math.max(1, Math.ceil((top.gapDmg / avg) * 1.2)) : null;
  const kpi = (k, v, sub) => `<div class="kpi"><small>${k}</small><b><bdi dir="ltr">${v}</bdi></b><div class="sub">${sub}</div></div>`;
  const battleLine = (r) => {
    const pinB = pinnedB.indexOf(r.id) >= 0;
    const pinC = pinnedC.indexOf(r.oppCountry) >= 0 || pinnedC.indexOf(r.aC) >= 0 || pinnedC.indexOf(r.dC) >= 0;
    const soon = imminent(r);
    const gapTxt = r.gapDmg == null ? "لسه مفيش ضرر في الجولة دي" : `${big(r.gapDmg)} ضرر`;
    return `<div class="r" style="align-items:flex-start">
      <span>${r.vsH} ${pinB || pinC ? '<span class="rar rare">مثبّت</span>' : ""}${soon ? ' <span class="rar legendary">على وش الحسم</span>' : ""}${r.decided ? ' <span class="rar epic">محسومة</span>' : ""}
        <i>${r.weAttack ? "بنهجم" : "بندافع"} · الجولة ${num(r.mine)}/${num(r.need)} مقابل ${num(r.theirs)} · ناقص ${num(r.gapPoints)} نقطة ≈ ${gapTxt}</i>
        <i>معدلنا ${big(r.rateH)}/ساعة من ${alcHours(r.elapsedH)} بداية · ${r.tickAt ? "التكت الجاي " + alcHHMM(r.tickAt) : "التكت الجاي مش منشور"} · نصيبنا ${num(Math.round(r.share * 100))}% · وزن ${num(r.score)}</i>
        <i>${r.reasons.join(" · ")}</i>
        <span class="row" style="margin-top:6px">
          <button class="btn-sec" data-alcpin="battle" data-id="${esc(r.id)}" type="button">${pinB ? "شيل التثبيت" : "ثبّت المعركة"}</button>
          <button class="btn-sec" data-alcpin="country" data-id="${esc(r.oppCountry)}" type="button">${pinC ? "شيل تثبيت الدولة" : "ثبّت الدولة"}</button>
        </span>
      </span>
      <b style="min-width:46px;white-space:nowrap">${num(r.score)}<i>وزن</i></b>
    </div>`;
  };
  /* waves: 3 x 8h, or 2 when the battle has to be decided inside one window */
  const pool = (activeArr.length ? activeArr : memArr).slice();
  /* a round that is already near decision gets two waves, the second as the strike */
  const fast = Boolean(top && top.need > 0 && Math.max(top.mine, top.theirs) >= top.need * ALC_SOON_PCT);
  const waves = [];
  if (pool.length) {
    const asc = pool.slice().sort((x, y) => x.ready - y.ready);
    if (fast) {
      const cut = Math.ceil(asc.length / 2);
      waves.push({ label: "الموجة 1", list: asc.slice(0, cut) }, { label: "الموجة 2 · الضربة", list: asc.slice(cut) });
    } else {
      const third = Math.ceil(asc.length / 3);
      waves.push({ label: "الموجة 1", list: asc.slice(0, third) }, { label: "الموجة 2", list: asc.slice(third, third * 2) }, { label: "الموجة 3 · الحاسمة", list: asc.slice(third * 2) });
    }
  }
  /* the strike plan spreads each wave's hits inside its own 8h buff window, so the
     other side cannot recover between pushes. The times are the plan he sets, not
     a prediction of when the battle ends. */
  const waveHtml = waves.map((w, i) => {
    const atk = w.list.reduce((t, m) => t + m.attack, 0);
    const hits = w.list.reduce((t, m) => t + m.hits, 0);
    const start = Date.now() + i * 8 * 3600000;
    const openAt = alcHHMM(start);
    const secondAt = alcHHMM(start + 7 * 3600000);
    return `<div class="r" style="align-items:flex-start"><span>${esc(w.label)}
        <i>${num(w.list.length)} لاعب · ${num(hits)} ضربة متاحة · قوة هجوم ${big(atk)}</i>
        <i>افتحوا الباف ${openAt} · الدفعة 1 عند ${openAt} · الدفعة 2 عند ${secondAt} قبل قفل النافذة بساعة</i>
        <i>${w.list.slice(0, 8).map((m) => esc(m.name)).join(" · ")}${w.list.length > 8 ? " …" : ""}</i></span>
      <b style="white-space:nowrap;min-width:64px">${num(hits)}<i>ضربة</i></b></div>`;
  }).join("");
  const rally = (m, target) => {
    const t = target || top;
    if (!t) return "";
    const gap = t.gapDmg == null ? `${num(t.gapPoints)} نقطة` : `${big(t.gapDmg)} ضرر (${num(t.gapPoints)} نقطة)`;
    return `«@${m.name}» الهدف: ${t.vs} — ناقص ${gap} · الجولة ${num(t.mine)}/${num(t.need)} · التكت الجاي ${t.tickAt ? alcHHMM(t.tickAt) : "—"} · ${alcLink()}`;
  };
  const buffRows = buffArr.slice(0, 12).map((m) => `<div class="r"><span>${esc(m.name)} <span class="rar rare">باف</span>
      <i>فاضل ${alcHours(Math.max(0, (m.buffEnd - Date.now()) / 3600000))} · ${num(m.hits)} ضربة · هجوم ${num(m.attack)} · ${esc(cName(m.country))}</i></span>
      <b><button class="btn-sec" data-rally="${esc(m.id)}" type="button">انسخ النداء</button></b></div>`).join("");
  const shareRows = d.battles.slice().sort((x, y) => y.share - x.share).map((r) => `<div class="r"><span>${r.vsH}${r.decided ? ' <span class="rar epic">محسومة</span>' : ""}<i>ضررنا ${big(r.battleMine)} من ${big(r.battleMine + r.battleTheirs)}${r.decided ? " · المعركة محسومة، الضرر اللي رايح فيها مش هيقلبها" : ""}</i></span><b>${num(Math.round(r.share * 100))}%<i>نصيبنا</i></b></div>`).join("");
  body.innerHTML = `
    ${top ? `<div class="hero" style="padding:0">
      <div>
        <div class="cap">هدف الساعة ${alc.sort === "cheap" ? "· الترتيب بأقل ضرر ناقص" : "· الترتيب بالأهمية"}</div>
        <div class="big" style="font-size:clamp(18px,5vw,24px)">${top.vsH}</div>
        <div class="hint" style="margin-top:8px">${top.weAttack ? "بنهجم" : "بندافع"} · ناقص ${num(top.gapPoints)} نقطة${top.gapDmg != null ? " ≈ " + big(top.gapDmg) + " ضرر" : " (لسه مفيش ضرر في الجولة دي)"} · معدلنا ${big(top.rateH)}/ساعة</div>
        <div class="kpis" style="margin-top:14px">
          ${kpi("لاعبين محتاجين · تقدير", needPlayers == null ? "—" : num(needPlayers), needPlayers == null ? "محتاج ضرر الجولة الأول" : needPlayers > memArr.length ? `أكتر من الأعضاء المقروءين (${num(memArr.length)}) — محتاجة مساعدة من برّه أو موجة تانية` : `الضرر الناقص ÷ (${num(Math.round(avgHits))} ضربة × ${num(Math.round(avgAtk))} هجوم) + ٢٠٪`)}
          ${kpi("متوسط الجاهز", avg > 0 ? big(avg) : "—", activeArr.length ? `${num(activeArr.length)} عضو بباف شغال` : "مفيش باف شغال — حسبت على كل الأعضاء")}
          ${kpi("أعضاء مقروءين", memList ? num(memArr.length) : "…", `${num(d.members.length)} دولة في الحلف`)}
        </div>
      </div>
    </div>` : `<div class="hint">${d.battlesFailed ? "مقدرتش أقرا قايمة المعارك دلوقتي — دي قراءة فشلت، مش إن مفيش معارك. جرّب «اقرا الحلف» تاني." : "مفيش معارك شغالة فيها دولة من الحلف دلوقتي."}</div>`}
    ${freshNote()}
    ${(pinnedC.length ? `<div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">دول مثبّتة</span><span class="hint">${num(pinnedC.length)}</span></div>
      ${pinnedC.map((id) => {
        const live = d.battles.filter((r) => r.aC === id || r.dC === id);
        return `<div class="r"><span>${esc(cName(id))}<i>${live.length ? live.map((r) => `${r.vsH} (${num(r.mine)}/${num(r.need)})`).join(" · ") : "مفيش معركة شغالة فيها"}</i></span><b><button class="btn-sec" data-alcpin="country" data-id="${esc(id)}" type="button">شيل التثبيت</button></b></div>`;
      }).join("")}` : "")}
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">المعارك</span><span class="hint">${d.battlesFailed ? "القراءة فشلت" : `${num(d.battles.length)} من ${num(d.totalLive)} معركة شغالة`}</span></div>
    ${rows.map(battleLine).join("") || `<div class="hint">${d.battlesFailed ? "مقدرتش أقرا المعارك — الأرقام فوق من قراءة فشلت مش من صفر معارك." : "مفيش معارك."}</div>`}
    ${d.partialError ? `<div class="note" style="margin-top:10px;border-color:var(--bad)"><b>جزء ما اتقراش:</b> ${esc(d.partialError)} — باقي الكارت شغال بالأرقام اللي فوق.</div>` : ""}
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">مين لسه معاه باف ومضربش</span><span class="hint">${memList ? `${num(buffArr.length)} من ${num(activeArr.length)} بباف شغال` : "بيقرا…"}</span></div>
    ${memList ? (buffRows || '<div class="hint">مفيش عضو بباف شغال مش ظاهر في آخر ضربات الجولة.</div>') : '<div class="hint"><span class="loader"></span> بيقرا أعضاء الحلف…</div>'}
    <div class="note" style="margin-top:8px">الـAPI بيرجع آخر ٥ ضربات لكل جانب في الجولة بس، فالقايمة دي حد أدنى — ممكن يكون ضرب وبرّه الخمسة.</div>
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">ضرر الحلف رايح فين</span><span class="hint">نصيبنا من ضرر كل معركة</span></div>
    ${shareRows || '<div class="hint">مفيش معارك.</div>'}
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">بناء الخصم</span><span class="hint">${enemyArr.length} معركة مقروءة</span></div>
    ${d.enemy == null ? '<div class="hint"><span class="loader"></span> بيقرا جير الخصم…</div>' : (enemyArr.length ? "" : '<div class="hint">مفيش معارك للحلف لسه.</div>')}
    ${enemyArr.map((e) => e.players ? `<div class="r" style="align-items:flex-start"><span>${e.vs}
        <i>${num(e.players)} لاعب من جانبهم · <bdi dir="ltr">${num(e.armorLean)}</bdi> على armor و<bdi dir="ltr">${num(e.dodgeLean)}</bdi> على dodge${e.even ? ` و${num(e.even)} متساويين` : ""}</i>
        <i>متوسط armor ${num(e.armorAvg)} (${num(e.armorPct)}%) · متوسط dodge ${num(e.dodgeAvg)} (${num(e.dodgePct)}%)${e.weapon ? ` · أكتر سلاح ${esc(e.weapon)}` : ""}</i></span>
      <b><bdi dir="ltr">${num(e.armorLean)} / ${num(e.dodgeLean)}</bdi><i>armor / dodge</i></b></div>` : `<div class="r"><span>${e.vs}<i>مفيش لاعبين مرتّبين على جانبهم في الـAPI — مش هنخترع توزيع</i></span><b>—<i>&nbsp;</i></b></div>`).join("") || '<div class="hint">مفيش معارك للحلف لسه.</div>'}
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">الأهداف المؤلمة</span><span class="hint">نصيب كل واحد من ضرر اللاعبين المقروءين على جانبه</span></div>
    ${enemyArr.map((e) => (e.ranked && e.ranked.length) ? `<div class="r" style="align-items:flex-start"><span>${e.vs}
        <i>${e.ranked.map((p) => `${esc(p.name)} ${num(Math.round(p.share * 100))}%`).join(" · ")}</i>
        <i>لو وقفوا هم، بيروح من جانبهم ${num(Math.round(e.ranked.reduce((t, p) => t + p.share, 0) * 100))}% من ضرر اللاعبين المقروءين على جانبهم (${num(e.ranked.length)} من ${num(e.players)} لاعب رجّعهم السيرفر · ${big(e.ranked.reduce((t, p) => t + p.dmg, 0))} من ${big(e.sideTotal)})</i></span>
      <b><bdi dir="ltr">${num(Math.round(e.ranked[0].share * 100))}%</bdi><i>أكبر نصيب</i></b></div>` : "").join("")}

    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">توزيع الموجات</span><span class="hint">${fast ? "موجتين — الجولة قربت تتحسم" : "٣ موجات × ٨ ساعات"}</span></div>
    ${memList ? (waveHtml || '<div class="hint">مفيش أعضاء مقروءين.</div>') : '<div class="hint"><span class="loader"></span> الموجات بتتحسب بعد ما الأعضاء تتقري…</div>'}
    <div class="note" style="margin-top:8px">الفواصل دي خطة لتوزيع الضربات جوه نافذة الباف (٨ ساعات) عشان الجانب التاني ميلاقيش فراغ يرد فيه — مش توقع لوقت حسم المعركة، ومفيش أي وقت متوقع في الكارت.</div>
        <div class="note" style="margin-top:12px"><b>الضرر الجاهز تقدير مش رقم مقاس</b> — اللعبة مش بتنشر ضرر الضربة الواحدة ولا دفاع الخصم.<br>اللي في الكارت: نقط، وضرر ناقص، ومعدل مقاس من بداية المعركة، و«لاعبين محتاجين» تقدير.</div>
    <details class="more"><summary>مصدر الأرقام</summary>
      <div class="note" style="margin-top:10px">القراءة: ${num(d.readBattles)} معركة فيها دولة من الحلف من ${num(d.totalLive)} شغالة على السيرفر · النقط والضرر من بيانات المعركة الحية · المعدل مقاس من ضرر المعركة من بدايتها · آخر الضربات من سجل الجولة · الأعضاء من قايمة دول الحلف + ملف كل لاعب (باف + صحة) · النشاط الحقيقي مش منشور، فالمستوى ده مبني على الباف الشغال والجاهزية.</div>
      <div class="note">الضرر الجاهز = ضربات متاحة (صحة ÷ تكلفة الضربة من إعدادات المعركة) × ضربة محسوبة من مهارات اللاعب. الضربات الحقيقية اللي قسناها بتختلف عن الحساب ده بفارق كبير، فخد الرقم كترتيب أولويات مش كوعد ضرر.</div>
      <div class="note">«لاعبين محتاجين» = الضرر الناقص ÷ متوسط الجاهز + ٢٠٪ احتياطي — تقدير على نفس الحساب.</div>
      <div class="note">الترتيب: المثبّت أولًا (انت اللي بتحدده)، وبعده أي معركة الجولة فيها وصلت ${num(ALC_SOON_PCT * 100)}٪ من النقط المطلوبة وبتطلع لوحدها بعلامة «على وش الحسم»، وبعد كده الترتيب اللي انت مختاره.</div>
      <div class="note"><b>مفيش وقت متبقي ولا معدل مطلوب:</b> الـAPI بينشر بداية الجولة والتكت الجاي والنقط، لكنه مش بينشر مدة الجولة ولا وقت انتهائها — إعدادات اللعبة فيها عدد الجولات والنقط وتكلفة الصحة، ومفيش أي مدة. والضرر بييجي على دفعات في نوافذ الباف، فمعدل ثابت × ساعات مش رقم حقيقي.</div>
      <div class="note">الأهداف: نصيب اللاعب = ضرره ÷ مجموع ضرر اللاعبين اللي رجّعهم السيرفر على جانبه في المعركة، مش إجمالي ضرر الجانب — فالنسبة ترتيب، مش حصة مطلقة. الجير لأعلى ٢٥ لاعب على جانب الخصم؛ الـarmor مجموع الصدر والبنطالون والـdodge من الجزمة برولاتها المنشورة، والنسبة بحساب اللعبة x/(x+40) — معناها إنهم بيستحملوا ضربات أكتر، مش إن الضربة بتاخد منهم أقل.</div>
    </details>`;
  if (hint) hint.textContent = `${num(d.battles.length)} معركة · ${alc.sort === "cheap" ? "أقل ضرر" : "الأهمية"}`;
  body.querySelectorAll("[data-alcpin]").forEach((b) => b.addEventListener("click", () => alcPinToggle(b.dataset.alcpin === "battle" ? "battles" : "countries", b.dataset.id)));
  body.querySelectorAll("[data-rally]").forEach((b) => b.addEventListener("click", async () => {
    const m = memArr.find((x) => String(x.id) === b.dataset.rally);
    if (!m) return;
    const txt = rally(m, top);
    try { await navigator.clipboard.writeText(txt); b.textContent = "اتنسخ"; }
    catch (_) { b.textContent = "النداء تحت"; body.insertAdjacentHTML("afterbegin", `<div class="note" id="alcRally" style="margin-bottom:10px"><bdi dir="auto">${esc(txt)}</bdi></div>`); }
    setTimeout(() => { b.textContent = "انسخ النداء"; }, 2200);
  }));
}

/* ---------- رادار لاعب ----------------------------------------------------
   Everything here is published: user.getUserById gives the buff window
   (buffs.buffEndAt + skills.attack.buffsPercent), the health bar and the last
   connection; inventory.fetchCurrentEquipment gives the worn gear; the round
   document of a live battle carries that round's last hits with their hitAt,
   damage and the gear the hitter used (battle.getById -> currentRound.*.lastHits).
   "Last hit" is therefore only known inside the rounds we read, and the card
   says which rounds it read instead of implying it is global. */
const radar = { busy: false, id: null, timer: null };

async function liteRows(ids) {
  const lites = await Promise.all(ids.map((x) => tryTrpc("user.getUserLite", { userId: x })));
  return ids.map((id, i) => {
    const u = lites[i] || {};
    return { id, username: u.username || "—", level: Number((u.leveling && u.leveling.level) || 0), country: u.country || "" };
  });
}
async function resolvePlayerId(q) {
  const query = String(q || "").trim();
  if (!query) return { none: true };
  if (/^[a-f0-9]{24}$/i.test(query)) return { id: query };
  const found = await tryTrpc("search.searchUsers", { searchText: query });
  const ids = (Array.isArray(found) ? found : ((found && (found.items || found.users)) || []))
    .map((x) => (typeof x === "string" ? x : x && (x._id || x.id || x.userId))).filter(Boolean);
  if (ids.length === 1) return { id: ids[0] };
  if (ids.length > 1) return { rows: await liteRows(ids.slice(0, 8)) };
  /* the server matches from the start of the name only, so fall back to the page index */
  await scanNameScope(nameScopeIds());
  let m = matchNames(query, 8);
  if (!m.count) {
    const all = Object.keys(countryMap || {});
    if (all.length > nameScopeIds().length) { await scanNameScope(all); m = matchNames(query, 8); }
  }
  if (!m.count) return netRecent() ? { failed: true } : { none: true };
  if (m.count === 1) return { id: m.list[0].id };
  return { rows: m.list };
}
function radarCountdown(endMs) {
  if (radar.timer) { clearInterval(radar.timer); radar.timer = null; }
  const el = () => document.getElementById("radarCd");
  const paint = () => {
    const e = el();
    if (!e) { if (radar.timer) { clearInterval(radar.timer); radar.timer = null; } return; }
    const left = endMs - Date.now();
    if (left <= 0) { e.textContent = "خلص"; e.className = "cd stale"; if (radar.timer) { clearInterval(radar.timer); radar.timer = null; } return; }
    const s = Math.floor(left / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    e.textContent = h > 0 ? `فاضل ${h}:${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `فاضل ${m}:${String(ss).padStart(2, "0")}`;
    e.className = "cd";
  };
  paint();
  radar.timer = setInterval(paint, 1000);
}
async function loadRadar(q) {
  const body = $("radarBody");
  const hint = $("radarHint");
  if (!body || radar.busy) return;
  radar.busy = true;
  if (!String(q || "").trim()) { body.innerHTML = '<div class="hint">اكتب اسم اللاعب أو الـ ID.</div>'; radar.busy = false; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بدور على اللاعب…</div>';
  if (hint) hint.textContent = "";
  try {
    const res = await resolvePlayerId(q);
    if (res.failed) { body.innerHTML = '<div class="hint">مش قادر أوصل للسيرفر، فالقراءة ما تمتش — مش إن مفيش لاعب بالاسم ده. جرّب تاني.</div>'; return; }
    if (res.none) { body.innerHTML = '<div class="hint">مفيش لاعب بالاسم ده في اللي قدرت أقراه. جرّب حروف أكتر أو الـ ID.</div>'; return; }
    if (res.rows) {
      body.innerHTML = `<div class="hint" style="margin-bottom:8px">${num(res.rows.length)} لاعب — اختار واحد:</div>${pickRowsHtml(res.rows)}`;
      body.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { $("qRadar").value = b.dataset.pick; loadRadar(b.dataset.pick); }));
      return;
    }
    radar.id = res.id;
    const [cfg] = await Promise.all([loadConfig(), loadCountries()]);
    if (!countryMap) await loadCountries();
    const [u, gear] = await Promise.all([
      trpc("user.getUserById", { userId: res.id }),
      tryTrpc("inventory.fetchCurrentEquipment", { userId: res.id }),
    ]);
    const r = readyRow(cfg, u);
    const sk = u.skills || {};
    const armor = Number((sk.armor && (sk.armor.totalAfterSoftCap ?? sk.armor.total)) || 0);
    const dodge = Number((sk.dodge && (sk.dodge.totalAfterSoftCap ?? sk.dodge.total)) || 0);
    const armorPct = Math.round((armor / (armor + 40)) * 100);
    const dodgePct = Math.round((dodge / (dodge + 40)) * 100);

    /* the last hit is only knowable inside the rounds we read */
    const blist = await tryTrpc("battle.getBattles", { isActive: true, limit: 100 });
    /* his own country's battles first: that is where a hit of his would be */
    const allB = ((blist && blist.items) || []).slice();
    const mineB = allB.filter((b) => String((b.attacker && b.attacker.country) || "") === String(u.country) || String((b.defender && b.defender.country) || "") === String(u.country));
    const battles = mineB.concat(allB.filter((b) => mineB.indexOf(b) < 0)).slice(0, 8);
    const docs = await Promise.all(battles.map((b) => tryTrpc("battle.getById", { battleId: b._id })));
    let lastHit = null;
    docs.forEach((d, i) => {
      const rd = (d && d.currentRound) || {};
      for (const side of ["attacker", "defender"]) {
        for (const h of ((rd[side] && rd[side].lastHits) || [])) {
          if (String(h.user) !== String(res.id)) continue;
          const at = Date.parse(h.hitAt || 0);
          if (!isFinite(at)) continue;
          if (!lastHit || at > lastHit.at) lastHit = { at, dmg: Number(h.damages || 0), crit: !!h.isCriticalHit, missed: !!h.isMissed, doc: d, side, weapon: h.weapon, equip: h.equipments || [] };
        }
      }
    });
    const g = gear || {};
    const wcode = (g.weapon && g.weapon.code) || null;
    const rows = [];
    rows.push(["الحساب", `${esc(r.name)} · L${num(r.level)}`, esc(cName(u.country))]);
    const muDoc = u.mu ? await tryTrpc("mu.getById", { muId: u.mu }) : null;
    rows.push(["الوحدة", muDoc && muDoc.name ? esc(muDoc.name) : (u.mu ? "وحدة مش مقروءة" : "مفيش وحدة"),
      muDoc ? (String(muDoc.user) === String(u._id) ? "قائد الوحدة" : "عضو") : ""]);
    const bs = buffState(u);
    const buffRow = bs.buff
      ? [`شغال <bdi dir="ltr">+${num(bs.buffPct)}%</bdi> <span class="cd" id="radarCd"></span>`, `بينتهي ${new Date(bs.buffEnd).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · ${esc((((u.buffs || {}).buffCodes) || []).join(" · "))}`]
      : bs.buffEnd
        ? [`خلص · ${ago(new Date(bs.buffEnd).toISOString())}`, `كان <bdi dir="ltr">+${num(bs.buffPct)}%</bdi> · ${esc((((u.buffs || {}).buffCodes) || []).join(" · "))}`]
        : ["مفيش باف مسجل", "الـ API مش بيرجع buffEndAt للاعب ده"];
    rows.push(["باف الحبة", buffRow[0], buffRow[1]]);
    rows.push(["آخر ضربة", lastHit ? `${ago(new Date(lastHit.at).toISOString())} · <bdi dir="ltr">${num(lastHit.dmg)}</bdi>` : "مش من آخر ٥ ضاربين",
      lastHit ? `${cName((lastHit.doc.attacker && lastHit.doc.attacker.country) || "")} ضد ${cName((lastHit.doc.defender && lastHit.doc.defender.country) || "")} · ${lastHit.missed ? "ميس" : lastHit.crit ? "كريت" : "ضربة عادية"}${lastHit.weapon && lastHit.weapon.code ? " · سلاحه " + lastHit.weapon.code : ""}` : `الـAPI بيرجع آخر ٥ ضربات لكل جانب، وقريت ${num(battles.length)} معركة حية`]);
    rows.push(["آخر ظهور", ago(u.dates && u.dates.lastConnectionAt), u.dates && u.dates.lastWorkAt ? `آخر شغل ${ago(u.dates.lastWorkAt)}` : ""]);
    rows.push(["قوته دلوقتي", `هجوم ${num(r.attack)}`, `${num(r.hits)} ضربة متاحة من صحة ${num(r.hpPct)}%`]);
    rows.push(["الدفاع", `armor ${num(armor)} (${num(armorPct)}%) · dodge ${num(dodge)} (${num(dodgePct)}%)`, "النسبة بحساب اللعبة: x/(x+40)"]);
    rows.push(["الجير", wcode ? esc(wcode) : "مفيش سلاح", [g.helmet, g.gloves].filter(Boolean).map((x) => x.code).join(" · ") || "خوذة/جوانتي فاضي"]);
    body.innerHTML = `<div class="hero" style="padding:0">
        <div>
          <div class="cap">${esc(r.name)} · L${num(r.level)} · ${esc(cName(u.country))}</div>
          <div class="big">${num(r.hits)}<small>ضربات متاحة دلوقتي</small></div>
          <div class="hint" style="margin-top:8px">من صحة ${num(r.hpPct)}% · قوة الهجوم ${num(r.attack)} من الـAPI</div>
        </div>
      </div>
      ${rows.map(([k, v, sub]) => `<div class="r"><span>${k}${sub ? `<i>${sub}</i>` : ""}</span><b>${v}</b></div>`).join("")}
      <div class="note" style="margin-top:12px">آخر ضربة بتتقري من وثيقة الجولة الحية لآخر ${num(battles.length)} معركة شغالة على السيرفر — مش سجل ضربات كامل، فلو اللاعب مش في الجولات دي مفيش رقم. حالة الباف من بيانات اللاعب نفسها — لو النافذة شغالة الكارت بيعد تنازلي على وقت انتهائها. الضربات المتاحة من صحة اللاعب ÷ تكلفة الضربة، وقوة الهجوم من الـAPI.</div>
      <details class="more" style="margin-top:8px"><summary>مصدر الأرقام</summary><div class="note">الضربة الأخيرة من battle.getById → currentRound.*.lastHits. حالة الباف من buffs.buffEndAt و buffs.buffCodes و skills.attack.buffsPercent. قوة الهجوم من skills.attack.total، والضربات المتاحة من skills.health.currentBarValue ÷ battle.healthCost.</div></details>`;
    if (bs.buff && bs.buffEnd) radarCountdown(bs.buffEnd);
    if (hint) hint.textContent = r.name;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { radar.busy = false; }
}

/* ---------- حلف مصر -------------------------------------------------------
   الأداة مفتوحة لأي حد من أي دولة (قراره ١ يناير ٢٠٢٧، بدل بوابة حلف مصر اللي
   كانت شغالة من ١٤ ديسمبر). اللي فضل من البوابة هو قراءة الحلف نفسها، لأن كارت
   الحلف محتاجها: قايمة الدول بتتقرا من اللعبة - country.getCountryById(...)
   .allianceId بعدين alliance.getById(...).memberCountries - مش مكتوبة باليد،
   عشان تتحدث لو الحلف اتغير أو السيرفر اترستر. */
/* two different facts, said differently: Egypt has no alliance at all, or Egypt
   has none and the loaded player's country has none either. The second half is
   only said when the viewer's country was actually read. */
const NO_ALLIANCE_EGYPT = "مصر مش في حلف على سيرفر المطورين دلوقتي.";
const NO_ALLIANCE_MSG = "مصر مش في حلف على سيرفر المطورين دلوقتي، ودولتك كمان مش في حلف.";
async function allianceOfEgypt() {
  const list = await trpc("country.getAllCountries");
  const arr = Array.isArray(list) ? list : [];
  noteWorld(arr);
  /* the country map is filled here too, so the gate can name a country before
     the rest of the page has loaded anything */
  if (!countryMap && arr.length) {
    const map = {};
    arr.forEach((c) => { if (c && c._id) map[c._id] = c; });
    countryMap = map;
  }
  const eg = arr.find((c) => String(c.code || "").toLowerCase() === "eg" || String(c.name || "").toLowerCase() === "egypt");
  if (!eg) throw new Error("مفيش دولة مصر في قايمة الدول.");
  const cd = await trpc("country.getCountryById", { countryId: eg._id });
  const doc = (cd && (cd.country || cd)) || {};
  /* Egypt can leave its alliance on the dev server (29 Dec 2026: no alliance).
     The tool then follows the viewer's own country alliance, and says plainly
     when neither has one instead of failing with a raw error. */
  let allianceId = doc.allianceId ? String(doc.allianceId) : "";
  let basis = "مصر";
  let viewerRead = false;
  if (!allianceId && state.viewerCountry && String(state.viewerCountry) !== String(eg._id)) {
    viewerRead = true;
    const vd = await trpc("country.getCountryById", { countryId: state.viewerCountry });
    const vdoc = (vd && (vd.country || vd)) || {};
    if (vdoc.allianceId) { allianceId = String(vdoc.allianceId); basis = "دولتك"; }
  }
  if (!allianceId) throw new Error(viewerRead ? NO_ALLIANCE_MSG : NO_ALLIANCE_EGYPT);
  const a = await trpc("alliance.getById", { allianceId });
  const members = ((a && a.memberCountries) || []).map((m) => String(m.country || m));
  if (!members.length) throw new Error("قايمة الحلف فاضية.");
  return { id: allianceId, name: (a && a.name) || "", members, egypt: eg._id, basis };
}

/* ---------- nav ---------------------------------------------------------- */
const TABS = ["player", "intel", "country", "battles", "market", "sim"];
function go(tab) {
  if (!TABS.includes(tab)) tab = "player";
  /* one page per job: switching areas is a navigation, not a view swap */
  if (window.MULTIPAGE) {
    if (tab === window.PAGE) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const u = new URL(location.href);
    const q = u.searchParams.get("player") || ((savedPlayer() || {}).id || "");
    location.href = tab + ".html" + (q ? "?player=" + encodeURIComponent(q) : "");
    return;
  }
  if (tab !== "battles" && typeof tickTimer !== "undefined" && tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  document.querySelectorAll("section.view").forEach((s) => s.classList.toggle("on", s.id === "view-" + tab));
  document.querySelectorAll("nav.tabs button, nav.bottom button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: "smooth" });
  const url = new URL(location.href);
  url.searchParams.set("tab", tab);
  history.replaceState(null, "", url);
  autoLoad(tab);
}
/* load a tab's data when it is opened directly (deep link) */
const autoloaded = {};
function autoLoad(tab) {
  if (autoloaded[tab]) return;
  if (tab === "market") { autoloaded[tab] = 1; loadMarket(); loadBest(); return; }
  if (!state.player) {
    /* no player yet (first visit, or the saved one died with a server reset):
       the simulate tab still shows the run that was kept */
    if (tab === "sim" && typeof renderLastRun === "function") renderLastRun();
    return;
  }
  if (tab === "battles" && typeof loadRound === "function") { autoloaded[tab] = 1; loadRound(); loadLiveBattles(); loadLootCeiling(); }
  if (tab === "country" && typeof loadAllianceCard === "function") loadAllianceCard();
  if (tab === "country" && typeof loadWar === "function") { autoloaded[tab] = 1; loadWar().then(async () => { await loadRegions(); renderCountryIntel(); }); loadLeague(); loadWars(); loadTopMus(); }
  if (tab === "sim" && typeof runSim === "function") {
    autoloaded[tab] = 1;
    fillCompare();
    /* opening the tab is not an order to recompute: show what was saved, and let
       the محاكاة button do the work */
    if (!(typeof renderLastRun === "function" && renderLastRun())) runSim();
  }
  if (tab === "intel" && typeof loadIntel === "function") {
    autoloaded[tab] = 1;
    if (typeof loadPillTable === "function") loadPillTable();
    fillIntelBattles();
    const mine = state.player && state.player.country;
    if (mine) { loadCountries().then(() => { if ($("qIntel")) $("qIntel").value = cName(mine); loadIntelCountry(cName(mine)); }); }
  }
}
document.querySelectorAll("nav.tabs button, nav.bottom button").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
on("btnLoad", "click", () => { sugHide(); loadPlayer($("q").value); });
on("q", "input", sugInput);
on("q", "focus", () => { if (String($("q").value || "").trim().length >= SUG_MIN) sugInput(); });
on("q", "keydown", (e) => {
  if (e.key === "Escape") { sugHide(); return; }
  if (e.key === "Enter") { e.preventDefault(); sugHide(); loadPlayer($("q").value); }
});
document.addEventListener("click", (e) => { if (!(e.target && e.target.closest && e.target.closest(".qbox"))) sugHide(); });

/* ---------- boot --------------------------------------------------------- */
(async function boot() {
  const p = new URLSearchParams(location.search);
  const fromUrl = p.get("player");
  const savedP = savedPlayer();
  const who = fromUrl || (savedP && savedP.id) || "";
  const tab = p.get("tab");
  if (tab && !window.MULTIPAGE) go(tab);
  if (!fromUrl && who) {
    /* put the remembered player back in the address so tab links keep carrying it */
    try { const u2 = new URL(location.href); u2.searchParams.set("player", who); history.replaceState(null, "", u2); } catch (_) {}
  }
  if (who) {
    const qEl = $("q");
    if (qEl) qEl.value = fromUrl ? who : ((savedP && savedP.name) || who);
    /* the page's own card waits for the player, otherwise it renders "load a
       player first" a beat before the player arrives */
    const p2 = loadPlayer(who);
    if (p2 && p2.then) p2.then(() => { if (window.MULTIPAGE) autoLoad(window.PAGE); }).catch(() => {});
  }
  loadNameIndex();
  setTimeout(warmNameIndex, 1500);
  if (window.MULTIPAGE && !who) autoLoad(window.PAGE);
  else { const cur = document.querySelector("section.view.on"); if (cur && cur.id === "view-market") autoLoad("market"); }
  setTimeout(() => { try { syncSimControls(); } catch (_) {} }, 0);
})();

/* ---------- sim engine: config, skills, window, food, allocator ---------- */
const DMG = ["attack", "precision", "criticalChance", "criticalDamages"];
const SKILL_AR = { attack: "الهجوم", precision: "الدقة", criticalChance: "فرصة الكريت", criticalDamages: "ضرر الكريت" };
const sim = (() => {
  const base = { food: "steak", pill: 60, battle: 0, prices: null, alloc: null };
  try {
    const s2 = JSON.parse(localStorage.getItem(SIM_KEY) || "null");
    if (s2) {
      if (s2.food) base.food = String(s2.food);
      if (isFinite(s2.pill)) base.pill = Number(s2.pill);
      if (isFinite(s2.battle)) base.battle = Number(s2.battle);
    }
  } catch (_) {}
  return base;
})();
function syncSimControls() {
  const cP = $("cPill"), cB = $("cBattle"), cF = $("cFood");
  if (cP) cP.value = String(sim.pill);
  if (cB) cB.value = String(sim.battle);
  if (cF && sim.food) cF.value = sim.food;
}

async function loadConfig() {
  if (state.config) return state.config;
  const c = await tryTrpc("gameConfig.getGameConfig");
  if (c) state.config = c;
  return state.config;
}
function lvl(cfg, n, l) {
  const row = cfg && cfg.skills && cfg.skills[n] && cfg.skills[n].levels && cfg.skills[n].levels[String(l)];
  return row || { value: 0, totalCost: 0, cost: 0, unlockAtLevel: 1 };
}
function curLevel(u, n) {
  const s = (u.skills && u.skills[n]) || {};
  return Number(s.level || 0);
}
/* budget = the points his current skills already cost + the points the API says are unspent */
function budget(cfg, u) {
  const spent = DMG.reduce((t, n) => t + Number(lvl(cfg, n, curLevel(u, n)).totalCost || 0), 0);
  const free = Number((u.leveling && u.leveling.availableSkillPoints) || 0);
  return { spent, free, total: spent + free };
}
/* contribution of gear / everything that is not the skill table, derived from the API totals */
function outsideContribution(cfg, u) {
  const ap = attackParts(u);
  const mult = (1 + ap.rank) * (1 + ap.ammo) * (1 + ap.buffs + ap.debuffs) || 1;
  const noMult = ap.apiTotal / mult;
  const out = {
    attack: noMult - Number(lvl(cfg, "attack", curLevel(u, "attack")).value || 0),
    precision: Number((u.skills.precision && u.skills.precision.total) || 0) - Number(lvl(cfg, "precision", curLevel(u, "precision")).value || 0),
    criticalChance: Number((u.skills.criticalChance && u.skills.criticalChance.total) || 0) - Number(lvl(cfg, "criticalChance", curLevel(u, "criticalChance")).value || 0),
    criticalDamages: Number((u.skills.criticalDamages && u.skills.criticalDamages.total) || 0) - Number(lvl(cfg, "criticalDamages", curLevel(u, "criticalDamages")).value || 0),
  };
  return out;
}
function evaluate(cfg, u, out, lv) {
  const ap = attackParts(u);
  const pill = Number(sim.pill) / 100;
  const attackNoMult = Number(lvl(cfg, "attack", lv.attack).value || 0) + out.attack;
  const attackTotal = attackNoMult * (1 + ap.rank) * (1 + ap.ammo) * (1 + pill);
  const prcRaw = Number(lvl(cfg, "precision", lv.precision).value || 0) + out.precision;
  const precision = Math.min(100, prcRaw);
  const critRaw = Number(lvl(cfg, "criticalChance", lv.criticalChance).value || 0) + out.criticalChance;
  const crit = Math.min(100, critRaw);
  const critD = Number(lvl(cfg, "criticalDamages", lv.criticalDamages).value || 0) + out.criticalDamages + Math.max(0, critRaw - 100) * 4;
  const landed = Math.max(0, Math.min(1, precision / 100));
  const battle = 1 + Number(sim.battle || 0) / 100;
  const perHit = attackTotal * (0.5 + 0.5 * landed + landed * (crit / 100) * (critD / 100)) * battle;
  const pts = DMG.reduce((t, n) => t + Number(lvl(cfg, n, lv[n]).totalCost || 0), 0);
  return { attackTotal, precision, crit, critD, perHit, pts };
}
/* the window: health bar + hunger bars refilled with the chosen food, hits until the bar runs out */
function session(cfg, u, foodPct) {
  const sk = u.skills || {};
  /* a session starts from full bars (RAAD's model): the plan must not depend on
     how full the bars happened to be when the page was opened */
  const hp = Number((sk.health && (sk.health.total || sk.health.value)) || 0);
  const hg = Number((sk.hunger && (sk.hunger.total || sk.hunger.value)) || 0);
  const hours = Number(sim.pill) > 0 ? 8 : 14;
  const hpBar = hp + (hp / 10) * hours;
  const hgN = Math.floor(hg + (hg / 10) * hours);
  const pool = hpBar + hgN * ((foodPct / 100) * hp);
  const healthCost = Number((cfg && cfg.battle && cfg.battle.healthCost) || 10);
  /* raw totals: totalAfterSoftCap is already armor/(armor+40)*100, so using it
     here and then applying the same curve again double-counted the reduction */
  const armor = Number((sk.armor && sk.armor.total) || 0);
  const dodge = Number((sk.dodge && sk.dodge.total) || 0);
  const hpPerHit = Math.max(0.1, healthCost * (1 - armor / (armor + 40)) * (1 - dodge / (dodge + 40)));
  const hits = hpPerHit > 0 ? Math.floor(pool / hpPerHit) : 0;
  return { hp, hg, hours, hpBar, hgN, pool, hpPerHit, hits, healthCost, armor, dodge };
}
function foods(cfg) {
  const items = (cfg && cfg.items) || {};
  const out = [];
  for (const [code, it] of Object.entries(items)) {
    const pct = Number((it.flatStats && it.flatStats.healthRegenPercent) || 0);
    if (pct > 0) out.push({ code, pct });
  }
  return out.sort((a, b) => b.pct - a.pct);
}
function ammoList(cfg) {
  const items = (cfg && cfg.items) || {};
  return Object.entries(items)
    .filter(([, it]) => it && it.usage === "ammo")
    .map(([code, it]) => ({ code, pct: Number((it.flatStats && it.flatStats.percentAttack) || 0) }))
    .sort((a, b) => b.pct - a.pct);
}
async function foodPrices(cfg) {
  /* one price source for the whole page: the same cached map the market tab
     reads, then the item's own last traded value for anything missing from it.
     Reading itemTrading.getPrices again here raced the cache and came back 429
     often enough that the plan said «مفيش سعر» while the market showed a price. */
  const list = foods(cfg).map((f) => f.code);
  const bulk = (await marketPrices()) || {};
  const out = {};
  list.forEach((code) => { if (bulk[code]) out[code] = Number(bulk[code]); });
  const missing = list.filter((code) => !out[code]);
  const hist = await Promise.all(missing.map((code) => itemHistory(code)));
  missing.forEach((code, i) => { const h = hist[i]; if (h && h.last > 0) out[code] = h.last; });
  return out;
}
/* exhaustive allocation search under the real cost table */
function bestAllocation(cfg, u, out, playerLevel) {
  const b = budget(cfg, u);
  let best = null;
  const lv = { attack: 0, precision: 0, criticalChance: 0, criticalDamages: 0 };
  for (lv.attack = 0; lv.attack <= 10; lv.attack += 1) {
    if (Number(lvl(cfg, "attack", lv.attack).unlockAtLevel || 1) > playerLevel) break;
    for (lv.precision = 0; lv.precision <= 10; lv.precision += 1) {
      if (Number(lvl(cfg, "precision", lv.precision).unlockAtLevel || 1) > playerLevel) break;
      for (lv.criticalChance = 0; lv.criticalChance <= 10; lv.criticalChance += 1) {
        if (Number(lvl(cfg, "criticalChance", lv.criticalChance).unlockAtLevel || 1) > playerLevel) break;
        for (lv.criticalDamages = 0; lv.criticalDamages <= 10; lv.criticalDamages += 1) {
          if (Number(lvl(cfg, "criticalDamages", lv.criticalDamages).unlockAtLevel || 1) > playerLevel) break;
          const res = evaluate(cfg, u, out, lv);
          if (res.pts > b.total) continue;
          if (!best || res.perHit > best.perHit) best = { lv: { ...lv }, perHit: res.perHit, pts: res.pts, res };
        }
      }
    }
  }
  return best;
}

/* ---------- planner: the skill split, on RAAD's method --------------------
   He named RAAD's method as the reference, and RAAD's optimizer is the buildopt
   session model: it searches every split of the player's real skill points over
   the combat skills and scores a split by the damage of a whole session —
   hits × damage per hit — not by damage per hit alone. Health, hunger, armor and
   dodge buy hits, so a plan that leaves them at zero is not a plan. What the old
   planner did instead: it searched four skills, scored damage per hit only, and
   took its budget from those four skills plus the unspent points, so every point
   already sitting in health, hunger, armor, dodge or loot was invisible and the
   plan could never spend it.

   Budget  = leveling.totalSkillPoints − the points already in the economy skills
             (production, energy, companies, entrepreneurship, management), which
             the plan leaves alone.
   Values, costs and unlock levels come from the server's own skill table
   (gameConfig.skills[n].levels). Caps and the overflow rules are buildopt's:
   attack/precision/crit chance/crit damage stop at 8, armor and health at 6,
   dodge at 7, loot at 6; precision over 100 adds 4 attack per point, crit chance
   over 100 adds 4 crit damage per point.

   Two plans come out of it:
   - أقوى ضرر: most damage in the session.
   - أكبر عدد صناديق: most expected cases. Cases are bought by hits and by the
     loot-chance skill, and by nothing else in the tree — measured on the Dev
     server, not assumed: across 31 players in 3 finished battles the loot
     summary's own case counts (96 cases over 779 hits) matched hits ×
     lootChance% to within one case, and a damage or per-hit model missed by
     three times as much. So this plan buys hits and loot, then spends whatever
     is left on damage. */
const PLAN_COMBAT = ["attack", "precision", "criticalChance", "criticalDamages", "armor", "dodge", "health", "hunger"];
const PLAN_ALL = PLAN_COMBAT.concat(["lootChance"]);
const PLAN_CAPS = { attack: 8, precision: 8, criticalChance: 8, criticalDamages: 8, armor: 6, dodge: 7, health: 6, hunger: 6, lootChance: 6 };
const PLAN_AR = { attack: "الهجوم", precision: "الدقة", criticalChance: "فرصة الكريت", criticalDamages: "ضرر الكريت", armor: "الدرع", dodge: "المراوغة", health: "الصحة", hunger: "الجوع", lootChance: "فرصة الغنائم" };
const ECO_SKILLS = ["production", "energy", "companies", "entrepreneurship", "management", "stamina"];
const triCost = (l) => (l * (l + 1)) / 2;

function planBudget(cfg, u) {
  const lv = u.leveling || {};
  const eco = ECO_SKILLS.reduce((t, n) => t + triCost(curLevel(u, n)), 0);
  const inPlan = PLAN_ALL.reduce((t, n) => t + Number(lvl(cfg, n, curLevel(u, n)).totalCost || 0), 0);
  let total = Number(lv.totalSkillPoints || 0);
  if (!(total > 0)) total = inPlan + eco + Number(lv.availableSkillPoints || 0);
  return { total, eco, inPlan, budget: Math.max(0, total - eco), level: Number(lv.level || 1) };
}
/* everything that is not the skill table, per skill, read off the API totals */
function planOut(cfg, u) {
  const ap = attackParts(u);
  const mult = (1 + ap.rank) * (1 + ap.ammo) * (1 + ap.buffs + ap.debuffs) || 1;
  const out = { attack: ap.apiTotal / mult - Number(lvl(cfg, "attack", curLevel(u, "attack")).value || 0) };
  PLAN_ALL.forEach((n) => {
    if (n === "attack") return;
    const sk = (u.skills && u.skills[n]) || {};
    out[n] = Number(sk.total || 0) - Number(lvl(cfg, n, curLevel(u, n)).value || 0);
  });
  return out;
}
function planCtx(cfg, u) {
  const ap = attackParts(u);
  const pill = Number(sim.pill) / 100;
  const food = foods(cfg).find((f) => f.code === sim.food) || { pct: 15 };
  return {
    out: planOut(cfg, u),
    atkMult: (1 + ap.rank) * (1 + ap.ammo) * (1 + pill),
    battle: 1 + Number(sim.battle || 0) / 100,
    hours: Number(sim.pill) > 0 ? 8 : 14,
    foodPct: Number(food.pct || 15),
    healthCost: Number((cfg && cfg.battle && cfg.battle.healthCost) || 10),
  };
}
function planPerHit(ctx, lv) {
  let atk = Number(lvl(ctx.cfg, "attack", lv.attack).value || 0) + ctx.out.attack;
  const prcRaw = Number(lvl(ctx.cfg, "precision", lv.precision).value || 0) + ctx.out.precision;
  atk += Math.max(0, prcRaw - 100) * 4;
  const precision = Math.min(100, prcRaw);
  const ccRaw = Number(lvl(ctx.cfg, "criticalChance", lv.criticalChance).value || 0) + ctx.out.criticalChance;
  const crit = Math.min(100, ccRaw);
  const critD = Number(lvl(ctx.cfg, "criticalDamages", lv.criticalDamages).value || 0) + ctx.out.criticalDamages + Math.max(0, ccRaw - 100) * 4;
  const attackTotal = atk * ctx.atkMult;
  const landed = Math.max(0, Math.min(1, precision / 100));
  return { perHit: attackTotal * (0.5 + 0.5 * landed + landed * (crit / 100) * (critD / 100)) * ctx.battle, attackTotal, precision, crit, critD };
}
function planHits(ctx, lv) {
  const hp = Number(lvl(ctx.cfg, "health", lv.health).value || 0) + ctx.out.health;
  const hg = Number(lvl(ctx.cfg, "hunger", lv.hunger).value || 0) + ctx.out.hunger;
  const hpBar = hp + (hp / 10) * ctx.hours;
  const hgN = Math.floor(hg + (hg / 10) * ctx.hours);
  const pool = hpBar + hgN * ((ctx.foodPct / 100) * hp);
  const armor = Number(lvl(ctx.cfg, "armor", lv.armor).value || 0) + ctx.out.armor;
  const dodge = Number(lvl(ctx.cfg, "dodge", lv.dodge).value || 0) + ctx.out.dodge;
  const hpPerHit = Math.max(0.1, ctx.healthCost * (1 - armor / (armor + 40)) * (1 - dodge / (dodge + 40)));
  return { hits: hpPerHit > 0 ? Math.floor(pool / hpPerHit) : 0, hpPerHit, pool, hp, hg, hpBar, hgN, armor, dodge };
}
function planScore(ctx, lv) {
  const ph = planPerHit(ctx, lv);
  const hs = planHits(ctx, lv);
  const lootPct = Number(lvl(ctx.cfg, "lootChance", lv.lootChance || 0).value || 0) + ctx.out.lootChance;
  return { ...ph, ...hs, lootPct, dmg: hs.hits * ph.perHit, cases: hs.hits * (lootPct / 100) };
}
function planCost(cfg, lv) { return PLAN_ALL.reduce((t, n) => t + Number(lvl(cfg, n, lv[n] || 0).totalCost || 0), 0); }

function planAlloc(cfg, u, outOverride) {
  const ctx = planCtx(cfg, u);
  ctx.cfg = cfg;
  if (outOverride) ctx.out = outOverride;
  const b = planBudget(cfg, u);
  const nowLv = {};
  PLAN_ALL.forEach((n) => { nowLv[n] = curLevel(u, n); });
  const now = { ...planScore(ctx, nowLv), lv: nowLv, pts: planCost(cfg, nowLv) };
  const open = (n, l) => l === 0 || Number(lvl(cfg, n, l).unlockAtLevel || 1) <= b.level;
  const cost = (n, l) => Number(lvl(cfg, n, l).totalCost || 0);
  const budget = b.budget;

  /* damage per hit for every point cost, then the best up to each cost: the hit
     side of the model and the damage side are independent, so they can be
     searched apart and joined on the budget */
  const phByCost = [];
  for (let a = 0; a <= PLAN_CAPS.attack; a++) {
    if (!open("attack", a)) continue;
    for (let p = 0; p <= PLAN_CAPS.precision; p++) {
      if (!open("precision", p)) continue;
      for (let c = 0; c <= PLAN_CAPS.criticalChance; c++) {
        if (!open("criticalChance", c)) continue;
        for (let d = 0; d <= PLAN_CAPS.criticalDamages; d++) {
          if (!open("criticalDamages", d)) continue;
          const pts = cost("attack", a) + cost("precision", p) + cost("criticalChance", c) + cost("criticalDamages", d);
          if (pts > 400) continue;
          const v = planPerHit(ctx, { attack: a, precision: p, criticalChance: c, criticalDamages: d });
          const seen = phByCost[pts];
          if (!seen || v.perHit > seen.perHit) phByCost[pts] = { perHit: v.perHit, lv: { attack: a, precision: p, criticalChance: c, criticalDamages: d } };
        }
      }
    }
  }
  let run = null;
  const phUpTo = [];
  for (let k = 0; k <= 400; k++) {
    const e = phByCost[k];
    if (e && (!run || e.perHit > run.perHit)) run = e;
    phUpTo[k] = run;
  }
  const phAt = (pts) => phUpTo[Math.max(0, Math.min(400, pts))];

  /* the hits side: armor, dodge, health, hunger */
  const hitSplits = [];
  for (let ar = 0; ar <= PLAN_CAPS.armor; ar++) {
    if (!open("armor", ar)) continue;
    for (let dd = 0; dd <= PLAN_CAPS.dodge; dd++) {
      if (!open("dodge", dd)) continue;
      for (let h = 0; h <= PLAN_CAPS.health; h++) {
        if (!open("health", h)) continue;
        for (let hg = 0; hg <= PLAN_CAPS.hunger; hg++) {
          if (!open("hunger", hg)) continue;
          const pts = cost("armor", ar) + cost("dodge", dd) + cost("health", h) + cost("hunger", hg);
          if (pts > budget) continue;
          const hs = planHits(ctx, { armor: ar, dodge: dd, health: h, hunger: hg });
          hitSplits.push({ armor: ar, dodge: dd, health: h, hunger: hg, pts, hits: hs.hits });
        }
      }
    }
  }

  let dmgPlan = null, lootPlan = null;
  hitSplits.forEach((hs) => {
    const ph = phAt(budget - hs.pts);
    if (!ph) return;
    const lv = { ...ph.lv, armor: hs.armor, dodge: hs.dodge, health: hs.health, hunger: hs.hunger, lootChance: 0 };
    const score = planScore(ctx, lv);
    const pts = planCost(cfg, lv);
    if (!dmgPlan || score.dmg > dmgPlan.dmg) dmgPlan = { ...score, lv, pts };
    for (let lo = 0; lo <= PLAN_CAPS.lootChance; lo++) {
      if (!open("lootChance", lo)) continue;
      const pts2 = hs.pts + cost("lootChance", lo);
      if (pts2 > budget) continue;
      const lootPct = Number(lvl(cfg, "lootChance", lo).value || 0) + ctx.out.lootChance;
      const cases = hs.hits * (lootPct / 100);
      if (lootPlan && cases < lootPlan.cases - 1e-9) continue;
      const rest = phAt(budget - pts2);
      const lv2 = { ...(rest ? rest.lv : { attack: 0, precision: 0, criticalChance: 0, criticalDamages: 0 }), armor: hs.armor, dodge: hs.dodge, health: hs.health, hunger: hs.hunger, lootChance: lo };
      const s2 = planScore(ctx, lv2);
      if (!lootPlan || cases > lootPlan.cases + 1e-9 || (Math.abs(cases - lootPlan.cases) < 1e-9 && s2.dmg > lootPlan.dmg)) {
        lootPlan = { ...s2, lv: lv2, pts: planCost(cfg, lv2) };
      }
    }
  });
  return { now, dmgPlan, lootPlan, budget: b, ctx };
}

/* ---------- gear: try every piece he could wear ---------------------------
   Same shape as RAAD's Builds optimizer: a candidate list per slot, the whole
   session as the score, and the piece he already wears keeps its real roll when
   it is the candidate (a piece he does not wear has no published roll, so it is
   scored at the middle of its range from gameConfig.items[code].dynamicStats).
   Two things the Dev server forces on this: nothing in the config gates a piece
   by player level, so every tier of every slot is wearable and "suitable" is the
   slot itself; and there is no gear price to trade against — gameStat.
   getEquipmentAvgByCode answers 0 and the order book has no gear at all — so the
   answer is which piece to change and what it buys, never what it costs. */
const GEAR_SLOTS = [["weapon", "السلاح"], ["helmet", "الخوذة"], ["chest", "الصدر"], ["pants", "البنطالون"], ["gloves", "الجوانتي"], ["boots", "الجزمة"]];
const SLOT_STATS = { weapon: ["attack", "criticalChance"], helmet: ["criticalDamages"], chest: ["armor"], pants: ["armor"], gloves: ["precision"], boots: ["dodge"] };

function gearCandidates(cfg) {
  const items = (cfg && cfg.items) || {};
  const out = {};
  GEAR_SLOTS.forEach(([slot]) => {
    out[slot] = Object.entries(items)
      .filter(([, it]) => it && (it.type === "weapon" || it.type === "equipment") && it.usage === slot)
      .map(([code, it]) => {
        const stats = {};
        SLOT_STATS[slot].forEach((k) => {
          const r = (it.dynamicStats || {})[k];
          stats[k] = Array.isArray(r) ? (Number(r[0]) + Number(r[1])) / 2 : 0;
        });
        return { code, rarity: it.rarity || "", stats };
      })
      .sort((a, b) => (b.stats[SLOT_STATS[slot][0]] || 0) - (a.stats[SLOT_STATS[slot][0]] || 0));
  });
  return out;
}
function wornSet() {
  const g = state.gear || {};
  const out = {};
  GEAR_SLOTS.forEach(([slot]) => {
    const it = g[slot];
    if (it && it.code) out[slot] = { code: it.code, stats: { ...(it.skills || {}) } };
  });
  return out;
}
/* the outside contribution (everything that is not the skill table) for a set:
   his worn piece comes out, the candidate goes in, stat by stat */
function outForSet(baseOut, set, worn) {
  const out = { ...baseOut };
  GEAR_SLOTS.forEach(([slot]) => {
    const w = (worn[slot] && worn[slot].stats) || {};
    const n = (set[slot] && set[slot].stats) || {};
    const keys = new Set(Object.keys(w).concat(Object.keys(n)));
    keys.forEach((k) => { if (k in out) out[k] = Number(out[k] || 0) - Number(w[k] || 0) + Number(n[k] || 0); });
  });
  return out;
}
function gearSetFromIndex(lists, worn, n) {
  const set = {};
  let rem = n;
  for (let i = 0; i < lists.length; i++) {
    const list = lists[i];
    const pick = list[rem % list.length];
    rem = Math.floor(rem / list.length);
    const slot = GEAR_SLOTS[i][0];
    const w = worn[slot];
    set[slot] = { code: pick.code, rarity: pick.rarity, stats: w && w.code === pick.code ? { ...w.stats } : { ...pick.stats } };
  }
  return set;
}
function gearSearch(cfg, u, plan) {
  const baseOut = planOut(cfg, u);
  const worn = wornSet();
  const cand = gearCandidates(cfg);
  /* Pruning, not a shortcut: every gear stat only ever adds, so the best piece in
     a slot is the one with the highest stat, and a piece below the top two cannot
     beat it. Keeping the top two per slot (and whatever he already wears, so "no
     change" is always in the space) takes 46,656 sets down to a few hundred and
     leaves the answer identical. */
  const lists = GEAR_SLOTS.map(([slot]) => {
    const all = cand[slot] || [];
    const keep = all.slice(0, 2);
    const mine = worn[slot] && worn[slot].code;
    if (mine && !keep.some((k) => k.code === mine)) {
      const w = all.find((k) => k.code === mine);
      if (w) keep.push(w);
    }
    return keep;
  });
  if (lists.some((l) => !l.length)) return null;
  const ctx0 = planCtx(cfg, u);
  ctx0.cfg = cfg;
  const lvDmg = (plan.dmgPlan || plan.now).lv;
  const lvLoot = (plan.lootPlan || plan.now).lv;
  const total = lists.reduce((t, l) => t * l.length, 1);
  let bestDmg = null, bestLoot = null;
  for (let n = 0; n < total; n++) {
    const set = gearSetFromIndex(lists, worn, n);
    const ctx = { ...ctx0, out: outForSet(baseOut, set, worn) };
    const sd = planScore(ctx, lvDmg).dmg;
    if (!bestDmg || sd > bestDmg.score) bestDmg = { score: sd, set };
    const sc = planScore(ctx, lvLoot).cases;
    if (!bestLoot || sc > bestLoot.score) bestLoot = { score: sc, set };
  }
  return { baseOut, worn, cand, dmgSet: bestDmg.set, lootSet: bestLoot.set, combos: total };
}
/* the shopping list: one slot at a time, best piece in that slot, plan re-run so
   both numbers are the plan's own best for that set */
function gearSwaps(cfg, u, base, baseOut) {
  const rows = [];
  GEAR_SLOTS.forEach(([slot, label]) => {
    const worn = base.worn[slot];
    const list = base.cand[slot] || [];
    if (!list.length) return;
    const top = list[0];
    if (worn && worn.code === top.code) return;
    const set = { ...base.worn };
    set[slot] = { code: top.code, rarity: top.rarity, stats: { ...top.stats } };
    const p = planAlloc(cfg, u, outForSet(baseOut, set, base.worn));
    if (!p || !p.dmgPlan || !p.lootPlan) return;
    rows.push({
      slot, label, from: worn ? worn.code : "", to: top.code, rarity: top.rarity,
      dDmg: p.dmgPlan.dmg - base.plan.dmgPlan.dmg,
      dCases: p.lootPlan.cases - base.plan.lootPlan.cases,
      dmg: p.dmgPlan.dmg, cases: p.lootPlan.cases,
    });
  });
  return rows;
}
function gearNames(set) {
  return GEAR_SLOTS.filter(([slot]) => set[slot]).map(([slot, label]) => `${label}: ${itemName(set[slot].code)}`);
}

/* ---------- حاسبة المقارنة: gear set مقابل اللي متلبّس ----------------------
   Nothing new is modelled here. outsideContribution() already reads what the API
   publishes about the worn set, evaluate() is the same hit model the rest of the
   tool shows, and a swap moves one stat at a time:
     weapon -> attack + criticalChance (skills.attack.weapon / skills.criticalChance.weapon)
     gloves -> precision (skills.precision.equipment)
     helmet -> criticalDamages (skills.criticalDamages.equipment)
   A piece he does not wear has no published roll, so its delta is the item's own
   range from gameConfig.items[code].dynamicStats and the number carries the
   تقدير badge. Armour and dodge stay out of the hit formula, so they are shown as
   a raw stat delta and named as defence. */
const CMP_OFF = [["weapon", "السلاح"], ["gloves", "الجوانتي"], ["helmet", "الخوذة"]];
const CMP_DEF = [["chest", "الصدر"], ["pants", "البنطالون"], ["boots", "الجزمة"]];
const CMP_ALL = CMP_OFF.concat(CMP_DEF);

function cmpCodes(slot) {
  const items = (state.config && state.config.items) || {};
  const kind = slot === "weapon" ? "weapon" : "equipment";
  return Object.entries(items).filter(([, v]) => v && v.type === kind && v.usage === slot).map(([c]) => c);
}
function cmpRange(code, mode) {
  const it = (state.config && state.config.items && state.config.items[code]) || {};
  const ds = it.dynamicStats || {};
  const out = {};
  for (const [k, v] of Object.entries(ds)) {
    if (!Array.isArray(v) || v.length !== 2) continue;
    out[k] = Number(mode === "hi" ? v[1] : v[0]);
  }
  return out;
}
function cmpOutAfter(outNow, sel, mode) {
  const out = { ...outNow };
  const worn = state.gear || {};
  for (const [slot] of CMP_ALL) {
    const code = sel[slot];
    if (!code) continue;
    const w = worn[slot];
    const wStats = (w && w.skills) || {};
    const nStats = w && w.code === code ? wStats : cmpRange(code, mode);
    const keys = new Set(Object.keys(wStats).concat(Object.keys(nStats)));
    for (const k of keys) {
      if (!(k in out)) continue;               /* only the four hit-model stats live in out */
      out[k] = Number(out[k] || 0) - Number(wStats[k] || 0) + Number(nStats[k] || 0);
    }
  }
  return out;
}
function cmpDefRows(sel) {
  const worn = state.gear || {};
  const rows = [];
  for (const [slot, label] of CMP_DEF) {
    const code = sel[slot];
    if (!code) continue;
    const w = worn[slot];
    if (w && w.code === code) continue;
    const wStats = (w && w.skills) || {};
    const lo = cmpRange(code, "lo"), hi = cmpRange(code, "hi");
    for (const k of new Set(Object.keys(wStats).concat(Object.keys(lo)))) {
      rows.push(`${label}: ${esc(k)} ${num(Number(wStats[k] || 0))} → ${num(lo[k] || 0)}–${num(hi[k] || 0)}`);
    }
  }
  return rows;
}
function fillCompare() {
  const box = $("cmpPicks");
  if (!box) return;
  if (!state.player) { box.innerHTML = ""; return; }
  const worn = state.gear || {};
  box.innerHTML = CMP_ALL.map(([slot, label]) => {
    const cur = worn[slot] && worn[slot].code;
    const opts = [`<option value="">${cur ? "زي ما هو" : "فاضي"}</option>`]
      .concat(cmpCodes(slot).map((c) => {
        const r = rarityOf(c);
        const ar = r ? (RARITY[r] || {}).ar || r : "";
        return `<option value="${esc(c)}">${esc(itemName(c))} · ${esc(ar)}</option>`;
      }));
    return `<div style="flex:1 1 150px"><label for="cmp_${slot}">${label}</label><select id="cmp_${slot}" data-cmp="${slot}">${opts.join("")}</select></div>`;
  }).join("");
  box.querySelectorAll("select").forEach((el) => el.addEventListener("change", () => runCompare()));
  const wornLine = $("cmpWorn");
  if (wornLine) {
    const parts = CMP_ALL.map(([slot, label]) => {
      const w = worn[slot];
      const code = w && w.code ? w.code : null;
      const stats = w && w.skills ? Object.entries(w.skills).map(([k, v]) => `${SKILL_LABELS[k] || k} ${num(v)}`).join(" · ") : "";
      return `${label}: ${code ? esc(itemName(code)) + (stats ? " (" + esc(stats) + ")" : "") : "فاضي"}`;
    });
    wornLine.innerHTML = `متلبّس دلوقتي — ${parts.join(" · ")}`;
  }
}
function cmpSel() {
  const sel = {};
  for (const [slot] of CMP_ALL) { const el = $("cmp_" + slot); sel[slot] = el ? el.value : ""; }
  return sel;
}

let cmpSeq = 0;
async function runCompare() {
  const body = $("cmpBody");
  const hint = $("cmpHint");
  if (!body) return;
  /* every run takes a number: a slower earlier run must never paint over a
     newer choice, which is exactly what two quick changes would cause */
  const seq = ++cmpSeq;
  const u = state.player;
  const cfg = state.config || (await loadConfig());
  if (seq !== cmpSeq) return;
  if (!u) { body.innerHTML = '<div class="hint">حمّل لاعب من تاب لاعبك الأول.</div>'; return; }
  if (!cfg) { body.innerHTML = '<div class="hint">مقدرتش أقرا إعدادات السيرفر.</div>'; return; }
  if (!$("cmp_weapon")) fillCompare();
  const sel = cmpSel();
  const worn = state.gear || {};
  const changed = CMP_ALL.filter(([slot]) => sel[slot] && !(worn[slot] && worn[slot].code === sel[slot]));
  const lv = { attack: curLevel(u, "attack"), precision: curLevel(u, "precision"), criticalChance: curLevel(u, "criticalChance"), criticalDamages: curLevel(u, "criticalDamages") };
  const outNow = outsideContribution(cfg, u);
  const now = evaluate(cfg, u, outNow, lv);
  const lo = evaluate(cfg, u, cmpOutAfter(outNow, sel, "lo"), lv);
  const hi = evaluate(cfg, u, cmpOutAfter(outNow, sel, "hi"), lv);
  const exact = Math.abs(lo.perHit - hi.perHit) < 1e-9;
  const dmgLo = lo.perHit - now.perHit, dmgHi = hi.perHit - now.perHit;
  const dmgTxt = exact
    ? (dmgLo >= 0 ? "+" : "−") + num(Math.abs(dmgLo), 0)
    : `${dmgLo >= 0 ? "+" : "−"}${num(Math.abs(dmgLo), 0)}–${num(Math.abs(dmgHi), 0)}`;
  const pctLo = now.perHit > 0 ? (dmgLo / now.perHit) * 100 : 0;
  const pctHi = now.perHit > 0 ? (dmgHi / now.perHit) * 100 : 0;
  const pctTxt = exact ? `${pctLo >= 0 ? "+" : "−"}${num(Math.abs(pctLo), 1)}%` : `${pctLo >= 0 ? "+" : "−"}${num(Math.abs(pctLo), 1)}%–${num(Math.abs(pctHi), 1)}%`;
  const pillTxt = Number(sim.pill) === 0 ? "بدون حبة" : Number(sim.pill) > 0 ? `حبة <bdi dir="ltr">+${num(sim.pill)}%</bdi>` : `ديبف <bdi dir="ltr">${num(sim.pill)}%</bdi>`;
  const pair = (a, b) => (Math.abs(a - b) < 1e-9 ? num(a, 0) : `<bdi dir="ltr">${num(a, 0)}–${num(b, 0)}</bdi>`);
  const row = (k, a, b, sub) => `<div class="r"><span>${k}${sub ? `<i>${sub}</i>` : ""}</span><b><bdi dir="ltr">${a}${b !== a ? " → " + b : ""}</bdi></b></div>`;

  /* the market price of what he would add, and only that: worn pieces cost nothing */
  const orders = await Promise.all(changed.map(([slot]) => tryTrpc("tradingOrder.getTopOrders", { itemCode: sel[slot] })));
  if (seq !== cmpSeq) return;
  const prices = changed.map(([slot], i) => {
    const code = sel[slot];
    const sells = ((orders[i] && orders[i].sellOrders) || []).slice().sort((x, y) => Number(x.price) - Number(y.price));
    const best = sells[0];
    return { slot, code, price: best ? Number(best.price) : null, qty: best ? Number(best.quantity || 0) : 0 };
  });
  const known = prices.filter((p) => p.price != null);
  const cost = known.reduce((t, p) => t + p.price, 0);
  const missing = prices.filter((p) => p.price == null);
  const defRows = cmpDefRows(sel);
  const slotLabel = (sl) => (CMP_ALL.find(([k]) => k === sl) || [])[1] || sl;

  body.innerHTML = `
    <div class="hero" style="padding:0">
      <div>
        <div class="cap">ضرر الضربة ${changed.length ? "بعد التغيير" : "زي ما هو"} ${changed.length && !exact ? estTag("رول القطعة الجديدة مش منشور — النطاق من gameConfig") : ""}</div>
        <div class="big">${changed.length ? (exact ? big(lo.perHit) : `<bdi dir="ltr">${big(lo.perHit)}–${big(hi.perHit)}</bdi>`) : big(now.perHit)}<small>ضرر الضربة · تقدير</small></div>
        <div class="hint" style="margin-top:8px">دلوقتي ${big(now.perHit)}${changed.length ? ` · الفرق <bdi dir="ltr">${dmgTxt}</bdi> (<bdi dir="ltr">${pctTxt}</bdi>)` : " · مفيش تغيير مختار"}</div>
      </div>
    </div>
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">المهارات</span><span class="hint">بنفس حساب المحاكاة</span></div>
    ${row("الهجوم الكلي", num(now.attackTotal, 0), pair(lo.attackTotal, hi.attackTotal), "بعد الرتبة والذخيرة والحبة")}
    ${row("الدقة", num(now.precision, 0), pair(lo.precision, hi.precision), lo.precision >= 100 && now.precision >= 100 ? "عند السقف ١٠٠ — جلوف أقوى مش هتزودها" : "")}
    ${row("فرصة الكريت", num(now.crit, 0), pair(lo.crit, hi.crit), "")}
    ${row("ضرر الكريت", num(now.critD, 0), pair(lo.critD, hi.critD), "")}
    ${defRows.length ? `<div class="note" style="margin-top:10px">قطع دفاعية: ${defRows.join(" · ")} — دي armor/dodge، بتقلل الصحة المطلوبة لكل ضربة ومش داخلة في معادلة الضربة.</div>` : ""}
    <div class="card-title" style="margin-top:16px"><span class="t" style="font-size:12px">التكلفة من السوق</span><span class="hint">القطع اللي هتتضاف بس</span></div>
    ${changed.length ? prices.map((p) => `<div class="r"><span>${esc(itemName(p.code))}${rarBadge(p.code)}<i>${esc(slotLabel(p.slot))}</i></span><b>${p.price == null ? "مفيش أوامر بيع" : big(p.price)}<i>${p.price == null ? "السعر مش منشور" : "أرخص عرض · " + num(p.qty) + " متاح"}</i></b></div>`).join("") : '<div class="hint">مفيش قطعة مختارة — اختار قطعة في أي خانة فوق.</div>'}
    ${known.length ? `<div class="r"><span>إجمالي اللي هتدفعه<i>أرخص عرض لكل قطعة</i></span><b>${big(cost)}<i>${missing.length ? `ناقص ${num(missing.length)} بدون سعر` : "كل القطع مسعّرة"}</i></b></div>` : ""}
    ${known.length && !missing.length && dmgLo > 0 ? `<div class="r"><span>ضرر إضافي لكل ١٠٠٠ فلوس<i>${exact ? "من فرق الضربة" : "من منتصف النطاق"}</i></span><b>${num((((dmgLo + dmgHi) / 2) / cost) * 1000, 1)}</b></div>` : ""}
    <div class="note" style="margin-top:12px">الضرر بنفس معادلة buildopt زي باقي الأداة، بإعدادات المحاكاة الحالية: ${esc(pillTxt)} · بونص معركة ${num(sim.battle || 0)}%. جير اللاعب المتلبّس مقروء من الـ API، والقطعة اللي مش متلبّسة رولها مش منشور فبناخد نطاقها من <bdi dir="ltr">gameConfig.items[code].dynamicStats</bdi>. وسوق الـ API مفيهوش جير أصلًا: <bdi dir="ltr">itemTrading.getPrices</bdi> بيرجع ٢٤ منتج ومفيش فيهم أي قطعة، و<bdi dir="ltr">tradingOrder.getTopOrders</bdi> بيرجع صفر أوامر لكل كود جير، و<bdi dir="ltr">itemTrading.getItemTrading</bdi> بيرجع NOT_FOUND للجير — فلو مفيش أوامر بيع بنقولها صريحة ومش بنخترع سعر.</div>`;
  if (hint) hint.textContent = changed.length ? `${num(changed.length)} تغيير` : "زي ما هو";
}

/* ---------- sim render --------------------------------------------------- */
function fillFoodSelect(cfg) {
  const sel = $("cFood");
  if (!sel) return;
  const list = foods(cfg);
  if (!list.some((f) => f.code === sim.food)) sim.food = list[0] ? list[0].code : "steak";
  sel.innerHTML = list.map((f) => `<option value="${esc(f.code)}" ${f.code === sim.food ? "selected" : ""}>${esc(itemName(f.code))} · ${num(f.pct)}% صحة</option>`).join("");
}

async function runSim() {
  const body = $("planBody");
  const hint = $("planHint");
  const sbody = $("simBody");
  const shint = $("simHint");
  const u = state.player;
  if (!body) return;
  syncSimControls();
  if (!u) { if (!renderLastRun()) body.innerHTML = '<div class="hint">حمّل لاعب من تاب لاعبك الأول.</div>'; return; }
  body.innerHTML = '<div class="hint"><span class="loader"></span> بحسب الخطة…</div>';
  if (sbody) sbody.innerHTML = '<div class="hint"><span class="loader"></span> بسحب الأسعار…</div>';
  try {
    const cfg = await loadConfig();
    if (!cfg) throw new Error("مقدرتش أقرا إعدادات السيرفر.");
    fillFoodSelect(cfg);
    const out = outsideContribution(cfg, u);
    const b = budget(cfg, u);
    const prices = await foodPrices(cfg);
    const foodList = foods(cfg);
    const plan = planAlloc(cfg, u);
    sim.alloc = plan;
    const now = plan.now;
    const dmgPlan = plan.dmgPlan;
    const lootPlan = plan.lootPlan;
    if (!dmgPlan || !lootPlan) throw new Error("مفيش توزيع ينفع بالنقط المتاحة.");

    /* food race */
    const race = foodList.map((f) => {
      const s = session(cfg, u, f.pct);
      const dmg = s.hits * now.perHit;
      const price = Number(prices[f.code] || 0);
      const cost = price > 0 ? price * Math.max(0, s.hgN) : 0;
      return { ...f, hits: s.hits, dmg, price, cost, perCost: cost > 0 ? dmg / cost : 0 };
    });
    const priced = race.filter((r) => r.cost > 0);
    const pick = priced.length ? priced.reduce((a, x) => (x.perCost > a.perCost ? x : a)) : race.reduce((a, x) => (x.dmg > a.dmg ? x : a));
    const sess = session(cfg, u, (foodList.find((f) => f.code === sim.food) || foodList[0] || { pct: 15 }).pct);
    const windowDmg = sess.hits * now.perHit;
    const ammo = ammoList(cfg);
    const wornAmmo = (state.gear && state.gear.ammo) || null;
    const ammoPct = Number((u.skills.attack && u.skills.attack.ammoPercent) || 0);
    /* these two values are long enough that side-by-side at 360 squeezes the
       label to one letter per line, so they stack instead */
    const row = (k, v) => `<div class="r stack"><span>${k}</span><b>${v}</b></div>`;

    const planRows = (p2) => PLAN_ALL.filter((n) => now.lv[n] > 0 || p2.lv[n] > 0).map((n) => ({ n, now: now.lv[n], plan: p2.lv[n], pts: Number(lvl(cfg, n, p2.lv[n]).totalCost || 0) }));
    /* one card per plan, same table, so the only thing that changes between
       them is where the points went */
    const planCard = (title, tag, p, accent) => {
      const rows = PLAN_ALL.filter((n) => now.lv[n] > 0 || p.lv[n] > 0);
      const lvNow = rows.reduce((t, n) => t + now.lv[n], 0);
      const lvPlan = rows.reduce((t, n) => t + p.lv[n], 0);
      const ptsNow = rows.reduce((t, n) => t + Number(lvl(cfg, n, now.lv[n]).totalCost || 0), 0);
      return `<div style="border:1px solid ${accent}55;border-radius:12px;padding:10px;margin-top:12px;background:${accent}0d">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:13px">${title}</b><span class="hint" style="margin:0">${tag}</span></div>
        <div class="rows" style="margin-top:8px">
          <div class="r"><span>ضرر الجلسة<i>${num(p.hits)} ضربة × ${num(p.perHit, 0)} ضرر ضربة</i></span><b><bdi dir="ltr">${big(p.dmg)}</bdi><i>دلوقتي ${big(now.dmg)}</i></b></div>
          <div class="r"><span>صناديق متوقعة<i>${num(p.lootPct)}% فرصة غنائم × ${num(p.hits)} ضربة</i></span><b><bdi dir="ltr">${num(p.cases, 1)}</bdi><i>دلوقتي ${num(now.cases, 1)}</i></b></div>
        </div>
        <div class="skillgrid" style="margin-top:10px">
          <div class="hd">المهارة</div><div class="hd" style="text-align:center">دلوقتي</div><div class="hd" style="text-align:center">الخطة</div><div class="hd" style="text-align:center">نقط الخطة</div>
          ${rows.map((n) => `<div class="nm">${PLAN_AR[n]}</div><div class="vl">${num(now.lv[n])}</div><div class="vl" style="color:${p.lv[n] > now.lv[n] ? "var(--ok)" : p.lv[n] < now.lv[n] ? "var(--bad)" : "var(--ink)"}">${num(p.lv[n])}</div><div class="pt">${num(lvl(cfg, n, p.lv[n]).totalCost)}</div>`).join("")}
          <div class="tot nm">مجموع المستويات</div><div class="tot vl">${num(lvNow)}</div><div class="tot vl">${num(lvPlan)}</div><div class="tot pt"></div>
          <div class="tot nm">النقط</div><div class="tot vl">${num(ptsNow)}</div><div class="tot vl">${num(p.pts)}</div><div class="tot pt">${num(p.pts)}</div>
        </div>
      </div>`;
    };

    body.innerHTML = `
      <div class="hero">
        <div>
          <div class="cap">أقوى ضرر في الجلسة · ${esc(sim.pill > 0 ? "باف 8 ساعات" : sim.pill < 0 ? "ديبف 14 ساعة" : "بدون حبة 14 ساعة")}</div>
          <div class="big">${big(dmgPlan.dmg)}<small>ضرر</small></div>
          <div class="hint" style="margin-top:6px">${num(dmgPlan.hits)} ضربة × ${big(dmgPlan.perHit)} ضرر ضربة (تقدير) · دلوقتي ${big(now.dmg)} بنفس الجلسة</div>
        </div>
        <div class="kpis">
          <div class="kpi"><small>نقط القتال</small><b>${num(now.pts)} / ${num(plan.budget.budget)}</b><div class="sub">${plan.budget.eco > 0 ? num(plan.budget.eco) + " نقطة في الشركات/الإنتاج برّه الخطة" : "كل نقطك في القتال"}</div></div>
          <div class="kpi"><small>تكلفة الأكل</small><b>${(() => { const r = race.find((x) => x.code === sim.food); if (!r) return "—"; if (r.cost > 0) return num(r.cost, 2); return r.price > 0 ? "مفيش جوع" : "مفيش سعر"; })()}</b><div class="sub">${(() => { const r = race.find((x) => x.code === sim.food); const pct = num((foodList.find((f) => f.code === sim.food) || {}).pct || 0); if (!r || r.cost > 0) return `${esc(itemName(sim.food))} · ${pct}% صحة`; return r.price > 0 ? `سعر السوق <bdi dir="ltr">${num(r.price, 4)}</bdi> · مفيش جوع يتعوّض في الجلسة` : `${esc(itemName(sim.food))} · ${pct}% صحة · السوق مش راجع سعر`; })()}</div></div>
          <div class="kpi"><small>ضربات الجلسة</small><b>${num(sess.hits)}</b><div class="sub">${num(sess.hpPerHit, 2)} صحة لكل ضربة</div></div>
        </div>
      </div>
      <div class="rows" style="margin-top:12px">
        ${row("الذخيرة", ammoPct > 0 ? `${esc(wornAmmo ? itemName(wornAmmo) : "متلبّسة")} · <bdi dir="ltr">+${num(ammoPct)}%</bdi> هجوم (داخل قيم الـ API)${ammo.length ? ` · أعلى ${esc(itemName(ammo[0].code))} +${num(ammo[0].pct)}%` : ""}` : `مفيش ذخيرة متلبّسة (0% من الـ API)${ammo.length ? ` · أعلى ${esc(itemName(ammo[0].code))} +${num(ammo[0].pct)}%` : ""}`)}
      </div>
      <div class="hint" style="margin:14px 0 0">خطتين على نفس نقطك: واحدة لأعلى ضرر، وواحدة لأكبر عدد صناديق. الجدول تحت كل خطة بيقول كل مهارة رايحة فين.</div>
      ${planCard("أقوى ضرر", "القتال كله للضرر", dmgPlan, "#8b5cf6")}
      ${planCard("أكبر عدد صناديق", "الضربات والغنائم الأول", lootPlan, "#22d3ee")}
      <div class="hint" style="margin:8px 0 4px">المجموع الأول لمستويات المهارات، والتاني للنقط اللي بياخدها جدول السيرفر — عشان كده مجموع المستويات مش زي مجموع النقط.</div>
      <div class="hint" style="margin:12px 0 4px">الأكل: ضرر الجلسة وتكلفته، والأحسن على الضرر لكل فلوس</div>
      ${race.map((r) => `<div class="r"><span>${pick.code === r.code ? "★ " : ""}${esc(itemName(r.code))} · ${num(r.pct)}% صحة</span><b>${big(r.dmg)} ضرر · ${r.cost > 0 ? num(r.cost, 2) + " تكلفة" : r.price > 0 ? "سعر <bdi dir=\"ltr\">" + num(r.price, 4) + "</bdi> · مفيش جوع" : "مفيش سعر"}${r.perCost > 0 ? " · " + big(r.perCost) + " لكل فلوس" : ""}</b></div>`).join("")}
      <div class="note" style="margin-top:10px"><b>إزاي التوزيع بيتحسب:</b> زي رعد بالحرف — بحث على كل تقسيمة لنقطك الحقيقية (${num(plan.budget.total)} نقطة، منها ${num(plan.budget.eco)} في الشركات/الإنتاج مش بتتلمس) على ٨ مهارات قتال، وكل تقسيمة بتتقيّم بضرر الجلسة = الضربات × ضرر الضربة، مش بضرر الضربة لوحده. الصحة والجوع والدرع والمراوغة بيشتروا ضربات، فخطة بتسيبهم صفر مش خطة. القيم والتكلفة وفتح المهارات من جدول السيرفر نفسه، والسقوف من buildopt (هجوم/دقة/كريت ٨، درع وصحة ٦، مراوغة ٧، غنائم ٦)، والدقة فوق ١٠٠ بتتحول ٤ هجوم لكل نقطة والكريت فوق ١٠٠ بيتحول ٤ ضرر كريت — زي رعد. <b>والصناديق:</b> الضربة هي اللي بتلف على نسبة فرصة الغنائم — متقاس على السيرفر: ٩٦ صندوق على ٧٧٩ ضربة عند ٣١ لاعب في ٣ معارك، وطابق الضربات × النسبة لحد صندوق واحد، ونموذج الضرر بعد عنها تلات أضعاف. عشان كده خطة الصناديق بتشتري ضربات وفرصة غنائم، والضرر بعد كده. الجلسة = شريط صحة وجوع كامل + تجدد ${num(sess.hours)} ساعة، والأكل ${num((foodList.find((f) => f.code === sim.food) || {}).pct || 0)}% صحة للبار، و${num(sess.healthCost)} صحة لكل ضربة من إعدادات المعركة. الرقم ده نموذج مش قياس: اللعبة مش بتنشر ضرر الضربة الواحدة ولا دفاع الخصم.</div>`;
    /* keep the run so the next visit opens on it instead of an empty card */
    try {
      localStorage.setItem(SIM_LAST_KEY, JSON.stringify({
        at: Date.now(), id: String(u._id || ""), name: u.username || "",
        food: sim.food, pill: sim.pill, battle: sim.battle,
        budget: { total: plan.budget.total, eco: plan.budget.eco, budget: plan.budget.budget, level: plan.budget.level },
        now: { dmg: now.dmg, hits: now.hits, perHit: now.perHit, cases: now.cases, lootPct: now.lootPct, pts: now.pts },
        dmg: { dmg: dmgPlan.dmg, hits: dmgPlan.hits, perHit: dmgPlan.perHit, cases: dmgPlan.cases, lootPct: dmgPlan.lootPct, pts: dmgPlan.pts, rows: planRows(dmgPlan) },
        loot: { dmg: lootPlan.dmg, hits: lootPlan.hits, perHit: lootPlan.perHit, cases: lootPlan.cases, lootPct: lootPlan.lootPct, pts: lootPlan.pts, rows: planRows(lootPlan) },
      }));
    } catch (_) {}
    saveSimSettings();
    if (hint) hint.textContent = "قراءة " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    /* the gear search is his to ask for: it is the only heavy thing on the page
       and a phone should not pay for it on every load */
    const gbody = $("gearBody");
    if (gbody) {
      gbody.innerHTML = `<div class="hint">بجرب كل قطعة جير تقدر تلبسها وأقولك أحسن طقم للضرر وأحسن طقم للصناديق، والفرق عن اللي لابسه.</div>
        <button class="btn" id="btnGear" type="button" style="margin-top:8px">جرّب قطع الجير</button>`;
      const btn = $("btnGear");
      if (btn) btn.addEventListener("click", () => runGear(cfg, u, plan));
    }
    if (sbody) {
      sbody.innerHTML = `<div class="rows">
        ${row("سعر الأكل المستخدم", prices[sim.food] ? num(prices[sim.food], 4) + " (السوق)" : "مفيش سعر راجع")}
        ${row("صحة لكل ضربة", num(sess.hpPerHit, 2) + " · درع " + num(sess.armor) + " · مراوغة " + num(sess.dodge))}
        ${row("بار الصحة في النافذة", num(sess.hpBar, 1) + " · جوع " + num(sess.hgN) + " بار")}
        ${row("مجموع الصحة المتاح", num(sess.pool, 1))}
      </div>
      <div class="hint" style="margin-top:8px">كل الأرقام من الـ API: المهارات من ملف اللاعب، وسعر الصحة لكل ضربة من إعدادات المعركة، وسعر الأكل من السوق.</div>`;
    }
    if (shint) shint.textContent = "جاهز";
  } catch (e) {
    const msg = humanErr(e);
    if (!renderLastRun()) body.innerHTML = `<div class="hint">${esc(msg)}</div>`;
    else if (hint) hint.textContent = "القراءة فشلت — دي آخر محاكاة محفوظة";
  }
}

/* the button's job: show a loader, let the page paint, then search and draw */
function runGear(cfg, u, plan) {
  const gbody = $("gearBody");
  if (!gbody) return;
  gbody.innerHTML = '<div class="hint"><span class="loader"></span> بجرب قطع الجير…</div>';
  setTimeout(() => {
    const t0 = (window.performance || Date).now();
    try {
      renderGear(cfg, u, plan, gbody);
      const ms = Math.round((window.performance || Date).now() - t0);
      const hint = $("gearHint");
      if (hint) hint.textContent = "الاختبار خد " + num(ms) + " مللي";
    } catch (e) {
      gbody.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
    }
  }, 50);
}

/* the gear card: the best set for each plan, the difference against what he wears,
   and the pieces worth changing. Nothing here is priced: the Dev server publishes
   no gear price, so the card says that instead of guessing one. */
function renderGear(cfg, u, plan, box) {
  const base = gearSearch(cfg, u, plan);
  if (!base) { box.innerHTML = '<div class="hint">إعدادات السيرفر مش راجعة قطع الجير، فمش قادر أجربها.</div>'; return; }
  base.plan = plan;
  const dmgSet = base.dmgSet, lootSet = base.lootSet;
  const pDmg = planAlloc(cfg, u, outForSet(base.baseOut, dmgSet, base.worn));
  const pLoot = planAlloc(cfg, u, outForSet(base.baseOut, lootSet, base.worn));
  if (!pDmg || !pLoot || !pDmg.dmgPlan || !pLoot.lootPlan) { box.innerHTML = '<div class="hint">مفيش طقم ينفع بالنقط المتاحة.</div>'; return; }
  const swaps = gearSwaps(cfg, u, base, base.baseOut);
  const sameSet = GEAR_SLOTS.every(([slot]) => (dmgSet[slot] || {}).code === (lootSet[slot] || {}).code);
  const dPct = plan.dmgPlan.dmg > 0 ? (pDmg.dmgPlan.dmg / plan.dmgPlan.dmg - 1) * 100 : 0;
  const cPct = plan.lootPlan.cases > 0 ? (pLoot.lootPlan.cases / plan.lootPlan.cases - 1) * 100 : 0;
  const setLine = (set) => GEAR_SLOTS.map(([slot, label]) => {
    const it = set[slot];
    if (!it) return "";
    const worn = base.worn[slot];
    const same = worn && worn.code === it.code;
    return `<div class="r"><span>${label}${same ? "<i>زي ما هو</i>" : ""}</span><b>${itemIcon(it.code, "")} ${esc(itemName(it.code))} ${rarBadge(it.code)}</b></div>`;
  }).join("");
  const swapRow = (r) => {
    const bits = [];
    if (Math.abs(r.dDmg) > 0.5) bits.push(`${r.dDmg > 0 ? "+" : "−"}${big(Math.abs(r.dDmg))} ضرر`);
    if (Math.abs(r.dCases) > 0.05) bits.push(`${r.dCases > 0 ? "+" : "−"}${num(Math.abs(r.dCases), 1)} صندوق`);
    return `<div class="r"><span>${r.label}<i>${r.from ? esc(itemName(r.from)) : "فاضي"} ← ${esc(itemName(r.to))}</i></span><b>${bits.length ? bits.join(" · ") : "مفيش فرق"}</b></div>`;
  };
  box.innerHTML = `
    <div class="hero" style="padding:0">
      <div>
        <div class="cap">أحسن طقم للضرر</div>
        <div class="big">${big(pDmg.dmgPlan.dmg)}<small>ضرر في الجلسة</small></div>
        <div class="hint" style="margin-top:6px">دلوقتي ${big(plan.dmgPlan.dmg)} · الفرق <bdi dir="ltr">${dPct >= 0 ? "+" : "−"}${num(Math.abs(dPct), 1)}%</bdi> · ${num(pDmg.dmgPlan.hits)} ضربة × ${num(pDmg.dmgPlan.perHit, 0)}</div>
      </div>
    </div>
    <div class="rows" style="margin-top:10px">${setLine(dmgSet)}</div>
    <div class="card-title" style="margin-top:14px"><span class="t" style="font-size:12px">أحسن طقم للصناديق</span><span class="hint">الضربات × فرصة الغنائم</span></div>
    <div class="rows">
      <div class="r"><span>صناديق في الجلسة</span><b><bdi dir="ltr">${num(pLoot.lootPlan.cases, 1)}</bdi><i>دلوقتي ${num(plan.lootPlan.cases, 1)} · <bdi dir="ltr">${cPct >= 0 ? "+" : "−"}${num(Math.abs(cPct), 1)}%</bdi></i></b></div>
      ${sameSet ? '<div class="r"><span>الطقم<i>نفس الطقم للضرر وللصناديق</i></span><b>زي اللي فوق</b></div>' : `<div class="rows" style="margin-top:4px">${setLine(lootSet)}</div>`}
    </div>
    <div class="card-title" style="margin-top:14px"><span class="t" style="font-size:12px">القطع اللي تستاهل تغيير</span><span class="hint">كل سطر لوحده من اللي لابسه</span></div>
    ${swaps.length ? swaps.map(swapRow).join("") : '<div class="hint">مفيش قطعة تستاهل التغيير — اللي لابسه هو الأحسن في كل خانة.</div>'}
    <div class="note" style="margin-top:10px">القطع اللي مش لابسها مش منشور رولها، فبحسبها بمنتصف مداها من <bdi dir="ltr">gameConfig.items[code].dynamicStats</bdi>، والقطعة اللي لابسها بترولها الحقيقي. السيرفر مفتوح لكل الطوابق: إعدادات اللعبة مفيها شرط ليفل على أي قطعة، فكل الست طوابق في كل خانة قابلة للبس. <b>ومفيش سعر:</b> سوق سيرفر المطورين من يومين وفيهش أي صفقة جير — <bdi dir="ltr">gameStat.getEquipmentAvgByCode</bdi> بيرجع 0 ودفتر الأوامر فاضي — فمش بقولك الطقم بكام، بقولك بس إيه اللي يستاهل تغييره وإيه اللي هيكسبه. الأرقام من ${num(base.combos)} توليفة: بنختبر أفضل قطعتين في كل خانة والقطعة اللي لابسها، لأن كل إحصائية في الجير بتزيد الضرر أو الضربات بس — فمستحيل قطعة تحت التانية تكسب، والبحث الكامل (٤٦٬٦٥٦) بيدي نفس الإجابة وبيعلّق الموبايل.</div>`;
}

/* the last run, drawn from what was saved: same cards, stamped with its time and
   player, and never dressed up as a live read */
function renderLastRun() {
  const body = $("planBody");
  let s2 = null;
  try { s2 = JSON.parse(localStorage.getItem(SIM_LAST_KEY) || "null"); } catch (_) {}
  if (!body || !s2 || !s2.dmg || !s2.loot || !s2.now) return false;
  if (state.player && s2.id && String(state.player._id || "") !== String(s2.id)) return false;
  const when = new Date(s2.at).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  const table = (p2) => `<div class="skillgrid" style="margin-top:10px">
      <div class="hd">المهارة</div><div class="hd" style="text-align:center">دلوقتي</div><div class="hd" style="text-align:center">الخطة</div><div class="hd" style="text-align:center">نقط الخطة</div>
      ${(p2.rows || []).map((r) => `<div class="nm">${PLAN_AR[r.n] || r.n}</div><div class="vl">${num(r.now)}</div><div class="vl" style="color:${r.plan > r.now ? "var(--ok)" : r.plan < r.now ? "var(--bad)" : "var(--ink)"}">${num(r.plan)}</div><div class="pt">${num(r.pts)}</div>`).join("")}
      <div class="tot nm">النقط</div><div class="tot vl">${num(s2.now.pts)}</div><div class="tot vl">${num(p2.pts)}</div><div class="tot pt">${num(p2.pts)}</div>
    </div>`;
  const card = (title, p2, accent) => `<div style="border:1px solid ${accent}55;border-radius:12px;padding:10px;margin-top:10px;background:${accent}0d">
      <b style="font-size:13px">${title}</b>
      <div class="rows" style="margin-top:8px">
        <div class="r"><span>ضرر الجلسة<i>${num(p2.hits)} ضربة × ${num(p2.perHit, 0)}</i></span><b><bdi dir="ltr">${big(p2.dmg)}</bdi><i>دلوقتي ${big(s2.now.dmg)}</i></b></div>
        <div class="r"><span>صناديق متوقعة<i>${num(p2.lootPct)}% فرصة غنائم</i></span><b><bdi dir="ltr">${num(p2.cases, 1)}</bdi><i>دلوقتي ${num(s2.now.cases, 1)}</i></b></div>
      </div>${table(p2)}</div>`;
  body.innerHTML = `<div class="note" style="margin:0 0 4px"><b>دي آخر محاكاة اتحفظت</b> — ${esc(s2.name || "لاعب")} · ${esc(when)} · ${esc(itemName(s2.food || "steak"))} · ${Number(s2.pill) > 0 ? "باف 8 ساعات" : Number(s2.pill) < 0 ? "ديبف 14 ساعة" : "بدون حبة"}. مش قراءة لايف — حمّل اللاعب واضغط «محاكاة» تتحسب من جديد بالأرقام الحالية.</div>
    ${card("أقوى ضرر", s2.dmg, "#8b5cf6")}${card("أكبر عدد صناديق", s2.loot, "#22d3ee")}`;
  const hint = $("planHint");
  if (hint) hint.textContent = "محفوظة " + when;
  return true;
}

on("btnPill", "click", () => loadPillTable());
on("btnSim", "click", () => { clearApiCache("itemTrading"); runSim(); });
on("cFood", "change", () => { sim.food = $("cFood").value; saveSimSettings(); if (state.player) runSim(); });
on("cPill", "change", () => { sim.pill = Number($("cPill").value); saveSimSettings(); if (state.player) runSim(); });
on("cBattle", "change", () => { sim.battle = Number($("cBattle").value) || 0; saveSimSettings(); if (state.player) runSim(); });

/* ---------- جدول الحبات: من السجل، مش من قراءة لايف ----------------------
   The API publishes no pill history, so Misbar records it: collect/players.mjs
   reads every player on the server and keeps what it saw in
   data/<world>/pills.json, keyed by the world's own start date. This card is
   built on that file alone — it does not touch the game — so it still reads when
   the API is slow or throttled, and a player who has logged off keeps his
   yesterday. A day with no entry means "not seen buffed at a read", never "no
   pill taken": the reads are six hours apart and an 8-hour buff taken between
   two of them can be missed. */
const PILL_WINDOW_MS = 90 * 60 * 1000;
function pillAgo(ms) {
  const s2 = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s2 / 3600), m = Math.round((s2 % 3600) / 60);
  if (h >= 24) return num(Math.round(h / 24)) + " يوم";
  if (h > 0) return `${num(h)} س ${num(m)} د`;
  return num(m) + " د";
}
async function loadPillTable() {
  const body = $("pillBody");
  if (!body) return;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بقرا سجل الحبات…</div>';
  try {
    const idxRes = await fetch("data/index.json", { cache: "no-store" });
    if (!idxRes.ok) throw new Error("السجل مش منشور لسه");
    const idx = await idxRes.json();
    const w = (idx.worlds || [])[0];
    if (!w || !w.id) { body.innerHTML = '<div class="hint">مفيش سجل لسه — أول قراءة بتكتب أول يوم.</div>'; return; }
    const res = await fetch(`data/${w.id}/pills.json`, { cache: "no-store" });
    if (!res.ok) throw new Error("ملف الحبات مش موجود");
    const pills = await res.json();
    const cmap = await loadCountries().catch(() => null);
    renderPillTable(body, pills, w);
  } catch (e) {
    body.innerHTML = `<div class="hint">مقدرتش أقرا سجل الحبات (${esc((e && e.message) || e)}) — ده ملف على الموقع نفسه، فجرّب تحديث الصفحة.</div>`;
  }
}
function renderPillTable(body, pills, world) {
  const now = Date.now();
  const rows = Object.entries(pills.players || {}).map(([id, p]) => {
    const h = (p.h || []).slice().sort((a, b) => Date.parse(b[0]) - Date.parse(a[0]));
    const last = h[0] || null;
    return {
      id, name: p.n || id.slice(-6), country: p.c || "", mu: p.mu || "",
      pct: last ? Number(last[1]) || 0 : 0,
      end: last ? Date.parse(last[2]) || 0 : 0,
      seen: last ? Date.parse(last[0]) || 0 : 0,
      n: h.length,
    };
  });
  const total = rows.length;
  const on = rows.filter((r) => r.end > now).sort((a, b) => a.end - b.end);
  const ending = on.filter((r) => r.end - now <= PILL_WINDOW_MS);
  const rest = on.filter((r) => r.end - now > PILL_WINDOW_MS);
  const recent = rows.filter((r) => r.end > 0 && r.end <= now).sort((a, b) => b.end - a.end);
  /* how much the last run actually read: a thin read must not pass for a quiet day */
  const runs = (pills.runs || []).filter((r) => Array.isArray(r) && r[0]);
  const lastRun = runs.length ? runs[runs.length - 1] : null;
  const bestRun = runs.reduce((m, r) => Math.max(m, Number(r[1]) || 0), 0);
  const thin = lastRun && bestRun >= 50 && (Number(lastRun[1]) || 0) < bestRun * 0.9;
  const when = new Date(pills.at || world.at || 0);
  const stamp = isFinite(when.getTime()) ? when.toLocaleString("en-GB", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
  const ctry = (id) => (id ? `<span style="color:var(--dim2)"> · ${esc(cName(id))}</span>` : "");
  const row = (r, right, sub) => `<div class="r"><span>${esc(r.name)}${ctry(r.country)}<i>${sub}</i></span><b>${right}</b></div>`;
  const group = (title, list, right, sub, cap) => {
    if (!list.length) return "";
    const shown = list.slice(0, cap || 12);
    return `<div class="card-title" style="margin-top:12px"><span class="t" style="font-size:12px">${title}</span><span class="hint">${num(list.length)}</span></div>
      <div class="rows">${shown.map((r) => row(r, right(r), sub(r))).join("")}</div>
      ${list.length > shown.length ? `<div class="hint">و${num(list.length - shown.length)} غيرهم في السجل.</div>` : ""}`;
  };
  body.innerHTML = `
    <div class="hero" style="padding:0">
      <div>
        <div class="cap">على حبة دلوقتي</div>
        <div class="big">${num(on.length)}<small>من ${num(total)} لاعب مسجل</small></div>
        <div class="hint" style="margin-top:6px">آخر قراءة ${esc(stamp)}${lastRun ? ` · قريت ${num(lastRun[1])} لاعب` : ""} · ${num(ending.length)} قربت تخلص · السجل بيمسك اللي كان شغال وقت القراءة</div>
        ${thin ? `<div class="hint" style="color:var(--bad);margin-top:6px">القراءة الأخيرة جابت ${num(lastRun[1])} لاعب بس من ${num(bestRun)} — قراءة ناقصة، فالناس اللي مش باينة فيها مش معناها إنهم بطّلوا حبات.</div>` : ""}
      </div>
    </div>
    ${group("قربت تخلص (أقل من ساعة ونص)", ending, (r) => `باقي ${pillAgo(r.end - now)}`, (r) => `${num(r.pct)}% باف · مسجل ${num(r.n)} حبة`, 8)}
    ${group("على الحبة", rest, (r) => `باقي ${pillAgo(r.end - now)}`, (r) => `${num(r.pct)}% باف · مسجل ${num(r.n)} حبة`)}
    ${group("حبته خلصت آخر مرة", recent, (r) => `من ${pillAgo(now - r.end)}`, (r) => `${num(r.pct)}% كانت · مسجل ${num(r.n)} حبة`)}
    <div class="note" style="margin-top:12px">اللعبة مش بتنشر سجل حبات، فالسجل ده من عندنا: <bdi dir="ltr">collect/players.mjs</bdi> بيقرا كل لاعب على سيرفر المطورين كل ٦ ساعات ويكتب اللي شافه. يعني يوم من غير سطر معناها «مشفناه بحبة في القرادة دي» — مش «مخدش حبة»: الحبة ٨ ساعات والقراءات كل ٦، فممكن تفوت بين قراءتين. ومفتاح السجل هو تاريخ بداية العالم (<bdi dir="ltr">${esc(world.startedAt || "")}</bdi>) فلو السيرفر اترستر تاني، بيانات العالم ده تفضل مقروءة لوحدها ومش بتتخلط بالجديد.</div>`;
  const hint = $("pillHint");
  if (hint) hint.textContent = `${num(on.length)} على حبة · ${num(total)} مسجل`;
}

/* ---------- الدولة: war room --------------------------------------------- */
const war = { rows: [], country: null, busy: false, cal: 0, calMeasured: 0, feedHits: 0, feedBattles: 0 };

/* ---------- expected damage per hit --------------------------------------
   The card shows how many hits are available; he wants what they are worth.
   WarEra publishes the damage of a hit but never the formula behind it, so the
   damage here is an estimate and every number that comes out of it is stamped
   «تقدير». The base is the same buildopt hit model the build tab uses (attack
   total × precision/crit). That model ran about 20% under what real hits did on
   the Dev server (measured 29 Dec 2026: 539 hits read from 73 live battles gave
   a median of 1.21× the model), so it is scaled by a factor measured from those
   hits, and the factor is recomputed on every load from the alliance's own
   hitters whenever at least three of them appear in the live hit feed. */
const HIT_CAL = 1.21;
const SHRINK_HITS = 4;
function medianOf(a) {
  const s = [...a].sort((x, y) => x - y);
  if (!s.length) return 0;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
/* battle.getBattles carries the last hits of every live round: each one has the
   user and the damage it actually did, which is the only real per-hit number the
   API publishes. One request, cached 30 s, shared with the battles tab. */
async function liveHits() {
  const out = { byUser: new Map(), hits: 0, battles: 0 };
  const list = await tryTrpc("battle.getBattles", { isActive: true, limit: 100 });
  const items = (list && list.items) || [];
  out.battles = items.length;
  items.forEach((b) => {
    const cr = b.currentRound || {};
    ["attacker", "defender"].forEach((side) => {
      const hs = (cr[side] && cr[side].lastHits) || [];
      hs.forEach((h) => {
        if (!h || !h.user || h.damages == null) return;
        const k = String(h.user);
        const cur = out.byUser.get(k) || { n: 0, dmg: 0 };
        cur.n += 1;
        cur.dmg += Number(h.damages) || 0;
        out.byUser.set(k, cur);
        out.hits += 1;
      });
    });
  });
  return out;
}
/* one place computes the expected damage for every card that shows hits, so the
   الحلف card and the intel cards can never drift into two methods. */
function applyExpected(rows, feed) {
  const ratios = [];
  rows.forEach((r) => {
    const m = feed.byUser.get(String(r.id));
    r.measured = null;
    r.nMeasured = 0;
    if (m && m.n >= 3 && r.formula > 0) { r.measured = m.dmg / m.n; r.nMeasured = m.n; ratios.push(r.measured / r.formula); }
  });
  const cal = ratios.length >= 3 ? Math.min(3, Math.max(0.5, medianOf(ratios))) : HIT_CAL;
  rows.forEach((r) => {
    const base = r.formula * cal;
    r.exp = r.hits * (r.measured == null ? base : (r.nMeasured * r.measured + SHRINK_HITS * base) / (r.nMeasured + SHRINK_HITS));
  });
  return { cal, calMeasured: ratios.length, feedHits: feed.hits, feedBattles: feed.battles };
}

function hpPerHitOf(cfg, u) {
  const sk = u.skills || {};
  /* raw totals: totalAfterSoftCap is already armor/(armor+40)*100, so using it
     here and then applying the same curve again double-counted the reduction */
  const armor = Number((sk.armor && sk.armor.total) || 0);
  const dodge = Number((sk.dodge && sk.dodge.total) || 0);
  const base = Number((cfg && cfg.battle && cfg.battle.healthCost) || 10);
  return Math.max(0.1, base * (1 - armor / (armor + 40)) * (1 - dodge / (dodge + 40)));
}

function readyRow(cfg, u) {
  const sk = u.skills || {};
  const hp = Number((sk.health && sk.health.currentBarValue) || 0);
  const hpMax = Number((sk.health && (sk.health.total || sk.health.value)) || 100);
  const hg = Number((sk.hunger && sk.hunger.currentBarValue) || 0);
  const hgMax = Number((sk.hunger && (sk.hunger.total || sk.hunger.value)) || 10);
  const hm = hitModel(u, 0);
  const hph = hpPerHitOf(cfg, u);
  const hits = hph > 0 ? Math.floor(hp / hph) : 0;
  const pill = pillState(u);
  const last = (u.dates && u.dates.lastConnectionAt) || null;
  const idleDays = last ? Math.floor((Date.now() - Date.parse(last)) / 86400000) : null;
  return {
    id: u._id, name: u.username || String(u._id).slice(-6), level: Number((u.leveling && u.leveling.level) || 0),
    hp, hpMax, hpPct: hpMax ? Math.round((hp / hpMax) * 100) : 0,
    hg, hgMax, hgPct: hgMax ? Math.round((hg / hgMax) * 100) : 0,
    pill, last, idleDays, perHit: hm.perHit, formula: hm.perHit, attack: hm.ap.apiTotal, hits,
    ready: hits * hm.perHit, exp: hits * hm.perHit, measured: null,
  };
}

async function findCountryId(q) {
  const query = (q || "").trim();
  if (!query) throw new Error("اكتب اسم الدولة أو الـ ID.");
  if (/^[a-f0-9]{24}$/i.test(query)) return query;
  const all = await tryTrpc("country.getAllCountries");
  const list = (all && (all.items || all.countries || all)) || [];
  const hit = (Array.isArray(list) ? list : []).find((c) => String(c.name || "").toLowerCase() === query.toLowerCase())
    || (Array.isArray(list) ? list : []).find((c) => String(c.name || "").toLowerCase().includes(query.toLowerCase()));
  if (!hit && (all == null || netRecent())) throw new Error("مش قادر أوصل للسيرفر، فالقراءة ما تمتش — مش إن مفيش دولة بالاسم ده. جرّب تاني.");
  if (!hit) throw new Error(`مفيش دولة اسمها "${query}" على سيرفر المطورين.`);
  return hit._id;
}

async function loadWar() {
  const body = $("warBody");
  const rbody = $("readyBody");
  const hint = $("warHint");
  if (!body || war.busy) return;
  war.busy = true;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بدور على الدولة…</div>';
  if (rbody) rbody.innerHTML = '<div class="hint"><span class="loader"></span> بقرا اللاعبين…</div>';
  try {
    const cfg = await loadConfig();
    const typed = ($("qCountry") && $("qCountry").value || "").trim();
    const fallback = state.player && state.player.country ? String(state.player.country) : "";
    const id = await findCountryId(typed || fallback);
    if (!typed && $("qCountry") && state.player) {
      const nm = await tryTrpc("country.getCountryById", { countryId: id });
      const c2 = (nm && (nm.country || nm)) || {};
      if (c2.name) $("qCountry").value = c2.name;
    }
    const country = await tryTrpc("country.getCountryById", { countryId: id });
    const c = (country && (country.country || country)) || {};
    war.country = c;
    const page = await trpc("user.getUsersByCountry", { countryId: id, limit: 24 });
    const ids = ((page && page.items) || []).map((x) => x._id);
    war.rows = [];
    let read = 0;
    for (let i = 0; i < ids.length; i += 8) {
      const chunk = ids.slice(i, i + 8);
      const docs = await Promise.all(chunk.map((uid) => tryTrpc("user.getUserById", { userId: uid })));
      docs.forEach((u) => { if (u) { war.rows.push(readyRow(cfg, u)); read += 1; } });
      if (hint) hint.innerHTML = `<span class="loader"></span> قرأ ${read} من ${ids.length}`;
      renderWar();
    }
    /* expected damage: a player's own measured hits when he is in the live feed,
       otherwise the model × the factor measured from that same feed */
    const feed = await liveHits();
    const ci = applyExpected(war.rows, feed);
    war.cal = ci.cal;
    war.calMeasured = ci.calMeasured;
    war.feedHits = ci.feedHits;
    war.feedBattles = ci.feedBattles;
    war.rows.sort((a, b) => b.exp - a.exp);
    renderWar();
    if (hint) hint.textContent = `${num(war.rows.length)} لاعب · ${esc(c.name || "")}`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
    if (rbody) rbody.innerHTML = '<div class="hint">—</div>';
    if (hint) hint.textContent = "";
  } finally { war.busy = false; }
}

function renderWar() {
  const body = $("warBody");
  const rbody = $("readyBody");
  const rhint = $("readyHint");
  if (!body) return;
  const rows = war.rows;
  if (!rows.length) { body.innerHTML = '<div class="hint">لسه مفيش لاعبين مقروءين.</div>'; if (rbody) rbody.innerHTML = ""; return; }
  const total = rows.reduce((t, r) => t + r.ready, 0);
  const hits = rows.reduce((t, r) => t + r.hits, 0);
  const dmg = rows.reduce((t, r) => t + (r.exp == null ? r.ready : r.exp), 0);
  const perHitAvg = hits > 0 ? dmg / hits : 0;
  const atkTotal = rows.reduce((t, r) => t + r.attack, 0);
  const buff = rows.filter((r) => r.pill.txt === "باف").length;
  const deb = rows.filter((r) => r.pill.txt === "ديبف").length;
  const none = rows.length - buff - deb;
  const pct = (n) => (rows.length ? (n / rows.length) * 100 : 0);
  const idle = rows.filter((r) => r.last === null || (r.idleDays !== null && r.idleDays >= 3));
  body.innerHTML = `
    <div class="hero">
      <div>
        <div class="cap">الضرر المتوقع دلوقتي · ${num(rows.length)} لاعب مقروء${war.country && war.country.name ? " · " + esc(war.country.name) : ""}</div>
        <div class="big">${big(dmg)}<small>ضرر · تقدير</small></div>
        <div class="hint" style="margin-top:6px">من ${num(hits)} ضربة متاحة · متوسط الضربة ${num(perHitAvg)} · ${num(idle.length)} غايبين ٣ أيام+</div>
        <div class="segbar"><i class="seg-b" style="width:${pct(buff).toFixed(1)}%"></i><i class="seg-d" style="width:${pct(deb).toFixed(1)}%"></i><i class="seg-n" style="width:${pct(none).toFixed(1)}%"></i></div>
        <div class="segleg"><span><i class="seg-b"></i>باف <b class="mono">${num(buff)}</b></span><span><i class="seg-d"></i>ديبف <b class="mono">${num(deb)}</b></span><span><i class="seg-n"></i>بدون <b class="mono">${num(none)}</b></span></div>
      </div>
      <div class="kpis">
        <div class="kpi"><small>ضربات متاحة</small><b>${num(hits)}</b><div class="sub">من الصحة الحالية</div></div>
        <div class="kpi"><small>ضرر الضربة</small><b>${num(perHitAvg)}</b><div class="sub">متوسط الضربة · تقدير</div></div>
        <div class="kpi"><small>قوة الهجوم</small><b>${big(atkTotal)}</b><div class="sub">مجموع قوة هجوم اللاعبين من الـAPI</div></div>
      </div>
    </div>`;
  if (rbody) {
    const note = war.feedHits
      ? `<b>الضرر المتوقع = الضربات المتاحة × ضرر الضربة.</b> اللعبة مش بتنشر ضرر الضربة الواحدة، فمحسوب من قوة الهجوم والدقة والكريت × معامل مقاس على ${num(war.feedHits)} ضربة حقيقية من ${num(war.feedBattles)} معركة شغالة${war.calMeasured ? `، ومنهم ${num(war.calMeasured)} لاعب من الفريق ده متقاسين من ضرباتهم نفسها` : ""}. تقدير للمقارنة، مش وعد ضرر.`
      : `<b>الضرر المتوقع = الضربات المتاحة × ضرر الضربة.</b> اللعبة مش بتنشر ضرر الضربة الواحدة، فمحسوب من قوة الهجوم والدقة والكريت × معامل مقاس على ضربات حقيقية يوم ٢٩ ديسمبر. تقدير للمقارنة، مش وعد ضرر.`;
    rbody.innerHTML = `<div class="hint" style="margin-bottom:6px">${note}</div>
      ${rows.map((r, i) => `<div class="ready">
        <span class="pos">${i + 1}</span>
        <span class="nm"><span class="n">${esc(r.name)}</span><span class="pos">L${r.level}</span><span class="badge ${r.pill.cls}">${r.pill.txt}${r.pill.mins ? " " + r.pill.mins + "د" : ""}</span></span>
        <span class="hpc"><span class="micro"><i style="width:${Math.max(0, Math.min(100, r.hpPct))}%"></i></span><span class="micro hg"><i style="width:${Math.max(0, Math.min(100, r.hgPct))}%"></i></span><small>${num(r.hpPct)}% · ${num(r.hgPct)}%</small></span>
        <span class="hit">هجوم ${num(r.attack)}<br><span style="color:var(--dim2)">${ago(r.last)}</span></span>
        <span class="rdy">${big(r.exp == null ? r.ready : r.exp)}<i class="rdysub">${num(r.hits)} ضربة</i></span>
      </div>`).join("")}`;
    if (rhint) rhint.innerHTML = `<b class="mono">${num(rows.length)}</b> لاعب · ${num(hits)} ضربة · ${big(dmg)} ضرر`;
  }
}

on("btnWar", "click", loadWar);
on("qCountry", "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadWar(); } });

/* ---------- المعارك: round, enemy sheet, top hitters --------------------- */
const bt = { battle: null, round: null, busy: false };

function pickBattle(list) {
  const items = ((list && list.items) || []).filter((b) => b && b.isActive !== false);
  if (!items.length) throw new Error("مفيش معركة حية دلوقتي على السيرفر.");
  const myCountry = (state.player && state.player.country) || (war.country && war.country._id) || "";
  if (myCountry) {
    const mine = items.filter((b) => (b.attacker && b.attacker.country === myCountry) || (b.defender && b.defender.country === myCountry));
    if (mine.length) return mine[0];
  }
  return items[0];
}
function sideOf(b) {
  const myCountry = (state.player && state.player.country) || (war.country && war.country._id) || "";
  return myCountry && b.attacker && b.attacker.country === myCountry ? "attacker" : "defender";
}

/* a local countdown to nextTickAt: the round data is a snapshot, so when the
   tick passes the line says the read is old instead of counting past zero */
let tickTimer = null;
function startTickCountdown(iso) {
  if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
  const el = () => document.getElementById("tickCd");
  const ms = iso ? Date.parse(iso) : NaN;
  if (!isFinite(ms)) { const e = el(); if (e) e.textContent = ""; return; }
  const paint = () => {
    const e = el();
    if (!e) { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } return; }
    const left = ms - Date.now();
    if (left <= 0) {
      e.textContent = "· التكت عدّى — اقرا الجولة";
      e.className = "cd stale";
      if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
      return;
    }
    const s = Math.floor(left / 1000);
    const mm = Math.floor(s / 60), ss = s % 60;
    e.textContent = `· فاضل ${mm}:${String(ss).padStart(2, "0")}`;
    e.className = "cd";
  };
  paint();
  tickTimer = setInterval(paint, 1000);
}

/* one line he can paste into the alliance chat, built only from the last read */
function roundSummary() {
  const r = bt.round || {};
  const b = bt.battle || {};
  if (!r.roundId) return "";
  const side = sideOf(b);
  const other = side === "attacker" ? "defender" : "attacker";
  const mine = Number(r[side + "Points"] || 0);
  const theirs = Number(r[other + "Points"] || 0);
  const lead = mine - theirs;
  const tick = r.nextTickAt ? new Date(r.nextTickAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—";
  const read = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return `${cName((b.attacker && b.attacker.country) || "")} ضد ${cName((b.defender && b.defender.country) || "")} · جولة ${num((b.currentRound && b.currentRound.number) || 1)}: `
    + `${lead >= 0 ? "إحنا متقدمين" : "إحنا متأخرين"} \u2066${lead >= 0 ? "+" : "−"}${num(Math.abs(lead))}\u2069 نقطة `
    + `(${num(mine)} مقابل ${num(theirs)}) · التكت الجاي ${tick} · قراءة ${read}`;
}

async function loadRound() {
  if (bt.busy) return;
  bt.busy = true;
  const body = $("roundBody");
  const hint = $("roundHint");
  body.innerHTML = '<div class="hint"><span class="loader"></span> بدور على معركة حية…</div>';
  $("enemyBody").innerHTML = '<div class="hint"><span class="loader"></span> بقرا ترتيب الخصم…</div>';
  $("topBody").innerHTML = '<div class="hint"><span class="loader"></span> بقرا ترتيب الضاربين…</div>';
  try {
    const [cfg, list] = await Promise.all([
      loadConfig(),
      trpc("battle.getBattles", { isActive: true, limit: 100 }),
    ]);
    const b = pickBattle(list);
    bt.battle = b;
    /* both sheets read battleRanking by battle id alone, so they start here and
       paint while the round document is still in flight - nothing waits on it */
    const sideNow = sideOf(b);
    const otherNow = sideNow === "attacker" ? "defender" : "attacker";
    loadEnemySheet(cfg, b, otherNow);
    loadTopHitters(cfg, b, sideNow);
    const live = await tryTrpc("battle.getLiveBattleData", { battleId: b._id });
    const r = (live && live.round) || {};
    bt.round = r;
    const side = sideOf(b);
    const other = side === "attacker" ? "defender" : "attacker";
    const mine = Number(r[side + "Points"] || 0);
    const theirs = Number(r[other + "Points"] || 0);
    const myDmg = Number(r[side + "Damages"] || 0);
    const theirDmg = Number(r[other + "Damages"] || 0);
    const need = Number((cfg && cfg.battle && cfg.battle.pointsToWinRound) || 0);
    const gapToWin = Math.max(0, need - mine);
    const lead = mine - theirs;
    const tick = r.nextTickAt ? new Date(r.nextTickAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—";
    startTickCountdown(r.nextTickAt);
    const perPoint = mine > 0 ? myDmg / mine : 0;
    const dmgToWin = perPoint > 0 ? gapToWin * perPoint : 0;
    const kpi = (k, v, sub) => `<div class="kpi"><small>${k}</small><b>${v}</b><div class="sub">${sub}</div></div>`;
    body.innerHTML = `
      <div class="hero">
        <div>
          <div class="cap">${lead >= 0 ? "إحنا متقدمين" : "إحنا متأخرين"} · جولة ${num((b.currentRound && b.currentRound.number) || 1)} · التكت الجاي ${tick} <span class="cd" id="tickCd"></span></div>
          <div class="big" style="color:${lead >= 0 ? "var(--ok)" : "var(--bad)"}">${lead >= 0 ? "+" : "−"}${num(Math.abs(lead))}<small>نقطة</small></div>
          <div class="segbar"><i class="seg-b" style="width:${mine + theirs > 0 ? (mine / (mine + theirs)) * 100 : 50}%"></i><i class="seg-d" style="width:${mine + theirs > 0 ? (theirs / (mine + theirs)) * 100 : 50}%"></i></div>
          <div class="segleg"><span><i class="seg-b"></i>${side === "attacker" ? "المهاجم" : "المدافع"} · ${num(mine)} نقطة · ${big(myDmg)} ضرر</span><span><i class="seg-d"></i>${other === "attacker" ? "المهاجم" : "المدافع"} · ${num(theirs)} نقطة · ${big(theirDmg)} ضرر</span></div>
        </div>
        <div class="kpis">
          ${kpi("نقط الجولة اللي تكسبها", num(need), "من إعدادات المعركة في السيرفر")}
          ${kpi("ناقص ليك للجولة", num(gapToWin), gapToWin ? "بمعدل " + num(perPoint, 0) + " ضرر/نقطة" : "واصل")}
          ${kpi("ضرر مطلوب تقديرًا", dmgToWin > 0 ? big(dmgToWin) : "—", perPoint > 0 ? "بمعدل الجولة نفسها" : "لسه مفيش نقط")}
        </div>
      </div>
      <div class="note" style="margin-top:10px"><b>فحص الأرقام:</b> النقط والضرر والتكت من قراءة الجولة الحية للـ API، وهدف الجولة ${num(need)} نقطة من إعدادات المعركة. الـ API مش بينشر إزاي الضرر بيتحول لنقط، فالضرر المطلوب محسوب بمعدل الجولة نفسها (${num(perPoint, 0)} ضرر لكل نقطة) ومكتوب جنبه إنه تقدير.</div>`;
    if (hint) hint.textContent = `${esc(battleTypeAr(b.type))} · ${num((live && live.round && live.round.actualTickPoints) || 0)} نقطة/تكت`;
    renderFlip(cfg, r, side, gapToWin, perPoint);
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  } finally { bt.busy = false; }
}

const nameCache = new Map();
const userCache = new Map();
async function namesFor(ids) {
  const map = {};
  const todo = [];
  for (const id of ids.slice(0, 10)) {
    const hit = nameCache.get(id);
    if (hit) map[id] = hit; else todo.push(id);
  }
  ids = todo;
  if (!ids.length) return map;
  const want = ids.slice(0, 10);
  const lites = await Promise.all(want.map((id) => tryTrpc("user.getUserLite", { userId: id })));
  want.forEach((id, i) => {
    const u = lites[i];
    const nm = (u && u.username) || String(id).slice(-6);
    nameCache.set(id, nm);
    map[id] = nm;
  });
  return map;
}

async function loadEnemySheet(cfg, b, enemySide) {
  const body = $("enemyBody");
  const hint = $("enemyHint");
  /* two phases: the ranking carries rank + damage, and that paints at once;
     the per-player documents only add health and gear, so they fill in after
     instead of holding the whole card behind a spinner */
  const paint = (rows, note) => {
    const total = rows.reduce((t, r) => t + Number(r.dmg || 0), 0);
    body.innerHTML = `<div class="rows">${rows.map((r) => `<div class="r"><span>#${num(r.rank)} · ${esc(r.name)}${r.pill ? ` <span class="badge ${r.pill.cls}">${r.pill.txt}</span>` : ""}</span><b>${big(r.dmg)}<i>ضرر${r.hpPct == null ? " · بيقرا صحته وجيره…" : ` · صحة ${num(r.hpPct)}% · جير ${big(r.gear)}`}</i></b></div>`).join("")}</div>
      <div class="note" style="margin-top:10px">${note || "الضرر من ترتيب المعركة، والصحة والجير من ملف كل لاعب في الـ API."}</div>`;
    return total;
  };
  try {
    const rk = await tryTrpc("battleRanking.getRanking", { battleId: b._id, dataType: "damage", type: "user", side: enemySide, limit: 6 });
    if (rk == null) { body.innerHTML = `<div class="hint">مقدرتش أقرا ترتيب الخصم — دي قراءة فشلت، مش إن مفيش حد. جرّب «اقرا الجولة» تاني.</div>`; return; }
    const items = ((rk && rk.items) || []).slice(0, 6);
    if (!items.length) { body.innerHTML = '<div class="hint">لسه مفيش حد من الخصم اتسجل في ترتيب المعركة دي.</div>'; return; }
    const names = await namesFor(items.map((x) => x.user));
    const rows = items.map((it) => ({ name: names[it.user], rank: it.rank, dmg: it.value, hpPct: null, gear: 0, pill: null }));
    const total = paint(rows);
    if (hint) hint.textContent = `${num(rows.length)} من ${num((rk && rk.itemCount) || rows.length)} · ${big(total)} ضرر`;
    const missing = [...new Set(items.map((x) => x.user).filter((id) => !userCache.get(id)))];
    const docs = await Promise.all(missing.map((id) => tryTrpc("user.getUserById", { userId: id })));
    missing.forEach((id, i) => { if (docs[i]) userCache.set(id, docs[i]); });
    let failed = 0;
    rows.forEach((r, i) => {
      const u = userCache.get(items[i].user);
      if (!u) { failed += 1; return; }
      const sk = u.skills || {};
      const hp = Number((sk.health && sk.health.currentBarValue) || 0);
      const hpMax = Number((sk.health && (sk.health.total || sk.health.value)) || 100);
      const w = (u.stats && u.stats.wealth) || {};
      r.hpPct = hpMax ? Math.round((hp / hpMax) * 100) : 0;
      r.gear = Number(w.equipments || 0) + Number(w.weapons || 0);
      r.pill = pillState(u || {});
    });
    paint(rows, failed ? `الضرر من ترتيب المعركة. ملفات ${num(failed)} لاعب ما اتقراتش دلوقتي، فصحتهم وجيرهم مش معروضين — مش إنهم من غير جير.` : null);
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

async function loadTopHitters(cfg, b, side) {
  const body = $("topBody");
  const hint = $("topHint");
  try {
    const rk = await tryTrpc("battleRanking.getRanking", { battleId: b._id, dataType: "damage", type: "user", side: "merged", limit: 6 });
    if (rk == null) { body.innerHTML = '<div class="hint">مقدرتش أقرا ترتيب الضاربين — دي قراءة فشلت، مش إن مفيش ترتيب. جرّب «اقرا الجولة» تاني.</div>'; return; }
    const items = ((rk && rk.items) || []).slice(0, 6);
    if (!items.length) { body.innerHTML = '<div class="hint">مفيش ترتيب ضرر على المعركة دي.</div>'; return; }
    const names = await namesFor(items.map((x) => x.user));
    body.innerHTML = `<div class="rows">${items.map((it) => {
      const li = it.lootItem || null;
      const sk = (li && li.skills) || {};
      const loot = li ? `${esc(li.code)}${Object.keys(sk).length ? " (" + esc(Object.keys(sk).map((k) => k + " " + sk[k]).join(" · ")) + ")" : ""}` : "مفيش";
      /* the loot text is long enough to squeeze the name at 360, so the row stacks */
      return `<div class="r stack"><span>#${num(it.rank)} · ${esc(names[it.user])}</span><b>${big(it.value)}<i>ضرر · غنيمة ${loot}</i></b></div>`;
    }).join("")}</div>
    <div class="note" style="margin-top:10px">الضرر والغنيمة من ترتيب المعركة في الـ API، وكل مركز بيجي معاه القطعة اللي خدها.</div>`;
    if (hint) hint.textContent = `${num(items.length)} من ${num((rk && rk.itemCount) || items.length)}`;
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(humanErr(e))}</div>`;
  }
}

on("btnCmp", "click", () => { runCompare(); });
/* share the tool, not his profile: the link carries no player id, so whoever
   opens it is asked for their own and sees their own numbers */
if ($("btnMu2")) on("btnMu2", "click", () => { loadMu2(true); });
if ($("btnAlliance")) on("btnAlliance", "click", () => { loadAllianceCard(true); });
if ($("btnPinCountry")) on("btnPinCountry", "click", async () => {
  const hintEl = $("alcHint");
  const q = String(($("qPinCountry") || {}).value || "").trim();
  if (!q) { if (hintEl) hintEl.textContent = "اكتب كود الدولة الأول (مثلاً SR)"; return; }
  await loadCountries();
  const list = Object.values(countryMap || {});
  const hit = list.find((c) => String(c.code || "").toLowerCase() === q.toLowerCase())
    || list.find((c) => String(c.name || "").toLowerCase() === q.toLowerCase())
    || list.find((c) => String(c.name || "").toLowerCase().indexOf(q.toLowerCase()) === 0);
  if (!hit) { if (hintEl) hintEl.textContent = `مفيش دولة اسمها "${q}"`; return; }
  const p = alcPins();
  p.countries = Array.isArray(p.countries) ? p.countries : [];
  if (p.countries.indexOf(hit._id) < 0) p.countries.push(hit._id);
  alcPinsSave(p);
  $("qPinCountry").value = "";
  if (hintEl) hintEl.textContent = `ثبّتنا ${hit.name}`;
  await loadAllianceCard(true);
});
if ($("btnAlcSort")) on("btnAlcSort", "click", () => {
  alc.sort = alc.sort === "cheap" ? "importance" : "cheap";
  $("btnAlcSort").textContent = alc.sort === "cheap" ? "الأهمية" : "أقل ضرر";
  alcRender();
});
if ($("btnShare")) on("btnShare", "click", async () => {
  const btn = $("btnShare");
  /* on the split pages the tool is the folder, not the current file */
  const link = location.origin + (window.MULTIPAGE ? location.pathname.replace(/[^/]*$/, "") : location.pathname);
  const done = () => { if (btn) { btn.textContent = "اتنسخ"; setTimeout(() => { btn.textContent = "شارك"; }, 2200); } };
  try { await navigator.clipboard.writeText(link); done(); }
  catch (_) {
    const main = document.querySelector("main");
    const box = document.getElementById("shareFallback");
    const html = `<div class="note" id="shareFallback" style="margin:10px 0"><bdi dir="ltr">${esc(link)}</bdi></div>`;
    if (box) box.outerHTML = html;
    else if (main) main.insertAdjacentHTML("afterbegin", html);
    if (btn) btn.textContent = "اللينك تحت";
  }
});
if ($("btnRadar")) on("btnRadar", "click", () => loadRadar($("qRadar").value));
if ($("btnAlx")) on("btnAlx", "click", () => loadAllianceByName($("qAlx").value));
if ($("qAlx")) on("qAlx", "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadAllianceByName($("qAlx").value); } });
if ($("qRadar")) on("qRadar", "keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadRadar($("qRadar").value); } });
on("btnRound", "click", () => { clearApiCache(); loadRound(); });
if ($("btnRoundCopy")) on("btnRoundCopy", "click", async () => {
  const txt = roundSummary();
  const btn = $("btnRoundCopy");
  if (!txt) { if (btn) btn.textContent = "اقرا الجولة الأول"; return; }
  try {
    await navigator.clipboard.writeText(txt);
    if (btn) { btn.textContent = "اتنسخ"; setTimeout(() => { btn.textContent = "انسخ الملخص"; }, 2000); }
  } catch (_) {
    /* no clipboard permission: show the line so he can select it himself */
    const body = $("roundBody");
    const line = `<div class="note" style="margin-bottom:10px" id="roundCopyFallback"><bdi dir="auto">${esc(txt)}</bdi></div>`;
    const had = document.getElementById("roundCopyFallback");
    if (had) had.outerHTML = line;
    else if (body) body.insertAdjacentHTML("afterbegin", line);
    if (btn) btn.textContent = "اتعرض تحت";
  }
});
on("btnWatch", "click", () => {
  const p = state.player;
  if (!p) return;
  const list = watchList().filter((w) => String(w.id) !== String(p._id));
  list.unshift({ id: p._id, name: p.username });
  saveWatch(list);
  loadWatch();
});
on("btnMarket", "click", () => { clearApiCache("itemTrading"); econ.at = 0; econ.hist = {}; loadMarket(); loadBest(); });
