#!/usr/bin/env python3
"""Read the players whose row is still a restored seed (no live reading since a reset).
Egypt first, then the rest by country weekly damage. BUDGET seconds, WORKERS parallel."""
import json, os, time, threading
from concurrent.futures import ThreadPoolExecutor
from api import call
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
USERS=os.path.join(STATE,'users.jsonl'); BUDGET=float(os.environ.get('BUDGET','90'))
WORKERS=int(os.environ.get('WORKERS','10')); _lock=threading.Lock()
ORDER=json.loads(os.environ.get('ORDER','[]'))
cs={c['id']:c for c in json.load(open(os.path.join(STATE,'countries.json')))}
def slim_user(u):
    sk=u.get('skills') or {}; at=sk.get('attack') or {}; he=sk.get('health') or {}
    hu=sk.get('hunger') or {}; b=u.get('buffs') or {}
    rk=(u.get('rankings') or {}).get('weeklyUserDamages') or {}
    return {'id':u['_id'],'name':u.get('username'),'country':u.get('country'),'mu':u.get('mu'),
      'level':(u.get('leveling') or {}).get('level'),'rank':u.get('militaryRank'),
      'weekly':rk.get('value',0),'lifetime':(u.get('stats') or {}).get('damagesCount',0),
      'atk':at.get('total'),'hp':round(he.get('currentBarValue') or 0,1),'hpMax':he.get('total'),
      'hunger':round(hu.get('currentBarValue') or 0,1),'hungerMax':hu.get('total'),
      'buffEnd':b.get('buffEndAt'),'debuffEnd':b.get('debuffEndAt'),
      'lastConn':(u.get('dates') or {}).get('lastConnectionAt'),'active':u.get('isActive'),
      'fetchedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
last={}
for line in open(USERS):
    try: r=json.loads(line)
    except Exception: continue
    last[r['id']]=r
todo=[r for r in last.values() if r.get('seed')]
if ORDER: todo=[r for r in todo if r.get('country') in ORDER]
# Order by rank tier across countries: every country's biggest player first, then every
# country's second, and so on. The country comparison is driven by each country's top
# players, so this makes every country's number real far sooner than finishing one
# country's roster at a time. Egypt's own tier always leads.
from collections import defaultdict
groups=defaultdict(list)
for r in todo: groups[r.get('country')].append(r)
for c in groups: groups[c].sort(key=lambda r:-(r.get('weekly') or 0))
cs_order=sorted(groups, key=lambda c: (0 if (cs.get(c) or {}).get('code')=='eg' else 1, -((cs.get(c) or {}).get('weekly') or 0)))
todo=[]; k=0
while True:
    tier=[groups[c][k] for c in cs_order if k<len(groups[c])]
    if not tier: break
    tier.sort(key=lambda r:-(r.get('weekly') or 0))
    todo+=tier; k+=1
print('seeded todo',len(todo),flush=True)
t0=time.time(); deadline=t0+BUDGET; n=[0]; errs=[0]
fh=open(USERS,'a')
def work(r):
    if time.time()>deadline: return
    for a in range(3):
        try:
            u=call('user.getUserById',{'userId':r['id']})['result']['data']; rec=slim_user(u)
            with _lock: fh.write(json.dumps(rec,ensure_ascii=False)+'\n'); n[0]+=1
            return
        except Exception as e:
            s=str(e)
            if '429' in s or 'timed' in s: time.sleep(1.5+a*2); continue
            with _lock: errs[0]+=1; return
with ThreadPoolExecutor(max_workers=WORKERS) as ex: list(ex.map(work,todo))
fh.close(); dt=time.time()-t0
print(f'fetched {n[0]} in {dt:.0f}s ({n[0]/max(dt,1):.1f}/s) errors {errs[0]} left {len(todo)-n[0]}',flush=True)
