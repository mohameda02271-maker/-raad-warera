/* EYE OF RA — main-server alliance dossier. Reads only: country.getAllCountries
   and alliance.getByIds. No Dev server, no writes, nothing computed that the API
   does not carry: treasury is country.money, wars/pacts are the country's own
   lists, alliance rankings are the alliance document's own numbers. */
(function () {
  "use strict";
  var API = "https://api2.warera.io/trpc";
  var $ = function (id) { return document.getElementById(id); };
  var state = { countries: [], byId: {}, alliances: [], sel: null, tab: "overview" };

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
      suggest("");
    }).catch(function (e) {
      $("out").innerHTML = '<div class="empty"><h2>القراءة فشلت</h2><p>' + esc(e.message) + '</p></div>';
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
    var a = state.alliances.filter(function (x) { return x._id === id; })[0];
    if (!a) return;
    state.sel = a; state.tab = "overview";
    $("sug").innerHTML = "";
    render();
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

  function render() {
    var a = state.sel, ms = members(a);
    var rk = a.rankings || {};
    var wd = rk.allianceWeeklyDamages || {};
    var head = '<div class="ahead"><div class="aname">' + esc(a.name) + '</div><div class="ameta">' +
      "أعضاء " + ms.length + " · اتأسس " +
      (a.createdAt ? new Date(a.createdAt).toLocaleDateString("en-GB") : "—") + "</div></div>";
    var tabs = '<div class="tabs">' + [["overview", "الملف"], ["countries", "الدول"], ["treasury", "الخزينة"], ["wars", "الحروب"], ["rank", "الترتيب"]].map(function (t) {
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
  }

  $("q").addEventListener("input", function () { suggest(this.value); });
  $("go").addEventListener("click", function () {
    var q = $("q").value.trim().toLowerCase();
    var hit = state.alliances.filter(function (a) { return String(a.name).toLowerCase() === q; })[0] ||
      state.alliances.filter(function (a) { return String(a.name).toLowerCase().indexOf(q) >= 0; })[0];
    if (hit) open(hit._id);
  });
  boot();
})();
