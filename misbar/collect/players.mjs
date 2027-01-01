#!/usr/bin/env node
/* Misbar — daily snapshot of every player on the WarEra Dev server.
 *
 *   node misbar/collect/players.mjs            (writes into misbar/data/)
 *
 * What it keeps, per player: level, skill levels, worn gear and its rolls,
 * lifetime and weekly damage, money, health and hunger, pill state, country,
 * unit, last connection. The store is keyed by the world's own start date
 * (a country's createdAt), so a Dev-server reset opens a new world instead of
 * mixing two of them: yesterday's file stays readable as the old world.
 *
 * It also keeps misbar/data/<world>/pills.json — every pill it actually saw,
 * with the time it saw it. A daily read alone would miss most pills (an 8-hour
 * buff taken at 20:00 has ended by a 04:00 read), so the workflow runs the
 * collector every six hours and each run appends what it sees.
 *
 * The API throttles around 100 requests a minute. Same-tick calls go out as one
 * batched tRPC request (the server counts a batch as one), and the loop waits
 * whenever the server's own ratelimit-remaining gets low.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = "https://apidev.warera.io/trpc/";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(HERE, "..", "data");
const BATCH = 10;
const PILL_KEEP = 40;          /* observations kept per player */
const UA = "misbar-collector/1.0 (+https://mohameda02271-maker.github.io/-raad-warera/misbar/)";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let requests = 0;
let remaining = 100;

async function hit(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const r = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
    requests += 1;
    const rem = Number(r.headers.get("ratelimit-remaining"));
    if (isFinite(rem)) remaining = rem;
    const reset = Number(r.headers.get("ratelimit-reset") || r.headers.get("retry-after") || 0);
    if (r.status === 429 || r.status === 503) { await sleep((isFinite(reset) && reset > 0 ? reset : 20) * 1000); continue; }
    const text = await r.text();
    if (!r.ok) throw new Error(`${r.status} ${text.slice(0, 160)}`);
    return JSON.parse(text);
  }
  throw new Error("rate limited four times in a row");
}

/* one batched tRPC call: [{path, input}, ...] -> [data, ...] in call order */
async function batch(calls) {
  const paths = calls.map((c) => c.path).join(",");
  const input = {};
  calls.forEach((c, i) => { input[String(i)] = c.input; });
  const url = `${BASE}${paths}?batch=1&input=${encodeURIComponent(JSON.stringify(input))}`;
  const out = await hit(url);
  const arr = Array.isArray(out) ? out : [out];
  return arr.map((row) => (row && row.result ? row.result.data : null));
}
async function one(path, input) {
  const url = `${BASE}${path}${input === undefined ? "" : "?input=" + encodeURIComponent(JSON.stringify(input))}`;
  const j = await hit(url);
  return j && j.result ? j.result.data : j;
}
/* stay well inside the server's own budget */
async function pace() {
  if (remaining <= 12) { await sleep(61000); remaining = 100; }
  else await sleep(500);
}

function fail(line) { console.error("collector stopped: " + line); process.exit(2); }
function isoDay(d = new Date()) { return d.toISOString().slice(0, 10); }
function worldId(startedAt) { return "world-" + String(startedAt).replace(/[^0-9]/g, "").slice(0, 12); }

const SKILLS = ["attack", "precision", "criticalChance", "criticalDamages", "armor", "dodge", "health", "hunger", "lootChance", "production", "energy", "companies", "management", "stamina"];
const SLOTS = ["weapon", "helmet", "chest", "pants", "gloves", "boots"];

function record(u, eq) {
  const sk = u.skills || {};
  const levels = {};
  SKILLS.forEach((k) => { levels[k] = Number((sk[k] || {}).level || 0); });
  const gear = {};
  SLOTS.forEach((slot) => { const it = eq && eq[slot]; if (it && it.code) gear[slot] = { c: it.code, s: it.skills || {}, st: Number(it.state || 0) }; });
  const b = u.buffs || {};
  return {
    n: u.username || "",
    c: u.country || "",
    mu: u.mu || "",
    lv: Number((u.leveling || {}).level || 0),
    sk: levels,
    g: gear,
    d: {
      t: Number((((u.rankings || {}).userDamages) || {}).value || 0),
      w: Number((((u.rankings || {}).weeklyUserDamages) || {}).value || 0),
    },
    m: Number((u.stats || {}).wealth || 0),
    hp: [Number((sk.health || {}).currentBarValue || 0), Number((sk.health || {}).total || 0)],
    hg: [Number((sk.hunger || {}).currentBarValue || 0), Number((sk.hunger || {}).total || 0)],
    p: {
      bc: b.buffCodes || [], be: b.buffEndAt || null,
      dc: b.debuffCodes || [], de: b.debuffEndAt || null,
      bp: Number((sk.attack || {}).buffsPercent || 0),
      dp: Number((sk.attack || {}).debuffsPercent || 0),
    },
    last: (u.dates || {}).lastConnectionAt || null,
  };
}

async function main() {
  const t0 = Date.now();
  const countries = await one("country.getAllCountries");
  if (!Array.isArray(countries) || !countries.length) throw new Error("no countries returned");
  const starts = countries.map((c) => c.createdAt).filter(Boolean).sort();
  const startedAt = starts[0] || null;
  const world = worldId(startedAt);
  const day = isoDay();

  /* every player id the server will list, country by country */
  const ids = new Set();
  let listFailures = 0;
  for (let i = 0; i < countries.length; i += BATCH) {
    const chunk = countries.slice(i, i + BATCH);
    const rows = await batch(chunk.map((c) => ({ path: "user.getUsersByCountry", input: { countryId: String(c._id), limit: 100 } })));
    rows.forEach((r) => {
      if (!r || !Array.isArray(r.items)) { listFailures += 1; return; }
      r.items.forEach((it) => ids.add(String(it._id || it)));
    });
    await pace();
  }

  /* the player documents and the worn gear, batched */
  const list = [...ids];
  const players = {};
  let missing = 0;
  for (let i = 0; i < list.length; i += BATCH) {
    const chunk = list.slice(i, i + BATCH);
    const calls = [];
    chunk.forEach((id) => {
      calls.push({ path: "user.getUserById", input: { userId: id } });
      calls.push({ path: "inventory.fetchCurrentEquipment", input: { userId: id } });
    });
    const rows = await batch(calls);
    chunk.forEach((id, k) => {
      const u = rows[k * 2];
      const eq = rows[k * 2 + 1];
      if (u && u.username) players[id] = record(u, eq);
      else missing += 1;
    });
    await pace();
  }

  const dir = path.join(DATA, world);
  fs.mkdirSync(dir, { recursive: true });
  const count = Object.keys(players).length;

  /* A thin run must not look like a real day. Three ways a run comes back thin:
     the server reset under us, the player list only half came back, or the player
     documents only half came back. Any of them stops here with one line and a
     non-zero exit, and nothing is written — no day file, no pill log — so a bad
     read can never be mistaken for "735 players stopped taking pills". */
  const worldAfter = await one("country.getAllCountries");
  const startsAfter = (Array.isArray(worldAfter) ? worldAfter : []).map((c) => c.createdAt).filter(Boolean).sort();
  const worldAfterId = worldId(startsAfter[0] || startedAt);
  if (worldAfterId !== world) fail(`world changed during the run (${world} -> ${worldAfterId}); nothing written`);
  const prevDays = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort();
  const prevDay = prevDays.filter((d) => d < day).pop();
  let baseline = 0;
  const readCount = (file) => { try { return Number(JSON.parse(fs.readFileSync(file, "utf8")).count) || 0; } catch (_) { return 0; } };
  if (prevDay) baseline = readCount(path.join(dir, `${prevDay}.json`));
  const todayFile = path.join(dir, `${day}.json`);
  if (fs.existsSync(todayFile)) baseline = Math.max(baseline, readCount(todayFile));
  if (listFailures > Math.ceil(countries.length * 0.1)) fail(`player list failed for ${listFailures} of ${countries.length} countries; nothing written`);
  if (missing > Math.max(5, Math.ceil(list.length * 0.1))) fail(`${missing} of ${list.length} player reads came back empty; nothing written`);
  if (baseline >= 50 && count < baseline * 0.6) fail(`only ${count} players read against ${baseline} last time; nothing written`);

  const snapshot = { world, startedAt, at: new Date().toISOString(), count, players };
  fs.writeFileSync(path.join(dir, `${day}.json`), JSON.stringify(snapshot));

  /* the pill log: append what this run saw, keep the last PILL_KEEP looks */
  const pillsPath = path.join(dir, "pills.json");
  let pills = { world, startedAt, players: {} };
  try { pills = JSON.parse(fs.readFileSync(pillsPath, "utf8")) || pills; } catch (_) {}
  if (!pills.players) pills.players = {};
  const at = snapshot.at;
  Object.entries(players).forEach(([id, p]) => {
    const cur = pills.players[id] || { n: p.n, c: p.c, mu: p.mu, h: [] };
    cur.n = p.n; cur.c = p.c; cur.mu = p.mu;
    if (p.p.be && Date.parse(p.p.be) > Date.now() - 3600 * 1000) {
      const seen = cur.h.some((e) => Math.abs(Date.parse(e[2]) - Date.parse(p.p.be)) < 60 * 1000);
      if (!seen) cur.h.push([at, p.p.bp, p.p.be, p.p.de || null]);
      cur.h = cur.h.slice(-PILL_KEEP);
    }
    pills.players[id] = cur;
  });
  pills.at = at;
  /* one line per run so a thin read is visible on the page instead of passing
     for a quiet day */
  pills.runs = (pills.runs || []).concat([[at, count, list.length]]).slice(-60);
  fs.writeFileSync(pillsPath, JSON.stringify(pills));

  /* the index the page reads first */
  const index = { worlds: [] };
  const indexPath = path.join(DATA, "index.json");
  try { index.worlds = (JSON.parse(fs.readFileSync(indexPath, "utf8")) || {}).worlds || []; } catch (_) {}
  const days = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).map((f) => f.slice(0, 10)).sort();
  const w = index.worlds.find((x) => x.id === world) || { id: world };
  w.startedAt = startedAt;
  w.days = days;
  w.latest = days[days.length - 1];
  w.count = snapshot.count;
  w.at = at;
  index.worlds = index.worlds.filter((x) => x.id !== world).concat([w]).sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
  index.updatedAt = at;
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 0));

  const buffed = Object.values(players).filter((p) => p.p.be && Date.parse(p.p.be) > Date.now()).length;
  console.log(JSON.stringify({ world, day, players: snapshot.count, buffedNow: buffed, requests, seconds: Math.round((Date.now() - t0) / 1000) }));
}

main().catch((e) => { console.error("collector failed:", e.message); process.exit(1); });
