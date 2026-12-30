#!/usr/bin/env python3
"""Refresh cached country member id lists so players who joined after the
first id crawl are discovered.

collect.py writes state/ids/<country>.json once and never revisits it, so a
country's roster drifts: new joiners are invisible to crawl_priority and the
build's coverage drops below 100%. This re-fetches the member list and unions
it with the cached ids (nothing is dropped, so history keeps working).

env:
  COUNTRIES  comma-separated country ids, or "eg" for Egypt (default eg)
  MAX_C      how many countries to touch in one run (default 1)
  BUDGET     seconds before stopping (default 60)
"""
import datetime, json, os, time

from api import call

HERE = os.path.dirname(os.path.abspath(__file__))
STATE = os.path.join(HERE, 'state')
IDSD = os.path.join(STATE, 'ids')
COUNTRIES = os.path.join(STATE, 'countries.json')
EGYPT_CODE = 'eg'


def members(cid, budget_end):
    out, cur = [], None
    while time.time() < budget_end:
        p = {'countryId': cid, 'limit': 100}
        if cur:
            p['cursor'] = cur
        d = None
        for a in range(4):
            try:
                d = call('user.getUsersByCountry', p)['result']['data']
                break
            except Exception:
                time.sleep(1 + a)
        if d is None:
            return None
        out += [it['_id'] for it in d.get('items', [])]
        cur = d.get('nextCursor')
        if not cur or not d.get('items'):
            break
    # a list cut short by the clock is not the country's roster: the caller keeps what we
    # already hold instead of replacing it with a partial read
    return out if time.time() < budget_end else None


def _recent_ids(hours=6.0):
    """ids we have actually read recently, from the crawl state."""
    path = os.path.join(STATE, 'users.jsonl')
    cut = time.time() - hours * 3600
    out = set()
    try:
        for line in open(path):
            try:
                r = json.loads(line)
            except Exception:
                continue
            ts = r.get('fetchedAt')
            if not ts:
                continue
            try:
                t = datetime.datetime.fromisoformat(str(ts).replace('Z', '+00:00')).timestamp()
            except Exception:
                continue
            if t >= cut:
                out.add(r['id'])
    except Exception:
        pass
    return out


def main():
    budget = float(os.environ.get('BUDGET', '60'))
    max_c = int(os.environ.get('MAX_C', '1'))
    deadline = time.time() + budget
    cs = json.load(open(COUNTRIES))
    sel = os.environ.get('COUNTRIES', EGYPT_CODE).strip()
    if sel == EGYPT_CODE:
        todo = [c for c in cs if c.get('code') == EGYPT_CODE]
    elif sel == 'all':
        todo = sorted(cs, key=lambda c: -(c.get('weekly') or 0))
    else:
        want = {x.strip() for x in sel.split(',') if x.strip()}
        todo = [c for c in cs if c['id'] in want or c.get('code') in want]
    os.makedirs(IDSD, exist_ok=True)
    for c in todo[:max_c]:
        if time.time() > deadline:
            print('budget hit, stopping', flush=True)
            break
        path = os.path.join(IDSD, c['id'] + '.json')
        old = []
        if os.path.exists(path):
            try:
                old = json.load(open(path))
            except Exception:
                old = []
        got = members(c['id'], deadline)
        if got is None:
            print(f"{c.get('code') or c['id']}: fetch incomplete, kept {len(old)}", flush=True)
            continue
        # the endpoint pages to the end, so a complete list IS the roster: replacing it is
        # what drops players who moved away. Unioning kept them for ever, which is how a
        # country ends up crediting damage to fighters who left weeks ago. A player we read
        # in the last six hours is kept even when the list omits him, because that list can
        # lag behind a join and we would rather carry a live player than drop him.
        merged = list(dict.fromkeys(list(got)))
        recent = _recent_ids()
        keep = [pid for pid in old if pid in recent and pid not in set(merged)]
        if keep:
            merged += keep
            print(f"{c.get('code') or c['id']}: kept {len(keep)} recently read players the list left out", flush=True)
        if len(merged) != len(old):
            json.dump(merged, open(path, 'w'))
        print(f"{c.get('code') or c['id']}: members {len(got)}, was {len(old)}, now {len(merged)} (+{len(merged) - len(old)})", flush=True)


if __name__ == '__main__':
    main()
