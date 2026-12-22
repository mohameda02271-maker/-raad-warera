#!/usr/bin/env python3
"""Resumable WarEra collector. Phase 1: ids per country (parallel). Phase 2: users (sharded)."""
import json, os, time, threading, sys
from concurrent.futures import ThreadPoolExecutor
from api import call

HERE = os.path.dirname(os.path.abspath(__file__)); STATE = os.path.join(HERE, 'state')
IDSD = os.path.join(STATE, 'ids'); COUNTRIES = os.path.join(STATE, 'countries.json')
SHARD = int(os.environ.get('SHARD', '0')); SHARDS = int(os.environ.get('SHARDS', '1'))
USERS = os.path.join(STATE, f'users.{SHARD}.jsonl')
WORKERS = int(os.environ.get('WORKERS', '16')); BUDGET = float(os.environ.get('BUDGET', '105'))
os.makedirs(IDSD, exist_ok=True); _lock = threading.Lock()

def countries():
    return json.load(open(COUNTRIES))

def one_country(c):
    path = os.path.join(IDSD, c['id'] + '.json')
    if os.path.exists(path): return 'cached'
    out, cur = [], None
    while True:
        p = {'countryId': c['id'], 'limit': 100}
        if cur: p['cursor'] = cur
        d = None
        for a in range(4):
            try: d = call('user.getUsersByCountry', p)['result']['data']; break
            except Exception: time.sleep(1 + a)
        if d is None: return 'fail'
        out += [it['_id'] for it in d.get('items', [])]
        cur = d.get('nextCursor')
        if not cur or not d.get('items'): break
    json.dump(out, open(path, 'w'))
    return len(out)

def slim_user(u):
    sk = u.get('skills') or {}; at = sk.get('attack') or {}
    he = sk.get('health') or {}; hu = sk.get('hunger') or {}; b = u.get('buffs') or {}
    rk = (u.get('rankings') or {}).get('weeklyUserDamages') or {}
    return {'id': u['_id'], 'name': u.get('username'), 'country': u.get('country'),
        'mu': u.get('mu'), 'level': (u.get('leveling') or {}).get('level'),
        'rank': u.get('militaryRank'), 'weekly': rk.get('value', 0),
        'lifetime': (u.get('stats') or {}).get('damagesCount', 0), 'atk': at.get('total'),
        'hp': round(he.get('currentBarValue') or 0, 1), 'hpMax': he.get('total'),
        'hunger': round(hu.get('currentBarValue') or 0, 1), 'hungerMax': hu.get('total'),
        'buffEnd': b.get('buffEndAt'), 'debuffEnd': b.get('debuffEndAt'),
        'lastConn': (u.get('dates') or {}).get('lastConnectionAt'), 'active': u.get('isActive'),
        'fetchedAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}

if __name__ == '__main__':
    t0 = time.time(); deadline = t0 + BUDGET
    cs = countries()
    todo_c = [c for c in cs if not os.path.exists(os.path.join(IDSD, c['id'] + '.json'))]
    if todo_c:
        print(f'id crawl: {len(todo_c)} countries', flush=True)
        with ThreadPoolExecutor(max_workers=8) as ex:
            for r in ex.map(one_country, todo_c): pass
        left = [c for c in cs if not os.path.exists(os.path.join(IDSD, c['id'] + '.json'))]
        print(f'id crawl left {len(left)}', flush=True)
    ids = []
    for c in cs:
        p = os.path.join(IDSD, c['id'] + '.json')
        if os.path.exists(p): ids += json.load(open(p))
    mine = [i for i in ids if (hash(i) % SHARDS) == SHARD]
    done = set()
    if os.path.exists(USERS):
        with open(USERS) as f:
            for line in f:
                try: done.add(json.loads(line)['id'])
                except Exception: pass
    todo = [i for i in mine if i not in done]
    print(f'shard {SHARD}/{SHARDS}: ids {len(mine)} done {len(done)} todo {len(todo)}', flush=True)
    if not todo:
        print('SHARD DONE', flush=True); sys.exit(0)
    fh = open(USERS, 'a'); n = [0]; errs = [0]
    def work(uid):
        if time.time() > deadline: return
        for a in range(3):
            try:
                u = call('user.getUserById', {'userId': uid})['result']['data']
                rec = slim_user(u)
                with _lock: fh.write(json.dumps(rec, ensure_ascii=False) + '\n'); n[0] += 1
                return
            except Exception as e:
                s = str(e)
                if '429' in s or 'Too Many' in s or 'timed out' in s or 'timed' in s:
                    time.sleep(1.5 + a * 2); continue
                with _lock: errs[0] += 1; return
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(work, todo))
    fh.close()
    dt = time.time() - t0
    print(f'fetched {n[0]} in {dt:.0f}s ({n[0]/max(dt,1):.1f}/s) errors {errs[0]} left {len(todo)-n[0]}', flush=True)
    print('SHARD DONE' if n[0] >= len(todo) else 'SHARD PARTIAL', flush=True)
