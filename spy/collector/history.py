#!/usr/bin/env python3
"""Append today's per-player state to a durable daily history file.
history/<YYYY-MM-DD>.json.gz = {date, players:{id:[weekly, pillStartHour, debuffStartHour, countryIdx]}, countries:{cid:weekly}}
Atomic (tmp + rename), merged with what is already there: a failed run can only lose the newest values, never the day.
"""
import json, os, gzip, tempfile
from datetime import datetime, timezone, timedelta
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
HIST=os.path.join(os.path.dirname(HERE),'history'); os.makedirs(HIST,exist_ok=True)
BUFF_H=8.0; DEBUFF_H=15.5; CAIRO=timezone(timedelta(hours=2))
def parse(t): return datetime.fromisoformat(t.replace('Z','+00:00')) if t else None
def hour_of(dt):
    if dt is None: return None
    d=dt.astimezone(CAIRO); return round(d.hour+d.minute/60,2)
def main():
    now=datetime.now(timezone.utc); day=now.strftime('%Y-%m-%d')
    path=os.path.join(HIST, day+'.json.gz')
    old={'date':day,'players':{},'countries':{}}
    if os.path.exists(path):
        try:
            with gzip.open(path,'rt') as f: old=json.load(f)
        except Exception: pass
    cs=json.load(open(os.path.join(STATE,'countries.json')))
    idx={c['id']:i for i,c in enumerate(cs)}
    for c in cs: old['countries'][c['id']]=c['weekly']
    n=0
    for line in open(os.path.join(STATE,'users.jsonl')):
        try: u=json.loads(line)
        except Exception: continue
        be=parse(u.get('buffEnd')); de=parse(u.get('debuffEnd'))
        ps=round(hour_of(be-timedelta(hours=BUFF_H)),2) if be else None
        ds=round(hour_of(de-timedelta(hours=DEBUFF_H)),2) if de else None
        prev=old['players'].get(u['id'])
        fa=u.get('fetchedAt')
        if fa:
            try: fe=int(datetime.strptime(fa,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp())
            except Exception: fe=int(now.timestamp())
        elif prev and len(prev)>4 and prev[4]:
            fe=prev[4]   # a row restored from the log has no fetch time of its own; keep the real one we had
        else:
            fe=int(now.timestamp())
        rec=[u.get('weekly') or 0, ps, ds, idx.get(u.get('country'),-1), fe]
        if prev:
            if prev[1] is not None and ps is None: rec[1]=prev[1]
            if prev[2] is not None and ds is None: rec[2]=prev[2]
        old['players'][u['id']]=rec; n+=1
    fd,tmp=tempfile.mkstemp(dir=HIST); os.close(fd)
    with gzip.open(tmp,'wt') as f: json.dump(old,f,separators=(',',':'))
    os.replace(tmp,path)
    print(f'history {day}: {n} players seen, {len(old["players"])} rows, {os.path.getsize(path)//1024} KB')
if __name__=='__main__': main()
