// RAAD war server — multiplayer, no bots. Zero deps, Node 22.12+.
// Sleep-tolerant: all time-based state is computed lazily from timestamps.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFS, PATHS, NEIGHBORS } from './gamedata.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = process.env.DATA_FILE || path.join(ROOT, 'data.json');
const PORT = Number(process.env.PORT) || 8080; // Railway injects PORT; 8080 is just the local fallback
const VERSION = '2.0.0';
// The world stays locked until the owner claims the admin account with this secret.
// If the env var is missing, a one-time secret is generated and printed to the log,
// so a public URL can never hand admin to a stranger.
const ADMIN_SECRET = process.env.ADMIN_SECRET || crypto.randomBytes(4).toString('hex');
if (!process.env.ADMIN_SECRET) console.log('ADMIN_SECRET not set — one-time owner secret:', ADMIN_SECRET);

try { fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true }); } catch (e) { console.log('data dir not creatable:', e.message); }
let db = { users: {}, sessions: {}, countries: {}, wars: {}, warSeq: 0, log: [], speed: 1, market: [], marketSeq: 0 };
try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch {}
if (!db.speed) db.speed = 1;
if (!db.alliances) { db.alliances = {}; db.allySeq = 0; }
if (!db.market) { db.market = []; db.marketSeq = 0; }
if (!db.chat) db.chat = {};
if (!db.companies) { db.companies = {}; db.coSeq = 0; }
if (!db.coSeq) db.coSeq = 0;
let dirty = false;
const save = () => {
    if (!dirty) return;
    dirty = false;
    try {
        fs.writeFileSync(DATA_FILE + '.tmp', JSON.stringify(db));
        fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
    } catch (e) {
        dirty = true; // keep retrying instead of crashing the world
        console.log('save failed:', e.message);
    }
};
setInterval(save, 4000).unref();
process.on('SIGTERM', () => { dirty = true; save(); process.exit(0); });
const mark = () => { dirty = true; };

// ---------- rules ----------
const REGEN = 0.10;                       // of bar max, per hour
const WORK = { energy: 10, salary: 50, tax: 0.10, xp: 10 };
const HIT = { health: 10, xp: 2 };
const WAR_BASE_THRESHOLD = 5000;
const COMPANY = { price: 500, income: 5 }; // legacy single-company price (old worlds)

// ---------- batch 2: companies with employees, recipes, laws, daily streaks ----------
const CO_TYPES = {
    mine: { name: 'منجم حديد', icon: '⛏', cost: 600, good: 'iron', per: 6, desc: 'كل وردية: 6 حديد لصاحب الشركة' },
    farm: { name: 'مزرعة قمح', icon: '🌾', cost: 500, good: 'wheat', per: 8, desc: 'كل وردية: 8 قمح لصاحب الشركة' },
    workshop: { name: 'ورشة ذخيرة', icon: '🔧', cost: 900, good: 'ammo', per: 3, desc: 'كل وردية: 3 ذخيرة متوسطة لصاحب الشركة' },
};
const coMaxEmp = (owner) => 3 + (owner.skills.companies || 0) + (owner.skills.management || 0);
const CO_SLOTS = (p) => 3 + (p.skills.companies || 0);
// recipes: raw goods -> usable items. Every recipe runs on your own factory output.
const RECIPES = [
    { id: 'bread', name: 'عيش', icon: '🍞', needs: { wheat: 2 }, gives: '1 عيش (+10 صحة)' },
    { id: 'meal', name: 'وجبة', icon: '🍲', needs: { wheat: 3 }, gives: '1 وجبة (+20 صحة)' },
    { id: 'feast', name: 'وليمة', icon: '🍖', needs: { wheat: 8 }, gives: '1 وليمة (+30 صحة)' },
    { id: 'ammo:light', name: 'ذخيرة خفيفة', icon: '🔸', needs: { iron: 2 }, gives: '1 ذخيرة +10% ضرر' },
    { id: 'ammo:mid', name: 'ذخيرة متوسطة', icon: '🔹', needs: { iron: 3 }, gives: '1 ذخيرة +20% ضرر' },
    { id: 'ammo:heavy', name: 'ذخيرة ثقيلة', icon: '🔶', needs: { iron: 5 }, gives: '1 ذخيرة +40% ضرر' },
];
// laws: proposed by a citizen, open 24h, all citizens vote. Passes with yes > no and enough votes.
const LAWS = {
    tax10: { name: 'ضريبة دخل 10%', tag: 'اقتصاد', desc: 'تخفيض ضريبة الدخل على كل مواطن', effect: { taxRate: 0.10 } },
    tax20: { name: 'ضريبة دخل 20%', tag: 'اقتصاد', desc: 'رفع ضريبة الدخل لتغطية الخزينة', effect: { taxRate: 0.20 } },
    tax30: { name: 'ضريبة دخل 30%', tag: 'اقتصاد', desc: 'ضريبة حرب عالية على الدخل', effect: { taxRate: 0.30 } },
    mkt0: { name: 'إلغاء ضريبة السوق', tag: 'سوق', desc: 'صفر ضريبة على البيع في السوق', effect: { marketTax: 0 } },
    mkt10: { name: 'ضريبة سوق 10%', tag: 'سوق', desc: '10% على كل بيعة في السوق للخزينة', effect: { marketTax: 0.10 } },
    wage40: { name: 'حد أدنى للأجور 40 ج', tag: 'عمل', desc: 'مفيش شركة تدفع أقل من 40 ج للوردية', effect: { minWage: 40 } },
    wage70: { name: 'حد أدنى للأجور 70 ج', tag: 'عمل', desc: 'حماية للعمال: أقل أجر 70 ج للوردية', effect: { minWage: 70 } },
    grant: { name: 'منحة مواطنة 100 ج', tag: 'خزينة', desc: 'الخزينة تدفع 100 ج لكل مواطن مرة واحدة', effect: { grant: 100 } },
    conscript: { name: 'التجنيد الإجباري', tag: 'حرب', desc: '+15% ضرر لكل مواطن لمدة 48 ساعة', effect: { warBonus: 0.15, warBonusHours: 48 } },
};
const LAW_VOTE_MS = Number(process.env.LAW_VOTE_MS) || 24 * 3600000; // 24h; env override only for local tests
const DAILY = { base: 60, step: 20, xp: 15 };
// factories: the player builds these on his land; upkeep per hour, goods per hour.
// chain: mine -> iron -> (craft weapons/ammo, ammo plant, war supply); farm -> wheat -> meals
const FACTORIES = {
    mine: { name: 'منجم حديد', price: 300, out: 5, upkeep: 3, good: 'iron', desc: 'ينتج 5 حديد/ساعة لكل مستوى' },
    farm: { name: 'مزرعة قمح', price: 200, out: 8, upkeep: 2, good: 'wheat', desc: 'ينتج 8 قمح/ساعة لكل مستوى' },
    ammolab: { name: 'معمل ذخيرة', price: 800, out: 3, upkeep: 5, ammo: 'mid', consumesIron: 4, desc: 'يحوّل 4 حديد لـ 3 ذخيرة متوسطة/ساعة لكل مستوى' },
};
const FACTORY_MAX_LEVEL = 5;
const factoryCap = (p) => 2 + (p.skills.management || 0);
const factoryUpgradeCost = (f) => FACTORIES[f.type].price * f.level;
const CRAFT_AMMO_IRON = { light: 2, mid: 3, heavy: 5 };
const CRAFT_MEAL_WHEAT = 3;
const weaponIronCost = (i) => Math.ceil(WEAPONS[i].price / 20);
const SUPPLY = { iron: { amount: 10, points: 60 }, heavy: { amount: 5, points: 150 } }; // war supply donations
const FOODS = {
    bread: { name: 'عيش', price: 10, heal: 10 },
    meal: { name: 'وجبة', price: 25, heal: 20 },
    feast: { name: 'وليمة', price: 45, heal: 30 },
};
const WEAPONS = [
    { name: 'خنجر', price: 0, atk: 30, crit: 3 },
    { name: 'مسدس', price: 200, atk: 55, crit: 8 },
    { name: 'بندقية', price: 600, atk: 80, crit: 13 },
    { name: 'قناصة', price: 1500, atk: 115, crit: 18 },
    { name: 'دبابة', price: 4000, atk: 155, crit: 30 },
    { name: 'مقاتلة', price: 9000, atk: 260, crit: 45 },
];
const ARMORS = [ // reduces the health cost per hit
    { name: 'ملابس عادية', price: 0, armor: 0 },
    { name: 'سترة جلد', price: 150, armor: 5 },
    { name: 'سترة واقية', price: 500, armor: 12 },
    { name: 'درع ميداني', price: 1200, armor: 20 },
    { name: 'درع متقدم', price: 3000, armor: 32 },
    { name: 'درع أسطوري', price: 8000, armor: 50 },
];
const CASES = [
    {
        id: 'war', name: 'صندوق الحرب', icon: '📦', price: 300,
        table: [
            { w: 26, kind: 'money', min: 120, max: 420, label: 'فلوس' },
            { w: 22, kind: 'ammo', label: 'ذخيرة مشكلة' },
            { w: 24, kind: 'weapon', tiers: [1, 2, 3] },
            { w: 12, kind: 'armor', tiers: [1, 2, 3] },
            { w: 10, kind: 'weapon', tiers: [4] },
            { w: 4, kind: 'armor', tiers: [4] },
            { w: 2, kind: 'weapon', tiers: [5] },
        ],
    },
    {
        id: 'gold', name: 'الصندوق الذهبي', icon: '🎁', price: 1200,
        table: [
            { w: 20, kind: 'money', min: 500, max: 1600, label: 'فلوس' },
            { w: 10, kind: 'sp', n: 3, label: '3 نقاط مهارة' },
            { w: 30, kind: 'weapon', tiers: [3, 4] },
            { w: 18, kind: 'armor', tiers: [3, 4] },
            { w: 16, kind: 'weapon', tiers: [5] },
            { w: 6, kind: 'armor', tiers: [5] },
        ],
    },
];
const AMMOS = {
    light: { name: 'خفيفة +10%', price: 15, bonus: 0.10 },
    mid: { name: 'متوسطة +20%', price: 30, bonus: 0.20 },
    heavy: { name: 'ثقيلة +40%', price: 55, bonus: 0.40 },
};
const SKILLS = [
    { id: 'attack', name: 'هجوم', side: 'war' }, { id: 'precision', name: 'دقة', side: 'war' },
    { id: 'crit', name: 'فرصة كريت', side: 'war' }, { id: 'critdmg', name: 'ضرر كريت', side: 'war' },
    { id: 'armor', name: 'درع', side: 'war' }, { id: 'dodge', name: 'مراوغة', side: 'war' },
    { id: 'production', name: 'إنتاجية', side: 'eco' }, { id: 'companies', name: 'شركات', side: 'eco' },
    { id: 'management', name: 'إدارة', side: 'eco' },
];
const SKILL_MAX = 10;
const LEVEL_MAX = 50;
const levelXp = (lvl) => lvl * 100;
// missions: dailies reset on the server day tick; story missions are one-time.
// stat counters: lifetime in p.mStats, today's in p.mDaily. Rewards auto-grant on completion.
const MISSIONS = [
    { id: 'd-work', daily: true, name: 'اشتغل 3 مرات', stat: 'work', target: 3, reward: { money: 50, xp: 30, sp: 1 } },
    { id: 'd-goods', daily: true, name: 'انتج 20 خامة من مصانعك', stat: 'goods', target: 20, reward: { money: 40, xp: 20, sp: 1 } },
    { id: 'd-craft', daily: true, name: 'اصنع أي حاجة', stat: 'crafts', target: 1, reward: { money: 30, xp: 20, sp: 1 } },
    { id: 'd-hits', daily: true, name: 'أصب 10 ضربات في الحرب', stat: 'hits', target: 10, reward: { money: 60, xp: 40, sp: 1 } },
    { id: 'd-supply', daily: true, name: 'زوّد المجهود الحربي مرة', stat: 'supply', target: 1, reward: { money: 40, xp: 30, sp: 1 } },
    { id: 'w-hits', weekly: true, name: 'أصب 100 ضربة في الأسبوع', stat: 'hits', target: 100, reward: { money: 400, xp: 250, sp: 3 } },
    { id: 'w-dmg', weekly: true, name: 'سبب 50 ألف ضرر في الأسبوع', stat: 'dmg', target: 50000, reward: { money: 500, xp: 300, sp: 3 } },
    { id: 'w-work', weekly: true, name: 'اشتغل 15 مرة في الأسبوع', stat: 'work', target: 15, reward: { money: 300, xp: 200, sp: 2 } },
    { id: 'w-supply', weekly: true, name: 'زوّد المجهود الحربي 5 مرات', stat: 'supply', target: 5, reward: { money: 250, xp: 150, sp: 2 } },
    { id: 's-dmg1', name: 'سبب 100 ألف ضرر إجمالي', stat: 'dmg', target: 100000, reward: { money: 500, xp: 400, sp: 4 } },
    { id: 's-dmg2', name: 'سبب مليون ضرر إجمالي', stat: 'dmg', target: 1000000, reward: { money: 2000, xp: 1000, sp: 6 } },
    { id: 's-factory', name: 'ابنِ أول مصنع', stat: 'factoriesBuilt', target: 1, reward: { money: 100, xp: 50, sp: 2 } },
    { id: 's-skill', name: 'طوّر أي مهارة', stat: 'skillsUp', target: 1, reward: { money: 50, xp: 30, sp: 1 } },
    { id: 's-weapon', name: 'اصنع سلاح من الحديد', stat: 'weaponsCrafted', target: 1, reward: { money: 150, xp: 100, sp: 2 } },
    { id: 's-hits', name: 'أصب 100 ضربة في الحروب', stat: 'hits', target: 100, reward: { money: 300, xp: 200, sp: 3 } },
    { id: 's-goods', name: 'انتج 200 خامة', stat: 'goods', target: 200, reward: { money: 250, xp: 150, sp: 3 } },
    { id: 's-prez', name: 'ابقى رئيس دولتك', stat: 'pres', target: 1, reward: { money: 200, xp: 150, sp: 2 } },
];
const todayStr = () => new Date().toISOString().slice(0, 10);
const weekStr = () => { const d = new Date(); const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3); const first = new Date(Date.UTC(t.getUTCFullYear(), 0, 4)); return t.getUTCFullYear() + '-W' + String(1 + Math.round((t - first) / 6048e5)).padStart(2, '0'); };
function bumpStat(p, stat, n) {
    p.mStats[stat] = (p.mStats[stat] || 0) + n;
    p.mDaily[stat] = (p.mDaily[stat] || 0) + n;
    if (p.mWeekly) p.mWeekly[stat] = (p.mWeekly[stat] || 0) + n;
}
const mBucket = (p, m) => m.daily ? [p.mDaily, p.mDailyDone] : m.weekly ? [p.mWeekly, p.mWeeklyDone] : [p.mStats, p.mStoryDone];
function checkMissions(p) {
    const done = [];
    for (const m of MISSIONS) {
        const [cnt, list] = mBucket(p, m);
        if (list.includes(m.id)) continue;
        const cur = cnt[m.stat] || 0;
        if (cur >= m.target) {
            list.push(m.id);
            p.money += m.reward.money; p.xp += m.reward.xp; p.skillPoints += m.reward.sp;
            gainXp(p);
            logLine(`${p.name} كمّل مهمة «${m.name}»`);
            done.push(m.name);
        }
    }
    if (done.length) mark();
    return done;
}

// ---------- model ----------
function newPlayer(name, admin) {
    return {
        name, country: null, money: 100, xp: 0, level: 1, skillPoints: 4, admin: !!admin,
        skills: { attack: 0, precision: 0, crit: 0, critdmg: 0, armor: 0, dodge: 0, production: 0, companies: 0, management: 0 },
        bars: { health: 100, hunger: 100, energy: 100 },
        weapon: 0, armorGear: 0, ammo: { light: 0, mid: 0, heavy: 0 },
        foods: { bread: 1, meal: 0, feast: 0 }, companiesOwned: 0,
        goods: { iron: 0, wheat: 0 }, factories: [], factSeq: 0,
        job: null, coMigrated: true, streak: { count: 0, last: null },
        totalDamage: 0, lastTick: Date.now(),
    };
}
function ensureCountry(id) {
    if (!db.countries[id]) db.countries[id] = {
        id, treasury: 200, president: null,
        election: { candidates: [], votes: {}, closesAt: null },
        regions: Object.fromEntries(DEFS[id].regions.map(r => [r.id, id])),
        defenseBonus: {}, lastTick: Date.now(),
    };
    const c = db.countries[id];
    if (!c.offices) c.offices = {};            // office key -> player name
    if (!c.clogs) c.clogs = [];               // country feed: who did what
    if (c.taxRate == null) c.taxRate = 0.15;  // income tax, economy minister
    if (!c.swornEnemy) c.swornEnemy = null;
    if (!c.parties) { c.parties = []; c.partySeq = 0; }
    if (!c.resist) c.resist = {};             // occupied-region resistance (on the home country)
    if (!c.dev) c.dev = {};                   // development budget per region
    if (!c.hist) c.hist = [];                 // daily snapshots for stat cards
    if (!c.unit) c.unit = { name: 'الوحدة الرسمية', focusWar: null, members: [] };
    if (c.marketTax == null) c.marketTax = 0.05;  // market sales tax, set by law
    if (c.minWage == null) c.minWage = 0;         // wage floor, set by law
    if (!c.laws) { c.laws = []; c.lawSeq = 0; }
    if (c.warBonus == null) c.warBonus = null;
    return c;
}
function citizens(id) { return Object.values(db.users).filter(u => u.player.country === id).map(u => u.player); }
const OFFICES = { defense: 'وزير الدفاع', economy: 'وزير الاقتصاد', foreign: 'وزير الخارجية', staff: 'رئيس الأركان', interior: 'وزير الداخلية' };
function clog(cid, msg) {
    const c = db.countries[cid]; if (!c) return;
    if (!c.clogs) c.clogs = [];
    c.clogs.unshift({ t: Date.now(), msg });
    if (c.clogs.length > 40) c.clogs.length = 40;
    mark();
}
function govOK(p, cid, ...offices) { // president or the named office holder, own country only
    if (p.country !== cid) return false;
    const c = db.countries[cid]; if (!c) return false;
    if (c.president === p.name) return true;
    return offices.some(o => c.offices[o] === p.name);
}
const countryDamage = (id) => citizens(id).reduce((a, pl) => a + (pl.totalDamage || 0), 0);
function congress(c) { // 20 seats split proportionally by party membership
    const SEATS = 20;
    const lists = c.parties.map(pt => ({ ...pt, n: pt.members.length }));
    const total = lists.reduce((a, pt) => a + pt.n, 0);
    if (!total) return { seats: [], majority: 0, total: SEATS };
    let seats = lists.map(pt => ({ id: pt.id, name: pt.name, color: pt.color, members: pt.members, raw: pt.n / total * SEATS }));
    seats.forEach(s => s.seats = Math.floor(s.raw));
    let left = SEATS - seats.reduce((a, s) => a + s.seats, 0);
    seats.sort((a, b) => (b.raw - b.seats) - (a.raw - a.seats));
    for (let i = 0; left > 0 && i < seats.length; i++, left--) seats[i].seats++;
    seats.sort((a, b) => b.seats - a.seats);
    return { seats, majority: seats[0] ? seats[0].seats : 0, total: SEATS };
}
function countryWars(id) { return Object.values(db.wars).filter(w => !w.over && (w.from === id || w.to === id)); }
function allianceOf(cid) { return Object.values(db.alliances).find(a => a.members.includes(cid)) || null; }
// which side a player fights on: his own country's side, or an ally's side once allies are called in
function warSide(p, w) {
    if (p.country === w.from) return 'att';
    if (p.country === w.to) return 'def';
    if (w.alliesCalled) {
        const al = allianceOf(p.country);
        if (al && al.members.includes(w.from)) return 'att';
        if (al && al.members.includes(w.to)) return 'def';
    }
    return null;
}

// military ranks: named tiers by lifetime damage. Old saves migrate in place — totalDamage is untouched.
const RANKS = [
    { name: 'مجند', icon: '🎖', dmg: 0, bonus: 0 },
    { name: 'جندي', icon: '🎖', dmg: 10e3, bonus: 0.02 },
    { name: 'عريف', icon: '🎖', dmg: 50e3, bonus: 0.045 },
    { name: 'رقيب', icon: '🎖', dmg: 150e3, bonus: 0.07 },
    { name: 'مساعد أول', icon: '🎖', dmg: 400e3, bonus: 0.10 },
    { name: 'ملازم', icon: '⭐', dmg: 875e3, bonus: 0.1375 },
    { name: 'ملازم أول', icon: '⭐', dmg: 1.5e6, bonus: 0.16 },
    { name: 'نقيب', icon: '⭐', dmg: 4e6, bonus: 0.185 },
    { name: 'رائد', icon: '⭐', dmg: 10e6, bonus: 0.21 },
    { name: 'مقدم', icon: '🌟', dmg: 25e6, bonus: 0.24 },
    { name: 'عقيد', icon: '🌟', dmg: 50e6, bonus: 0.27 },
    { name: 'عميد', icon: '🌟', dmg: 100e6, bonus: 0.31 },
    { name: 'لواء', icon: '💫', dmg: 300e6, bonus: 0.375 },
    { name: 'فريق', icon: '💫', dmg: 600e6, bonus: 0.42 },
    { name: 'مشير', icon: '👑', dmg: 1e9, bonus: 0.50 },
];
function rankOf(d) { let i = 0; for (let k = 0; k < RANKS.length; k++) if (d >= RANKS[k].dmg) i = k; return i; }
function rankBonus(p) { return RANKS[rankOf(p.totalDamage)].bonus; }
const barMax = (p, b) => 100 + (p.skills[b] || 0) * 10;

function tickPlayer(p) {
    // migration for worlds saved before factories existed
    if (!p.inv) { // inventory: owned gear counts; equipped piece stays counted inside
        p.inv = { weapons: {}, armors: {} };
        if (p.weapon > 0) p.inv.weapons[p.weapon] = 1;
        if (p.armorGear > 0) p.inv.armors[p.armorGear] = 1;
    }
    if (!p.goods) p.goods = { iron: 0, wheat: 0 };
    if (!p.factories) { p.factories = []; p.factSeq = 0; }
    // migration + daily reset for missions
    if (!p.notifs) p.notifs = [];
    if (!p.mStats) p.mStats = {};
    if (p.mStats.dmg === undefined && p.totalDamage) p.mStats.dmg = p.totalDamage; // seed new dmg counter from history
    if (!p.mStoryDone) p.mStoryDone = [];
    if (!p.mDailyDone) p.mDailyDone = [];
    if (!p.mDaily || p.mDaily.date !== todayStr()) { p.mDaily = { date: todayStr() }; p.mDailyDone = []; }
    if (!p.mWeeklyDone) p.mWeeklyDone = [];
    if (!p.mWeekly || p.mWeekly.week !== weekStr()) { p.mWeekly = { week: weekStr() }; p.mWeeklyDone = []; }
    const now = Date.now();
    const hours = (now - p.lastTick) / 3600000 * db.speed;
    if (hours <= 0) return;
    p.lastTick = now;
    for (const b of ['health', 'hunger', 'energy']) {
        const max = barMax(p, b);
        p.bars[b] = Math.min(max, p.bars[b] + max * REGEN * hours);
    }
    // companies are real businesses now (batch 2). Old worlds stored only a count — turn each into a mine.
    if (!p.coMigrated) {
        const legacyCos = p.companiesOwned || 0;   // capture first: createCompany rewrites the count
        for (let i = 0; i < legacyCos; i++) createCompany(p, 'mine');
        p.coMigrated = true;
        p.companiesOwned = Object.values(db.companies).filter(c => c.owner === p.name).length;
    }
    // factories: pay upkeep, then produce. Can't cover upkeep -> the plant sits idle.
    for (const f of p.factories) {
        const def = FACTORIES[f.type];
        if (!def) continue;
        const up = def.upkeep * f.level * hours;
        if (p.money < up) continue;
        p.money -= up;
        const boost = 1 + (p.skills.production || 0) * 0.10;
        if (def.ammo) {
            const needIron = def.consumesIron * f.level * hours;
            const got = Math.min(p.goods.iron, needIron);
            p.goods.iron -= got;
            p.ammo[def.ammo] += def.out * f.level * hours * boost * (needIron > 0 ? got / needIron : 0);
        } else {
            const made = def.out * f.level * hours * boost;
            p.goods[def.good] += made;
            bumpStat(p, 'goods', made);
        }
    }
    checkMissions(p);
    mark();
}
function tickCountry(c) {
    const now = Date.now();
    const hours = (now - c.lastTick) / 3600000 * db.speed;
    if (hours <= 0) return;
    c.lastTick = now;
    for (const r of DEFS[c.id].regions) {
        if (c.regions[r.id] === c.id) { c.treasury += r.income * hours; continue; }
        // occupied home region: resistance builds; at 100 the region revolts back
        c.resist[r.id] = (c.resist[r.id] || 0) + hours * 2;
        if (c.resist[r.id] >= 100) {
            c.regions[r.id] = c.id; c.resist[r.id] = 0;
            logLine(`مقاومة ${r.name} انتصرت — الإقليم رجع لـ ${DEFS[c.id].name}`);
        }
    }
    const lastSnap = c.hist[c.hist.length - 1];
    if (!lastSnap || now - lastSnap.t >= 24 * 3600000) {
        c.hist.push({ t: now, dmg: countryDamage(c.id), pop: citizens(c.id).length, dev: Object.values(c.dev).reduce((a, v) => a + v, 0) });
        if (c.hist.length > 30) c.hist.shift();
    }
    mark();
}
function gainXp(p) {
    while (p.xp >= levelXp(p.level) && p.level < LEVEL_MAX) { p.xp -= levelXp(p.level); p.level++; p.skillPoints += 4; }
    if (p.level >= LEVEL_MAX) p.xp = Math.min(p.xp, levelXp(LEVEL_MAX) - 1);
}
function logLine(s) { db.log.unshift({ ts: Date.now(), msg: s }); db.log = db.log.slice(0, 50); mark(); }
function notify(name, text) {
    const u = db.users[name];
    if (!u) return;
    if (!u.player.notifs) u.player.notifs = [];
    u.player.notifs.unshift({ ts: Date.now(), text, read: false });
    u.player.notifs = u.player.notifs.slice(0, 30);
    mark();
}
function notifyCountry(cid, text, roles) { // roles: null = all citizens, else office keys + 'president'
    for (const u of Object.values(db.users)) {
        const q = u.player;
        if (q.country !== cid) continue;
        if (roles) {
            const c = db.countries[cid];
            const isTarget = (roles.includes('president') && c.president === q.name) || roles.some(r => c.offices[r] === q.name);
            if (!isTarget) continue;
        }
        notify(q.name, text);
    }
}
function chatAdd(chan, p, text) {
    if (!db.chat[chan]) db.chat[chan] = [];
    db.chat[chan].unshift({ name: p.name, cid: p.country, lvl: p.level, text: String(text).slice(0, 200), ts: Date.now() });
    db.chat[chan] = db.chat[chan].slice(0, 40);
    mark();
}

function hitDamage(p, ammoKind) {
    const w = WEAPONS[p.weapon];
    const missed = Math.random() * 100 >= 50 + p.skills.precision * 5;
    const buff = 0.9 + Math.random() * 0.2;
    let dmg = (p.skills.attack * 4 + w.atk) * (1 + (ammoKind ? AMMOS[ammoKind].bonus : 0)) * (1 + rankBonus(p)) * buff;
    const cc = p.country && db.countries[p.country];
    if (cc && cc.warBonus && cc.warBonus.until > Date.now()) dmg *= 1 + cc.warBonus.mult; // conscription law
    let crit = false;
    if (!missed && Math.random() * 100 < w.crit + p.skills.crit * 2) {
        crit = true; dmg *= 2 * (1 + p.skills.critdmg * 0.05);
    }
    if (missed) dmg = 0;
    return { dmg: Math.round(dmg), crit, missed };
}

// battles: best-of-3 rounds; each round is a race to 300 terrain. Every tick (2 min,
// scaled by world speed) the side with more damage in the window takes terrain
// (1-6, scaling with the leader's total). Defender wins ties. Old walls become round-1 defender terrain.
const BATTLE = { tickMs: 120000, terrainWin: 300, roundsToWin: 2 };
const ORDER_BONUS = { 1: 0.05, 2: 0.10, 3: 0.15 };
const ORDER_COST = { 1: 100, 2: 250, 3: 500 };
const terrainGain = (lead) => lead < 100 ? 1 : lead < 200 ? 2 : lead < 300 ? 3 : lead < 400 ? 4 : lead < 500 ? 5 : 6;
function migrateWar(w) {
    if (!w.rounds) {
        w.rounds = [{ tickAtt: 0, tickDef: 0, poolAtt: 0, poolDef: 0, terrAtt: 0, terrDef: 0 }];
        w.roundWins = { att: 0, def: 0 };
        w.tickAt = Date.now();
    }
    if (!w.orders) w.orders = {};
    if (!w.contrib) w.contrib = {};
    if (!w.hits) w.hits = [];      // live hit feed, newest last
    if (!w.sideOf) w.sideOf = {};  // player -> 'att'|'def' (first action fixes the side)
    return w;
}
const roundOf = (w) => w.rounds[w.rounds.length - 1];
const regionName = (w) => DEFS[w.to].regions.find(r => r.id === w.regionId)?.name || w.regionId;
function endBattle(w, side) {
    w.over = side === 'att' ? 'won' : 'lost';
    const def = db.countries[w.to];
    const rName = regionName(w);
    if (side === 'att') {
        def.regions[w.regionId] = w.from;
        logLine(`${DEFS[w.from].name} احتلت ${rName} من ${DEFS[w.to].name}`);
    } else {
        logLine(`${DEFS[w.to].name} صدّت هجوم ${DEFS[w.from].name} على ${rName}`);
    }
    mark();
}
function resolveWar(w) {
    if (w.over) return;
    migrateWar(w);
    const tick = Math.max(100, BATTLE.tickMs / db.speed);
    const now = Date.now();
    let guard = 0;
    while (!w.over && guard++ < 5000) {
        const r = roundOf(w);
        if (r.terrAtt >= BATTLE.terrainWin || r.terrDef >= BATTLE.terrainWin) {
            const attWon = r.terrAtt >= BATTLE.terrainWin;
            w.roundWins[attWon ? 'att' : 'def']++;
            logLine(`${DEFS[attWon ? w.from : w.to].name} حسمت الجولة ${w.rounds.length} في حرب ${regionName(w)}`);
            if (w.roundWins.att >= BATTLE.roundsToWin || w.roundWins.def >= BATTLE.roundsToWin) {
                endBattle(w, w.roundWins.att >= BATTLE.roundsToWin ? 'att' : 'def');
                break;
            }
            w.rounds.push({ tickAtt: 0, tickDef: 0, poolAtt: 0, poolDef: 0, terrAtt: 0, terrDef: 0, contrib: {} });
            continue;
        }
        if (now >= w.endsAt) {
            if (w.roundWins.att !== w.roundWins.def) endBattle(w, w.roundWins.att > w.roundWins.def ? 'att' : 'def');
            else if (r.terrAtt !== r.terrDef) endBattle(w, r.terrAtt > r.terrDef ? 'att' : 'def');
            else endBattle(w, 'def');
            break;
        }
        if (now < w.tickAt + tick) break;
        w.tickAt += tick;
        if (r.tickAtt === 0 && r.tickDef === 0) continue; // no damage, no movement
        const side = r.tickAtt > r.tickDef ? 'att' : 'def'; // ties to defender
        const gain = terrainGain(Math.max(r.tickAtt, r.tickDef));
        if (side === 'att') r.terrAtt += gain; else r.terrDef += gain;
        r.tickAtt = 0; r.tickDef = 0;
        mark();
    }
}

// election: run unopposed -> instant president; contested -> 24h vote
function runForPresident(p) {
    const c = db.countries[p.country];
    const el = c.election;
    if (c.president === p.name) return { error: 'أنت الرئيس بالفعل' };
    if (!el.candidates.includes(p.name)) el.candidates.push(p.name);
    if (!c.president && el.candidates.length === 1) {
        c.president = p.name;
        c.election = { candidates: [], votes: {}, closesAt: null };
        logLine(`${p.name} أصبح رئيس ${DEFS[c.id].name} بدون منافس`);
        bumpStat(p, 'pres', 1);
        checkMissions(p);
        mark();
        return { ok: true, president: true };
    }
    if (!el.closesAt) el.closesAt = Date.now() + 24 * 3600000;
    mark();
    return { ok: true, president: false };
}
function settleElection(c) {
    const el = c.election;
    if (!el.closesAt || Date.now() < el.closesAt) return;
    const tally = {};
    for (const v of Object.values(el.votes)) tally[v] = (tally[v] || 0) + 1;
    let winner = null, best = -1;
    for (const cand of el.candidates) {
        const n = tally[cand] || 0;
        if (n > best) { best = n; winner = cand; }
    }
    if (winner) {
        c.president = winner;
        logLine(`${winner} فاز برئاسة ${DEFS[c.id].name} (${best} صوت)`);
        const wp = db.users[winner] && db.users[winner].player;
        if (wp) { bumpStat(wp, 'pres', 1); checkMissions(wp); }
    }
    c.election = { candidates: [], votes: {}, closesAt: null };
    mark();
}

// ---------- batch 2 helpers: companies, laws, daily ----------
function createCompany(owner, type, name) {
    const def = CO_TYPES[type] || CO_TYPES.mine;
    const co = {
        id: ++db.coSeq, owner: owner.name, country: owner.country,
        name: String(name || def.name).slice(0, 24), type, wage: 40,
        employees: [], created: Date.now(), totalOut: 0,
    };
    db.companies[co.id] = co;
    owner.companiesOwned = Object.values(db.companies).filter(c => c.owner === owner.name).length;
    mark();
    return co;
}
function coPublic(co) {
    const owner = db.users[co.owner] ? db.users[co.owner].player : null;
    const def = CO_TYPES[co.type] || CO_TYPES.mine;
    return {
        id: co.id, name: co.name, type: co.type, icon: def.icon, typeName: def.name,
        owner: co.owner, country: co.country, wage: co.wage,
        employees: co.employees.slice(), slots: owner ? coMaxEmp(owner) : 3,
        out: def.per, good: def.good, totalOut: Math.floor(co.totalOut || 0),
    };
}
function lawPublic(law) {
    const def = LAWS[law.type] || { name: law.type, tag: '', desc: '' };
    const yes = Object.values(law.votes).filter(v => v === 'yes').length;
    const no = Object.values(law.votes).filter(v => v === 'no').length;
    return {
        id: law.id, type: law.type, name: def.name, tag: def.tag, desc: def.desc,
        by: law.by, yes, no, voters: law.votes, closesAt: law.closesAt, status: law.status,
    };
}
function settleLaws(c) {
    if (!c.laws) { c.laws = []; c.lawSeq = 0; }
    const now = Date.now();
    let changed = false;
    for (const law of c.laws) {
        if (law.status !== 'open' || now < law.closesAt) continue;
        const yes = Object.values(law.votes).filter(v => v === 'yes').length;
        const no = Object.values(law.votes).filter(v => v === 'no').length;
        const pop = citizens(c.id).length;
        const quorum = Math.max(1, Math.ceil(pop * 0.34));
        const def = LAWS[law.type];
        if (def && yes > no && yes >= quorum) {
            const eff = def.effect;
            let paid = true;
            if (eff.grant != null) {
                const cost = eff.grant * pop;
                if (c.treasury < cost) paid = false;
                else { c.treasury -= cost; for (const pl of citizens(c.id)) pl.money += eff.grant; }
            }
            if (paid) {
                if (eff.taxRate != null) c.taxRate = eff.taxRate;
                if (eff.marketTax != null) c.marketTax = eff.marketTax;
                if (eff.minWage != null) c.minWage = eff.minWage;
                if (eff.warBonus != null) c.warBonus = { mult: eff.warBonus, until: now + (eff.warBonusHours || 48) * 3600000 };
                law.status = 'passed';
                logLine(`قانون «${def.name}» عدّى في ${DEFS[c.id].name} (${yes} موافق / ${no} رافض)`);
                notifyCountry(c.id, `قانون «${def.name}» عدّى — ${def.desc}`);
            } else {
                law.status = 'failed';
                logLine(`قانون «${def.name}» سقط: خزينة ${DEFS[c.id].name} مش قادرة تغطي المنحة`);
            }
        } else {
            law.status = 'failed';
            logLine(`قانون «${def.name}» سقط في ${DEFS[c.id].name} (${yes} موافق / ${no} رافض — لازم ${quorum} موافق على الأقل)`);
        }
        changed = true;
    }
    if (c.laws.length > 30) c.laws = c.laws.slice(-30);
    if (changed) mark();
}
function dailyInfo(p) {
    if (!p.streak) p.streak = { count: 0, last: null };
    const today = todayStr();
    const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const claimedToday = p.streak.last === today;
    const nextCount = claimedToday ? p.streak.count : (p.streak.last === yest ? Math.min(7, p.streak.count + 1) : 1);
    const rewards = Array.from({ length: 7 }, (_, i) => DAILY.base + DAILY.step * i);
    return { claimedToday, count: p.streak.count, nextCount, reward: rewards[nextCount - 1], rewards, sp: nextCount === 7 };
}

// ---------- public state shaping ----------
function countryStats(id) {
    const c = db.countries[id];
    const now = Date.now();
    const cur = { dmg: countryDamage(id), pop: citizens(id).length, dev: Object.values(c.dev).reduce((a, v) => a + v, 0) };
    const hist = c.hist || [];
    const snapAt = (h, t) => [...h].reverse().find(x => x.t <= t) || h[0] || null;
    const weekAgo = snapAt(hist, now - 7 * 86400000);
    const weeklyDmg = Math.max(0, cur.dmg - (weekAgo ? weekAgo.dmg : 0));
    const all = Object.keys(db.countries);
    const histVal = (i, k) => { const s = snapAt(db.countries[i].hist || [], now - 7 * 86400000); return s ? s[k] : 0; };
    const rankBy = (fnNow, fnThen) => {
        const rNow = all.map(i => [i, fnNow(i)]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === id) + 1;
        const rThen = all.map(i => [i, fnThen(i)]).sort((a, b) => b[1] - a[1]).findIndex(x => x[0] === id) + 1;
        return { rank: rNow || all.length, delta: (rThen || (rNow || 1)) - (rNow || 1) };
    };
    const weekOf = i => Math.max(0, countryDamage(i) - histVal(i, 'dmg'));
    return {
        weeklyDmg: Math.floor(weeklyDmg),
        weeklyDmgCit: cur.pop ? Math.floor(weeklyDmg / cur.pop) : 0,
        totalDmg: Math.floor(cur.dmg),
        pop: cur.pop,
        dev: Math.floor(cur.dev / 100),
        rankWeek: rankBy(weekOf, () => 0),
        rankDmg: rankBy(i => countryDamage(i), i => histVal(i, 'dmg')),
        rankPop: rankBy(i => citizens(i).length, i => histVal(i, 'pop')),
        rankDev: rankBy(i => Object.values(db.countries[i].dev || {}).reduce((a, v) => a + v, 0), i => histVal(i, 'dev')),
        hist: hist.slice(-14),
    };
}
function publicCountry(id) {
    if (!db.countries[id]) return null;
    const c = ensureCountry(id);
    settleElection(c);
    settleLaws(c);
    tickCountry(c);
    const cz = citizens(id);
    return {
        id, name: DEFS[id].name, treasury: Math.floor(c.treasury), president: c.president,
        election: c.election, citizens: cz.map(p => p.name),
        regions: DEFS[id].regions.map(r => ({ ...r, owner: c.regions[r.id] })),
        defenseBonus: c.defenseBonus,
        wars: countryWars(id).map(publicWar),
        offices: Object.fromEntries(Object.entries(c.offices).map(([k, n]) => [k, { name: n, level: db.users[n] ? db.users[n].player.level : 1 }])),
        clogs: c.clogs.slice(0, 15),
        taxRate: Math.round(c.taxRate * 100),
        marketTax: Math.round((c.marketTax != null ? c.marketTax : 0.05) * 100),
        minWage: c.minWage || 0,
        laws: (c.laws || []).slice(-12).reverse().map(lawPublic),
        warBonus: c.warBonus && c.warBonus.until > Date.now() ? { mult: c.warBonus.mult, until: c.warBonus.until } : null,
        swornEnemy: c.swornEnemy,
        congress: congress(c),
        unit: c.unit,
        dev: c.dev, resist: c.resist,
        dailyIncome: DEFS[id].regions.filter(r => c.regions[r.id] === id).reduce((a, r) => a + r.income, 0) * 24,
        stats: countryStats(id),
    };
}
function warRanks(w, contrib, sideOf) {
    const rows = Object.entries(contrib || {}).map(([name, dmg]) => ({
        name, dmg: Math.floor(dmg), side: (sideOf || {})[name] || null,
        level: db.users[name] ? db.users[name].player.level : 1,
        country: db.users[name] ? db.users[name].player.country : null,
    })).filter(x => x.side);
    rows.sort((a, b) => b.dmg - a.dmg);
    return { att: rows.filter(x => x.side === 'att').slice(0, 10), def: rows.filter(x => x.side === 'def').slice(0, 10) };
}
function publicWar(w) {
    resolveWar(w);
    const r = roundOf(w);
    const tick = Math.max(100, BATTLE.tickMs / db.speed);
    return {
        id: w.id, from: w.from, to: w.to, regionId: w.regionId,
        regionName: regionName(w),
        attDmg: Math.floor(w.attDmg), defDmg: Math.floor(w.defDmg),
        over: w.over, endsAt: w.endsAt, alliesCalled: !!w.alliesCalled,
        round: w.rounds.length, roundWins: w.roundWins,
        terr: { att: r.terrAtt, def: r.terrDef, win: BATTLE.terrainWin },
        tickPools: { att: Math.floor(r.tickAtt), def: Math.floor(r.tickDef) },
        tickEndsAt: w.tickAt + tick,
        tickGain: (r.tickAtt || r.tickDef) ? terrainGain(Math.max(r.tickAtt, r.tickDef)) : 0,
        hits: (w.hits || []).slice(-20).reverse(),
        rankBattle: warRanks(w, w.contrib, w.sideOf),
        rankRound: warRanks(w, r.contrib || {}, w.sideOf),
        sideMods: {
            att: Math.round(((w.orders[w.from] && ORDER_BONUS[w.orders[w.from].priority]) || 0) * 100),
            def: Math.round(((w.orders[w.to] && ORDER_BONUS[w.orders[w.to].priority]) || 0) * 100),
        },
        sideCount: {
            att: Object.keys(w.sideOf || {}).filter(n => w.sideOf[n] === 'att').length,
            def: Object.keys(w.sideOf || {}).filter(n => w.sideOf[n] === 'def').length,
        },
        orders: w.orders,
        contrib: w.contrib,
    };
}

// ---------- http ----------
const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
const auth = (req, url) => {
    const t = req.headers['x-token'] || (url && url.searchParams.get('token'));
    const name = db.sessions[t];
    return name && db.users[name] ? db.users[name].player : null;
};

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const body = req.method === 'POST' ? await new Promise(r => {
        let s = ''; req.on('data', c => s += c); req.on('end', () => { try { r(JSON.parse(s || '{}')); } catch { r({}); } });
    }) : {};
    const P = url.pathname;

    if (P === '/api/register' && req.method === 'POST') {
        const name = String(body.name || '').trim();
        if (!/^[\p{L}\p{N}_-]{3,20}$/u.test(name)) return json(res, 400, { error: 'الاسم 3-20 حرف أو رقم' });
        if (db.users[name]) return json(res, 409, { error: 'الاسم محجوز' });
        if (Object.keys(db.users).length >= 20) return json(res, 403, { error: 'السيرفر مكتمل العدد (20 لاعب)' });
        const adminClaimed = Object.values(db.users).some(u => u.player.admin);
        if (!adminClaimed) {
            // the world stays locked until the owner claims admin with the secret
            if (String(body.secret || '') !== ADMIN_SECRET) return json(res, 403, { error: 'صاحب العالم لسه مفتحوش — التسجيل مقفول لحد ما يدخل بكود المالك' });
        }
        const salt = crypto.randomBytes(16).toString('hex');
        db.users[name] = { salt, hash: crypto.scryptSync(String(body.pass || ''), salt, 32).toString('hex'), player: newPlayer(name, !adminClaimed) };
        const token = crypto.randomBytes(24).toString('hex');
        db.sessions[token] = name; mark(); save();
        return json(res, 200, { token, name });
    }
    if (P === '/api/login' && req.method === 'POST') {
        const u = db.users[String(body.name || '')];
        const hash = u && crypto.scryptSync(String(body.pass || ''), u.salt, 32).toString('hex');
        if (!u || hash !== u.hash) return json(res, 401, { error: 'اسم أو باسورد غلط' });
        const token = crypto.randomBytes(24).toString('hex');
        db.sessions[token] = u.player.name; mark();
        return json(res, 200, { token, name: u.player.name });
    }
    if (P === '/api/mapdata') return json(res, 200, { defs: DEFS, paths: PATHS, neighbors: NEIGHBORS });

    // static client files are public; everything under /api below requires auth
    if (req.method === 'GET' && !P.startsWith('/api/')) {
        const fp = path.join(ROOT, 'public', P === '/' ? 'index.html' : P);
        if (fp.startsWith(path.join(ROOT, 'public')) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
            const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(fp)] || 'application/octet-stream';
            res.writeHead(200, { 'content-type': mime, 'cache-control': 'no-cache, must-revalidate', 'x-raad-version': VERSION });
            return fs.createReadStream(fp).pipe(res);
        }
    }

    const p = auth(req, url);
    if (!p) return json(res, 401, { error: 'سجل دخول الأول' });
    tickPlayer(p);

    if (P === '/api/state') {
        gainXp(p);
        const countries = {};
        for (const id of Object.keys(db.countries)) countries[id] = publicCountry(id);
        return json(res, 200, {
            you: {
                name: p.name, country: p.country, money: Math.floor(p.money), xp: p.xp, level: p.level,
                levelXp: levelXp(p.level), skillPoints: p.skillPoints, skills: p.skills,
                bars: p.bars, barMax: { health: barMax(p, 'health'), hunger: barMax(p, 'hunger'), energy: barMax(p, 'energy') },
                weapon: p.weapon, armorGear: p.armorGear, ammo: p.ammo, foods: p.foods, inv: p.inv,
                companiesOwned: p.companiesOwned, totalDamage: p.totalDamage, rankBonus: rankBonus(p), admin: !!p.admin,
                goods: { iron: Math.floor(p.goods.iron), wheat: Math.floor(p.goods.wheat) },
                job: p.job && db.companies[p.job.co] ? { id: p.job.co, name: db.companies[p.job.co].name, owner: db.companies[p.job.co].owner, wage: db.companies[p.job.co].wage } : null,
                daily: dailyInfo(p),
                coSlots: CO_SLOTS(p),
                factories: p.factories.map(f => ({ ...f, upNext: factoryUpgradeCost(f) })),
                factoryCap: factoryCap(p),
            },
            speed: db.speed, version: VERSION,
            missions: MISSIONS.map(m => {
                const [cnt, list] = mBucket(p, m);
                return {
                    id: m.id, name: m.name, daily: !!m.daily, weekly: !!m.weekly, target: m.target, reward: m.reward,
                    progress: Math.floor(cnt[m.stat] || 0),
                    done: list.includes(m.id),
                };
            }),
            ranks: RANKS,
            myRank: rankOf(p.totalDamage),
            topFighters: Object.values(db.users).map(u => u.player).map(q => ({ name: q.name, country: q.country, dmg: Math.floor(q.totalDamage), rank: rankOf(q.totalDamage), level: q.level }))
                .sort((a, b) => b.dmg - a.dmg).slice(0, 20),
            alliances: Object.values(db.alliances).map(a => ({ id: a.id, name: a.name, leader: a.leader, members: a.members, pending: a.pending })),
            countries, wars: Object.values(db.wars).filter(w => !w.over).map(publicWar),
            world: Object.keys(DEFS).map(id => ({
                id, president: db.countries[id] ? db.countries[id].president : null,
                citizens: citizens(id).length,
                swornEnemy: db.countries[id] ? db.countries[id].swornEnemy : null,
            })),
            log: db.log.slice(0, 20),
            notifs: (p.notifs || []).slice(0, 20),
            chat: {
                global: (db.chat.global || []).slice(0, 30),
                country: (db.chat['c:' + p.country] || []).slice(0, 30),
                unit: (db.chat['u:' + p.country] || []).slice(0, 30),
            },
            shop: { foods: FOODS, weapons: WEAPONS, armors: ARMORS, ammos: AMMOS, skills: SKILLS, skillMax: SKILL_MAX, company: COMPANY, factories: FACTORIES, factoryMaxLevel: FACTORY_MAX_LEVEL, craftAmmoIron: CRAFT_AMMO_IRON, craftMealWheat: CRAFT_MEAL_WHEAT, weaponIron: WEAPONS.map((_, i) => weaponIronCost(i)), supply: SUPPLY },
            cases: CASES.map(c => ({ id: c.id, name: c.name, icon: c.icon, price: c.price,
                odds: c.table.map(t => ({ w: t.w, label: t.label || (t.kind === 'weapon' ? 'سلاح' : t.kind === 'armor' ? 'درع' : 'ذخيرة') })) })),
            coTypes: CO_TYPES, recipes: RECIPES, lawTypes: LAWS,
            companies: {
                mine: Object.values(db.companies).filter(c => c.owner === p.name).map(coPublic),
                hiring: Object.values(db.companies).filter(c => c.owner !== p.name && c.country === p.country).map(coPublic),
            },
            market: db.market.map(l => l.kind === 'good'
                ? { id: l.id, seller: l.seller, kind: 'good', good: l.good, qty: l.qty, price: l.price, ts: l.ts || 0,
                    name: l.good === 'iron' ? 'حديد' : 'قمح', stat: l.qty + ' وحدة' }
                : { id: l.id, seller: l.seller, kind: l.kind, idx: l.idx, price: l.price, ts: l.ts || 0,
                    shopPrice: l.kind === 'weapon' ? WEAPONS[l.idx].price : ARMORS[l.idx].price,
                    name: l.kind === 'weapon' ? WEAPONS[l.idx].name : ARMORS[l.idx].name,
                    stat: l.kind === 'weapon' ? WEAPONS[l.idx].atk + ' ضرر' : ARMORS[l.idx].armor + '% درع' }),
        });
    }

    const need = (cond, msg) => { if (!cond) { json(res, 400, { error: msg }); return true; } return false };

    // owner-only: download the whole world state as a JSON file (backup)
    if (P === '/api/admin/export' && req.method === 'GET') {
        if (need(p.admin, 'مش ليك')) return;
        res.writeHead(200, {
            'content-type': 'application/json; charset=utf-8',
            'content-disposition': 'attachment; filename="raad-world.json"',
        });
        return res.end(JSON.stringify(db, null, 2));
    }

    if (P === '/api/chat' && req.method === 'POST') {
        const ch = body.channel;
        const text = String(body.text || '').trim();
        if (need(text && text.length <= 200, 'رسالة فاضية أو طويلة')) return;
        const c = db.countries[p.country] || {};
        if (ch === 'country') chatAdd('c:' + p.country, p, text);
        else if (ch === 'unit') {
            const inUnit = c.unit && c.unit.members.includes(p.name);
            if (need(inUnit, 'مشتركش في وحدة دولتك')) return;
            chatAdd('u:' + p.country, p, text);
        } else chatAdd('global', p, text);
        save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/notifs/read' && req.method === 'POST') {
        (p.notifs || []).forEach(n => n.read = true);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/profile' && req.method === 'GET') {
        const q = db.users[url.searchParams.get('name')];
        if (need(q, 'لاعب غير موجود')) return;
        const qp2 = q.player;
        const c = db.countries[qp2.country] || {};
        const office = Object.entries(c.offices || {}).find(([, n]) => n === qp2.name);
        const party = (c.parties || []).find(pt => pt.members.includes(qp2.name));
        return json(res, 200, { ok: true, profile: {
            name: qp2.name, country: qp2.country, level: qp2.level,
            rank: rankOf(qp2.totalDamage), totalDamage: Math.floor(qp2.totalDamage),
            companies: qp2.companiesOwned, factories: qp2.factories.length,
            president: c.president === qp2.name,
            office: office ? OFFICES[office[0]] : null,
            party: party ? party.name : null,
            admin: !!qp2.admin,
            stats: { hits: qp2.mStats.hits || 0, dmg: Math.floor(qp2.mStats.dmg || qp2.totalDamage), work: qp2.mStats.work || 0, goods: Math.floor(qp2.mStats.goods || 0) },
        } });
    }
    if (P === '/api/equip' && req.method === 'POST') {
        const kind = body.kind === 'armor' ? 'armor' : 'weapon';
        const idx = Number(body.idx);
        const bag = kind === 'weapon' ? p.inv.weapons : p.inv.armors;
        const defs = kind === 'weapon' ? WEAPONS : ARMORS;
        if (need(defs[idx] && (bag[idx] || 0) > 0, 'مش مالك القطعة دي')) return;
        if (kind === 'weapon') p.weapon = idx; else p.armorGear = idx;
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/market/sell' && req.method === 'POST') {
        if (body.kind === 'good') {
            const good = body.good === 'wheat' ? 'wheat' : 'iron';
            const qty = Math.floor(Number(body.qty));
            const price = Math.floor(Number(body.price));
            if (need(qty >= 1 && qty <= 100000, 'كمية غير صالحة')) return;
            if (need(price >= 1 && price <= 1e9, 'سعر غير صالح')) return;
            if (need((p.goods[good] || 0) >= qty, 'الخامة مش كفاية')) return;
            p.goods[good] -= qty;
            db.market.push({ id: ++db.marketSeq, seller: p.name, kind: 'good', good, qty, price, ts: Date.now() });
            logLine(`${p.name} عرض ${qty} ${good === 'iron' ? 'حديد' : 'قمح'} في السوق بـ ${price} ج للوحدة`);
            mark(); save();
            return json(res, 200, { ok: true });
        }
        const kind = body.kind === 'armor' ? 'armor' : 'weapon';
        const idx = Number(body.idx), price = Math.floor(Number(body.price));
        if (need(price >= 1 && price <= 1e9, 'سعر غير صالح')) return;
        const bag = kind === 'weapon' ? p.inv.weapons : p.inv.armors;
        const equipped = kind === 'weapon' ? p.weapon === idx : p.armorGear === idx;
        if (need((bag[idx] || 0) > (equipped ? 1 : 0), 'مش مالك القطعة دي (أو لابسها)')) return;
        bag[idx]--;
        db.market.push({ id: ++db.marketSeq, seller: p.name, kind, idx, price, ts: Date.now() });
        logLine(`${p.name} عرض ${kind === 'weapon' ? WEAPONS[idx].name : ARMORS[idx].name} في السوق بـ ${price} ج`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/market/cancel' && req.method === 'POST') {
        const i = db.market.findIndex(l => l.id === body.id && l.seller === p.name);
        if (need(i >= 0, 'العرض مش موجود')) return;
        const l = db.market.splice(i, 1)[0];
        if (l.kind === 'good') { p.goods[l.good] = (p.goods[l.good] || 0) + l.qty; }
        else { const bag = l.kind === 'weapon' ? p.inv.weapons : p.inv.armors; bag[l.idx] = (bag[l.idx] || 0) + 1; }
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/market/buy' && req.method === 'POST') {
        const i = db.market.findIndex(l => l.id === body.id);
        if (need(i >= 0, 'العرض اتباع')) return;
        const l = db.market[i];
        if (need(l.seller !== p.name, 'ده عرضك — تقدر تلغيه بدل ما تشتريه')) return;
        const seller = db.users[l.seller];
        if (need(seller, 'البائع مش موجود')) return;
        const mc = db.countries[p.country] || {};
        const mkt = mc.marketTax != null ? mc.marketTax : 0.05;
        if (l.kind === 'good') {
            const qty = Math.min(l.qty, Math.max(1, Math.floor(Number(body.qty) || l.qty)));
            const total = qty * l.price;
            if (need(p.money >= total, 'فلوس غير كافية')) return;
            const gtax = Math.floor(total * mkt);
            p.money -= total;
            seller.player.money += total - gtax;
            mc.treasury = (mc.treasury || 0) + gtax;
            p.goods[l.good] = (p.goods[l.good] || 0) + qty;
            l.qty -= qty;
            if (l.qty <= 0) db.market.splice(i, 1);
            const gname = l.good === 'iron' ? 'حديد' : 'قمح';
            logLine(`${p.name} اشترى ${qty} ${gname} من ${l.seller} بـ ${total} ج`);
            notify(l.seller, `اتباع ${qty} ${gname} لـ ${p.name} بـ ${total} ج (ضريبة السوق ${gtax} ج)`);
            mark(); save();
            return json(res, 200, { ok: true, tax: gtax });
        }
        if (need(p.money >= l.price, 'فلوس غير كافية')) return;
        db.market.splice(i, 1);
        const tax = Math.floor(l.price * mkt);
        p.money -= l.price;
        seller.player.money += l.price - tax;
        mc.treasury = (mc.treasury || 0) + tax;
        const bag = l.kind === 'weapon' ? p.inv.weapons : p.inv.armors;
        bag[l.idx] = (bag[l.idx] || 0) + 1;
        const iname = l.kind === 'weapon' ? WEAPONS[l.idx].name : ARMORS[l.idx].name;
        logLine(`${p.name} اشترى ${iname} من ${l.seller} بـ ${l.price} ج`);
        notify(l.seller, `اتباع ${iname} لـ ${p.name} بـ ${l.price} ج (ضريبة السوق ${tax} ج)`);
        mark(); save();
        return json(res, 200, { ok: true, tax });
    }
    if (P === '/api/case' && req.method === 'POST') {
        const c = CASES.find(x => x.id === body.caseId);
        if (need(c, 'صندوق غير معروف')) return;
        if (need(p.money >= c.price, 'فلوس غير كافية')) return;
        p.money -= c.price;
        const roll = Math.random() * c.table.reduce((s, t) => s + t.w, 0);
        let acc = 0, pick = c.table[0];
        for (const t of c.table) { acc += t.w; if (roll <= acc) { pick = t; break; } }
        let got = '';
        if (pick.kind === 'money') { const n = pick.min + Math.floor(Math.random() * (pick.max - pick.min + 1)); p.money += n; got = `${n} ج`; }
        else if (pick.kind === 'sp') { p.skillPoints += pick.n; got = `${pick.n} نقاط مهارة`; }
        else if (pick.kind === 'ammo') { p.ammo.light += 15; p.ammo.mid += 8; p.ammo.heavy += 3; got = 'ذخيرة مشكلة (15 خفيفة + 8 متوسطة + 3 ثقيلة)'; }
        else if (pick.kind === 'weapon') { const i = pick.tiers[Math.floor(Math.random() * pick.tiers.length)]; p.inv.weapons[i] = (p.inv.weapons[i] || 0) + 1; got = WEAPONS[i].name; }
        else if (pick.kind === 'armor') { const i = pick.tiers[Math.floor(Math.random() * pick.tiers.length)]; p.inv.armors[i] = (p.inv.armors[i] || 0) + 1; got = ARMORS[i].name; }
        bumpStat(p, 'cases', 1); checkMissions(p);
        logLine(`${p.name} فتح ${c.name} وطلعله ${got}`);
        mark(); save();
        return json(res, 200, { ok: true, got });
    }
    if (P === '/api/country' && req.method === 'POST') {
        const cid = body.country || body.id;
        if (need(!p.country, 'اخترت دولتك بالفعل')) return;
        if (need(DEFS[cid], 'دولة غير معروفة')) return;
        ensureCountry(cid);
        p.country = cid; mark(); save();
        logLine(`${p.name} انضم لمواطني ${DEFS[cid].name}`);
        return json(res, 200, { ok: true });
    }
    // one-time owner claim: promotes the logged-in account with the owner secret.
    // Covers worlds created before ADMIN_SECRET existed, without wiping anything.
    // Sits above the country gate: the owner can claim before picking a country.
    if (P === '/api/claim' && req.method === 'POST') {
        if (need(String(body.secret || '') === ADMIN_SECRET, 'كود المالك غلط')) return;
        for (const u of Object.values(db.users)) u.player.admin = false;
        p.admin = true;
        logLine(`${p.name} استلم ملكية العالم`);
        mark(); save();
        return json(res, 200, { ok: true });
    }

    if (!p.country) return json(res, 400, { error: 'اختر دولة أولًا' });
    const home = db.countries[p.country];

    // ---------- daily login reward + streak ----------
    if (P === '/api/daily' && req.method === 'POST') {
        const d = dailyInfo(p);
        if (need(!d.claimedToday, 'استلمت مكافأة النهاردة — استنى بكرة')) return;
        p.money += d.reward;
        p.xp += DAILY.xp;
        if (d.sp) p.skillPoints += 1;
        p.streak = { count: d.nextCount, last: todayStr() };
        gainXp(p);
        logLine(`${p.name} استلم مكافأة اليوم ${d.nextCount} (${d.reward} ج)`);
        mark(); save();
        return json(res, 200, { ok: true, reward: d.reward, streak: d.nextCount, sp: d.sp ? 1 : 0 });
    }

    // ---------- companies with employees + wages ----------
    if (P === '/api/company/create' && req.method === 'POST') {
        const type = String(body.type || '');
        if (need(CO_TYPES[type], 'نوع شركة غير معروف')) return;
        const owned = Object.values(db.companies).filter(c => c.owner === p.name).length;
        if (need(owned < CO_SLOTS(p), 'وصلت لحد الشركات — طوّر مهارة الشركات')) return;
        const cost = CO_TYPES[type].cost;
        if (need(p.money >= cost, `محتاج ${cost} ج`)) return;
        p.money -= cost;
        const co = createCompany(p, type, String(body.name || '').trim() || CO_TYPES[type].name);
        logLine(`${p.name} أسّس شركة «${co.name}» في ${DEFS[p.country].name}`);
        mark(); save();
        return json(res, 200, { ok: true, id: co.id });
    }
    if (P === '/api/company/wage' && req.method === 'POST') {
        const co = db.companies[Number(body.id)];
        if (need(co && co.owner === p.name, 'دي مش شركتك')) return;
        let wage = Math.floor(Number(body.wage));
        if (need(wage >= 1 && wage <= 5000, 'أجر غير صالح')) return;
        const cc = db.countries[co.country];
        if (cc && (cc.minWage || 0) > wage) wage = cc.minWage;
        co.wage = wage; mark(); save();
        return json(res, 200, { ok: true, wage });
    }
    if (P === '/api/company/fire' && req.method === 'POST') {
        const co = db.companies[Number(body.id)];
        if (need(co && co.owner === p.name, 'دي مش شركتك')) return;
        const who = String(body.name || '');
        const i = co.employees.indexOf(who);
        if (need(i >= 0, 'الشخص ده مش موظف عندك')) return;
        co.employees.splice(i, 1);
        const w = db.users[who];
        if (w && w.player.job && w.player.job.co === co.id) w.player.job = null;
        notify(who, `اتفصلت من شغل «${co.name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/job/apply' && req.method === 'POST') {
        const co = db.companies[Number(body.id)];
        if (need(co, 'الشركة مش موجودة')) return;
        if (need(co.owner !== p.name, 'دي شركتك — مش محتاج تتوظف فيها')) return;
        if (need(co.country === p.country, 'الشركة في دولة تانية')) return;
        const owner = db.users[co.owner] && db.users[co.owner].player;
        if (need(owner, 'صاحب الشركة مش موجود')) return;
        if (need(co.employees.length < coMaxEmp(owner), 'الشركة كاملة العدد')) return;
        if (p.job && p.job.co !== co.id) {
            const old = db.companies[p.job.co];
            if (old) { const i = old.employees.indexOf(p.name); if (i >= 0) old.employees.splice(i, 1); }
        }
        if (!co.employees.includes(p.name)) co.employees.push(p.name);
        p.job = { co: co.id };
        notify(co.owner, `${p.name} بقى يشتغل في شركتك «${co.name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/job/leave' && req.method === 'POST') {
        const co = p.job ? db.companies[p.job.co] : null;
        if (co) { const i = co.employees.indexOf(p.name); if (i >= 0) co.employees.splice(i, 1); }
        p.job = null; mark(); save();
        return json(res, 200, { ok: true });
    }

    // ---------- laws: 24h vote ----------
    if (P === '/api/law/propose' && req.method === 'POST') {
        const type = String(body.type || '');
        if (need(LAWS[type], 'قانون غير معروف')) return;
        settleLaws(home);
        if (need(!(home.laws || []).some(l => l.status === 'open'), 'في قانون مفتوح للتصويت بالفعل — استنى يخلص')) return;
        const law = {
            id: (home.lawSeq = (home.lawSeq || 0) + 1), type, by: p.name, votes: { [p.name]: 'yes' },
            createdAt: Date.now(), closesAt: Date.now() + LAW_VOTE_MS, status: 'open',
        };
        home.laws.push(law);
        logLine(`${p.name} قدّم قانون «${LAWS[type].name}» في ${DEFS[p.country].name} — تصويت 24 ساعة`);
        notifyCountry(p.country, `قانون جديد للتصويت: «${LAWS[type].name}» — عندك 24 ساعة تصوّت`, null);
        mark(); save();
        return json(res, 200, { ok: true, id: law.id });
    }
    if (P === '/api/law/vote' && req.method === 'POST') {
        settleLaws(home);
        const law = (home.laws || []).find(l => l.id === Number(body.id));
        if (need(law && law.status === 'open', 'القانون مش مفتوح للتصويت')) return;
        law.votes[p.name] = body.vote === 'no' ? 'no' : 'yes';
        mark(); save();
        return json(res, 200, { ok: true });
    }

    if (P === '/api/work' && req.method === 'POST') {
        if (need(p.bars.energy >= WORK.energy, 'طاقة غير كافية')) return;
        const co = p.job ? db.companies[p.job.co] : null;
        if (co) {
            // employed: your shift produces for the owner, the owner pays your wage
            const owner = db.users[co.owner] && db.users[co.owner].player;
            if (need(owner, 'صاحب الشركة مش موجود')) return;
            const def = CO_TYPES[co.type] || CO_TYPES.mine;
            let wage = co.wage;
            if ((home.minWage || 0) > wage) wage = home.minWage;
            if (need(owner.money >= wage, `صاحب «${co.name}» مش قادر يدفع الأجر دلوقتي — جرّب شغل الدولة`)) return;
            p.bars.energy -= WORK.energy;
            const boost = 1 + (p.skills.production || 0) * 0.05;
            const out = def.per * boost;
            owner.money -= wage;
            const tax = wage * (home.taxRate != null ? home.taxRate : WORK.tax);
            p.money += wage - tax;
            home.treasury += tax;
            if (def.good === 'ammo') owner.ammo.mid += out; else owner.goods[def.good] = (owner.goods[def.good] || 0) + out;
            co.totalOut = (co.totalOut || 0) + out;
            p.xp += WORK.xp; gainXp(p);
            bumpStat(p, 'work', 1); bumpStat(p, 'goods', out);
            const mdw = checkMissions(p); mark(); save();
            return json(res, 200, { ok: true, missions: mdw, wage: Math.round(wage), out: Math.round(out * 10) / 10, company: co.name });
        }
        p.bars.energy -= WORK.energy;
        const salary = WORK.salary * (1 + p.skills.production * 0.05);
        const tax = salary * (home.taxRate != null ? home.taxRate : WORK.tax);
        p.money += salary - tax;
        home.treasury += tax;
        p.xp += WORK.xp; gainXp(p);
        bumpStat(p, 'work', 1);
        const mdw = checkMissions(p); mark();
        return json(res, 200, { ok: true, missions: mdw });
    }
    if (P === '/api/eat' && req.method === 'POST') {
        const f = FOODS[body.food];
        if (need(f && p.foods[body.food] > 0, 'مفيش أكل من ده')) return;
        if (need(p.bars.hunger >= 1, 'مش جعان')) return;
        p.foods[body.food]--; p.bars.hunger -= 1;
        p.bars.health = Math.min(barMax(p, 'health'), p.bars.health + f.heal); mark();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/buy' && req.method === 'POST') {
        const { kind, id } = body;
        if (kind === 'food' && FOODS[id]) { if (need(p.money >= FOODS[id].price, 'فلوس غير كافية')) return; p.money -= FOODS[id].price; p.foods[id]++; }
        else if (kind === 'ammo' && AMMOS[id]) { if (need(p.money >= AMMOS[id].price, 'فلوس غير كافية')) return; p.money -= AMMOS[id].price; p.ammo[id]++; }
        else if (kind === 'weapon') { const w = WEAPONS[id]; if (need(w && p.money >= w.price, 'فلوس غير كافية')) return; p.money -= w.price; p.inv.weapons[id] = (p.inv.weapons[id] || 0) + 1; p.weapon = id; }
        else if (kind === 'armor') { const g = ARMORS[id]; if (need(g && p.money >= g.price, 'فلوس غير كافية')) return; p.money -= g.price; p.inv.armors[id] = (p.inv.armors[id] || 0) + 1; p.armorGear = id; }
        else if (kind === 'company') {
            const owned = Object.values(db.companies).filter(c => c.owner === p.name).length;
            if (need(owned < CO_SLOTS(p), 'وصلت لحد الشركات — طوّر مهارة شركات')) return;
            if (need(p.money >= CO_TYPES.mine.cost, 'فلوس غير كافية')) return;
            p.money -= CO_TYPES.mine.cost;
            createCompany(p, 'mine');
        }
        else return json(res, 400, { error: 'غير متاح' });
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/skill' && req.method === 'POST') {
        const s = SKILLS.find(s => s.id === body.id);
        if (need(s, 'مهارة غير معروفة')) return;
        const cur = p.skills[s.id];
        if (need(cur < SKILL_MAX, 'وصلت للحد الأقصى')) return;
        if (need(p.skillPoints >= cur + 1, 'نقط غير كافية')) return;
        p.skillPoints -= cur + 1; p.skills[s.id]++;
        bumpStat(p, 'skillsUp', 1);
        const mds = checkMissions(p); mark();
        return json(res, 200, { ok: true, missions: mds });
    }
    if (P === '/api/run' && req.method === 'POST') {
        return json(res, 200, runForPresident(p));
    }
    if (P === '/api/vote' && req.method === 'POST') {
        settleElection(home);
        const el = home.election;
        if (need(el.closesAt, 'مفيش انتخابات مفتوحة')) return;
        if (need(el.candidates.includes(body.candidate), 'مرشح غير معروف')) return;
        el.votes[p.name] = body.candidate; mark();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/war' && req.method === 'POST') { // president declares war on a neighbor region
        if (need(home.president === p.name, 'الرئيس بس اللي يعلن الحرب')) return;
        if (need(!countryWars(p.country).length, 'دولتك في حرب بالفعل')) return;
        const regionId = String(body.regionId || '');
        let target = null;
        for (const nid of NEIGHBORS[p.country] || []) {
            ensureCountry(nid);
            const r = DEFS[nid].regions.find(r => r.id === regionId);
            if (r && db.countries[nid].regions[r.id] === nid) { target = { c: nid, r }; break; }
        }
        if (need(target, 'الهدف لازم يكون إقليم تابع لدولة جارة')) return;
        const w = {
            id: ++db.warSeq, from: p.country, to: target.c, regionId,
            attDmg: 0, defDmg: 0, startedBy: p.name,
            endsAt: Date.now() + 24 * 3600000, over: null,
        };
        migrateWar(w);
        // old defense walls become starting defender terrain in round 1
        const wall = db.countries[target.c].defenseBonus[regionId] || 0;
        if (wall > 0) { w.rounds[0].terrDef = Math.min(60, Math.floor(wall / 50)); db.countries[target.c].defenseBonus[regionId] = 0; }
        db.wars[w.id] = w;
        logLine(`${DEFS[p.country].name} أعلنت الحرب على ${target.r.name} (${DEFS[target.c].name})`);
        notifyCountry(target.c, `⚔ ${DEFS[p.country].name} أعلنت الحرب على ${target.r.name}!`);
        mark(); save();
        return json(res, 200, { ok: true, war: publicWar(w) });
    }
    if (P === '/api/hit' && req.method === 'POST') {
        const w = db.wars[body.warId];
        if (need(w, 'معركة غير موجودة')) return;
        resolveWar(w);
        if (need(!w.over, 'المعركة خلصت')) return;
        const hitSide = warSide(p, w);
        if (need(hitSide, 'مش طرف في المعركة دي — ولا حليف منادى')) return;
        if (need(p.bars.health >= HIT.health, 'صحتك أقل من 10 — كُل الأول')) return;
        const ammoKind = AMMOS[body.ammo] && p.ammo[body.ammo] > 0 ? body.ammo : null;
        const armorPct = ARMORS[p.armorGear].armor + p.skills.armor * 2;
        const dodged = Math.random() * 100 < p.skills.dodge * 1.5;
        const cost = dodged ? 0 : Math.max(1, Math.round(HIT.health * (1 - Math.min(90, armorPct) / 100)));
        p.bars.health -= cost;
        if (ammoKind) p.ammo[ammoKind]--;
        const { dmg, crit, missed } = hitDamage(p, ammoKind);
        // battle order bonus: your country's leadership marked this battle
        const ord = w.orders[p.country];
        const finalDmg = ord && ORDER_BONUS[ord.priority] ? Math.round(dmg * (1 + ORDER_BONUS[ord.priority])) : dmg;
        const r = roundOf(w);
        if (hitSide === 'att') { w.attDmg += finalDmg; r.poolAtt += finalDmg; r.tickAtt += finalDmg; }
        else { w.defDmg += finalDmg; r.poolDef += finalDmg; r.tickDef += finalDmg; }
        w.contrib[p.name] = (w.contrib[p.name] || 0) + finalDmg;
        w.sideOf[p.name] = hitSide;
        r.contrib = r.contrib || {};
        r.contrib[p.name] = (r.contrib[p.name] || 0) + finalDmg;
        w.hits.push({ t: Date.now(), side: hitSide, name: p.name, country: p.country, dmg: finalDmg, crit, missed, ammo: ammoKind, weapon: p.weapon, level: p.level });
        if (w.hits.length > 30) w.hits.splice(0, w.hits.length - 30);
        p.totalDamage += finalDmg;
            bumpStat(p, 'dmg', finalDmg); p.xp += HIT.xp; gainXp(p);
        if (!missed && finalDmg > 0) bumpStat(p, 'hits', 1);
        const mdh = checkMissions(p);
        resolveWar(w); mark(); save();
        return json(res, 200, { ok: true, dmg: finalDmg, crit, missed, cost, dodged, ordered: !!ord, war: publicWar(w), missions: mdh });
    }
    if (P === '/api/defense' && req.method === 'POST') { // defense/interior ministry funds a region's defense from treasury
        if (need(govOK(p, p.country, 'defense', 'interior'), 'للرئيس أو وزير الدفاع أو الداخلية بس')) return;
        const r = DEFS[p.country].regions.find(r => r.id === body.regionId);
        if (need(r, 'إقليم غير معروف')) return;
        const amount = Math.min(Number(body.amount) || 0, Math.floor(home.treasury));
        if (need(amount >= 10, 'أقل مبلغ 10')) return;
        home.treasury -= amount;
        home.defenseBonus[r.id] = (home.defenseBonus[r.id] || 0) + amount;
        mark();
        return json(res, 200, { ok: true });
    }

    // ---------- factories: build, upgrade, craft, supply the war ----------
    if (P === '/api/factory' && req.method === 'POST') {
        const def = FACTORIES[body.type];
        if (need(def, 'نوع مصنع غير معروف')) return;
        if (need(p.factories.length < factoryCap(p), 'وصلت لحد المصانع — طوّر مهارة إدارة')) return;
        if (need(p.money >= def.price, 'فلوس غير كافية')) return;
        p.money -= def.price;
        p.factories.push({ id: ++p.factSeq, type: body.type, level: 1 });
        bumpStat(p, 'factoriesBuilt', 1);
        logLine(`${p.name} بنى ${def.name} في ${DEFS[p.country].name}`);
        const mdf = checkMissions(p);
        mark(); save();
        return json(res, 200, { ok: true, missions: mdf });
    }
    if (P === '/api/factory/upgrade' && req.method === 'POST') {
        const f = p.factories.find(f => f.id === Number(body.id));
        if (need(f, 'مصنع غير موجود')) return;
        if (need(f.level < FACTORY_MAX_LEVEL, 'وصل لأقصى مستوى')) return;
        const cost = factoryUpgradeCost(f);
        if (need(p.money >= cost, 'فلوس غير كافية')) return;
        p.money -= cost; f.level++;
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/craft' && req.method === 'POST') {
        const what = String(body.what || '');
        const rec = RECIPES.find(r => r.id === what);
        if (rec) {
            if (need(Object.entries(rec.needs).every(([k, v]) => (p.goods[k] || 0) >= v), 'الخامات مش كفاية')) return;
            for (const [k, v] of Object.entries(rec.needs)) p.goods[k] -= v;
            if (rec.id.startsWith('ammo:')) p.ammo[rec.id.slice(5)]++;
            else p.foods[rec.id] = (p.foods[rec.id] || 0) + 1;
            bumpStat(p, 'crafts', 1);
            const mdr = checkMissions(p); mark(); save();
            return json(res, 200, { ok: true, missions: mdr });
        }
        if (what === 'meal') {
            if (need(p.goods.wheat >= CRAFT_MEAL_WHEAT, 'قمح غير كافي')) return;
            p.goods.wheat -= CRAFT_MEAL_WHEAT; p.foods.meal++;
        } else if (what.startsWith('ammo:')) {
            const k = what.slice(5);
            const cost = CRAFT_AMMO_IRON[k];
            if (need(cost && AMMOS[k], 'نوع غير معروف')) return;
            if (need(p.goods.iron >= cost, 'حديد غير كافي')) return;
            p.goods.iron -= cost; p.ammo[k]++;
        } else if (what.startsWith('weapon:')) {
            const i = Number(what.slice(7));
            const w = WEAPONS[i];
            if (need(w && i > p.weapon, 'سلاح غير متاح')) return;
            const cost = weaponIronCost(i);
            if (need(p.goods.iron >= cost, `محتاج ${cost} حديد`)) return;
            p.goods.iron -= cost; p.inv.weapons[i] = (p.inv.weapons[i] || 0) + 1; p.weapon = i;
        } else return json(res, 400, { error: 'غير معروف' });
        bumpStat(p, 'crafts', 1);
        if (what.startsWith('weapon:')) bumpStat(p, 'weaponsCrafted', 1);
        const mdc = checkMissions(p);
        mark(); save();
        return json(res, 200, { ok: true, missions: mdc });
    }
    if (P === '/api/supply' && req.method === 'POST') { // donate goods to your side's war effort
        const w = db.wars[body.warId];
        if (need(w, 'معركة غير موجودة')) return;
        resolveWar(w);
        if (need(!w.over, 'المعركة خلصت')) return;
        const supSide = warSide(p, w);
        if (need(supSide, 'مش طرف في المعركة دي — ولا حليف منادى')) return;
        const s = SUPPLY[body.kind];
        if (need(s, 'نوع تموين غير معروف')) return;
        if (body.kind === 'iron') {
            if (need(p.goods.iron >= s.amount, 'حديد غير كافي')) return;
            p.goods.iron -= s.amount;
        } else {
            if (need(p.ammo.heavy >= s.amount, 'ذخيرة ثقيلة غير كافية')) return;
            p.ammo.heavy -= s.amount;
        }
        if (supSide === 'att') { w.attDmg += s.points; const r = roundOf(w); r.poolAtt += s.points; r.tickAtt += s.points; }
        else { w.defDmg += s.points; const r = roundOf(w); r.poolDef += s.points; r.tickDef += s.points; }
        w.contrib[p.name] = (w.contrib[p.name] || 0) + s.points;
        w.sideOf[p.name] = supSide;
        logLine(`${p.name} زوّد الحرب بـ${s.amount} ${body.kind === 'iron' ? 'حديد' : 'ذخيرة ثقيلة'} (+${s.points} نقطة)`);
        bumpStat(p, 'supply', 1);
        const mdu = checkMissions(p);
        resolveWar(w); mark(); save();
        return json(res, 200, { ok: true, war: publicWar(w), missions: mdu });
    }

    if (P === '/api/order' && req.method === 'POST') { // president marks a battle with a damage order
        const w = db.wars[body.warId];
        if (need(w, 'معركة غير موجودة')) return;
        resolveWar(w);
        if (need(!w.over, 'المعركة خلصت')) return;
        if (need(p.country === w.from || p.country === w.to, 'دي مش معركة دولتك')) return;
        if (need(govOK(p, p.country, 'defense'), 'للرئيس أو وزير الدفاع بس')) return;
        const pr = Number(body.priority);
        if (need(ORDER_BONUS[pr], 'أولوية غير معروفة')) return;
        const cost = ORDER_COST[pr];
        if (need(home.treasury >= cost, 'الخزينة غير كافية')) return;
        home.treasury -= cost;
        w.orders[p.country] = { priority: pr, by: p.name, at: Date.now() };
        logLine(`قيادة ${DEFS[p.country].name} أصدرت أمر قتال +${Math.round(ORDER_BONUS[pr] * 100)}% في حرب ${regionName(w)}`);
        mark(); save();
        return json(res, 200, { ok: true, war: publicWar(w) });
    }

    // ---------- alliances: form, invite, leave, call into wars ----------
    if (P === '/api/alliance/create' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        if (need(!allianceOf(p.country), 'دولتك في تحالف بالفعل')) return;
        const name = String(body.name || '').trim().slice(0, 30);
        if (need(name.length >= 2, 'اسم التحالف قصير')) return;
        const a = { id: ++db.allySeq, name, leader: p.country, members: [p.country], pending: [] };
        db.alliances[a.id] = a;
        logLine(`${DEFS[p.country].name} أسست تحالف «${name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/alliance/invite' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        const al = allianceOf(p.country);
        if (need(al, 'دولتك مش في تحالف')) return;
        const target = String(body.country || '');
        if (need(DEFS[target] && db.countries[target], 'دولة غير معروفة')) return;
        if (need(!al.members.includes(target) && !al.pending.includes(target), 'الدولة دي في التحالف أو مدعوة بالفعل')) return;
        if (need(!allianceOf(target), 'الدولة دي في تحالف تاني')) return;
        al.pending.push(target);
        logLine(`تحالف «${al.name}» دعا ${DEFS[target].name}`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/alliance/accept' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        const al = db.alliances[body.id];
        if (need(al, 'تحالف غير موجود')) return;
        if (need(al.pending.includes(p.country), 'مفيش دعوة لدولتك')) return;
        if (need(!allianceOf(p.country), 'دولتك في تحالف بالفعل')) return;
        al.pending = al.pending.filter(c => c !== p.country);
        al.members.push(p.country);
        logLine(`${DEFS[p.country].name} انضمت لتحالف «${al.name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/alliance/decline' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        const al = db.alliances[body.id];
        if (need(al && al.pending.includes(p.country), 'مفيش دعوة لدولتك')) return;
        al.pending = al.pending.filter(c => c !== p.country);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/alliance/leave' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        const al = allianceOf(p.country);
        if (need(al, 'دولتك مش في تحالف')) return;
        al.members = al.members.filter(c => c !== p.country);
        if (!al.members.length) delete db.alliances[al.id];
        else if (al.leader === p.country) al.leader = al.members[0];
        logLine(`${DEFS[p.country].name} غادرت تحالف «${al.name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/alliance/call' && req.method === 'POST') { // president calls allies into an active war
        const w = db.wars[body.warId];
        if (need(w, 'معركة غير موجودة')) return;
        resolveWar(w);
        if (need(!w.over, 'المعركة خلصت')) return;
        if (need(p.country === w.from || p.country === w.to, 'مش طرف في المعركة دي')) return;
        if (need(govOK(p, p.country, 'defense'), 'للرئيس أو وزير الدفاع بس')) return;
        const al = allianceOf(p.country);
        if (need(al && al.members.length > 1, 'مفيش حلفاء في التحالف')) return;
        if (need(!w.alliesCalled, 'الحلفاء اتحشدوا بالفعل')) return;
        w.alliesCalled = true;
        logLine(`${DEFS[p.country].name} نادت حلفاء «${al.name}» للحرب`);
        mark(); save();
        return json(res, 200, { ok: true, war: publicWar(w) });
    }

    // ---------- ministries: offices with real, server-enforced powers ----------
    if (P === '/api/country/appoint' && req.method === 'POST') { // president appoints a minister
        if (need(home.president === p.name, 'الرئيس بس اللي يعيّن الوزراء')) return;
        const office = String(body.office || '');
        if (need(OFFICES[office], 'منصب غير معروف')) return;
        const t = db.users[String(body.name || '')] && db.users[String(body.name || '')].player;
        if (need(t, 'لاعب غير موجود')) return;
        if (need(t.country === p.country, 'لازم يكون من مواطني دولتك')) return;
        if (need(t.name !== home.president, 'الرئيس مش بيتعيّن وزير')) return;
        if (need(!Object.values(home.offices).includes(t.name), 'اللاعب ده شاغل منصب بالفعل — لاعب واحد = منصب واحد')) return;
        home.offices[office] = t.name;
        clog(p.country, `${p.name} عيّن ${t.name} ${OFFICES[office]}`);
        notify(t.name, `👑 الرئيس عيّنك ${OFFICES[office]} في ${DEFS[p.country].name}`);
        logLine(`${t.name} أصبح ${OFFICES[office]} في ${DEFS[p.country].name}`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/country/dismiss' && req.method === 'POST') { // president dismisses a minister
        if (need(home.president === p.name, 'الرئيس بس')) return;
        const office = String(body.office || '');
        if (need(home.offices[office], 'المنصب ده فاضي أصلاً')) return;
        const old = home.offices[office];
        delete home.offices[office];
        clog(p.country, `${p.name} أقال ${old} من منصب ${OFFICES[office]}`);
        notify(old, `الرئيس أقالك من منصب ${OFFICES[office]}`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/country/tax' && req.method === 'POST') { // economy minister sets income tax %
        if (need(govOK(p, p.country, 'economy'), 'للرئيس أو وزير الاقتصاد بس')) return;
        const rate = Number(body.rate);
        if (need(Number.isFinite(rate) && rate >= 0 && rate <= 30, 'الضريبة بين 0% و 30%')) return;
        home.taxRate = rate / 100;
        clog(p.country, `${p.name} غيّر ضريبة الدخل لـ ${rate}%`);
        mark(); save();
        return json(res, 200, { ok: true, taxRate: rate });
    }
    if (P === '/api/country/devfund' && req.method === 'POST') { // economy minister funds a region's development
        if (need(govOK(p, p.country, 'economy'), 'للرئيس أو وزير الاقتصاد بس')) return;
        const r = DEFS[p.country].regions.find(r => r.id === body.regionId);
        if (need(r, 'إقليم غير معروف')) return;
        const amount = Math.min(Number(body.amount) || 0, Math.floor(home.treasury));
        if (need(amount >= 10, 'أقل مبلغ 10')) return;
        home.treasury -= amount;
        home.dev[r.id] = (home.dev[r.id] || 0) + amount;
        clog(p.country, `${p.name} خصص ${amount} ج من الخزينة لتنمية ${r.name}`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/country/enemy' && req.method === 'POST') { // foreign minister declares a sworn enemy (or clears it)
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        const target = String(body.country || '');
        if (target) {
            if (need(DEFS[target] && target !== p.country, 'دولة غير معروفة')) return;
            home.swornEnemy = target;
            clog(p.country, `${p.name} أعلن ${DEFS[target].name} عدوًا لدودًا`);
            logLine(`${DEFS[p.country].name} أعلنت ${DEFS[target].name} عدوًا لدودًا`);
        } else {
            home.swornEnemy = null;
            clog(p.country, `${p.name} سحب إعلان العدو اللدود`);
        }
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/country/suppress' && req.method === 'POST') { // interior minister spends treasury to calm a region we occupy
        if (need(govOK(p, p.country, 'interior'), 'للرئيس أو وزير الداخلية بس')) return;
        const [dcid] = String(body.regionId || '').split(':');
        if (db.countries[dcid]) ensureCountry(dcid);
        const def = db.countries[dcid];
        if (need(def && def.regions[body.regionId] === p.country, 'الإقليم ده مش محتل من دولتك')) return;
        const amount = Math.min(Number(body.amount) || 0, Math.floor(home.treasury));
        if (need(amount >= 10, 'أقل مبلغ 10')) return;
        home.treasury -= amount;
        def.resist[body.regionId] = Math.max(0, (def.resist[body.regionId] || 0) - amount / 10);
        clog(p.country, `${p.name} صرف ${amount} ج على تهدئة ${regionName({ to: dcid, regionId: body.regionId })}`);
        mark(); save();
        return json(res, 200, { ok: true, resist: Math.floor(def.resist[body.regionId]) });
    }
    if (P === '/api/war/peace' && req.method === 'POST') { // foreign ministry offers peace; other side accepts
        const w = db.wars[body.warId];
        if (need(w, 'معركة غير موجودة')) return;
        resolveWar(w);
        if (need(!w.over, 'المعركة خلصت')) return;
        const mySide = p.country === w.from ? 'att' : p.country === w.to ? 'def' : null;
        if (need(mySide, 'دي مش حرب دولتك')) return;
        if (need(govOK(p, p.country, 'foreign'), 'للرئيس أو وزير الخارجية بس')) return;
        if (!w.peaceOffer) {
            w.peaceOffer = { side: mySide, by: p.name };
            clog(p.country, `${p.name} عرض السلام في حرب ${regionName(w)}`);
            notifyCountry(mySide === 'att' ? w.to : w.from, `🕊 ${DEFS[p.country].name} عرضت السلام في حرب ${regionName(w)}`, ['president', 'foreign']);
            mark(); save();
            return json(res, 200, { ok: true, offered: true });
        }
        if (need(w.peaceOffer.side !== mySide, 'العرض من طرفكم — استنوا رد الطرف التاني')) return;
        w.over = 'lost'; // peace: defender keeps the region
        logLine(`سلام في حرب ${regionName(w)} — ${DEFS[w.to].name} احتفظت بالإقليم`);
        clog(w.from, `اتفاق سلام أنهى حرب ${regionName(w)}`);
        clog(w.to, `اتفاق سلام أنهى حرب ${regionName(w)}`);
        mark(); save();
        return json(res, 200, { ok: true, peace: true });
    }
    if (P === '/api/party/found' && req.method === 'POST') { // found a party in your country (500 ج)
        if (need(!home.parties.some(pt => pt.members.includes(p.name)), 'أنت في حزب بالفعل')) return;
        if (need(p.money >= 500, 'تأسيس حزب بـ 500 ج')) return;
        const name = String(body.name || '').trim().slice(0, 30);
        if (need(name.length >= 2, 'اسم الحزب قصير')) return;
        p.money -= 500;
        const colors = ['#7c4dff', '#00e5ff', '#ff3355', '#ffb300', '#4dff88', '#ff7ad9'];
        const pt = { id: ++home.partySeq, name, color: colors[home.parties.length % colors.length], members: [p.name] };
        home.parties.push(pt);
        clog(p.country, `${p.name} أسس حزب «${name}»`);
        mark(); save();
        return json(res, 200, { ok: true, party: pt });
    }
    if (P === '/api/party/join' && req.method === 'POST') {
        const pt = home.parties.find(pt => pt.id === Number(body.partyId));
        if (need(pt, 'حزب غير موجود')) return;
        for (const o of home.parties) o.members = o.members.filter(n => n !== p.name);
        pt.members.push(p.name);
        clog(p.country, `${p.name} انضم لحزب «${pt.name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/unit/name' && req.method === 'POST') { // chief of staff renames the official unit
        if (need(govOK(p, p.country, 'staff'), 'للرئيس أو رئيس الأركان بس')) return;
        const name = String(body.name || '').trim().slice(0, 30);
        if (need(name.length >= 2, 'اسم قصير')) return;
        home.unit.name = name;
        clog(p.country, `${p.name} سمّى الوحدة الرسمية «${name}»`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/unit/focus' && req.method === 'POST') { // chief of staff points the unit at a battle
        if (need(govOK(p, p.country, 'staff'), 'للرئيس أو رئيس الأركان بس')) return;
        const w = db.wars[body.warId];
        if (need(w && !w.over, 'معركة غير موجودة')) return;
        home.unit.focusWar = w.id;
        clog(p.country, `${p.name} وجّه الوحدة لحرب ${regionName(w)}`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/unit/invite' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'staff'), 'للرئيس أو رئيس الأركان بس')) return;
        const t = db.users[String(body.name || '')] && db.users[String(body.name || '')].player;
        if (need(t && t.country === p.country, 'لاعب غير موجود في دولتك')) return;
        if (need(!home.unit.members.includes(t.name), 'في الوحدة بالفعل')) return;
        home.unit.members.push(t.name);
        clog(p.country, `${p.name} ضمّ ${t.name} للوحدة`);
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P === '/api/unit/kick' && req.method === 'POST') {
        if (need(govOK(p, p.country, 'staff'), 'للرئيس أو رئيس الأركان بس')) return;
        const name = String(body.name || '');
        if (need(home.unit.members.includes(name), 'مش في الوحدة')) return;
        home.unit.members = home.unit.members.filter(n => n !== name);
        clog(p.country, `${p.name} طرد ${name} من الوحدة`);
        mark(); save();
        return json(res, 200, { ok: true });
    }

    // ---------- admin (his account only: the first registered account) ----------
    if (P === '/api/cheat' && req.method === 'POST') {
        if (need(p.admin, 'مش ليك')) return;
        const code = String(body.code || '').trim().toLowerCase().replace(/\s+/g, ' ');
        if (need(code === 'raad raad', 'كود غلط')) return;
        p.money += 100000;
        // max level + the skill points to max the whole tree
        const spent = Object.values(p.skills).reduce((a, l) => a + l * (l + 1) / 2, 0);
        const maxAll = SKILLS.length * (SKILL_MAX * (SKILL_MAX + 1) / 2); // 9 * 55 = 495
        p.level = LEVEL_MAX; p.xp = 0;
        p.skillPoints = Math.max(p.skillPoints, maxAll - spent);
        p.bars = { health: barMax(p, 'health'), hunger: barMax(p, 'hunger'), energy: barMax(p, 'energy') };
        for (const k of ['light', 'mid', 'heavy']) p.ammo[k] += 100;
        for (const k of ['bread', 'meal', 'feast']) p.foods[k] += 50;
        p.goods.iron += 500; p.goods.wheat += 500;
        mark(); save();
        return json(res, 200, { ok: true });
    }
    if (P.startsWith('/api/admin/') && req.method === 'POST') {
        if (need(p.admin, 'مش ليك')) return;
        if (P === '/api/admin/give') {
            const t = db.users[String(body.name || '')]?.player;
            if (need(t, 'لاعب غير موجود')) return;
            tickPlayer(t);
            t.money += Number(body.money) || 0;
            if (body.bars) t.bars = { health: barMax(t, 'health'), hunger: barMax(t, 'hunger'), energy: barMax(t, 'energy') };
            for (const k of ['light', 'mid', 'heavy']) if (body.ammo) t.ammo[k] += Number(body.ammo) || 0;
            if (body.goods) for (const g of ['iron', 'wheat']) t.goods[g] += Number(body.goods[g]) || 0;
            mark(); save();
            return json(res, 200, { ok: true });
        }
        if (P === '/api/admin/region') {
            const [cid] = String(body.regionId || '').split(':');
            if (need(DEFS[cid] && DEFS[body.to], 'بيانات غلط')) return;
            ensureCountry(cid); ensureCountry(body.to);
            db.countries[cid].regions[body.regionId] = body.to;
            logLine(`الإدارة نقلت ملكية إقليم لـ ${DEFS[body.to].name}`);
            mark(); save();
            return json(res, 200, { ok: true });
        }
        if (P === '/api/admin/war') {
            const r = DEFS[body.to]?.regions.find(r => r.id === body.regionId);
            if (need(DEFS[body.from] && r, 'بيانات غلط')) return;
            ensureCountry(body.from); ensureCountry(body.to);
            const w = { id: ++db.warSeq, from: body.from, to: body.to, regionId: r.id,
                attDmg: 0, defDmg: 0, startedBy: 'الإدارة', endsAt: Date.now() + 24 * 3600000, over: null };
            migrateWar(w);
            db.wars[w.id] = w;
            logLine(`الإدارة أعلنت حرب: ${DEFS[body.from].name} ضد ${DEFS[body.to].name}`);
            mark(); save();
            return json(res, 200, { ok: true });
        }
        if (P === '/api/admin/hit' && process.env.RAAD_TEST_HARNESS === '1') { // test-only seed tool, off unless RAAD_TEST_HARNESS=1: lands a real-formula hit as a named player, no costs
            const w = db.wars[Number(body.warId)];
            const t = db.users[String(body.name || '')]?.player;
            if (need(w && t, 'بيانات غلط')) return;
            resolveWar(w);
            if (need(!w.over, 'المعركة خلصت')) return;
            const side = warSide(t, w);
            if (need(side, 'مش طرف في المعركة دي')) return;
            const ammoKind = AMMOS[body.ammo] ? body.ammo : null;
            let hd = hitDamage(t, ammoKind);
            for (let i = 0; i < 12 && hd.missed; i++) hd = hitDamage(t, ammoKind);
            const dmg = hd.dmg;
            const r = roundOf(w);
            if (side === 'att') { w.attDmg += dmg; r.poolAtt += dmg; r.tickAtt += dmg; }
            else { w.defDmg += dmg; r.poolDef += dmg; r.tickDef += dmg; }
            w.contrib[t.name] = (w.contrib[t.name] || 0) + dmg;
            w.sideOf[t.name] = side;
            r.contrib = r.contrib || {};
            r.contrib[t.name] = (r.contrib[t.name] || 0) + dmg;
            w.hits.push({ t: Date.now(), side, name: t.name, country: t.country, dmg, crit: hd.crit, missed: false, ammo: ammoKind, weapon: t.weapon, level: t.level });
            if (w.hits.length > 30) w.hits.splice(0, w.hits.length - 30);
            t.totalDamage += dmg;
            mark(); save();
            return json(res, 200, { ok: true, dmg, crit: hd.crit });
        }
        if (P === '/api/admin/president') {
            if (need(DEFS[body.country], 'دولة غير معروفة')) return;
            const c = ensureCountry(body.country);
            if (body.name) {
                const t = db.users[String(body.name)]?.player;
                if (need(t && t.country === body.country, 'اللاعب مش مواطن في الدولة دي')) return;
                c.president = t.name;
                logLine(`الإدارة عيّنت ${t.name} رئيسًا لـ ${DEFS[body.country].name}`);
            } else {
                c.president = null;
                logLine(`الإدارة أزالت رئيس ${DEFS[body.country].name}`);
            }
            c.election = { candidates: [], votes: {}, closesAt: null };
            mark(); save();
            return json(res, 200, { ok: true });
        }
        if (P === '/api/admin/kick') {
            const name = String(body.name || '');
            if (need(db.users[name], 'لاعب غير موجود')) return;
            if (need(!db.users[name].player.admin, 'مينفعش تمسح الأدمن')) return;
            for (const c of Object.values(db.countries)) {
                if (c.president === name) c.president = null;
                c.election.candidates = c.election.candidates.filter(x => x !== name);
                delete c.election.votes[name];
            }
            for (const [t, n] of Object.entries(db.sessions)) if (n === name) delete db.sessions[t];
            delete db.users[name];
            logLine(`الإدارة طردت ${name} من اللعبة`);
            mark(); save();
            return json(res, 200, { ok: true });
        }
        if (P === '/api/admin/speed') {
            const s = Number(body.speed);
            if (need(s >= 0.1 && s <= 100, 'السرعة بين 0.1 و 100')) return;
            // settle time-based state at the old speed before changing it
            for (const u of Object.values(db.users)) tickPlayer(u.player);
            for (const c of Object.values(db.countries)) tickCountry(c);
            db.speed = s;
            logLine(`الإدارة غيّرت سرعة العالم إلى ×${s}`);
            mark(); save();
            return json(res, 200, { ok: true });
        }
        return json(res, 404, { error: 'not found' });
    }

    if (req.method === 'GET') {
        const fp = path.join(ROOT, 'public', P === '/' ? 'index.html' : P);
        if (fp.startsWith(path.join(ROOT, 'public')) && fs.existsSync(fp) && fs.statSync(fp).isFile()) {
            const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' }[path.extname(fp)] || 'application/octet-stream';
            res.writeHead(200, { 'content-type': mime });
            return fs.createReadStream(fp).pipe(res);
        }
    }
    json(res, 404, { error: 'not found' });
});

server.listen(PORT, '0.0.0.0', () => console.log('raad-war listening on', PORT));
