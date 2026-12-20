/* EYE OF RA — main-server alliance dossier. Reads only: country.getAllCountries
   and alliance.getByIds. No Dev server, no writes, nothing computed that the API
   does not carry: treasury is country.money, wars/pacts are the country's own
   lists, alliance rankings are the alliance document's own numbers. */
(function () {
  "use strict";
  var API = "https://api2.warera.io/trpc";
  var $ = function (id) { return document.getElementById(id); };
  var state = { countries: [], byId: {}, alliances: [], sel: null, tab: "overview",
    geo: null, acol: {}, rep: { dates: null, date: null, data: null, err: null, busy: false } };

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function num(v, d) { var n = Number(v); if (!isFinite(n)) return "—"; return n.toLocaleString("en-GB", { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }); }
  function big(v) { var n = Number(v); if (!isFinite(n)) return "—"; var a = Math.abs(n);
    if (a >= 1e9) return (n / 1e9).toFixed(2) + "B"; if (a >= 1e6) return (n / 1e6).toFixed(2) + "M"; if (a >= 1e3) return (n / 1e3).toFixed(1) + "K"; return String(Math.round(n)); }
  function one(proc, input) {
    var url = API + "/" + proc + (input === undefined ? "" : "?input=" + encodeURIComponent(JSON.stringify(input)));
    return fetch(url, { headers: { accept: "application/json" } }).then(function (r) { return r.json(); }).then(function (b) {
      if (b && b.error) throw new Error(proc + ": " + (b.error.json ? b.error.json.message : JSON.stringify(b.error).slice(0, 120)));
      return b.result.data;
    });
  }
  function list(v) { return Array.isArray(v) ? v : (v && (v.items || v.countries)) || []; }

  function boot() {
    loadGeo();
    var t = new Date();
    $("stamp").textContent = t.toLocaleDateString("en-GB") + " " + t.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    $("serial").textContent = "0x" + t.getTime().toString(16).slice(-6).toUpperCase();
    $("gen").textContent = t.toLocaleString("en-GB");
    one("country.getAllCountries").then(function (all) {
      state.countries = list(all);
      state.countries.forEach(function (c) { state.byId[c._id] = c; });
      var ids = {};
      state.countries.forEach(function (c) { if (c.allianceId) ids[c.allianceId] = (ids[c.allianceId] || 0) + 1; });
      var keys = Object.keys(ids);
      $("counts").textContent = "COUNTRIES " + state.countries.length + " · ALLIANCES " + keys.length + " · IN ALLIANCE " + state.countries.filter(function (c) { return c.allianceId; }).length;
      return one("alliance.getByIds", { ids: keys });
    }).then(function (arr) {
      state.alliances = (Array.isArray(arr) ? arr : (arr.items || [])).sort(function (a, b) { return (b.memberCountries || []).length - (a.memberCountries || []).length; });
    }).catch(function (e) {
      $("counts").textContent = "API · القراءة فشلت (" + e.message + ") — الخريطة شغالة من ملفها";
    });
  }

  function suggest(q) {
    var s = String(q || "").trim().toLowerCase();
    var hits = state.alliances.filter(function (a) { return !s || String(a.name).toLowerCase().indexOf(s) >= 0; }).slice(0, 6);
    $("sug").innerHTML = hits.map(function (a) {
      return '<div class="sg" data-id="' + esc(a._id) + '"><span class="n">' + esc(a.name) + '</span><span class="c">' + (a.memberCountries || []).length + " عضو</span></div>";
    }).join("") || (s ? '<div class="sg"><span class="n">مفيش تحالف بالاسم ده</span></div>' : "");
    Array.prototype.forEach.call(document.querySelectorAll(".sg[data-id]"), function (el) {
      el.addEventListener("click", function () { open(el.getAttribute("data-id")); });
    });
  }

  function open(id) {
    state.tab = "overview";
    highlight(id);
    var a = state.alliances.filter(function (x) { return x._id === id; })[0];
    if (!a) return;
    state.sel = a; state.tab = "overview";
    $("sug").innerHTML = "";
    render();
  }

  function highlight(aid) {
    Array.prototype.forEach.call(document.querySelectorAll(".cty"), function (el) {
      var on = el.getAttribute("data-aid") === aid;
      el.classList.toggle("sel", on);
      el.classList.toggle("dim", !on);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".lg[data-aid]"), function (el) {
      el.classList.toggle("on", el.getAttribute("data-aid") === aid);
    });
  }

  function members(a) { return (a.memberCountries || []).map(function (m) { return { m: m, c: state.byId[m.country] || {} }; }); }
  /* country.money is NOT the treasury: against the country pages it is off by
     600x-4500x. The treasury the game shows is the countryWealth ranking value
     (South Africa 35,195.85 and Burundi 94,479.27 match the pages exactly). It is
     a ranking snapshot, so it can lag the page if the balance moved after it. */
  function wealth(c) { var r = (c.rankings || {}).countryWealth; return r && isFinite(Number(r.value)) ? Number(r.value) : null; }
  function treasury(a) { return members(a).reduce(function (t, x) { var w = wealth(x.c); return t + (w == null ? 0 : w); }, 0); }
  function pop(a) { return members(a).reduce(function (t, x) { return t + Number(x.c.currentPopulation || 0); }, 0); }

  function kpi(label, value, sub) {
    return '<div class="kpi"><small>' + esc(label) + '</small><b>' + value + '</b>' + (sub ? "<i>" + sub + "</i>" : "") + "</div>";
  }

  /* ---------- daily reports: files written by the daily agent ----------
     Reads reports/index.json then reports/<date>.json. Shape confirmed from the
     file itself: {date, generated_at, source, stats, alliances[{id,name,
     member_count,countries[{id,name_en,name_ar,treasury{balance,as_of,source},
     moved,laws[]}]}], unaligned[]}. Nothing is derived here - if the file says
     moved, it shows moved. The KPI headline is stats.moved_material (material
     movement: no defense pacts, no alliance-membership changes) with
     stats.moved_notable underneath; reports before 2026-12-20 carry only
     stats.moved, so the card falls back to it and says what it includes. */
  function repGet(url) {
    return fetch(url, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status + " " + url);
      return r.json();
    });
  }
  function loadReports(date) {
    if (state.rep.busy) return;
    state.rep.busy = true;
    var p = state.rep.dates
      ? (date ? Promise.resolve(state.rep.dates) : Promise.resolve(state.rep.dates))
      : repGet("reports/index.json").then(function (idx) {
          var d = (idx && idx.dates) || [];
          state.rep.dates = d.slice().sort().reverse();
          return state.rep.dates;
        });
    p.then(function (dates) {
      if (!dates || !dates.length) { state.rep.data = null; state.rep.date = null; state.rep.busy = false; render(); return; }
      var pick = date || state.rep.date || dates[0];
      return repGet("reports/" + pick + ".json").then(function (data) {
        state.rep.data = data; state.rep.date = pick; state.rep.err = null; state.rep.busy = false; render();
      });
    }).catch(function (e) {
      state.rep.err = e.message; state.rep.dates = state.rep.dates || []; state.rep.busy = false; render();
    });
  }
  function repCountry(c) {
    var t = c.treasury || {};
    var bal = t.balance == null ? "مش منشور" : num(t.balance, 2);
    var asof = t.as_of ? new Date(t.as_of).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";
    var laws = (c.laws || []).map(function (l) { return '<div class="ev">• ' + esc(l) + "</div>"; }).join("");
    return '<div class="ccard"><div class="top"><span class="nm">' + esc(c.name_ar || c.name_en || c.id) + '</span>' +
      '<span class="cd">' + esc((c.name_en || "").slice(0, 3).toUpperCase()) + '</span>' +
      (c.moved ? '<span class="tag war" title="نشاط ملحوظ: يشمل أحلاف الدفاع وتغيير التحالف">تحرك</span>' : "") +
      '<span class="tr">' + bal + '<small>خزينة</small></span></div>' +
      (laws ? '<div class="meta">' + laws + "</div>" : '<div class="meta" style="color:var(--dim2)">مفيش حدث مسجّل في 24 ساعة</div>') +
      (asof ? '<div class="meta" style="color:var(--dim2)">الرصيد لقطة الساعة ' + esc(asof) + "</div>" : "") +
      "</div>";
  }
  function renderReports() {
    var r = state.rep;
    if (r.err) return '<div class="empty"><h2>مفيش تقارير لسه</h2><p>الفهرس مش مقروء: ' + esc(r.err) + "</p></div>";
    if (!r.dates) return '<div class="empty"><h2>بيقرا التقارير…</h2></div>';
    if (!r.dates.length) return '<div class="empty"><h2>مفيش تقارير لسه</h2><p>أول ما أول تقرير يومي يتحط في reports/ هيظهر هنا.</p></div>';
    var d = r.data;
    if (!d) return '<div class="empty"><h2>بيقرا تقرير ' + esc(r.date) + "…</h2></div>";
    var strip = '<div class="slab" style="margin-top:12px">REPORT DAYS · الأيام المتاحة</div><div class="days">' +
      r.dates.map(function (x) {
        return '<button class="day' + (x === r.date ? " on" : "") + '" data-day="' + esc(x) + '">' + esc(x) + "</button>";
      }).join("") + "</div>";
    var st = d.stats || {};
    /* 2026-12-20 onward: headline is material movement, the notable count sits underneath.
       Earlier reports only carry stats.moved (any notable event), so they keep their own label. */
    var movedKpi = st.moved_material != null
      ? kpi("MOVED · حركة مادية", num(st.moved_material),
            "آخر 24 ساعة · بلا أحلاف الدفاع وتغيير التحالف · معاهم " + num(st.moved_notable != null ? st.moved_notable : st.moved))
      : kpi("NOTABLE · نشاط ملحوظ", num(st.moved), "آخر 24 ساعة · شامل أحلاف الدفاع وتغيير التحالف");
    var head = '<div class="kpis">' +
      kpi("COUNTRIES · دول", num(st.countries), "في التقرير") +
      movedKpi +
      kpi("EVENTS · أحداث", num(st.events_24h), "منهم " + num(st.notable_events) + " مهم") +
      kpi("TREASURY · خزينة", num(st.treasury_known), "دولة رصيدها مقروء") +
      "</div>" +
      '<div class="note"><b>اليوم ' + esc(d.date) + "</b> · اتولد " +
      (d.generated_at ? new Date(d.generated_at).toLocaleString("en-GB") : "—") +
      " · الخزينة من لقطة ترتيب الثروة · الأحداث من فيد الأحداث آخر 24 ساعة" +
      " · «نشاط ملحوظ» بيشمل أحلاف الدفاع وتغيير التحالف، مش أحداث بس</div>";
    var blocks = (d.alliances || []).map(function (a) {
      var moved = (a.countries || []).filter(function (c) { return c.moved; }).length;
      return '<div class="card" style="margin-top:12px"><div class="ahd"><div class="ah1"><span class="an">' + esc(a.name) + '</span>' +
        '<span class="ac">ALLIANCE</span></div><div class="ah2"><span>' + num(moved) + ' دولة عندها نشاط ملحوظ</span>' +
        '<span>' + num(a.member_count) + ' عضو</span></div></div>' +
        (a.countries || []).map(repCountry).join("") + "</div>";
    }).join("");
    var un = (d.unaligned || []).length
      ? '<div class="card" style="margin-top:12px"><div class="ahd"><div class="ah1"><span class="an">بدون تحالف</span><span class="ac">UNALIGNED</span></div>' +
        '<div class="ah2"><span>' + num(d.unaligned.length) + ' دولة</span></div></div>' +
        d.unaligned.map(repCountry).join("") + "</div>"
      : "";
    return strip + head + blocks + un;
  }

  function render() {
    if (state.tab === "reports" && !state.sel) {
      $("out").innerHTML = '<div class="tabs"><button class="tab on" data-tab="reports">التقارير</button></div>' +
        '<div id="tabbody">' + renderReports() + "</div>";
      Array.prototype.forEach.call(document.querySelectorAll(".day"), function (b) {
        b.addEventListener("click", function () { loadReports(b.getAttribute("data-day")); });
      });
      if (!state.rep.dates && !state.rep.err) loadReports();
      return;
    }
    var a = state.sel, ms = members(a);
    var rk = a.rankings || {};
    var wd = rk.allianceWeeklyDamages || {};
    var head = '<div class="ahead"><div class="aname">' + esc(a.name) + '</div><div class="ameta">' +
      "أعضاء " + ms.length + " · اتأسس " +
      (a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-GB") : "—") + "</div></div>";
    var tabs = '<div class="tabs">' + [["overview", "الملف"], ["countries", "الدول"], ["treasury", "الخزينة"], ["wars", "الحروب"], ["rank", "الترتيب"], ["reports", "التقارير"]].map(function (t) {
      return '<button class="tab' + (state.tab === t[0] ? " on" : "") + '" data-tab="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    var body = "";
    if (state.tab === "overview") {
      var wars = 0, pacts = 0, susp = 0;
      ms.forEach(function (x) { wars += (x.c.warsWith || []).length; pacts += (x.c.defensivePacts || []).length; if (x.m.suspended) susp += 1; });
      body = '<div class="kpis">' +
        kpi("COUNTRIES", num(ms.length), susp ? susp + " موقوف" : "كلهم نشطين") +
        kpi("TREASURY · خزينة", big(treasury(a)), "مجموع لقطة ترتيب الثروة للأعضاء") +
        kpi("POPULATION", num(pop(a)), "مجموع سكان الأعضاء") +
        kpi("WEEKLY DAMAGE", big(wd.value), wd.rank ? "المركز " + wd.rank : "") +
        "</div>" +
        '<div class="note"><b>الخزينة من لقطة ترتيب الثروة</b> (countryWealth) مش من money، ومطابقة لصفحة الدولة في جنوب أفريقيا وبوروندي؛ ممكن تتأخر لو الرصيد اتحرك بعد اللقطة.</div>' +
        '<div class="note"><b>القوانين خارج الـAPI بالتصميم:</b> مسار القوانين بيرفض توكنات الـAPI (403)، والقوانين بتتقرا من صفحة الدولة في اللعبة — فمفيش خانة قوانين هنا، وده حد مقصود مش خطأ قراءة.</div>' +
        '<details class="more"><summary>مصدر الأرقام والاستثناءات</summary>' +
        '<div class="note">الخزينة: country.rankings.countryWealth.value. المقارنة بصفحة الدولة: جنوب أفريقيا 35,195.85 مقابل 35,196، وبوروندي 94,479.27 مقابل 94,479 — مطابقين. حقل money في الـAPI مش الخزينة (بيطلع 25 إلى 100 بينما الخزينة عشرات الآلاف) فمش معروض في الأداة.</div>' +
        '<div class="note">القوانين: law.getPaginatedLaws موجود لكنه بيرفض توكنات الـAPI بـ403 API tokens cannot access this endpoint، يعني الحد من السيرفر نفسه مش من التوكن. وlaw.getLaws و country.getLaws و country.getDecisions و country.getCountryLaws كلهم No procedure found. المصدر الوحيد للقوانين هو صفحة الدولة في اللعبة، وقراءتها شغل وكيل مش صفحة ساكنة.</div>' +
        '<div class="note">الباقي من country.getAllCountries و alliance.getByIds على api2.warera.io: الحروب من warsWith، المواثيق من defensivePacts، الترتيب من rankings، السكان والتنمية والقلق من حقول الدولة نفسها.</div></details>';
    }
    if (state.tab === "countries") {
      body = '<div class="slab" style="margin-top:10px">SORTED BY TREASURY · مرتبين بالخزينة تنازلياً</div>' +
        ms.slice().sort(function (x, y) { return (wealth(y.c) || 0) - (wealth(x.c) || 0); }).map(function (x) {
        var c = x.c, w = wealth(c);
        var tags = (x.m.suspended ? '<span class="tag susp">SUSPENDED</span>' : "") +
          ((c.warsWith || []).length ? '<span class="tag war">' + (c.warsWith || []).length + " حرب</span>" : "") +
          ((c.defensivePacts || []).length ? '<span class="tag pact">' + (c.defensivePacts || []).length + " ميثاق</span>" : "");
        return '<div class="ccard"><div class="top"><span class="nm">' + esc(c.name || x.m.country) + '</span>' +
          '<span class="cd">' + esc((c.code || "").toUpperCase()) + '</span>' +
          '<span class="tr" title="خزينة الدولة من لقطة ترتيب الثروة">' + (w == null ? "مش منشور" : num(w, 2)) + '<small>خزينة</small></span></div>' +
          '<div class="meta">' + tags + "سكان " + num(c.currentPopulation) + " · ضرر الأسبوع " + big((c.rankings || {}).weeklyCountryDamages && c.rankings.weeklyCountryDamages.value) +
          " · تنمية " + num(c.averageDevelopment, 1) + "</div>" +
          '<div class="meta">قلق ' + num((c.unrest || {}).bar) + " من " + num((c.unrest || {}).barMax) + "</div></div>";
      }).join("");
    }
    if (state.tab === "treasury") {
      var max = Math.max.apply(null, ms.map(function (x) { return wealth(x.c) || 0; }).concat([1]));
      body = '<div class="slab" style="margin-top:10px">TREASURY · خزينة كل عضو (لقطة ترتيب الثروة)</div>' +
        ms.slice().sort(function (x, y) { return (wealth(y.c) || 0) - (wealth(x.c) || 0); }).map(function (x) {
          var v = wealth(x.c);
          return '<div style="margin-top:10px"><div class="rowline" style="border:0;padding:0 0 4px"><span>' + esc(x.c.name || "") + '</span><b>' + (v == null ? "—" : num(v, 2)) + "</b></div>" +
            '<div class="bar"><i style="width:' + (v == null ? 0 : Math.max(1, (v / max) * 100)).toFixed(1) + '%"></i></div></div>';
        }).join("");
    }
    if (state.tab === "wars") {
      var rows = [];
      ms.forEach(function (x) {
        (x.c.warsWith || []).forEach(function (id) { rows.push({ from: x.c.name, to: (state.byId[id] || {}).name || id, kind: "حرب" }); });
        (x.c.defensivePacts || []).forEach(function (id) { rows.push({ from: x.c.name, to: (state.byId[id] || {}).name || id, kind: "ميثاق" }); });
      });
      var wars = rows.filter(function (r) { return r.kind === "حرب"; });
      var pacts = rows.filter(function (r) { return r.kind === "ميثاق"; });
      function byMember(list) {
        var map = {};
        list.forEach(function (r) { (map[r.from] = map[r.from] || []).push(r.to); });
        return Object.keys(map).sort().map(function (k) {
          return '<div class="ccard" style="margin-top:8px"><div class="top"><span class="nm">' + esc(k) + '</span>' +
            '<span class="cd">عضو</span><span class="tr">' + map[k].length + "</span></div>" +
            '<div class="meta">' + map[k].map(esc).join(" · ") + "</div></div>";
        }).join("");
      }
      body = (wars.length ? '<div class="slab" style="margin-top:12px">WARS · حروب الأعضاء (' + wars.length + " حرب على " + new Set(wars.map(function (r) { return r.from; })).size + " عضو)</div>" + byMember(wars) : "") +
        (pacts.length ? '<div class="slab" style="margin-top:16px">DEFENCE PACTS · مواثيق الأعضاء (' + pacts.length + ")</div>" + byMember(pacts) : "") ||
        '<div class="empty"><h2>مفيش حروب أو مواثيق مسجّلة</h2><p>قوايم warsWith و defensivePacts للأعضاء فاضية على السيرفر.</p></div>';
    }
    if (state.tab === "reports") {
      body = renderReports();
      if (!state.rep.dates && !state.rep.err) loadReports();
    }
    if (state.tab === "rank") {
      var labels = { allianceInitialDevelopment: "تنمية افتتاحية", allianceDevelopment: "تنمية", allianceWeeklyDamages: "ضرر الأسبوع", allianceDamages: "إجمالي الضرر", alliancePopulation: "سكان", allianceWeeklyDamagesPerCitizen: "ضرر أسبوعي للفرد" };
      body = Object.keys(rk).map(function (k) {
        var v = rk[k];
        return '<div class="rowline"><span>' + esc(labels[k] || k) + '</span><i>' + esc(v.tier || "") + '</i><b>' + big(v.value) + " · #" + num(v.rank) + "</b></div>";
      }).join("");
    }
    $("out").innerHTML = head + tabs + '<div id="tabbody">' + body + "</div>";
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (b) {
      b.addEventListener("click", function () { state.tab = b.getAttribute("data-tab"); render(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll(".day"), function (b) {
      b.addEventListener("click", function () { loadReports(b.getAttribute("data-day")); });
    });
  }

  /* ---------- world map ----------
     Real geography: map.getMapData returns a TopoJSON world (742 regions, 149
     countries with territory, 180 country labels). I decode it once and ship the
     projected, simplified paths as geo.json so a phone loads it from our own
     origin instead of pulling 2.7 MB from the game every visit. Alliance colours
     are the game's own allianceScheme values. */
  var SCH = { emerald: "#1f9e6e", sand: "#b98a4e", cyan: "#2f9fb5", pink: "#c0508f", amber: "#c9962a",
    green: "#3f8f4a", blue: "#3a6fb8", red: "#c0392b", gray: "#5d6470", violet: "#8a5cc0",
    indigo: "#4b56b0", purple: "#9a4fa8", teal: "#2b8f8a", lightGreen: "#7fb85a", lightBlue: "#5aa7c9" };
  var TIERC = { diamond: "#6fd3e8", platinum: "#cfd6de", gold: "#e8b93a", silver: "#a9b2bd", bronze: "#b07a3f" };
  var RLAB = { weeklyCountryDamages: "ضرر الأسبوع", weeklyCountryDamagesPerCitizen: "ضرر أسبوعي للفرد",
    countryDamages: "إجمالي الضرر", countryRegionDiff: "صافي تغيّر الأقاليم", countryDevelopment: "تنمية",
    countryWealth: "خزينة (لقطة ترتيب)", countryActivePopulation: "قوة عاملة نشطة", countryBounty: "مكافآت" };
  var ILAB = { development: "تنمية", strategicResourcesBonus: "مكافأة موارد", employeeIncomeTax: "ضريبة دخل الموظفين",
    managerIncomeTax: "ضريبة المديرين", govType: "نوع الحكومة" };
  var RESL = { gold: "ذهب", uranium: "يورانيوم", lithium: "ليثيوم", coal: "فحم", oil: "بترول", iron: "حديد",
    grain: "قمح", fish: "سمك", wood: "خشب", rareEarths: "معادن نادرة", diamonds: "ألماس", lead: "رصاص",
    limestone: "حجر جيري", livestock: "مواشي", petroleum: "بترول", concrete: "أسمنت", copper: "نحاس" };

  function colourOf(s) { return SCH[s] || "#6b7280"; }
  function acolour(aid) { var s = (state.acol || {})[aid]; return aid ? colourOf(s || "gray") : "#3a3d44"; }
  function bar(pct, col) { return '<span class="rbar"><i style="width:' + Math.max(1, Math.min(100, pct)).toFixed(1) + '%;background:' + (col || "var(--gold)") + '"></i></span>'; }

  function loadGeo() {
    var box = $("mapload");
    if (box) { box.style.display = "flex"; box.innerHTML = "WORLD MAP · بتحميل"; }
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      failGeo("الخريطة واخدة وقت أطول من اللازم");
    }, 15000);
    function failGeo(msg) {
      if (!box) return;
      box.style.display = "flex";
      box.innerHTML = '<div class="maperr"><b>الخريطة مش عارفة تتحمّل</b><span>' + esc(msg) +
        '</span><button type="button" id="geoRetry">جرّب تاني</button></div>';
      var b = $("geoRetry");
      if (b) b.addEventListener("click", function () { loadGeo(); });
    }
    fetch("geo.json").then(function (r) {
      if (!r.ok) throw new Error("geo.json " + r.status);
      return r.json();
    }).then(function (g) {
      if (done) return; done = true; clearTimeout(timer);
      state.geo = g; drawMap();
    }).catch(function (e) {
      if (done) return; done = true; clearTimeout(timer);
      failGeo(e.message);
    });
  }

  function drawMap() {
    var g = state.geo; if (!g) return;
    var info = g.cinfo || {};
    state.acol = {};
    var parts = ['<rect x="0" y="0" width="' + g.w + '" height="' + g.h + '" fill="#070a0f"/>'];
    for (var yy = 0; yy < g.h; yy += 64) parts.push('<line x1="0" y1="' + yy + '" x2="' + g.w + '" y2="' + yy + '" stroke="rgba(212,160,23,.05)" stroke-width="1"/>');
    for (var xx = 0; xx < g.w; xx += 64) parts.push('<line x1="' + xx + '" y1="0" x2="' + xx + '" y2="' + g.h + '" stroke="rgba(212,160,23,.05)" stroke-width="1"/>');
    var d = new Array(g.regions.length);
    for (var i = 0; i < g.regions.length; i++) {
      var r = g.regions[i], ci = info[r.cid] || {};
      var live = state.byId[r.cid] || {};
      var col = ci.n ? colourOf(ci.s) : "#262a33";
      var dd = "";
      for (var k = 0; k < r.p.length; k++) dd += "M" + r.p[k] + "Z";
      parts.push('<path class="cty" data-cid="' + esc(r.cid) + '" data-an="' + esc(ci.n || "") +
        '" data-aid="' + esc(live.allianceId || "") + '" data-rid="' + esc(r.id) + '" d="' + dd + '" fill="' + col +
        '" fill-opacity="' + (ci.n ? 0.82 : 1) + '"><title>' + esc((live.name || (info[r.cid] || {}).nm || "") + " · " + (r.name || "")) + "</title></path>");
    }
    g.labels.filter(function (l) { return l.s >= 15; }).forEach(function (l) {
      parts.push('<text class="clab" x="' + l.x + '" y="' + (l.y + 4) + '">' + esc((l.code || "").toUpperCase()) + "</text>");
    });
    var svg = $("map");
    svg.innerHTML = parts.join("");
    svg.setAttribute("viewBox", "0 0 " + g.w + " " + g.h);
    $("mapload").style.display = "none";
    Array.prototype.forEach.call(svg.querySelectorAll(".cty"), function (el) {
      el.addEventListener("click", function () { pickCountry(el.getAttribute("data-cid"), el); });
    });
    drawLegend();
    drawHome();
  }

  function drawHome() {
    var st = $("stats"); if (!st) return;
    if (!state.countries.length) { st.innerHTML = ""; if ($("topal")) $("topal").innerHTML = ""; return; }
    var regions = ((state.geo || {}).regions || []).length;
    var inAl = state.countries.filter(function (c) { return c.allianceId; }).length;
    st.innerHTML = '<span><b>' + state.countries.length + "</b> دولة</span>" +
      "<span><b>" + regions + "</b> إقليم</span>" +
      "<span><b>" + state.alliances.length + "</b> تحالف</span>" +
      "<span><b>" + inAl + "</b> في تحالف</span>";
    var top = $("topal"); if (!top) return;
    var list = state.alliances.slice(0, 5);
    var max = Math.max.apply(null, list.map(function (a) { return (a.memberCountries || []).length; }).concat([1]));
    top.innerHTML = '<div class="slab">LARGEST ALLIANCES · أكبر التحالفات</div>' + list.map(function (a) {
      var n = (a.memberCountries || []).length;
      return '<div class="talrow" data-aid="' + esc(a._id) + '"><i style="background:' + acolour(a._id) + '"></i>' +
        '<span class="tn">' + esc(a.name) + "</span>" +
        '<span class="tb"><u style="width:' + (n / max * 100).toFixed(1) + "%;background:" + acolour(a._id) + '"></u></span>' +
        "<b>" + n + "</b></div>";
    }).join("");
    Array.prototype.forEach.call(top.querySelectorAll(".talrow[data-aid]"), function (el) {
      el.addEventListener("click", function () { open(el.getAttribute("data-aid")); });
    });
  }

  function drawLegend() {
    var barEl = $("mapbar"); if (!barEl) return;
    var html = '<button class="lg lgw" id="worldBtn">العالم كله</button>';
    if (state.alliances.length) {
      state.alliances.forEach(function (a) {
        html += '<button class="lg" data-aid="' + esc(a._id) + '" data-an="' + esc(a.name) + '"><i style="background:' + acolour(a._id) + '"></i>' +
          esc(a.name) + "<em>" + (a.memberCountries || []).length + "</em></button>";
      });
    } else {
      var g = state.geo || { regions: [], cinfo: {} }, agg = {};
      g.regions.forEach(function (r) {
        var ci = (g.cinfo || {})[r.cid] || {};
        if (!ci.n) return;
        agg[ci.n] = agg[ci.n] || { n: 0, s: ci.s, ids: {} };
        agg[ci.n].ids[r.cid] = 1;
      });
      Object.keys(agg).sort(function (x, y) { return Object.keys(agg[y].ids).length - Object.keys(agg[x].ids).length; }).forEach(function (name) {
        html += '<button class="lg" data-an="' + esc(name) + '"><i style="background:' + colourOf(agg[name].s) + '"></i>' +
          esc(name) + "<em>" + Object.keys(agg[name].ids).length + "</em></button>";
      });
    }
    barEl.innerHTML = html;
    $("worldBtn").addEventListener("click", function () { resetMap(); });
    Array.prototype.forEach.call(barEl.querySelectorAll(".lg[data-an]"), function (b) {
      b.addEventListener("click", function () {
        var an = b.getAttribute("data-an"), aid = b.getAttribute("data-aid");
        if (aid && state.alliances.length) open(aid); else highlightName(an);
      });
    });
  }

  function highlightName(an) {
    Array.prototype.forEach.call(document.querySelectorAll(".cty"), function (el) {
      var on = el.getAttribute("data-an") === an;
      el.classList.toggle("sel", on);
      el.classList.toggle("dim", !on);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".lg[data-an]"), function (el) {
      el.classList.toggle("on", el.getAttribute("data-an") === an);
    });
  }

  function setView(box, ms) {
    var svg = $("map"), g = state.geo; if (!svg || !g) return;
    var from = (svg.getAttribute("viewBox") || ("0 0 " + g.w + " " + g.h)).split(/[\s,]+/).map(Number);
    var t0 = performance.now(), dur = ms || 420;
    function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      svg.setAttribute("viewBox", from.map(function (v, i) { return v + (box[i] - v) * e; }).join(" "));
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function resetMap() {
    var g = state.geo; if (!g) return;
    setView([0, 0, g.w, g.h], 460);
    Array.prototype.forEach.call(document.querySelectorAll(".cty"), function (e) { e.classList.remove("sel", "dim"); });
    Array.prototype.forEach.call(document.querySelectorAll(".lg[data-aid]"), function (e) { e.classList.remove("on"); });
    state.sel = null; $("out").innerHTML = "";
  }

  function pickCountry(cid, el) {
    var box = null;
    try {
      var b = el.getBBox(), pad = Math.max(b.width, b.height) * 0.30;
      box = [b.x - pad, b.y - pad, b.width + pad * 2, b.height + pad * 2];
    } catch (e) { }
    Array.prototype.forEach.call(document.querySelectorAll(".cty"), function (x) {
      x.classList.toggle("sel", x === el);
      x.classList.toggle("dim", x !== el && !!el.getAttribute("data-aid"));
    });
    if (box) setView(box, 520);
    renderCountry(cid);
    setTimeout(function () { var o = $("out"); if (o && o.innerHTML) o.scrollIntoView({ behavior: "smooth", block: "start" }); }, 540);
  }

  function chips(ids, limit) {
    var arr = (ids || []).slice(), n = limit || 8, out = arr.slice(0, n).map(function (i) {
      var nm = (state.byId[i] || {}).name;
      return nm ? '<button class="cbtn" data-cid="' + esc(i) + '">' + esc(nm) + "</button>" : "";
    }).join("");
    if (arr.length > n) out += '<span class="moreN">+' + (arr.length - n) + "</span>";
    return out || '<span class="none">مفيش</span>';
  }

  function renderCountry(id) {
    var c = state.byId[id]; if (!c) return;
    state.sel = null;
    var al = state.alliances.filter(function (a) { return a._id === c.allianceId; })[0];
    var col = acolour(c.allianceId), RK = c.rankings || {};
    var head = '<div class="dhead" style="border-inline-start:3px solid ' + col + '">' +
      '<div class="dname">' + esc(c.name || "") + ' <span class="dcode">' + esc((c.code || "").toUpperCase()) + "</span></div>" +
      '<div class="dall" style="color:' + col + '">● ' + (al ? esc(al.name) : "بدون تحالف") + "</div>" +
      '<div class="dmeta">' + esc(c.govType || "—") + " · سكان " + num(c.currentPopulation) +
      " · تنمية " + num(c.averageDevelopment, 1) + "</div></div>";
    var kpis = '<div class="kpis">' +
      kpi("TREASURY · خزينة", big((RK.countryWealth || {}).value), "لقطة ترتيب ثروة · ترتيب " + num((RK.countryWealth || {}).rank)) +
      kpi("WEEKLY DAMAGE", big((RK.weeklyCountryDamages || {}).value), "ترتيب " + num((RK.weeklyCountryDamages || {}).rank) + " · " + esc((RK.weeklyCountryDamages || {}).tier || "")) +
      kpi("REGIONS · أقاليم", num((RK.countryRegionDiff || {}).value), "صافي التغيّر · ترتيب " + num((RK.countryRegionDiff || {}).rank)) +
      kpi("ACTIVE POP", num((RK.countryActivePopulation || {}).value), "ترتيب " + num((RK.countryActivePopulation || {}).rank)) +
      "</div>" +
      '<div class="warn"><b>الخزينة دي لقطة</b> من ترتيب الثروة (countryWealth) وقت آخر تحديث للسيرفر، مش رصيد صفحة الدولة اللحظي — ممكن تفرق عنه. ' +
      "الرقم اللحظي موجود في صفحة الدولة جوه اللعبة.</div>" +
      '<div class="pcrow" id="pcBox">لاعبين · بتحميل…</div>';
    var rank = Object.keys(RK).map(function (key) {
      var v = RK[key] || {}, pct = v.rank ? (1 - (v.rank - 1) / Math.max(1, state.countries.length)) * 100 : 0;
      return '<div class="rrow"><span class="rl">' + esc(RLAB[key] || key) + "</span>" + bar(pct, TIERC[v.tier]) +
        "<b>" + big(v.value) + "</b><em>ترتيب " + num(v.rank) + '</em><u class="tier" style="color:' + (TIERC[v.tier] || "var(--dim)") +
        ';border-color:' + (TIERC[v.tier] || "var(--line)") + '">' + esc(v.tier || "—") + "</u></div>";
    }).join("");
    var inc = c.income || {}, tot = Number(inc.total || 0) || 1;
    var incRows = Object.keys(inc).filter(function (x) { return x !== "total" && x !== "govType"; }).map(function (x) {
      var v = Number(inc[x] || 0);
      return '<div class="rrow"><span class="rl">' + esc(ILAB[x] || x) + "</span>" + bar(v / tot * 100) + "<b>" + num(v, 2) + "</b></div>";
    }).join("") + '<div class="rrow tot"><span class="rl">إجمالي الدخل</span>' + bar(100, "var(--gold2)") + "<b>" + num(tot, 2) + "</b></div>";
    var tx = c.taxes || {};
    var taxes = '<div class="trio">' +
      '<div><span>ضريبة دخل</span><b>' + num(tx.income, 2) + "%</b></div>" +
      '<div><span>ضريبة سوق</span><b>' + num(tx.market, 2) + "%</b></div>" +
      '<div><span>ضريبة مديرين</span><b>' + num(tx.manager, 2) + "%</b></div></div>";
    var un = c.unrest || {}, upct = Number(un.barMax) ? (Number(un.bar || 0) / Number(un.barMax)) * 100 : 0;
    var unrest = '<div class="rrow"><span class="rl">قلق</span>' + bar(upct, "#b5342a") + "<b>" + num(un.bar) + "</b><em>من " + num(un.barMax) + "</em></div>" +
      '<div class="tiny">آخر مساهمة ' + (un.lastContributionAt ? new Date(un.lastContributionAt).toLocaleString("en-GB") : "—") + "</div>";
    var regs = ((state.geo || {}).regions || []).filter(function (r) { return r.cid === c._id; });
    var regRow = function (r) {
      return '<div class="rrow reg"><span class="rl">' + (r.cap ? "★ " : "") + esc(r.name) +
        (r.res ? ' <u class="res">' + esc(RESL[r.res] || r.res) + "</u>" : "") + "</span>" +
        bar(Math.min(100, r.dev / 6), "var(--olive)") + "<b>" + num(r.dev) + "</b><em>سكان " + num(r.pop) + "</em></div>";
    };
    var regSorted = regs.slice().sort(function (a, b) { return b.dev - a.dev; });
    var regRows = regSorted.length
      ? regSorted.slice(0, 8).map(regRow).join("") +
        (regSorted.length > 8 ? '<details class="more"><summary>+' + (regSorted.length - 8) + " أقاليم تانية</summary>" + regSorted.slice(8).map(regRow).join("") + "</details>" : "")
      : '<div class="none">مفيش أقاليم مسجّلة للدولة دي في العالم الحالي.</div>';
    var strat = ((c.strategicResources || {}).resources) || {};
    var stratKeys = Object.keys(strat);
    var stratHtml = stratKeys.length ? stratKeys.map(function (k) {
      return '<div class="rrow"><span class="rl">' + esc(RESL[k] || k) + "</span>" + bar(Math.min(100, (strat[k] || []).length * 8), "var(--gold2)") +
        "<b>" + (strat[k] || []).length + "</b><em>إقليم</em></div>";
    }).join("") : '<div class="none">مفيش موارد استراتيجية على الدولة دي.</div>';
    var body = head + kpis +
      '<div class="slab">RANKINGS · كل ترتيب بدرجته</div>' + rank +
      '<div class="slab">ECONOMY · دخل وخزينة وضرايب</div>' + incRows + taxes +
      '<div class="slab">MILITARY · حروب ومواثيق وحلفاء</div>' +
      '<div class="mrow"><span>حروب <b>' + (c.warsWith || []).length + "</b></span><div class=\"chips\">" + chips(c.warsWith, 8) + "</div></div>" +
      '<div class="mrow"><span>مواثيق دفاع <b>' + (c.defensivePacts || []).length + "</b></span><div class=\"chips\">" + chips(c.defensivePacts, 6) + "</div></div>" +
      '<div class="mrow"><span>حلفاء <b>' + (c.allies || []).length + "</b></span><div class=\"chips\">" + chips(c.allies, 6) + "</div></div>" +
      '<div class="slab">UNREST · قلق</div>' + unrest +
      '<div class="slab">REGIONS · الأقاليم (' + regs.length + ")</div>" + regRows +
      '<div class="slab">STRATEGIC · موارد استراتيجية</div>' + stratHtml +
      '<div class="slab">GOVERNMENT · الحكومة</div><div id="govBox"><div class="none">بتحميل الحكومة…</div></div>' +
      '<div class="note"><b>الخزينة لقطة ترتيب</b> (countryWealth) مش الرصيد اللحظي، والتنمية والتعداد من حقول الدولة نفسها. ' +
      "القوانين مش منشورة للـAPI بالتصميم، فمفيش خانة قوانين.</div>";
    $("out").innerHTML = '<div class="dossier">' + body + "</div>";
    Array.prototype.forEach.call($("out").querySelectorAll(".cbtn[data-cid]"), function (b) {
      b.addEventListener("click", function () { renderCountry(b.getAttribute("data-cid")); var o = $("out"); if (o) o.scrollIntoView({ behavior: "smooth", block: "start" }); });
    });
    loadGov(c);
    loadPlayers(c);
  }

  function lite(u) {
    return one("user.getUserLite", { userId: u }).then(function (x) { return x && x.username; })
      .catch(function () {
        return one("user.getUserLite", { id: u }).then(function (x) { return x && x.username; })
          .catch(function () { return null; });
      });
  }

  function loadPlayers(c) {
    var box = $("pcBox"); if (!box) return;
    var total = 0, cursor = null, pages = 0;
    function step() {
      var inp = { countryId: c._id, limit: 100 };
      if (cursor) inp.cursor = cursor;
      return one("user.getUsersByCountry", inp).then(function (r) {
        total += ((r && r.items) || []).length;
        cursor = r && r.nextCursor;
        pages++;
        if (box.isConnected) box.innerHTML = 'لاعبين · <b>' + total + (cursor ? "+" : "") + "</b> مسجّلين في الدولة";
        if (cursor && pages < 40) return step();
      });
    }
    step().catch(function () {
      if (box.isConnected) box.innerHTML = 'لاعبين · <span class="none">العدد مش مقروء</span>';
    });
  }

  function loadGov(c) {
    var box = $("govBox"); if (!box) return;
    one("government.getByCountryId", { countryId: c._id }).then(function (g) {
      var ids = [g.president, g.vicePresident, g.minOfDefense, g.minOfEconomy, g.minOfForeignAffairs].filter(Boolean);
      var party = c.rulingParty
        ? one("party.getById", { partyId: c.rulingParty }).then(function (p) { return p && p.name; }).catch(function () { return null; })
        : Promise.resolve(null);
      return Promise.all([Promise.all(ids.map(lite)), party, (g.congressMembers || []).length]);
    }).then(function (r) {
      var names = r[0] || [], party = r[1], congress = r[2] || 0;
      if (!box.isConnected) return;
      function row(label, i) { return '<div class="rrow"><span class="rl">' + label + '</span><b class="gname">' + esc(names[i] || "—") + "</b></div>"; }
      box.innerHTML = row("الرئيس", 0) + row("نائب الرئيس", 1) + row("وزير الدفاع", 2) + row("وزير الاقتصاد", 3) + row("وزير الخارجية", 4) +
        '<div class="rrow"><span class="rl">الحزب الحاكم</span><b class="gname">' + esc(party || "—") + "</b></div>" +
        '<div class="rrow"><span class="rl">أعضاء الكونجرس</span><b>' + congress + "</b></div>";
    }).catch(function (e) {
      if (box.isConnected) box.innerHTML = '<div class="none">الحكومة مش مقروءة: ' + esc(e.message) + "</div>";
    });
  }

  $("btnReports").addEventListener("click", function () { state.tab = "reports"; state.sel = null; $("sug").innerHTML = ""; render(); });
  $("q").addEventListener("input", function () { suggest(this.value); });
  $("go").addEventListener("click", function () {
    var q = $("q").value.trim().toLowerCase();
    var hit = state.alliances.filter(function (a) { return String(a.name).toLowerCase() === q; })[0] ||
      state.alliances.filter(function (a) { return String(a.name).toLowerCase().indexOf(q) >= 0; })[0];
    if (hit) open(hit._id);
  });
  boot();
})();
