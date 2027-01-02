#!/usr/bin/env python3
"""MIQSAD data collector - documented public WarEra API only (api2.warera.io/trpc).

Writes three files next to the page:
  relations.json  battle orders -> who fights beside / against whom (all window + last 7 days)
  blocs.json      live alliance membership + hostile blocs, plus what changed since the last snapshot
  events.json     dated official events per country (alliances, wars, peace, pacts, transfers)

Usage:  python3 build/collect.py [--days 30] [--battle-days 32] [--max-battle-pages 22] [--max-event-pages 70]
Run from the miqsad/ directory (data files land there).
"""
import json, sys, time, urllib.request, urllib.parse, datetime, os
from collections import defaultdict, Counter

API = "https://api2.warera.io/trpc/"
UA = {"User-Agent": "Mozilla/5.0 (miqsad-collector)"}
NOW = datetime.datetime.now(datetime.timezone.utc)

# events that carry a government's intent; high-volume battle/resistance noise is skipped
EVENT_KEEP = {
    "allianceFormed", "allianceBroken", "allianceMemberJoined", "allianceMemberLeft",
    "allianceMemberExcluded", "defensivePactFormed", "defensivePactBroken",
    "warDeclared", "peaceMade", "peace_agreement", "countryMoneyTransfer",
    "newPresident", "regionTransfer", "regionLiberated", "bankruptcy",
    "revolutionStarted", "revolutionEnded", "systemRevolt", "financedRevolt",
}

_requests = 0


def api(path, inp=None):
    global _requests
    u = API + path + ("?input=" + urllib.parse.quote(json.dumps(inp)) if inp else "")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30) as r:
                _requests += 1
                return json.load(r)["result"]["data"]
        except Exception as e:
            code = getattr(e, "code", None)
            if attempt == 3:
                raise
            time.sleep(1.5 * (attempt + 1) if code in (429, 500, 502, 503, None) else 1)
    raise RuntimeError("unreachable")


def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")


def pact_followup(events, n_countries, now, days=7):
    """Pact breaks with a full `days` of observable follow-up; pairs, not events."""
    brk, war = defaultdict(list), defaultdict(list)
    for e in events:
        d = e.get("data") or {}
        t = d.get("type")
        at = e.get("createdAt") or ""
        if t == "warDeclared" and d.get("attackerCountry") and d.get("defenderCountry"):
            war[tuple(sorted([d["attackerCountry"], d["defenderCountry"]]))].append(at)
        elif t == "defensivePactBroken":
            cs = d.get("countries") or []
            if len(cs) == 2:
                brk[tuple(sorted(cs))].append(at)

    def ts(x):
        return datetime.datetime.strptime(x[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)

    def gap(a, b):
        return (ts(b) - ts(a)).total_seconds() / 86400

    cut = now - datetime.timedelta(days=days)
    elig = {}
    for pair, times in brk.items():
        keep = [t for t in times if ts(t) <= cut]
        if keep:
            elig[pair] = keep
    hits = [p for p, times in elig.items() if any(0 <= gap(b, w) <= days for b in times for w in war.get(p, []))]
    return {
        "followUpDays": days,
        "pairs": len(elig),
        "breakEvents": sum(len(v) for v in elig.values()),
        "pairsWithWar": len(hits),
        "rate": round(len(hits) / len(elig) * 100, 1) if elig else None,
        "noWarPercent": round((1 - len(hits) / len(elig)) * 100) if elig else None,
        "note": "unique country pairs; only breaks with a full follow-up window; wars counted once per pair",
    }


def arg(flag, default):
    return int(sys.argv[sys.argv.index(flag) + 1]) if flag in sys.argv else default


def main():
    days = arg("--days", 30)
    battle_days = arg("--battle-days", 32)
    max_battle_pages = arg("--max-battle-pages", 22)
    max_event_pages = arg("--max-event-pages", 70)

    countries = api("country.getAllCountries")
    byid = {c["_id"]: c for c in countries}
    names = {c["_id"]: c["name"] for c in countries}
    print("countries", len(countries))

    # ---------- events ----------
    ev_cut = NOW - datetime.timedelta(days=days)
    events, cur, pages = [], None, 0
    while pages < max_event_pages:
        inp = {"limit": 100}
        if cur:
            inp["cursor"] = cur
        d = api("event.getEventsPaginated", inp)
        items = d.get("items") or []
        if not items:
            break
        pages += 1
        for e in items:
            at = e.get("createdAt") or ""
            try:
                when = datetime.datetime.strptime(at[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)
            except Exception:
                continue
            if when < ev_cut:
                items = []
                break
            events.append(e)
        cur = d.get("nextCursor")
        if not cur:
            break
        time.sleep(0.45)
    print("events", len(events), "pages", pages,
          "span", events[-1]["createdAt"][:10] if events else "-", "->", events[0]["createdAt"][:10] if events else "-")

    # ---------- battles ----------
    bt_cut = NOW - datetime.timedelta(days=battle_days)
    battles, cur, pages = [], None, 0
    while pages < max_battle_pages:
        inp = {"limit": 100}
        if cur:
            inp["cursor"] = cur
        d = api("battle.getBattles", inp)
        items = d.get("items") or []
        if not items:
            break
        pages += 1
        stop = False
        for b in items:
            at = b.get("createdAt") or ""
            try:
                when = datetime.datetime.strptime(at[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)
            except Exception:
                continue
            if when < bt_cut:
                stop = True
                break
            battles.append(b)
        cur = d.get("nextCursor")
        if stop or not cur:
            break
        time.sleep(0.45)
    print("battles", len(battles), "pages", pages,
          "span", battles[-1]["createdAt"][:10] if battles else "-", "->", battles[0]["createdAt"][:10] if battles else "-")

    # ---------- battle orders -> alignment ----------
    week_cut = NOW - datetime.timedelta(days=7)
    same, against = defaultdict(lambda: defaultdict(int)), defaultdict(lambda: defaultdict(int))
    rsame, ragainst = defaultdict(lambda: defaultdict(int)), defaultdict(lambda: defaultdict(int))
    # direction-split engagement: atk[x][y] = x was on the attacking side, dfd[x][y] = x was attacked by y
    atk, dfd = defaultdict(lambda: defaultdict(int)), defaultdict(lambda: defaultdict(int))
    ratk, rdfd = defaultdict(lambda: defaultdict(int)), defaultdict(lambda: defaultdict(int))
    last_at, evidence, last_opp = {}, defaultdict(list), {}
    battles_by, battles_by7 = defaultdict(int), defaultdict(int)

    def sides(b):
        A = b.get("attacker") or {}
        D = b.get("defender") or {}
        a = list(dict.fromkeys([c for c in (A.get("countryOrders") or []) if c] + ([A["country"]] if A.get("country") else [])))
        d = list(dict.fromkeys([c for c in (D.get("countryOrders") or []) if c] + ([D["country"]] if D.get("country") else [])))
        return a, d

    for b in battles:  # newest first
        at = (b.get("createdAt") or "")[:19]
        a, d = sides(b)
        recent = at and datetime.datetime.strptime(at, "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc) >= week_cut
        for i, x in enumerate(a):
            for y in a[i + 1:]:
                same[x][y] += 1
                same[y][x] += 1
                if recent:
                    rsame[x][y] += 1
                    rsame[y][x] += 1
        for x in a:
            for y in d:
                against[x][y] += 1
                against[y][x] += 1
                atk[x][y] += 1
                dfd[y][x] += 1
                if recent:
                    ragainst[x][y] += 1
                    ragainst[y][x] += 1
                    ratk[x][y] += 1
                    rdfd[y][x] += 1
        for x in a + d:
            if x not in last_opp:
                other = d if x in a else a
                if other:
                    last_opp[x] = max(other, key=lambda y: (against[x][y], y))
            battles_by[x] += 1
            if recent:
                battles_by7[x] += 1
            if x not in last_at:
                last_at[x] = at
            if len(evidence[x]) < 8:
                evidence[x].append({"b": b["_id"], "at": at[:10]})

    def top(m, n=12):
        return {k: dict(sorted(v.items(), key=lambda kv: -kv[1])[:n]) for k, v in m.items()}

    # carry yesterday's measured rates forward rather than a hardcoded snapshot;
    # build/evaluate_forecast.py recomputes them right after this script runs
    try:
        _prev_fc = json.load(open("relations.json")).get("forecast")
    except Exception:
        _prev_fc = None
    relations = {
        "computedAt": iso(NOW),
        "source": "battle.getBattles (public API), newest first",
        "battles": len(battles),
        "window": {"from": battles[-1]["createdAt"] if battles else "", "to": battles[0]["createdAt"] if battles else ""},
        "recentDays": 7,
        "names": names,
        "same": top(same), "against": top(against),
        "recentSame": top(rsame), "recentAgainst": top(ragainst),
        "atk": top(atk), "def": top(dfd), "recentAtk": top(ratk), "recentDef": top(rdfd),
        "lastAt": last_at,
        "battlesBy": {k: {"n": v, "n7": battles_by7.get(k, 0)} for k, v in battles_by.items()},
        "lastOpp": last_opp,
        # measured by build/backtest.py (run 2026-12-20); re-run it to refresh these numbers
        "forecast": _prev_fc or {
            "evaluatedAt": "2026-12-20",
            "n": 245,
            "methods": [
                {"key": "window", "ar": "\u0623\u0648\u0627\u0645\u0631 30 \u064a\u0648\u0645", "rate": 60.0},
                {"key": "recent", "ar": "\u0622\u062e\u0631 7 \u0623\u064a\u0627\u0645", "rate": 65.7},
                {"key": "last", "ar": "\u0622\u062e\u0631 \u0645\u0639\u0631\u0643\u0629", "rate": 39.6}
            ],
            "top3Rate": 89.8,
            "minBattles": 5,
            "note": "as-of backtest, fully observed follow-up windows; only country-dates with future activity",
        },
        "evidence": {k: v for k, v in evidence.items()},
    }

    # ---------- alliances ----------
    old = {}
    if os.path.exists("blocs.json"):
        try:
            old = json.load(open("blocs.json"))
        except Exception:
            old = {}
    old_bloc = old.get("countryBloc") or {}
    old_names = old.get("names") or {}

    bloc_names = {}
    for e in events:  # newest first: the first name seen for an alliance is its current name
        d = e.get("data") or {}
        if d.get("allianceId") and d.get("allianceName") and d["allianceId"] not in bloc_names:
            bloc_names[d["allianceId"]] = d["allianceName"]
    for aid, nm in old_names.items():
        bloc_names.setdefault(aid, nm)

    country_bloc = {c["_id"]: c["allianceId"] for c in countries if c.get("allianceId")}
    alliances = defaultdict(list)
    for c in countries:
        if c.get("allianceId"):
            alliances[c["allianceId"]].append({"id": c["_id"], "name": c["name"], "code": c.get("code", "")})
    hostile_of = {}
    for c in countries:
        own = c.get("allianceId")
        hs = {country_bloc.get(w) for w in (c.get("warsWith") or [])}
        hostile_of[c["_id"]] = sorted({h for h in hs if h and h != own})

    joined = [{"c": cid, "to": a, "toName": bloc_names.get(a, "")} for cid, a in country_bloc.items()
              if old_bloc.get(cid) != a]
    left = [{"c": cid, "from": a, "fromName": bloc_names.get(a, "")} for cid, a in old_bloc.items()
            if cid not in country_bloc]

    blocs = {
        "computedAt": iso(NOW),
        "source": "country.getAllCountries (allianceId, warsWith) + alliance names from the public event feed",
        "names": bloc_names,
        "countryBloc": country_bloc,
        "hostileOf": hostile_of,
        "alliances": {a: {"members": m, "name": bloc_names.get(a, "")} for a, m in alliances.items()},
        "nameToId": {c["name"]: c["_id"] for c in countries},
        "previous": old.get("computedAt") or "",
        "changes": {"joined": joined, "left": left},
    }

    # ---------- events per country ----------
    per = defaultdict(list)
    counts = Counter()
    for e in events:
        d = e.get("data") or {}
        t = d.get("type")
        if not t:
            continue
        counts[t] += 1
        if t not in EVENT_KEEP:
            continue
        at = (e.get("createdAt") or "")[:16]
        if t in ("warDeclared",):
            pairs = [(d.get("attackerCountry"), d.get("defenderCountry"))]
        elif t == "regionLiberated":
            pairs = [(d.get("fromCountry"), d.get("toCountry"))]
        elif t in ("allianceMemberJoined", "allianceMemberLeft", "allianceMemberExcluded", "newPresident", "bankruptcy"):
            pairs = [(d.get("country"), None)]
        else:
            cs = d.get("countries") or []
            pairs = [(cs[0], cs[1])] if len(cs) >= 2 else [(cs[0], None)] if cs else []
        symmetric = t in ("peaceMade", "peace_agreement", "defensivePactFormed", "defensivePactBroken")
        for a, b in pairs:
            if not a:
                continue
            rec = {"t": t, "at": at}
            if b:
                rec["o"] = b
                rec["d"] = "s" if symmetric else "o"
            if d.get("allianceName"):
                rec["n"] = d["allianceName"]
            if d.get("money"):
                rec["m"] = d["money"]
            if d.get("user"):
                rec["u"] = d["user"]
            per[a].append(rec)
            if b:
                r2 = {"t": t, "at": at, "o": a, "d": "s" if symmetric else "i"}
                if d.get("allianceName"):
                    r2["n"] = d["allianceName"]
                if d.get("money"):
                    r2["m"] = d["money"]
                per[b].append(r2)

    totals = {}
    for cid, rows in per.items():
        by = Counter(x["t"] for x in rows)
        totals[cid] = {"n": len(rows), "by": dict(by)}

    ev_out = {
        "fetchedAt": iso(NOW),
        "source": "event.getEventsPaginated (public API), all countries",
        "days": days,
        "window": {"from": events[-1]["createdAt"] if events else "", "to": events[0]["createdAt"] if events else ""},
        "count": sum(v for k, v in counts.items() if k in EVENT_KEEP),
        "counts": dict(counts),
        "byCountry": {k: v[:45] for k, v in per.items()},
        "totals": totals,
        "pactBreak": pact_followup(events, len(countries), NOW),
    }

    json.dump(relations, open("relations.json", "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(blocs, open("blocs.json", "w"), ensure_ascii=False, separators=(",", ":"))
    json.dump(ev_out, open("events.json", "w"), ensure_ascii=False, separators=(",", ":"))

    eg = "6813b6d546e731854c7ac845"
    print("wrote relations.json", os.path.getsize("relations.json") // 1024, "KB")
    print("wrote blocs.json", os.path.getsize("blocs.json") // 1024, "KB")
    print("wrote events.json", os.path.getsize("events.json") // 1024, "KB")
    print("alliances", len(alliances), "mapped countries", len(country_bloc),
          "bloc changes since", blocs["previous"] or "n/a", ":", len(joined), "joined /", len(left), "left")
    print("EGYPT against total:", [(names.get(k, k), v) for k, v in list(relations["against"].get(eg, {}).items())[:5]])
    print("EGYPT against 7d   :", [(names.get(k, k), v) for k, v in list(relations["recentAgainst"].get(eg, {}).items())[:5]])
    print("EGYPT events:", len(ev_out["byCountry"].get(eg, [])), [r["t"] for r in ev_out["byCountry"].get(eg, [])[:6]])
    print("requests", _requests)


if __name__ == "__main__":
    main()
