#!/usr/bin/env python3
"""Turn state/ into data/snapshot.json for the page."""
import json, os
from datetime import datetime, timezone, timedelta
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
OUT=os.path.join(HERE,'data'); os.makedirs(OUT,exist_ok=True)
now=datetime.now(timezone.utc)
week_start=(now - timedelta(days=now.weekday())).replace(hour=0,minute=0,second=0,microsecond=0)
elapsed_h=max((now-week_start).total_seconds()/3600.0, 0.25)
BUFF_H=8.0; DEBUFF_H=15.5; BUFF_MULT=1.6; DEBUFF_MULT=0.4
def parse(t):
    if not t: return None
    return datetime.fromisoformat(t.replace('Z','+00:00'))
countries=json.load(open(os.path.join(STATE,'countries.json')))
users_by_id={}
for line in open(os.path.join(STATE,'users.jsonl')):
    try:
        r=json.loads(line); users_by_id[r['id']]=r
    except Exception: pass
users=list(users_by_id.values())
import glob, gzip
HIST=os.path.join(HERE,'history')
days=[]
for hp in sorted(glob.glob(os.path.join(HIST,'*.json.gz'))):
    try:
        with gzip.open(hp,'rt') as f: days.append(json.load(f))
    except Exception: pass
measured={}   # player -> damage per hour, from two of our own observations >=30 min apart
_seq={}
for line in open(os.path.join(STATE,'users.jsonl')):
    try: r=json.loads(line)
    except Exception: continue
    fa=r.get('fetchedAt')
    if not fa: continue
    try: t=datetime.strptime(fa,'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc).timestamp()
    except Exception: continue
    _seq.setdefault(r['id'],[]).append((t, r.get('weekly') or 0))
for pid,rows in _seq.items():
    rows.sort()
    if len(rows)<2: continue
    # longest window we have, not the last two looks: a rate measured across a quiet
    # hour (everyone asleep) is not that player's real output.
    (t0,w0),(t1,w1)=rows[0],rows[-1]
    hrs=(t1-t0)/3600.0
    if hrs>=6.0:
        dmg=(w1-w0) if w1>=w0 else w1
        measured[pid]=dmg/hrs
pill_curve={}
for d in days:
    for pid,rec in d['players'].items():
        ps,cidx=rec[1],rec[3]
        if ps is None or cidx is None or cidx<0: continue
        w=measured.get(pid, rec[0] or 0) or 1
        c=countries[cidx]['id']
        cur=pill_curve.setdefault(c,[0.0]*24)
        cur[int(ps)%24]+=w
by_country={}
for u in users: by_country.setdefault(u['country'],[]).append(u)
CAIRO=timezone(timedelta(hours=2))
def user_state(u):
    be=parse(u.get('buffEnd')); de=parse(u.get('debuffEnd'))
    buffed = bool(be and be>now); debuffed = bool(de and de>now and not buffed)
    return buffed, debuffed, be, de
def expected6(u):
    w=u.get('weekly') or 0
    if w<=0: return 0.0
    md=measured.get(u.get('id'))
    r=md if md else w/elapsed_h
    buffed,debuffed,be,de=user_state(u)
    hb=min(6.0,max(0.0,(be-now).total_seconds()/3600)) if buffed else 0.0
    hd=min(6.0-hb,max(0.0,(de-now).total_seconds()/3600)) if debuffed else 0.0
    hn=6.0-hb-hd
    return r*(hb*BUFF_MULT+hd*DEBUFF_MULT+hn)
rows=[]
for c in countries:
    us=by_country.get(c['id'],[])
    api_weekly=c['weekly'] or 0
    crawled_w=sum(u.get('weekly') or 0 for u in us)
    weekly_country=crawled_w or api_weekly
    measured_w=sum((u.get('weekly') or 0) for u in us if u.get('id') in measured)
    buffed=[u for u in us if user_state(u)[0]]
    debuffed=[u for u in us if user_state(u)[1]]
    neutral=len(us)-len(buffed)-len(debuffed)
    raw6=sum(expected6(u) for u in us)
    cov=(len(us)/c['pop']) if c.get('pop') else 0
    est6=raw6 if us else (api_weekly/elapsed_h)*6.0
    base6=(crawled_w/elapsed_h)*6.0
    adj=(est6/base6) if base6 else 1.0
    # pill clock: hour of pill start (Cairo), weighted by weekly damage
    hist={}
    for u in buffed:
        be=parse(u['buffEnd']); st=be-timedelta(hours=BUFF_H)
        h=st.astimezone(CAIRO).hour
        hist[h]=hist.get(h,0)+(u.get('weekly') or 0)
    curve=pill_curve.get(c['id'])
    peak=None; peakShare=None
    if curve and sum(curve)>0:
        peak=max(range(24), key=lambda h: curve[h]); peakShare=round(curve[peak]/sum(curve)*100,1)
    else:
        peak=max(hist.items(), key=lambda kv: kv[1])[0] if hist else None
    avg_player = (crawled_w/len(us)) if us else (weekly_country/c['pop'] if c['pop'] else 0)
    rows.append({'id':c['id'],'name':c['name'],'code':c['code'],'pop':c['pop'],
        'weekly':weekly_country,'apiWeekly':api_weekly,'weeklyRank':c['weeklyRank'],'alliance':c['alliance'],
        'wars':len(c['wars']),'crawled':len(us),'coverage':round(min(cov,1.0)*100,1),
        'avgPlayer':round(avg_player),'buffed':len(buffed),'debuffed':len(debuffed),'neutral':neutral,
        'buffShare':round(sum(u.get('weekly') or 0 for u in buffed)/crawled_w*100,1) if crawled_w else None,
        'est6':round(est6),'adj':round(adj,2),'peakHour':peak,'peakShare':peakShare,
        'curve':[round(v/(max(curve) or 1),3) for v in curve] if curve else None,
        'basis':('measured' if (crawled_w and measured_w>=0.2*crawled_w) else 'rate'),
        'top':sorted([{'id':u['id'],'name':u['name'],'weekly':u.get('weekly') or 0,'atk':u.get('atk'),
                       'state':('buff' if user_state(u)[0] else 'debuff' if user_state(u)[1] else 'idle'),
                       'end':(u.get('buffEnd') if user_state(u)[0] else u.get('debuffEnd') if user_state(u)[1] else None),
                       'hp':u.get('hp'),'hpMax':u.get('hpMax'),'lvl':u.get('level')} for u in us],
                      key=lambda x:-x['weekly'])[:25]})
rows.sort(key=lambda r:-r['est6'])
snap={'generated':now.isoformat(),'weekStart':week_start.isoformat(),'elapsedHours':round(elapsed_h,2),'players':len(users),'historyDays':len(days),'measuredPlayers':len(measured),'countriesCrawled':sum(1 for r in rows if r['crawled']),
      'params':{'buffHours':BUFF_H,'debuffHours':DEBUFF_H,'buffMult':BUFF_MULT,'debuffMult':DEBUFF_MULT},
      'countries':rows}
json.dump(snap,open(os.path.join(OUT,'snapshot.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('players',len(users),'countries crawled',snap['countriesCrawled'])
for r in rows[:5]: print(r['name'], 'pop',r['pop'],'weekly',round(r['weekly']/1e6,1),'M cov',r['coverage'],'%','buff',r['buffed'],'deb',r['debuffed'],'est6',round(r['est6']/1e6,1),'M adj',r['adj'],'peak',r['peakHour'])
eg=[r for r in rows if r['code']=='eg'][0]
print('EGYPT', json.dumps({k:eg[k] for k in ('pop','weekly','crawled','coverage','avgPlayer','buffed','debuffed','neutral','buffShare','est6','adj','peakHour')},ensure_ascii=False))
print('top egypt', [(t['name'],t['weekly'],t['state']) for t in eg['top'][:6]])
