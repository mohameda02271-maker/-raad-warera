#!/usr/bin/env python3
"""MIQSAD pilot: do public events predict a GENUINELY NEW opponent?

As-of design. For an evaluation time T:
  inputs  : battles in [T-30d, T)  +  events in [T-7d, T)
  target  : battles in (T, T+7]
Nothing recorded after T enters a forecast. No alliance snapshot is used.

Target A (any new opponent): did the country fight, in (T, T+7], a country it had not
fought in [T-30d, T)?  Baseline: always answer "no new opponent".
Target B (named counterparty): for countries that broke a defensive pact in [T-7d, T),
does the pact-break counterparty become a new opponent?  Baseline: a blind pick among
the country's non-opponents (random non-opponent null).

Holdout: the earliest evaluation date is reserved and its numbers are NOT printed here
until the test is fixed. Only the development dates are reported.

Usage: python3 build/pilot_new_opponent.py [--asof 30] [--horizon 7] [--min-battles 5]
"""
import json, sys, time, urllib.request, urllib.parse, datetime
from collections import defaultdict, Counter

API = "https://api2.warera.io/trpc/"
UA = {"User-Agent": "Mozilla/5.0 (miqsad-pilot)"}
NOW = datetime.datetime.now(datetime.timezone.utc)
CACHE = "/tmp/miqsad-battles.json"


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


def arg(flag, default):
    return float(sys.argv[sys.argv.index(flag) + 1]) if flag in sys.argv else default


def fetch_battles(days):
    import os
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
        time.sleep(0.45)
    json.dump({"until": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "battles": out}, open(CACHE, "w"))
    return out


def fetch_events(days):
    cut = NOW - datetime.timedelta(days=days)
    types = ["defensivePactBroken", "allianceMemberJoined", "allianceMemberLeft", "allianceMemberExcluded", "countryMoneyTransfer"]
    out, cur, pages = [], None, 0
    while pages < 20:
        inp = {"limit": 100, "eventTypes": types}
        if cur:
            inp["cursor"] = cur
        d = api("event.getEventsPaginated", inp)
        items = d.get("items") or []
        if not items:
            break
        pages += 1
        stop = False
        for e in items:
            if parse(e["createdAt"]) < cut:
                stop = True
                break
            out.append(e)
        cur = d.get("nextCursor")
        if stop or not cur:
            break
        time.sleep(0.45)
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

    battles = fetch_battles(56)
    events = fetch_events(40)
    print(f"battles {len(battles)} ({battles[-1]['createdAt'][:10]} -> {battles[0]['createdAt'][:10]}), events {len(events)}")

    rows = [(parse(b["createdAt"]), *sides(b)) for b in battles]
    breaks = []
    for e in events:
        d = e.get("data") or {}
        if d.get("type") == "defensivePactBroken":
            cs = d.get("countries") or []
            if len(cs) == 2:
                breaks.append((parse(e["createdAt"]), cs[0], cs[1]))

    dev_dates = [7, 14]
    holdout_date = 21
    out = {"generatedAt": NOW.strftime("%Y-%m-%dT%H:%M:%SZ"), "asofDays": asof_days, "horizonDays": horizon,
           "dev": [], "holdout": {"T": (NOW - datetime.timedelta(days=holdout_date)).strftime("%Y-%m-%dT%H:%M:%SZ"),
                                  "status": "reserved, not evaluated"}}

    for t_days in dev_dates:
        T = NOW - datetime.timedelta(days=t_days)
        past = [r for r in rows if T - datetime.timedelta(days=asof_days) <= r[0] < T]
        future = [r for r in rows if T < r[0] <= T + datetime.timedelta(days=horizon)]
        opp, seen = defaultdict(set), defaultdict(int)
        for _, a, d in past:
            for x in a:
                opp[x].update(d)
                seen[x] += 1
            for y in d:
                opp[y].update(a)
                seen[y] += 1
        fut = defaultdict(set)
        for _, a, d in future:
            for x in a:
                fut[x].update(d)
            for y in d:
                fut[y].update(a)

        eligible = [c for c in seen if seen[c] >= min_battles]
        new_opp = {c: fut[c] - opp[c] for c in eligible}
        with_new = [c for c in eligible if new_opp[c]]
        no_future = [c for c in eligible if not fut[c]]
        # Target A baseline: always say "no new opponent"
        acc_always_no = (len(eligible) - len(with_new)) / len(eligible) * 100 if eligible else None

        # Target B: pact breaks in [T-7d, T)
        sample = []
        for when, a, b in breaks:
            if not (T - datetime.timedelta(days=7) <= when < T):
                continue
            for c, other in ((a, b), (b, a)):
                if c not in seen or seen[c] < min_battles:
                    continue
                sample.append((c, other, when, other not in opp[c]))
        new_sample = [s for s in sample if s[3]]
        hits = sum(1 for c, other, _, _ in new_sample if other in fut[c])
        fought_other = sum(1 for c, other, _, _ in sample if other in fut[c])
        # random non-opponent null, same sample: new-opponent pairs / available non-opponent pairs
        num = sum(len(new_opp[c]) for c in eligible)
        den = sum(180 - len(opp[c]) for c in eligible)
        null = num / den * 100 if den else None

        p = {
            "T": T.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "eligible": len(eligible),
            "abstained": 181 - len(eligible),
            "withFutureActivity": len(eligible) - len(no_future),
            "noFutureActivity": len(no_future),
            "targetA": {"withAnyNewOpponent": len(with_new), "baseRate": round(len(with_new) / len(eligible) * 100, 1) if eligible else None,
                        "alwaysNoAccuracy": round(acc_always_no, 1) if acc_always_no is not None else None},
            "targetB": {"pactBreakSamples": len(sample), "ofWhichNewCounterparty": len(new_sample),
                        "namedNewOpponentHits": hits,
                        "namedNewOpponentRate": round(hits / len(new_sample) * 100, 1) if new_sample else None,
                        "anyFightWithCounterparty": fought_other,
                        "anyFightWithCounterpartyRate": round(fought_other / len(sample) * 100, 1) if sample else None,
                        "randomNonOpponentNull": round(null, 2) if null is not None else None},
        }
        out["dev"].append(p)
        print(json.dumps(p, ensure_ascii=False))
    json.dump(out, open("pilot.json", "w"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
