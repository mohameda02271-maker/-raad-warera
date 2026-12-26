#!/usr/bin/env python3
"""Recompute the forecast hit rates from today's battle record and write them into relations.json.

Runs after build/collect.py. As-of only: for each evaluation time T, inputs are battles in
[T-30d, T), target is battles in (T, T+7]. Evaluation dates T = 8, 15, 22 days ago, so every
follow-up window is fully observed. The three methods are exactly the three rows on the page.

Usage: python3 build/evaluate_forecast.py [--fetch-days 56]
"""
import json, sys, time, os, datetime, urllib.request, urllib.parse
from collections import defaultdict, Counter

API = "https://api2.warera.io/trpc/"
UA = {"User-Agent": "Mozilla/5.0 (miqsad-forecast-eval)"}
NOW = datetime.datetime.now(datetime.timezone.utc)
CACHE = "/tmp/miqsad-forecast-battles.json"
DATES = (8, 15, 22)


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


def parse(x):
    return datetime.datetime.strptime(x[:19], "%Y-%m-%dT%H:%M:%S").replace(tzinfo=datetime.timezone.utc)


def fetch(days):
    if os.path.exists(CACHE):
        c = json.load(open(CACHE))
        if c.get("until", "")[:10] == NOW.strftime("%Y-%m-%d"):
            return c["battles"]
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
            if parse(b["createdAt"]) < cut:
                stop = True
                break
            out.append(b)
        cur = d.get("nextCursor")
        if stop or not cur:
            break
        time.sleep(0.4)
    json.dump({"until": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "battles": out}, open(CACHE, "w"))
    return out


def sides(b):
    A, D = b.get("attacker") or {}, b.get("defender") or {}
    a = list(dict.fromkeys([c for c in (A.get("countryOrders") or []) if c] + ([A["country"]] if A.get("country") else [])))
    d = list(dict.fromkeys([c for c in (D.get("countryOrders") or []) if c] + ([D["country"]] if D.get("country") else [])))
    return a, d


def main():
    days = int(sys.argv[sys.argv.index("--fetch-days") + 1]) if "--fetch-days" in sys.argv else 56
    battles = fetch(days)
    rows = [(parse(b["createdAt"]), *sides(b)) for b in battles]
    rows.sort()
    print(f"battles {len(rows)} ({rows[0][0].date()} -> {rows[-1][0].date()})")

    tot = {"window": 0, "recent": 0, "last": 0, "top3": 0, "n": 0}
    per_date = []
    for t_days in DATES:
        T = NOW - datetime.timedelta(days=t_days)
        asof = [r for r in rows if T - datetime.timedelta(days=30) <= r[0] < T]
        week = [r for r in rows if T - datetime.timedelta(days=7) <= r[0] < T]
        fut = [r for r in rows if T < r[0] <= T + datetime.timedelta(days=7)]
        n30, n7, seen, last = defaultdict(Counter), defaultdict(Counter), Counter(), {}
        for when, a, d in asof:
            for x in a:
                seen[x] += 1
                for y in d:
                    n30[x][y] += 1
            for y in d:
                seen[y] += 1
                for x in a:
                    n30[y][x] += 1
        # same rule as collect.py: opponent of the most recent battle, ties by 30-day count
        for when, a, d in sorted(asof, key=lambda r: r[0]):
            for x in a:
                if d:
                    last[x] = max(d, key=lambda y: (n30[x][y], y))
            for y in d:
                if a:
                    last[y] = max(a, key=lambda x: (n30[y][x], x))
        for when, a, d in week:
            for x in a:
                for y in d:
                    n7[x][y] += 1
            for y in d:
                for x in a:
                    n7[y][x] += 1
        f = defaultdict(set)
        for when, a, d in fut:
            for x in a:
                f[x].update(d)
            for y in d:
                f[y].update(a)
        active = [c for c in seen if seen[c] >= 5 and f.get(c)]
        h30 = sum(1 for c in active if n30[c].most_common(1) and n30[c].most_common(1)[0][0] in f[c])
        h7 = sum(1 for c in active if n7[c].most_common(1) and n7[c].most_common(1)[0][0] in f[c])
        hl = sum(1 for c in active if last.get(c) in f[c])
        h3 = sum(1 for c in active if {k for k, _ in n30[c].most_common(3)} & f[c])
        tot["window"] += h30; tot["recent"] += h7; tot["last"] += hl; tot["top3"] += h3; tot["n"] += len(active)
        per_date.append({"T": T.strftime("%Y-%m-%d"), "n": len(active), "window": h30, "recent": h7, "last": hl})
    n = tot["n"] or 1
    rates = {"window": round(tot["window"] / n * 100, 1), "recent": round(tot["recent"] / n * 100, 1),
             "last": round(tot["last"] / n * 100, 1), "top3": round(tot["top3"] / n * 100, 1)}
    print("per date:", json.dumps(per_date, ensure_ascii=False))
    print("rates:", json.dumps(rates, ensure_ascii=False), "n =", tot["n"])

    r = json.load(open("relations.json"))
    r["forecast"] = {
        "evaluatedAt": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "n": tot["n"],
        "methods": [
            {"key": "window", "ar": "\u0623\u0648\u0627\u0645\u0631 30 \u064a\u0648\u0645", "rate": rates["window"]},
            {"key": "recent", "ar": "\u0622\u062e\u0631 7 \u0623\u064a\u0627\u0645", "rate": rates["recent"]},
            {"key": "last", "ar": "\u0622\u062e\u0631 \u0645\u0639\u0631\u0643\u0629", "rate": rates["last"]},
        ],
        "top3Rate": rates["top3"],
        "minBattles": 5,
        "dates": [d["T"] for d in per_date],
        "note": "as-of backtest recomputed on every refresh; fully observed follow-up windows; only country-dates with future activity",
    }
    json.dump(r, open("relations.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print("relations.json forecast updated")


if __name__ == "__main__":
    main()
