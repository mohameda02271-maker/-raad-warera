#!/usr/bin/env python3
"""Crawl users for priority countries first. BUDGET seconds."""
import json, os, time, threading, glob, sys
from concurrent.futures import ThreadPoolExecutor
from api import call
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
USERS=os.path.join(STATE,'users.jsonl'); BUDGET=float(os.environ.get('BUDGET','100'))
WORKERS=int(os.environ.get('WORKERS','12')); _lock=threading.Lock()
def _load_countries():
    path=os.path.join(STATE,'countries.json')
    try:
        raw=call('country.getAllCountries')['result']['data']
        slim=[]
        for c in raw:
            r=c.get('rankings') or {}
            slim.append({'id':c['_id'],'name':c['name'],'code':c.get('code'),
              'pop':c.get('currentPopulation',0),
              'weekly':(r.get('weeklyCountryDamages') or {}).get('value',0),
              'weeklyRank':(r.get('weeklyCountryDamages') or {}).get('rank'),
              'damages':(r.get('countryDamages') or {}).get('value',0),
              'wealth':(r.get('countryWealth') or {}).get('value',0),
              'alliance':c.get('allianceId'),'wars':c.get('warsWith') or [],
              'pacts':c.get('defensivePacts') or [],'unrest':c.get('unrest'),'gov':c.get('govType')})
        json.dump(slim, open(path,'w'), ensure_ascii=False)
        # alliance names for the country intel (the same fields EYE OF RA reads)
        try:
            aids=sorted({c['alliance'] for c in slim if c['alliance']})
            al=call('alliance.getByIds',{'ids':aids})['result']['data'] or []
            json.dump({'fetchedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),
                       'alliances':[{'id':a.get('_id'),'name':a.get('name'),'scheme':a.get('scheme')} for a in al]},
                      open(os.path.join(STATE,'intel.json'),'w'), ensure_ascii=False)
        except Exception as e:
            print('alliance fetch failed, using cached:', str(e)[:100], flush=True)
        return slim
    except Exception as e:
        print('country refresh failed, using cached:', str(e)[:120], flush=True)
        return json.load(open(path))
cs={c['id']:c for c in _load_countries()}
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
# priority: Egypt first, then top weekly damage countries
order=json.loads(os.environ.get('ORDER','[]')) or [c['id'] for c in sorted(cs.values(), key=lambda c:-c['weekly'])]
eg=[c for c in cs.values() if c['code']=='eg'][0]['id']
order=[eg]+[x for x in order if x!=eg]
REFRESH=os.environ.get('REFRESH','0')=='1'
last={}
if os.path.exists(USERS):
    for line in open(USERS):
        try:
            r=json.loads(line); last[r['id']]=r
        except Exception: pass
allids=[]
for cid in order:
    p=os.path.join(STATE,'ids',cid+'.json')
    if os.path.exists(p): allids += [(i,cid) for i in json.load(open(p))]
if REFRESH:
    HOT=float(os.environ.get('HOT_WEEKLY','1000000'))
    def tier(i):
        w=last.get(i,{}).get('weekly') or 0
        return 0 if w>=HOT else 1
    todo=[i for i,_ in allids]
    todo.sort(key=lambda i: (tier(i), last.get(i,{}).get('fetchedAt') or ''))
else:
    todo=[i for i,_ in allids if i not in last]
print('todo',len(todo),'in',len(order),'countries', flush=True)
t0=time.time(); deadline=t0+BUDGET; n=[0]; errs=[0]
fh=open(USERS,'a')
def work(uid):
    if time.time()>deadline: return
    for a in range(3):
        try:
            u=call('user.getUserById',{'userId':uid})['result']['data']; rec=slim_user(u)
            with _lock: fh.write(json.dumps(rec,ensure_ascii=False)+'\n'); n[0]+=1
            return
        except Exception as e:
            s=str(e)
            if '429' in s or 'timed out' in s or 'timed' in s: time.sleep(1.5+a*2); continue
            with _lock: errs[0]+=1; return
with ThreadPoolExecutor(max_workers=WORKERS) as ex: list(ex.map(work,todo))
fh.close()
dt=time.time()-t0
print(f'fetched {n[0]} in {dt:.0f}s ({n[0]/max(dt,1):.1f}/s) errors {errs[0]} left {len(todo)-n[0]}', flush=True)
