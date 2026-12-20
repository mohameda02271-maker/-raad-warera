#!/usr/bin/env python3
"""MIQSAD as-of-time backtest (documented public API only).

Question: at time T, using only battle orders recorded BEFORE T, does a country's
most-frequent opponent predict the opponent it actually fights in the 7 days after T?

Inputs are strictly as-of T: battles in [T - asof_days, T). The target uses battles in
(T, T + horizon]. No alliance snapshot, no events, nothing from after T goes into a forecast.

Baselines:
  recency  - opponent fought most in the 7 days before T (same information, shorter memory)
  global   - the single most-frequent opponent across all countries as of T (ignores the country)

Usage: python3 build/backtest.py [--asof 30] [--horizon 7] [--min-battles 5] [--fetch-days 50]
"""
import json, sys, time, urllib.request, urllib.parse, datetime
from collections import defaultdict, Counter

API = "https://api2.warera.io/trpc/"
UA = {"User-Agent": "Mozilla/5.0 (miqsad-backtest)"}
NOW = datetime.datetime.now(datetime.timezone.utc)


def api(path, inp=None):
    u = API + path + ("?input=" + urllib.parse.quote(json.dumps(inp)) if inp else "")
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30) as r:
                return json.load(r)["result"]["data"]
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1.5 * (attempt + 1))
    raise RuntimeError


def parse(x):
    return datetime.datetime.strptime(x[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)


def arg(flag, default):
    return float(sys.argv[sys.argv.index(flag) + 1]) if flag in sys.argv else default


CACHE = "/tmp/miqsad-battles.json"


def fetch_battles(days):
    import os
    if os.path.exists(CACHE):
        cached = json.load(open(CACHE))
        if cached.get("until", "")[:10] == NOW.strftime("%Y-%m-%d"):
            return cached["battles"]
    cut = NOW - datetime.timedelta(days=days)
    out, cur, pages = [], None, 0
    while pages < 40:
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
            if parse(at) < cut:
                stop = True
                break
            out.append(b)
        cur = d.get("nextCursor")
        if stop or not cur:
            break
        time.sleep(0.45)
    json.dump({"until": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "battles": out}, open(CACHE, "w"))
    return out


def sides(b):
    A, D = b.get("attacker") or {}, b.get("defender") or {}
    a = list(dict.fromkeys([c for c in (A.get("countryOrders") or []) if c] + ([A["country"]] if A.get("country") else [])))
    d = list(dict.fromkeys([c for c in (D.get("countryOrders") or []) if c] + ([D["country"]] if D.get("country") else [])))
    return a, d


def main():
    asof_days = arg("--asof", 30)
    horizon = arg("--horizon", 7)
    min_battles = arg("--min-battles", 5)
    fetch_days = arg("--fetch-days", 50)

    battles = fetch_battles(fetch_days)
    print(f"fetched {len(battles)} battles, oldest {battles[-1]['createdAt'][:10]} newest {battles[0]['createdAt'][:10]}")
    rows = []
    for b in battles:
        a, d = sides(b)
        rows.append((parse(b["createdAt"]), a, d))

    report = {"generatedAt": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "asofDays": asof_days,
              "horizonDays": horizon, "minBattles": min_battles, "points": []}

    for t_days in (8, 15, 22):
        T = NOW - datetime.timedelta(days=t_days)
        past = [r for r in rows if T - datetime.timedelta(days=asof_days) <= r[0] < T]
        recent = [r for r in rows if T - datetime.timedelta(days=7) <= r[0] < T]
        future = [r for r in rows if T < r[0] <= T + datetime.timedelta(days=horizon)]
        if not past or not future:
            continue

        def opponents(rs):
            opp, seen = defaultdict(Counter), defaultdict(int)
            for _, a, d in rs:
                for x in a:
                    seen[x] += 1
                    for y in d:
                        opp[x][y] += 1
                for y in d:
                    seen[y] += 1
                    for x in a:
                        opp[y][x] += 1
            return opp, seen

        opp_all, seen_all = opponents(past)
        opp_recent, _ = opponents(recent)
        fut_opp = defaultdict(set)
        for _, a, d in future:
            for x in a:
                fut_opp[x].update(d)
            for y in d:
                fut_opp[y].update(a)

        eligible = [c for c in opp_all if seen_all[c] >= min_battles]
        active = [c for c in eligible if fut_opp.get(c)]
        global_top = Counter()
        for c in eligible:
            global_top.update(opp_all[c])
        g1 = global_top.most_common(1)[0][0] if global_top else None

        # third method: the opponent of the country's most recent battle before T
        last_opp = {}
        for when, a, d in past:  # past is oldest-first; keep the latest per country
            for x in a:
                if d:
                    best = max(d, key=lambda y: (opp_all[x][y], y))
                    last_opp[x] = best
            for y in d:
                if a:
                    best = max(a, key=lambda x: (opp_all[y][x], x))
                    last_opp[y] = best
        l_hit = sum(1 for c in active if last_opp.get(c) in fut_opp[c])
        m_hit = sum(1 for c in active if opp_all[c].most_common(1) and opp_all[c].most_common(1)[0][0] in fut_opp[c])
        m3_hit = sum(1 for c in active if {k for k, _ in opp_all[c].most_common(3)} & fut_opp[c])
        r_hit = sum(1 for c in active if opp_recent[c] and opp_recent[c].most_common(1)[0][0] in fut_opp[c])
        g_hit = sum(1 for c in active if g1 in fut_opp[c])
        agree = sum(1 for c in active if opp_all[c] and opp_recent[c] and opp_all[c].most_common(1)[0][0] == opp_recent[c].most_common(1)[0][0])
        differ = [c for c in active if opp_all[c] and opp_recent[c] and opp_all[c].most_common(1)[0][0] != opp_recent[c].most_common(1)[0][0]]
        m_diff = sum(1 for c in differ if opp_all[c].most_common(1)[0][0] in fut_opp[c])
        r_diff = sum(1 for c in differ if opp_recent[c].most_common(1)[0][0] in fut_opp[c])
        p = {
            "agreement": round(agree / len(active) * 100, 1) if active else None,
            "differ": len(differ),
            "modelOnDiffer": round(m_diff / len(differ) * 100, 1) if differ else None,
            "recencyOnDiffer": round(r_diff / len(differ) * 100, 1) if differ else None,
            "T": T.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "eligibleCountries": len(eligible),
            "abstained": 181 - len(eligible),
            "withFutureActivity": len(active),
            "modelTop1": m_hit, "modelTop3": m3_hit, "recencyTop1": r_hit, "globalTop1": g_hit, "lastOppTop1": l_hit,
            "lastOppRate": round(l_hit / len(active) * 100, 1) if active else None,
            "modelRate": round(m_hit / len(active) * 100, 1) if active else None,
            "modelTop3Rate": round(m3_hit / len(active) * 100, 1) if active else None,
            "recencyRate": round(r_hit / len(active) * 100, 1) if active else None,
            "globalRate": round(g_hit / len(active) * 100, 1) if active else None,
            "modelRateAllEligible": round(m_hit / len(eligible) * 100, 1) if eligible else None,
        }
        report["points"].append(p)
        print(json.dumps(p, ensure_ascii=False))

    if report["points"]:
        n = sum(p["withFutureActivity"] for p in report["points"])
        m = sum(p["modelTop1"] for p in report["points"])
        m3 = sum(p["modelTop3"] for p in report["points"])
        r = sum(p["recencyTop1"] for p in report["points"])
        g = sum(p["globalTop1"] for p in report["points"])
        e = sum(p["eligibleCountries"] for p in report["points"])
        dif = sum(p.get("differ", 0) for p in report["points"])
        lo = sum(p["lastOppTop1"] for p in report["points"])
        report["totals"] = {"differCases": dif, "lastOppTop1": lo,
                            "lastOppRate": round(lo / n * 100, 1) if n else None,"observations": n, "eligible": e,
                            "modelTop1": m, "modelTop3": m3, "recencyTop1": r, "globalTop1": g,
                            "modelRate": round(m / n * 100, 1) if n else None,
                            "modelTop3Rate": round(m3 / n * 100, 1) if n else None,
                            "recencyRate": round(r / n * 100, 1) if n else None,
                            "globalRate": round(g / n * 100, 1) if n else None}
        print("TOTALS", json.dumps(report["totals"], ensure_ascii=False))
    json.dump(report, open("backtest.json", "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
