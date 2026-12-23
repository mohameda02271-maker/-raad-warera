#!/usr/bin/env python3
"""MIQSAD model experiment: can anything beat the last-7-days rule?

As-of only. For an evaluation time T:
  inputs  : battles in [T-30d, T), pact-break events in [T-7d, T)
  target  : battles in (T, T+7]
Dev dates tune the weights; the holdout dates are scored once, after the weights are fixed.

Methods:
  recency   top opponent by battles in the last 7 days (the 65.7% baseline)
  window30  top opponent by battles in the last 30 days (the 60.0% model on the page)
  lex       top by (last-7 count, then 30-day count)      <- tie-break only
  score_w   score = w7*n7 + w30*n30 + wlast*lastBattle + wpact*pactBreak - wco*coFight
"""
import json, sys, time, urllib.request, urllib.parse, datetime, itertools, os
from collections import defaultdict, Counter

API = "https://api2.warera.io/trpc/"
UA = {"User-Agent": "Mozilla/5.0 (miqsad-model)"}
NOW = datetime.datetime.now(datetime.timezone.utc)
CACHE = "/tmp/miqsad-model-battles.json"
ECACHE = "/tmp/miqsad-model-events.json"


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


def fetch_battles(days):
    if os.path.exists(CACHE):
        c = json.load(open(CACHE))
        if c.get("until", "")[:10] == NOW.strftime("%Y-%m-%d"):
            return c["battles"]
    cut = NOW - datetime.timedelta(days=days)
    out, cur, pages = [], None, 0
    while pages < 45:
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


def fetch_breaks(days):
    if os.path.exists(ECACHE):
        c = json.load(open(ECACHE))
        if c.get("until", "")[:10] == NOW.strftime("%Y-%m-%d"):
            return [tuple(x) for x in c["breaks"]]
    cut = NOW - datetime.timedelta(days=days)
    out, cur, pages = [], None, 0
    while pages < 25:
        inp = {"limit": 100, "eventTypes": ["defensivePactBroken"]}
        if cur:
            inp["cursor"] = cur
        d = api("event.getEventsPaginated", inp)
        items = d.get("items") or []
        if not items:
            break
        pages += 1
        stop = False
        for e in items:
            when = parse(e["createdAt"])
            if when < cut:
                stop = True
                break
            cs = (e.get("data") or {}).get("countries") or []
            if len(cs) == 2:
                out.append([e["createdAt"], cs[0], cs[1]])
        cur = d.get("nextCursor")
        if stop or not cur:
            break
        time.sleep(0.4)
    json.dump({"until": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "breaks": out}, open(ECACHE, "w"))
    return [tuple(x) for x in out]


def sides(b):
    A, D = b.get("attacker") or {}, b.get("defender") or {}
    a = list(dict.fromkeys([c for c in (A.get("countryOrders") or []) if c] + ([A["country"]] if A.get("country") else [])))
    d = list(dict.fromkeys([c for c in (D.get("countryOrders") or []) if c] + ([D["country"]] if D.get("country") else [])))
    return a, d


def build(rows, breaks, T, min_battles=5):
    past = [r for r in rows if T - datetime.timedelta(days=30) <= r[0] < T]
    week = [r for r in rows if T - datetime.timedelta(days=7) <= r[0] < T]
    future = [r for r in rows if T < r[0] <= T + datetime.timedelta(days=7)]
    n7, n30, last, co, seen = defaultdict(Counter), defaultdict(Counter), {}, defaultdict(set), Counter()
    for when, a, d in past:
        for x in a:
            seen[x] += 1
            for y in d:
                n30[x][y] += 1
            for y in a:
                if y != x:
                    co[x].add(y)
        for y in d:
            seen[y] += 1
            for x in a:
                n30[y][x] += 1
            for x in d:
                if x != y:
                    co[y].add(x)
    for when, a, d in past:  # oldest-first: last write wins = most recent battle
        for x in a:
            for y in d:
                last[x] = (y, when)
        for y in d:
            for x in a:
                last[y] = (x, when)
    for when, a, d in week:
        for x in a:
            for y in d:
                n7[x][y] += 1
        for y in d:
            for x in a:
                n7[y][x] += 1
    fut = defaultdict(set)
    for when, a, d in future:
        for x in a:
            fut[x].update(d)
        for y in d:
            fut[y].update(a)
    pact = defaultdict(set)
    for when, x, y in breaks:
        w = parse(when)
        if T - datetime.timedelta(days=7) <= w < T:
            pact[x].add(y)
            pact[y].add(x)
    return {"n7": n7, "n30": n30, "last": last, "co": co, "seen": seen, "fut": fut, "pact": pact}


def pick(name, c, D, w):
    n7, n30 = D["n7"][c], D["n30"][c]
    cands = set(n30) | set(n7)
    if not cands:
        return None
    if name == "recency":
        return n7.most_common(1)[0][0] if n7 else None
    if name == "window30":
        return n30.most_common(1)[0][0] if n30 else None
    if name == "lex":
        return max(cands, key=lambda x: (n7[x], n30[x], x))
    lo, when = D["last"].get(c, (None, None))
    best, best_s = None, -1e9
    for x in cands:
        s = (w[0] * n7[x] + w[1] * n30[x]
             + (w[2] if lo == x else 0)
             + (w[3] if x in D["pact"][c] else 0)
             - (w[4] if x in D["co"][c] else 0))
        if s > best_s:
            best, best_s = x, s
    return best


def evaluate(rows, breaks, dates, name, w=None):
    hits = tot = 0
    per = []
    for t_days in dates:
        T = NOW - datetime.timedelta(days=t_days)
        D = build(rows, breaks, T)
        active = [c for c in D["seen"] if D["seen"][c] >= 5 and D["fut"].get(c)]
        h = sum(1 for c in active if pick(name, c, D, w) in D["fut"][c])
        hits += h
        tot += len(active)
        per.append((t_days, h, len(active)))
    return hits, tot, per


def main():
    battles = fetch_battles(70)
    breaks = fetch_breaks(70)
    rows = [(parse(b["createdAt"]), *sides(b)) for b in battles]
    print(f"battles {len(rows)} ({rows[-1][0].date()} -> {rows[0][0].date()}), pact breaks {len(breaks)}")

    dev = [8, 15]
    holdout = [22, 29]

    print("\n-- dev dates", dev)
    base = {}
    for name in ("recency", "window30", "lex"):
        h, t, per = evaluate(rows, breaks, dev, name)
        base[name] = h / t if t else 0
        print(f"{name:9s} {h}/{t} = {base[name]*100:.1f}%  per-date {per}")

    grid = []
    for w7 in (1, 2, 3):
        for w30 in (0, 0.5, 1):
            for wlast in (0, 1, 2):
                for wpact in (0, 2):
                    for wco in (0, 1, 2):
                        grid.append((w7, w30, wlast, wpact, wco))
    best_w, best_acc = None, -1
    for w in grid:
        h, t, _ = evaluate(rows, breaks, dev, "score", w)
        acc = h / t if t else 0
        if acc > best_acc:
            best_acc, best_w = acc, w
    print(f"\nbest weights on dev: {best_w} -> {best_acc*100:.1f}%")

    print("\n-- holdout dates", holdout, "(scored once)")
    for name, w in (("recency", None), ("window30", None), ("lex", None), ("score", best_w)):
        h, t, per = evaluate(rows, breaks, holdout, name, w)
        print(f"{name:9s} {h}/{t} = {(h/t*100 if t else 0):.1f}%  per-date {per}")

    json.dump({"generatedAt": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "dev": dev, "holdout": holdout,
               "bestWeights": best_w, "devBest": best_acc}, open("model.json", "w"), indent=1)


if __name__ == "__main__":
    main()
