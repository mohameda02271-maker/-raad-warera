/* RAAD MARKET — gear price board.
   Reads data.json written by the collector. Nothing here computes a price or a
   stat: it sorts, filters and labels what the file says. If a field is missing it
   says so instead of guessing. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var TYPE_AR = { chest: "صدر", helmet: "خوذة", pants: "بنطلون", boots: "جزمة", gloves: "جوانتي",
    knife: "سكينة", gun: "مسدس", rifle: "بندقية", sniper: "قناصة" };
  var SKILL_AR = { armor: "درع", dodge: "تفادي", precision: "دقة", attack: "هجوم", criticalChance: "كريت", criticalDamages: "ضرر كريت", health: "صحة", hunger: "جوع" };
  /* the game's own ladder, read from its client bundle: common, uncommon, rare,
     epic, legendary, mythic. Each offer row carries its rarity; nothing is inferred here. */
  var RAR = ["common", "uncommon", "rare", "epic", "legendary", "mythic"];
  var RARITY_AR = { common: "عادي", uncommon: "غير شائع", rare: "نادر", epic: "ملحمي", legendary: "أسطوري", mythic: "خرافي" };
  var STALE_MIN = 360;
  var state = { data: null, scope: "eg", sort: "cheap", type: "all", rarity: "all", q: "", shown: 150, open: {}, item: null };
  if (/deals\.html/.test(location.pathname)) state.shown = 40;
  var BATCH = 150;
  var MEDIA = "https://media.warera.io";
  var ITEMS = {}; // item code -> [main stat, min, max, rarity] from the game's own catalog
  var MODE = /deals\.html/.test(location.pathname) ? "deals" : "board";
  var AV = {};   // user_id -> avatar file name, filled from sellers.json
  var CO = {};   // country_id -> [code, arabic name], filled from countries.json

  /* the game serves one artwork per gear type (rarity only tints it in game),
     so chest3 -> chest.png. Never drawn here: if the file is missing the <img> is dropped. */
  function usageOf(code) { return String(code || "").toLowerCase().replace(/[0-9]+$/, ""); }
  function iconHtml(code, cls) {
    var u = usageOf(code);
    if (!u) return "";
    // the game's own artwork, resized once into img/items so the phone does not pull
    // 40-60 KB per gear type. If a type has no local copy yet, the real game file is next.
    return '<img class="' + (cls || "ico") + '" src="img/items/' + esc(u) + '.webp" alt="" loading="lazy" decoding="async" ' +
      "onerror=\"this.onerror=null;this.src='" + MEDIA + "/images/items/" + esc(u) + ".png'\">";
  }
  function sellerHtml(o) {
    var name = o.user_name || "بائع", uid = o.user_id || "", f = AV[uid];
    var initial = esc(String(name).slice(0, 1).toUpperCase());
    var fb = '<span class="avf"' + (f ? ' style="display:none"' : "") + ">" + initial + "</span>";
    var av = f ? '<img class="av" src="' + MEDIA + "/avatars/" + esc(f) + '" alt="" loading="lazy" decoding="async" ' +
      "onerror=\"this.remove();this.previousElementSibling.style.display=''\">" : "";
    return '<span class="seller">' + fb + av + '<span class="who">' + esc(name) + "</span></span>";
  }
  function countryHtml(o, withName) {
    var row = CO[o.country_id] || null;
    var code = String((row && row[0]) || o.country_code || "").toLowerCase();
    if (!code) return "";
    var ar = (row && row[1]) || code.toUpperCase();
    return '<img class="cflag" src="' + MEDIA + "/images/flags/" + esc(code) + '.png" alt="" title="' + esc(ar) + '" loading="lazy" decoding="async" onerror="this.remove()">' +
      (withName ? '<span class="cname">' + esc(ar) + "</span>" : "");
  }
  /* avatars and country names are looked up once and cached; the page stays a pure
     render of files in its own folder, no calls to the game's API from the browser. */
  function loadSide() {
    fetch("sellers.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { AV = j && typeof j === "object" ? j : {}; if (state.data) render(); }).catch(function () {});
    fetch("countries.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { CO = j && typeof j === "object" ? j : {}; if (state.data) render(); }).catch(function () {});
    fetch("items.json", { cache: "force-cache" }).then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (j) { ITEMS = j && typeof j === "object" ? j : {}; if (state.data) render(); }).catch(function () {});
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function num(v, d) { var n = Number(v); if (!isFinite(n)) return "—"; return n.toLocaleString("en-GB", { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }); }
  function ago(iso) {
    var t = Date.parse(iso); if (!isFinite(t)) return "—";
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return "دلوقتي";
    if (m < 60) return "قبل " + m + " دقيقة";
    var h = Math.round(m / 60); if (h < 24) return "قبل " + h + " ساعة";
    return "قبل " + Math.round(h / 24) + " يوم";
  }
  function typeOf(o) {
    // the collector sends the broad category ("equipment" / "weapon"); the specific
    // piece is in the item code (chest3 -> chest, gun -> gun). Derive from the code
    // first and only fall back to item_type.
    var code = String(o.item_code || "").toLowerCase(), t = code.replace(/[0-9]+$/, "");
    if (TYPE_AR[t]) return t;
    var it = String(o.item_type || "").toLowerCase();
    return TYPE_AR[it] ? it : (it || t);
  }
  function nameOf(o) { var t = typeOf(o); return (TYPE_AR[t] || t) + " " + (o.item_code && o.item_code !== t ? String(o.item_code).replace(t, "") : ""); }
  function rarityKey(o) {
    var r = String(o.rarity || "").toLowerCase();
    return r || "";
  }
  function rarityHtml(o) {
    var r = rarityKey(o);
    if (!r) return "";
    var known = RAR.indexOf(r) >= 0;
    var label = RARITY_AR[r] || r;
    return '<span class="rar ar ' + (known ? r : "common") + '" title="' + esc(r.toUpperCase()) + '">' + esc(label) + "</span>";
  }
  function groupKey(o) { return [o.user_id || o.user_name, o.item_code, priceOf(o)].join("|"); }
  function priceOf(o) { var n = Number(o.price); return isFinite(n) ? n : null; }

  /* --- live strip -----------------------------------------------------------
     A small manual capture (live.json) sits above the snapshot list: what is on
     the Egyptian equipment market right now, from the first screen only. It is a
     separate file on purpose so the big snapshot is never touched or trimmed. */
  function snapshotDate() {
    var g = state.data && state.data.generated_at;
    if (!g) return "";
    var t = Date.parse(g); if (!isFinite(t)) return "";
    try { return new Date(t).toLocaleDateString("ar-EG", { day: "numeric", month: "long" }); } catch (e) { return ""; }
  }
  function liveRowHtml(r) {
    var code = String(r.item || "").toLowerCase();
    var meta = ITEMS[code] || null;
    var skill = meta ? meta[0] : "";
    var tier = meta && RAR.indexOf(meta[3]) >= 0 ? meta[3] : "common";
    var t = typeOf({ item_code: code });
    var pr = Number(String(r.price_tax_incl == null ? "" : r.price_tax_incl).replace(/[^0-9.]/g, ""));
    var sk = (skill && r.stat) ? '<span class="sk">' + esc(SKILL_AR[skill] || skill) + " +" + esc(r.stat) + "</span>"
                                : (r.stat ? '<span class="sk">' + esc(r.stat) + "</span>" : "");
    var pct = r.rarity_pct ? '<span class="tag">أعلى ' + esc(r.rarity_pct) + "</span>" : "";
    var cond = '<span class="tag">' + esc(r.durability_pct || "—") + "</span>";
    return '<article class="row r-' + tier + '">' +
      iconHtml(code) +
      '<div class="l">' +
        '<div class="nm">' + esc(TYPE_AR[t] || t) + ' <span class="code">' + esc(code) + "</span>" + rarityHtml({ rarity: tier }) + "</div>" +
        '<div class="skl">' + sk + pct + "</div>" +
        '<div class="meta">' + cond + sellerHtml({ user_name: r.seller }) + "</div>" +
      "</div>" +
      '<div class="r"><div class="pr">' + (isFinite(pr) ? num(pr, 1) : "—") + "</div>" +
        '<div class="age">' + esc(r.listed_age || "") + "</div></div>" +
    "</article>";
  }
  function renderLive() {
    var box = $("liveStrip"); if (!box) return;
    fetch("live.json", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("live.json " + r.status);
      return r.json();
    }).then(function (d) {
      var rows = Array.isArray(d.rows) ? d.rows : (Array.isArray(d.offers) ? d.offers : []);
      if (!rows.length) { box.innerHTML = ""; return; }
      var when = d.captured_at_cairo || d.captured_at || "";
      // the heading says it is one capture, not a feed: no live dot, and the time is in the title
      var whenShort = String(when).replace(/^\d{4}-\d{2}-\d{2}[ T]/, "");
      var snap = snapshotDate();
      box.innerHTML = '<div class="livewrap">' +
        '<div class="livehead"><b>آخر التقاط من السوق</b>' +
          '<span class="lvcount">' + num(rows.length) + " عرض</span>" +
          '<span class="lvtime">' + esc(whenShort) + " (القاهرة)</span></div>" +
        '<div class="livenote">' + esc(d.note_ar || "دي العروض اللي على السوق دلوقتي، مش القائمة الكاملة.") +
          (snap ? " القايمة الكاملة تحت من سنابشوت " + esc(snap) + "." : "") +
          (when ? " وقت الالتقاط: " + esc(when) + " (القاهرة)." : "") + "</div>" +
        rows.map(liveRowHtml).join("") +
      "</div>";
    }).catch(function () { box.innerHTML = ""; });
  }

  function load() {
    $("list").innerHTML = '<div class="state"><b>بتحميل السوق…</b><span>ملف البيانات بيتقري من نفس المجلد</span></div>';
    var done = false;
    var t = setTimeout(function () { if (!done) { done = true; fail("الملف واخد وقت أطول من اللازم"); } }, 12000);
    fetch("data.json", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("data.json " + r.status);
      return r.json();
    }).then(function (d) {
      if (done) return; done = true; clearTimeout(t);
      if (!d || !Array.isArray(d.offers)) throw new Error("الملف مفيهوش offers");
      // two accepted shapes: rows as objects, or a header array + arrays per row.
      // The collector is moving to the compact one; both must read the same here.
      if (Array.isArray(d.fields) && d.offers.length && Array.isArray(d.offers[0])) {
        var f = d.fields;
        d.offers = d.offers.map(function (r) { var o = {}; for (var i = 0; i < f.length; i++) o[f[i]] = r[i]; return o; });
      }
      state.data = d;
      loadSide(); render();
    }).catch(function (e) {
      if (done) return; done = true; clearTimeout(t);
      fail(e.message);
    });
  }

  function fail(msg) {
    $("live").innerHTML = '<span style="color:#b5342a">●</span> مفيش بيانات';
    $("list").innerHTML = '<div class="state"><b>السوق مش مقروء</b><span>' + esc(msg) + '</span>' +
      '<button type="button" id="retry">جرّب تاني</button></div>';
    var b = $("retry"); if (b) b.addEventListener("click", load);
  }

  var TYPE_ORDER = ["chest", "helmet", "pants", "boots", "gloves", "knife", "gun", "rifle", "sniper"];

  /* --- what counts as a good deal ---------------------------------------
     Prices inside one item code sit in a narrow band (chest3 asks 13.5-13.7
     whatever its armor), while the stat it carries runs the whole tier range
     (armor 11-15). So the bargain is the same item, same price, more points.
     Score = how high its stat sits among that item's Egyptian offers, plus how
     low its price sits among them. Nothing is compared across different items. */
  function statOf(o) {
    var it = ITEMS[o.item_code];
    var s = o.skills && typeof o.skills === "object" ? o.skills : {};
    if (it && typeof s[it[0]] === "number") return { k: it[0], v: s[it[0]], lo: it[1], hi: it[2] };
    var ks = Object.keys(s);
    for (var i = 0; i < ks.length; i++) if (typeof s[ks[i]] === "number") return { k: ks[i], v: s[ks[i]], lo: null, hi: null };
    return null;
  }
  function dealRows(offers) {
    var by = {};
    offers.forEach(function (o) { (by[o.item_code] = by[o.item_code] || []).push(o); });
    var out = [];
    Object.keys(by).forEach(function (code) {
      var list = by[code];
      var stats = list.map(function (o) { var s = statOf(o); return s ? s.v : null; }).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
      var prices = list.map(priceOf).filter(function (v) { return v != null; }).sort(function (a, b) { return a - b; });
      function rankUp(arr, v) { if (!arr.length) return 0; var i = 0; while (i < arr.length && arr[i] < v) i++; return arr.length > 1 ? i / (arr.length - 1) : 1; }
      function rankDown(arr, v) { if (!arr.length) return 0; var i = 0; while (i < arr.length && arr[i] > v) i++; return arr.length > 1 ? i / (arr.length - 1) : 1; }
      list.forEach(function (o) {
        var st = statOf(o), pr = priceOf(o);
        if (!st || pr == null) return;
        var sRank = rankUp(stats, st.v), pRank = rankDown(prices, pr);
        out.push({ o: o, st: st, pr: pr, sRank: sRank, pRank: pRank, score: sRank + pRank });
      });
    });
    out.sort(function (a, b) { return b.score - a.score || a.pr - b.pr; });
    // one row per seller + item + price, so the same listing does not repeat
    var seen = {}, ded = [];
    out.forEach(function (d) {
      var k = [d.o.user_id || d.o.user_name, d.o.item_code, d.pr, d.st.v].join("|");
      if (seen[k]) return; seen[k] = 1; ded.push(d);
    });
    return ded;
  }
  function pct(x) { return Math.round(x * 100); }
  function statLabel(r) { return r >= 0.99 ? "أعلى إحصائية" : r >= 0.5 ? "إحصائية أعلى من " + pct(r) + "%" : "إحصائية وسط العروض"; }
  function priceLabel(r) { return r >= 0.99 ? "أرخص سعر" : r >= 0.5 ? "أرخص من " + pct(r) + "%" : "سعره وسط العروض"; }
  function dealHtml(d) {
    var o = d.o, t = typeOf(o), st = d.st;
    var posOfTier = st.lo != null && st.hi != null && st.hi > st.lo ? Math.round((st.v - st.lo) / (st.hi - st.lo) * 100) : null;
    var bar = posOfTier == null ? "" :
      '<span class="bar"><u style="width:' + Math.max(4, Math.min(100, posOfTier)) + '%"></u></span>';
    var ofMax = st.hi != null ? '<span class="of">من ' + num(st.hi) + "</span>" : "";
    var rar = rarityKey(o);
    return '<article class="row dl r-' + (RAR.indexOf(rar) >= 0 ? rar : "common") + '">' +
      iconHtml(o.item_code) +
      '<div class="l">' +
        '<div class="nm">' + esc(TYPE_AR[t] || t) + ' <span class="code">' + esc(o.item_code) + "</span>" + rarityHtml(o) + "</div>" +
        '<div class="skl"><span class="sk">' + esc(SKILL_AR[st.k] || st.k) + " +" + esc(st.v) + "</span>" + ofMax + bar +
          '<span class="dtag">' + statLabel(d.sRank) + " · " + priceLabel(d.pRank) + "</span></div>" +
        '<div class="meta"><span class="tag">' + (o.condition == null ? "—" : num(o.condition) + "%") + "</span>" +
          sellerHtml(o) + countryHtml(o, state.scope === "all") +
        "</div>" +
      "</div>" +
      '<div class="r"><div class="pr">' + num(d.pr, d.pr < 100 ? 1 : 0) + '</div><div class="age">' + ago(o.created_at) + "</div></div>" +
    "</article>";
  }
  function renderDeals(eg) {
    var rows = dealRows(eg), slice = rows.slice(0, state.shown);
    $("count").innerHTML = "مرتّبة بالقيمة · " + num(eg.length) + " عرض · " + (eg[0] ? countryHtml(eg[0], true) : "");
    $("list").innerHTML = '<div class="slab">أحسن صفقات · أعلى إحصائية بأقل سعر جوه نفس القطعة</div>' +
      slice.map(dealHtml).join("") +
      (rows.length > state.shown ? '<button type="button" class="more" id="moreBtn">عرض المزيد · ' + num(rows.length - state.shown) + " كمان</button>" : "");
    var mb = $("moreBtn");
    if (mb) mb.addEventListener("click", function () { state.shown += 40; render(); });
  }
  function renderBoard(eg) {
    var byCode = {};
    eg.forEach(function (o) {
      var c = o.item_code || "?";
      (byCode[c] = byCode[c] || []).push(o);
    });
    var codes = Object.keys(byCode).sort(function (x, y) {
      var tx = TYPE_ORDER.indexOf(typeOf({ item_code: x })), ty = TYPE_ORDER.indexOf(typeOf({ item_code: y }));
      if (tx !== ty) return (tx < 0 ? 99 : tx) - (ty < 0 ? 99 : ty);
      return x.localeCompare(y);
    });
    /* every row on the board is an Egyptian seller, so the country is named once here
       instead of repeated eighteen times; the mixed view names it per row. */
    $("count").innerHTML = num(codes.length) + " قطعة · " + num(eg.length) + " عرض · " +
      (eg[0] ? countryHtml(eg[0], true) : "");
    if (!codes.length) {
      $("list").innerHTML = '<div class="state"><b>مفيش عروض مصرية دلوقتي</b><span>الملف مفيهوش عروض من بائعين مصريين.</span></div>';
      return;
    }
    $("list").innerHTML = '<div class="slab">أرخص سعر لكل قطعة · CHEAPEST PER ITEM</div>' + codes.map(function (code) {
      var list = byCode[code].slice().sort(function (a, b) { return (priceOf(a) == null ? 1e18 : priceOf(a)) - (priceOf(b) == null ? 1e18 : priceOf(b)); });
      var o = list[0], t = typeOf(o), pr = priceOf(o);
      var sk = o.skills && typeof o.skills === "object" ? Object.keys(o.skills).map(function (k) {
        return '<span class="sk">' + esc(SKILL_AR[k] || k) + " +" + esc(o.skills[k]) + "</span>";
      }).join("") : "";
      var cond = o.condition == null ? "حالة —" : "حالة " + num(o.condition) + "%";
      return '<article class="row board" data-code="' + esc(code) + '">' +
        iconHtml(code) +
        '<div class="l">' +
          '<div class="nm">' + esc(TYPE_AR[t] || t) + ' <span class="code">' + esc(code) + "</span>" +
            rarityHtml(o) +
            '<span class="run">' + num(list.length) + " عرض</span></div>" +
          (sk ? '<div class="skl">' + sk + "</div>" : "") +
          '<div class="meta"><span class="tag">' + num(o.condition) + "%</span>" +
            (o.quantity ? '<span class="tag">×' + num(o.quantity) + "</span>" : "") +
            sellerHtml(o) + countryHtml(o, false) + "</div>" +
        "</div>" +
        '<div class="r"><div class="pr">' + (pr == null ? "—" : num(pr, pr < 100 ? 1 : 0)) + '</div><div class="age">أرخص</div></div>' +
      "</article>";
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll(".row.board"), function (el) {
      el.addEventListener("click", function () { state.item = el.getAttribute("data-code"); state.shown = 150; render(); });
    });
  }

  function render() {
    var d = state.data, all = d.offers;
    var eg = all.filter(function (o) { return String(o.country_code || "").toLowerCase() === "eg"; });
    // header + ticker (always global)
    var ageMin = Math.round((Date.now() - Date.parse(d.generated_at)) / 60000);
    var stale = isFinite(ageMin) && ageMin > STALE_MIN;
    $("live").innerHTML = '<span class="dot"></span>آخر تحديث <b>' + ago(d.generated_at) + '</b><br>' +
      (d.swept_pages ? d.swept_pages + " صفحة · " : "") + num(all.length) + " عرض";
    var prices = all.map(priceOf).filter(function (v) { return v != null; });
    $("tOffers").textContent = num(all.length);
    $("tSellers").textContent = num(new Set(all.map(function (o) { return o.user_id || o.user_name; })).size);
    $("tCheap").textContent = prices.length ? num(Math.min.apply(null, prices), 0) : "—";
    $("tEgypt").textContent = num(eg.length);
    $("foot").textContent = (d.source || "gear-market") + " · " + new Date(d.generated_at || Date.now()).toLocaleString("en-GB");

    // notices
    var n = [];
    if (d.sample) n.push('<div class="notice sample"><b>بيانات تجريبية</b> — الشكل والترتيب بس. أول ما الجامع يكتب الملف الحقيقي الرقم ده بيتشال لوحده.</div>');
    if (stale) n.push('<div class="notice"><b>البيانات قديمة</b> — آخر تحديث ' + ago(d.generated_at) + '. الأسعار دي مش لحظة دلوقتي.</div>');
    $("notices").innerHTML = n.join("");

    // type chips
    var types = ["all"].concat(Object.keys(TYPE_AR).filter(function (t) { return all.some(function (o) { return typeOf(o) === t; }); }));
    $("types").innerHTML = types.map(function (t) {
      return '<button class="chip' + (state.type === t ? " on" : "") + '" data-type="' + t + '">' + (t === "all" ? "كل الأنواع" : TYPE_AR[t]) + "</button>";
    }).join("");
    Array.prototype.forEach.call($("types").querySelectorAll(".chip"), function (b) {
      b.addEventListener("click", function () {
        state.type = b.getAttribute("data-type"); render();
        var on = $("types").querySelector(".chip.on");
        if (on) on.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      });
    });

    // rarity chips: only the tiers the file actually carries, so a tap never lands on an empty list
    var rars = RAR.filter(function (r) { return all.some(function (o) { return rarityKey(o) === r; }); });
    $("rar").innerHTML = ['<button class="chip' + (state.rarity === "all" ? " on" : "") + '" data-rarity="all">كل الرتب</button>']
      .concat(rars.map(function (r) {
        return '<button class="chip r ' + r + (state.rarity === r ? " on" : "") + '" data-rarity="' + r + '">' + esc(RARITY_AR[r] || r) + "</button>";
      })).join("");
    Array.prototype.forEach.call($("rar").querySelectorAll(".chip"), function (b) {
      b.addEventListener("click", function () {
        state.rarity = b.getAttribute("data-rarity"); render();
        var on = $("rar").querySelector(".chip.on");
        if (on) on.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      });
    });

    // filter
    var base = state.scope === "eg" ? eg : all;
    var q = state.q.trim().toLowerCase();
    var rows = base.filter(function (o) {
      if (state.item && o.item_code !== state.item) return false;
      if (state.type !== "all" && typeOf(o) !== state.type) return false;
      if (state.rarity !== "all" && rarityKey(o) !== state.rarity) return false;
      if (!q) return true;
      return (String(o.item_code || "").toLowerCase().indexOf(q) >= 0) ||
        (String(o.item_type || "").toLowerCase().indexOf(q) >= 0) ||
        (TYPE_AR[typeOf(o)] || "").indexOf(q) >= 0 ||
        (String(o.user_name || "").toLowerCase().indexOf(q) >= 0);
    });
    rows.sort(function (a, b) {
      if (state.sort === "new") return Date.parse(b.created_at || 0) - Date.parse(a.created_at || 0);
      var pa = priceOf(a), pb = priceOf(b);
      if (pa == null) return 1; if (pb == null) return -1; return pa - pb;
    });
    var landing = state.scope === "eg" && !state.q.trim() && state.type === "all" && state.rarity === "all" && !state.item;
    if (landing) {
      if (MODE === "deals") renderDeals(eg); else renderBoard(eg);
      return;
    }
    var grouping = !state.q.trim() && state.type === "all";
    var shown = state.scope === "eg" ? rows.length : Math.min(rows.length, state.shown);
    var slice = rows.slice(0, shown);
    var groups = [];
    if (grouping) {
      slice.forEach(function (o) {
        var last = groups[groups.length - 1];
        if (last && last.sig === groupKey(o)) last.items.push(o);
        else groups.push({ key: groupKey(o) + "#" + groups.length, sig: groupKey(o), items: [o], o: o });
      });
    } else {
      slice.forEach(function (o) { groups.push({ key: "s" + (o.id || Math.random()), items: [o], o: o }); });
    }
    $("count").textContent = num(rows.length) + " من " + num(base.length) +
      (shown < rows.length ? " · ظاهر " + num(shown) : "");

    if (!rows.length) {
      $("list").innerHTML = '<div class="state"><b>' +
        (state.scope === "eg" ? "مفيش عروض مصرية بالفلتر ده" : "مفيش عروض بالفلتر ده") +
        '</b><span>' + (q || state.type !== "all" ? "جرّب تشيل الفلتر أو تغيّر النوع." : "الملف فاضي من العروض.") + "</span></div>";
      return;
    }
    function rowHtml(o, run) {
      var t = typeOf(o), pr = priceOf(o);
      var sk = o.skills && typeof o.skills === "object" ? Object.keys(o.skills).map(function (k) {
        return '<span class="sk">' + esc(SKILL_AR[k] || k) + " +" + esc(o.skills[k]) + "</span>";
      }).join("") : "";
      var cond = '<span class="tag">' + (o.condition == null ? "—" : num(o.condition) + "%") + "</span>";
      var rar = RAR.indexOf(o.rarity) >= 0 ? o.rarity : "common";
      return '<article class="row r-' + rar + '">' +
        iconHtml(o.item_code) +
        '<div class="l">' +
          '<div class="nm">' + esc(TYPE_AR[t] || t) + ' <span class="code">' + esc(o.item_code || "") + "</span>" +
            (state.scope === "all" ? countryHtml(o, true) : rarityHtml(o)) +
            (run ? '<span class="run">' + esc(run) + "</span>" : "") +
          "</div>" +
          (sk ? '<div class="skl">' + sk + "</div>" : "") +
          '<div class="meta">' + (state.scope === "all" ? rarityHtml(o) : "") + cond +
            (o.quantity ? '<span class="tag">×' + num(o.quantity) + "</span>" : "") +
            sellerHtml(o) +
          "</div>" +
        "</div>" +
        '<div class="r"><div class="pr">' + (pr == null ? "—" : num(pr, pr < 100 ? 1 : 0)) + "</div>" +
          '<div class="age">' + ago(o.created_at) + "</div></div>" +
      "</article>";
    }

    var bar = state.item ? '<div class="itembar"><button type="button" id="backBtn">كل القطع</button>' +
      iconHtml(state.item, "ico sm") + '<b>' +
      esc(TYPE_AR[typeOf({ item_code: state.item })] || "") + " " + esc(state.item) + "</b></div>" : "";
    $("list").innerHTML = bar + groups.map(function (g) {
      var o = g.o, n = g.items.length;
      if (n === 1) return rowHtml(o, "");
      var open = !!state.open[g.key];
      var head = rowHtml(o, num(n) + " عروض").replace('<article class="row', '<article data-g="' + esc(g.key) + '" class="row g' + (open ? " open" : ""));
      var body = open ? g.items.map(function (x) {
        return '<div class="sub">' + rowHtml(x, "").replace('<article class="row r-', '<div class="row subrow r-').replace("</article>", "</div>") + "</div>";
      }).join("") : "";
      return head + body;
    }).join("") + (shown < rows.length ? '<button type="button" class="morebtn" id="moreBtn">عرض المزيد · ' + num(rows.length - shown) + " كمان</button>" : "");

    Array.prototype.forEach.call(document.querySelectorAll(".row[data-g]"), function (el) {
      el.addEventListener("click", function () {
        var k = el.getAttribute("data-g");
        state.open[k] = !state.open[k];
        render();
      });
    });
    var bb = $("backBtn");
    if (bb) bb.addEventListener("click", function () { state.item = null; state.shown = 150; render(); });
    var mb = $("moreBtn");
    if (mb) mb.addEventListener("click", function () { state.shown += BATCH; render(); });
  }

  $("q").addEventListener("input", function () { state.q = this.value; if (state.data) render(); });
  Array.prototype.forEach.call($("scope").querySelectorAll("button"), function (b) {
    b.addEventListener("click", function () {
      state.scope = b.getAttribute("data-scope");
      Array.prototype.forEach.call($("scope").querySelectorAll("button"), function (x) { x.classList.toggle("on", x === b); });
      render();
    });
  });
  Array.prototype.forEach.call($("sort").querySelectorAll("button"), function (b) {
    b.addEventListener("click", function () {
      state.sort = b.getAttribute("data-sort");
      Array.prototype.forEach.call($("sort").querySelectorAll("button"), function (x) { x.classList.toggle("on", x === b); });
      render();
    });
  });
  renderLive();
  load();
})();
