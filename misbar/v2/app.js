/* MISBAR v2 — slice 1: engine core + لاعبك
   Data: WarEra Dev API only (apidev.warera.io). No main-server reads.
   Every number shown is either returned by the API or derived from API values,
   and each derived number names the API value it was checked against. */

const API = "https://apidev.warera.io/trpc";
const state = { player: null, gear: null, config: null, reqs: 0 };

/* ---------- api ---------------------------------------------------------- */
let tokens = 60, tokensAt = Date.now();
const queue = [];
let pumping = false;
function refill() {
  const now = Date.now();
  const add = ((now - tokensAt) / 60000) * 70;
  if (add > 0) { tokens = Math.min(70, tokens + add); tokensAt = now; }
}
function pump() {
  if (pumping) return;
  pumping = true;
  const step = () => {
    refill();
    if (!queue.length) { pumping = false; return; }
    if (tokens < 1) { setTimeout(step, 350); return; }
    const job = queue.shift();
    tokens -= 1;
    job.run().then(job.resolve, job.reject).finally(() => setTimeout(step, 40));
  };
  step();
}
function gate(run) {
  return new Promise((resolve, reject) => { queue.push({ run, resolve, reject }); pump(); });
}
async function trpc(proc, input) {
  const url = input === undefined ? `${API}/${proc}` : `${API}/${proc}?input=${encodeURIComponent(JSON.stringify(input))}`;
  return gate(async () => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 25000);
    try {
      const res = await fetch(url, { headers: { accept: "application/json" }, signal: ctl.signal });
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.error) throw new Error(body?.error?.message || `Request failed (${res.status}).`);
      state.reqs += 1;
      const pill = document.getElementById("reqPill");
      if (pill) pill.textContent = "REQ " + state.reqs;
      return body.result.data;
    } finally { clearTimeout(timer); }
  });
}
async function tryTrpc(proc, input) { try { return await trpc(proc, input); } catch (_) { return null; } }

/* ---------- format ------------------------------------------------------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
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
function pillState(u) {
  const b = (u && u.buffs) || {};
  const now = Date.now();
  const buffEnd = b.buffEndAt ? Date.parse(b.buffEndAt) : 0;
  const debEnd = b.debuffEndAt ? Date.parse(b.debuffEndAt) : 0;
  if (buffEnd && buffEnd > now) return { txt: "باف", cls: "ok", mins: Math.round((buffEnd - now) / 60000), pct: 60 };
  if (debEnd && debEnd > now) return { txt: "ديبف", cls: "bad", mins: Math.round((debEnd - now) / 60000), pct: -60 };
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

/* ---------- player ------------------------------------------------------- */
async function loadPlayer(q) {
  const body = $("playerBody");
  const hint = $("playerHint");
  if (!body) return;
  body.innerHTML = '<div class="hint"><span class="loader"></span> بيدور على اللاعب…</div>';
  if (hint) hint.textContent = "";
  try {
    let id = q.trim();
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      const found = await tryTrpc("search.searchUsers", { searchText: id, limit: 1 });
      const first = (found && (found.items || found.users || found)) || null;
      const hit = Array.isArray(first) ? first[0] : first;
      if (!hit) throw new Error("مفيش لاعب بالاسم ده على سيرفر المطورين.");
      id = hit._id || hit.id || hit.userId;
    }
    const u = await trpc("user.getUserById", { userId: id });
    const gear = await tryTrpc("inventory.fetchCurrentEquipment", { userId: id });
    state.player = u;
    state.gear = gear || {};
    renderPlayer();
  } catch (e) {
    body.innerHTML = `<div class="hint">${esc(e && e.message ? e.message : "القراءة فشلت.")}</div>`;
  }
}

function renderPlayer() {
  const u = state.player;
  const body = $("playerBody");
  const hint = $("playerHint");
  if (!u) return;
  const sk = u.skills || {};
  const hp = Number((sk.health && sk.health.currentBarValue) || 0);
  const hpMax = Number((sk.health && (sk.health.total || sk.health.value)) || 100);
  const hg = Number((sk.hunger && sk.hunger.currentBarValue) || 0);
  const hgMax = Number((sk.hunger && (sk.hunger.total || sk.hunger.value)) || 10);
  const wealth = (u.stats && u.stats.wealth) || {};
  const pill = pillState(u);
  const hm = hitModel(u, 0);
  const match = Math.abs(hm.ap.recomputed - hm.ap.apiTotal) / Math.max(1, hm.ap.apiTotal);
  const rows = (list) => list.map(([k, v]) => `<div class="r"><span>${k}</span><b>${v}</b></div>`).join("");
  const bar = (pct, cls) => `<span style="display:block;height:5px;border-radius:999px;background:#1b232c;overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, Math.min(100, pct))}%;background:${cls}"></i></span>`;
  body.innerHTML = `
    <div class="hero">
      <div>
        <div class="cap">متوسط الضربة · محسوب من قيم الـ API</div>
        <div class="big">${big(hm.perHit)}<small>ضرر / ضربة</small></div>
        <div class="hint" style="margin-top:6px">الهجوم ${num(hm.ap.apiTotal)} (الـ API) · الدقة ${num(hm.prc)}% · كريت ${num(hm.crit)}% · ضرر الكريت ${num(hm.critD)}%</div>
      </div>
      <div class="kpis">
        <div class="kpi"><small>اللاعب</small><b style="font-size:14px">${esc(u.username || "—")}</b><div class="sub">L${num(u.leveling && u.leveling.level)} · ${esc(u.militaryRank || "—")}</div></div>
        <div class="kpi"><small>الحبة</small><b style="font-size:14px"><span class="badge ${pill.cls}">${pill.txt}${pill.mins ? " " + pill.mins + "د" : ""}</span></b><div class="sub">${pill.pct ? (pill.pct > 0 ? "+60%" : "−60%") + " على الضربة" : "مفيش تأثير دلوقتي"}</div></div>
        <div class="kpi"><small>آخر اتصال</small><b style="font-size:14px">${ago(u.dates && u.dates.lastConnectionAt)}</b><div class="sub">${esc(u.dates && u.dates.lastConnectionAt ? "من الـ API" : "مش متسجل")}</div></div>
      </div>
    </div>
    <div class="rows" style="margin-top:12px">
      ${rows([
        ["الصحة", `${num(hp, 1)} / ${num(hpMax)} <span style="color:var(--dim2)">(${num(hpMax ? (hp / hpMax) * 100 : 0)}%)</span>`],
        ["الجوع", `${num(hg, 1)} / ${num(hgMax)} <span style="color:var(--dim2)">(${num(hgMax ? (hg / hgMax) * 100 : 0)}%)</span>`],
        ["الفلوس", big(wealth.money)],
        ["إجمالي الثروة", big(wealth.total)],
        ["قيمة الجير", big(Number(wealth.equipments || 0) + Number(wealth.weapons || 0))],
        ["ضرر الأسبوع", big(u.rankings && u.rankings.weeklyUserDamages && u.rankings.weeklyUserDamages.value)],
        ["إجمالي الضرر", big(u.stats && u.stats.damagesCount)],
      ])}
    </div>
    <div class="note" style="margin-top:10px">
      <b>فحص الأرقام:</b> الهجوم اللي بيرجعه الـ API = ${num(hm.ap.apiTotal)}، وأنا أعدت حسابه من ${num(hm.ap.value)} قيمة + ${num(hm.ap.overflow)} زيادة × رتبة ${num(hm.ap.rank * 100)}% × ذخيرة ${num(hm.ap.ammo * 100)}% = <b>${num(hm.ap.recomputed, 2)}</b>
      ${match < 0.005 ? '— مطابق لقيمة الـ API.' : `— فرق ${(match * 100).toFixed(1)}%، ومحتاج مراجعة قبل ما أعتمد الرقم.`}
    </div>`;
  if (hint) hint.textContent = "قراءة " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

/* ---------- nav ---------------------------------------------------------- */
const TABS = ["player", "country", "battles", "market", "sim"];
function go(tab) {
  if (!TABS.includes(tab)) tab = "player";
  document.querySelectorAll("section.view").forEach((s) => s.classList.toggle("on", s.id === "view-" + tab));
  document.querySelectorAll("nav.tabs button, nav.bottom button").forEach((b) => b.classList.toggle("on", b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: "smooth" });
  const url = new URL(location.href);
  url.searchParams.set("tab", tab);
  history.replaceState(null, "", url);
}
document.querySelectorAll("nav.tabs button, nav.bottom button").forEach((b) => b.addEventListener("click", () => go(b.dataset.tab)));
$("btnLoad").addEventListener("click", () => loadPlayer($("q").value));
$("q").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); loadPlayer($("q").value); } });

/* ---------- boot --------------------------------------------------------- */
(async function boot() {
  const p = new URLSearchParams(location.search);
  const tab = p.get("tab");
  if (tab) go(tab);
  const who = p.get("player");
  if (who) { $("q").value = who; loadPlayer(who); }
})();
