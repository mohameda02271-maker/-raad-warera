#!/usr/bin/env python3
"""Durable per-player observation log: spy/observations.jsonl.gz

state/ is disposable (gitignored, and a rebuilt environment wipes it). This log keeps
every real reading of a player's weekly damage with the time we took it, so the
measured basis survives a wipe. One JSON object per line: {"i","t","w","c"[, "g"]}.
"g":1 marks a time recovered from the daily history file's commit grid (a change in the
weekly value shows a real read happened in the few minutes before that commit).

  python3 observations.py            # append readings from state/users.jsonl, prune, save
  python3 observations.py --restore  # rebuild state/users.jsonl from the log (newest row per player)
"""
import json, os, gzip, sys, tempfile
from datetime import datetime, timezone
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
SPY=os.path.dirname(HERE)
LOG=os.path.join(SPY,'observations.jsonl.gz')
KEEP_H=float(os.environ.get('OBS_KEEP_H','96'))

def epoch(iso):
    if not iso: return None
    try: return int(datetime.strptime(iso,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp())
    except Exception:
        try: return int(datetime.fromisoformat(iso.replace('Z','+00:00')).timestamp())
        except Exception: return None

def iso(t): return datetime.fromtimestamp(int(t),timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')

def load():
    out={}
    if os.path.exists(LOG):
        with gzip.open(LOG,'rt') as f:
            for line in f:
                try: r=json.loads(line)
                except Exception: continue
                out.setdefault(r['i'],{})[int(r['t'])]=r
    return out

def save(obs):
    cut=int(datetime.now(timezone.utc).timestamp()-KEEP_H*3600)
    fd,tmp=tempfile.mkstemp(dir=SPY); os.close(fd)
    n=0
    with gzip.open(tmp,'wt') as f:
        for pid in sorted(obs):
            for t in sorted(obs[pid]):
                r=obs[pid][t]
                if t<cut: continue
                rec={'i':pid,'t':t,'w':r.get('w'),'c':r.get('c')}
                if r.get('g'): rec['g']=1
                f.write(json.dumps(rec,separators=(',',':'))+'\n'); n+=1
    os.replace(tmp,LOG)
    return n

def append_state(obs):
    """Add every state reading that carries its own fetchedAt. A reading without one is
    never stamped with 'now': that would invent an observation."""
    p=os.path.join(STATE,'users.jsonl'); added=0
    if not os.path.exists(p): return 0
    for line in open(p):
        try: r=json.loads(line)
        except Exception: continue
        t=epoch(r.get('fetchedAt'))
        if t is None: continue
        rec=obs.setdefault(r['id'],{}).get(t)
        new={'i':r['id'],'t':t,'w':r.get('weekly') or 0,'c':r.get('country')}
        if rec is None: added+=1
        elif rec.get('g'): new['g']=1
        obs[r['id']][t]=new
    return added

def restore(obs):
    p=os.path.join(STATE,'users.jsonl')
    os.makedirs(STATE,exist_ok=True)
    fd,tmp=tempfile.mkstemp(dir=STATE); os.close(fd); n=0
    with open(tmp,'w') as f:
        for pid in sorted(obs):
            t=max(obs[pid]); r=obs[pid][t]
            f.write(json.dumps({'id':pid,'name':None,'country':r.get('c'),'weekly':r.get('w') or 0,
                'fetchedAt':iso(t),'seed':1},ensure_ascii=False)+'\n'); n+=1
    os.replace(tmp,p)
    return n

if __name__=='__main__':
    obs=load()
    if '--restore' in sys.argv:
        print('restored state rows:',restore(obs)); sys.exit(0)
    added=append_state(obs)
    rows=save(obs)
    print(f'observations: +{added} new readings, {rows} rows, {len(obs)} players, {os.path.getsize(LOG)//1024} KB')
