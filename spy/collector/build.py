#!/usr/bin/env python3
"""Turn state/ into data/snapshot.json for the page."""
import json, os, glob, gzip
from datetime import datetime, timezone, timedelta
HERE=os.path.dirname(os.path.abspath(__file__)); STATE=os.path.join(HERE,'state')
SPY=os.path.dirname(HERE)
OUT=os.path.join(SPY,'data'); os.makedirs(OUT,exist_ok=True)
PREV_EST6={}
LASTGOOD=os.path.join(STATE,'est6_lastgood.json')
try:
    PREV_EST6=json.load(open(LASTGOOD))
except Exception: pass
now=datetime.now(timezone.utc)
cal_start=(now - timedelta(days=now.weekday())).replace(hour=0,minute=0,second=0,microsecond=0)
# The game's weekly counters do not roll at the same minute as our calendar week, so a bare
# "hours since Monday 00:00" denominator inflates every rate, and the 6h projection with it,
# for the first hours of each Monday. Anchor the window to the last world total we actually
# saw drop; until a drop is observed, stay on the previous week's window.
RESETF=os.path.join(STATE,'weekreset.json')
_prev={}
try:
    _prev=json.load(open(RESETF))
except Exception: pass
def _world_total():
    try:
        return sum((c.get('weekly') or 0) for c in json.load(open(os.path.join(STATE,'countries.json'))))
    except Exception: return 0
_wt=_world_total()
_reset_at=None
if _prev.get('resetAt'):
    try: _reset_at=datetime.fromisoformat(_prev['resetAt'])
    except Exception: _reset_at=None
_prev_total=_prev.get('total') or 0
_prev_elapsed=_prev.get('elapsed')
if _reset_at and _reset_at < cal_start - timedelta(days=8): _reset_at=None
if _prev_total and _wt and _wt < 0.5*_prev_total:
    _reset_at=now
    print('week reset detected: world total', _prev_total, '->', _wt)
week_start=_reset_at if _reset_at else cal_start - timedelta(days=7)
elapsed_h=max((now-week_start).total_seconds()/3600.0, 0.25)
try:
    json.dump({'resetAt':(_reset_at.isoformat() if _reset_at else None),'total':_wt,
               'elapsed':round(elapsed_h,3),'prevElapsed':_prev_elapsed,'checked':now.isoformat()},open(RESETF,'w'))
except Exception: pass
# just after a roll our records are a mix: players we re-crawled hold a counter that
# restarted minutes ago, players we have not reached still hold last week's number. A row
# that has not dropped is still on the old counter, so it keeps the old window; a row that
# has dropped is measured from the roll.
_cal_prev_h=max((now-(cal_start-timedelta(days=7))).total_seconds()/3600.0,0.25)
ROLL_FRESH = elapsed_h < 24.0
# the window for a row whose counter never restarted in our history: the calendar week
# before this one. Never the marker's own elapsed, which after a roll is the new counter.
PREV_ELAPSED = _cal_prev_h
BUFF_H=8.0; DEBUFF_H=15.5; BUFF_MULT=1.6; DEBUFF_MULT=0.4
# no single player's measured rate may run further than this past their own week rate:
# a burst inside one window would otherwise be extrapolated for six more hours
RATE_CAP=3.0
def parse(t):
    if not t: return None
    return datetime.fromisoformat(t.replace('Z','+00:00'))
def epoch(t):
    d=parse(t)
    return int(d.timestamp()) if d else None
countries=json.load(open(os.path.join(STATE,'countries.json')))
users_by_id={}
for line in open(os.path.join(STATE,'users.jsonl')):
    try:
        r=json.loads(line); users_by_id[r['id']]=r
    except Exception: pass
users=list(users_by_id.values())
# history day files: pill start hours per country + the day count
HIST=os.path.join(SPY,'history')
if not glob.glob(os.path.join(HIST,'*.json.gz')) and glob.glob(os.path.join(HERE,'history','*.json.gz')):
    HIST=os.path.join(HERE,'history')
days=[]
for hp in sorted(glob.glob(os.path.join(HIST,'*.json.gz'))):
    try:
        with gzip.open(hp,'rt') as f: days.append(json.load(f))
    except Exception: pass
# ---- measured basis: every real reading we hold, from the live state log and the
# durable observation log (spy/observations.jsonl.gz). Readings without their own
# timestamp are never used: a record rewritten with 'now' would invent a zero rate.
_seq={}
def add_point(pid,t,w):
    if t is None: return
    _seq.setdefault(pid,{})[int(t)]=w or 0
for line in open(os.path.join(STATE,'users.jsonl')):
    try: r=json.loads(line)
    except Exception: continue
    add_point(r['id'],epoch(r.get('fetchedAt')),r.get('weekly'))
OBS=os.path.join(SPY,'observations.jsonl.gz')
if os.path.exists(OBS):
    with gzip.open(OBS,'rt') as f:
        for line in f:
            try: r=json.loads(line)
            except Exception: continue
            add_point(r['i'],r.get('t'),r.get('w'))
measured={}   # player -> damage per hour, from two of our own observations far enough apart
# A six-hour window in the middle of a war wave measures the wave, not the player.
# Half a day is the bar: long enough that no single burst can fill it, short enough that
# most players still have one, and fixed rather than growing with the week (a growing
# bar only shrank coverage - it moved Egypt's number by nothing at all).
MIN_WINDOW=12.0
POST_ROLL_WINDOW=2.0
SEG_START={}
DROP_AT=0
for pid,points in _seq.items():
    ts=sorted(points)
    if len(ts)<2: continue
    # a weekly roll splits one series into two: readings before it and readings after it
    # sit on different counters, so only a single unbroken stretch may be measured
    segs=[[ts[0]]]
    for k in range(1,len(ts)):
        # a real restart never climbs back over the level it fell from; a single bad read
        # does, so only a drop the series does not recover from starts a new counter
        if points[ts[k]]<points[ts[k-1]] and max(points[t] for t in ts[k:])<points[ts[k-1]]:
            segs.append([ts[k]])
        else:
            segs[-1].append(ts[k])
    # newest stretch with enough points to measure; the stretch since a roll is short by
    # definition, and two clean hours there beat a week of mixed counters
    pick=None
    for i in range(len(segs)-1,-1,-1):
        if len(segs[i])>=2:
            pick=(i,segs[i]); break
    if not pick: continue
    idx,seg=pick
    SEG_START[pid]=(seg[0], idx)
    if idx>0: DROP_AT=max(DROP_AT, seg[0])
    # longest window we have, not the last two looks: a rate measured across a quiet
    # hour (everyone asleep) is not that player's real output
    t0,t1=seg[0],seg[-1]
    hrs=(t1-t0)/3600.0
    need=MIN_WINDOW if idx==0 else POST_ROLL_WINDOW
    if hrs>=need:
        dmg=points[t1]-points[t0]
        if dmg>=0: measured[pid]=dmg/hrs
# a weekly roll leaves every country's counter at a different age for a while: the ones we
# crawl often are hours into the new counter, the big ones still hold last week's total.
# Twelve hours is not enough for that to settle, so the carried projection stands for a
# full day, by which time every row we hold has been read at least once on the new counter.
if DROP_AT:
    print('newest counter restart', datetime.fromtimestamp(DROP_AT,timezone.utc).isoformat())
pill_curve={}
for d in days:
    for pid,rec in d['players'].items():
        ps,cidx=rec[1],rec[3]
        if ps is None or cidx is None or cidx<0: continue
        w=measured.get(pid, rec[0] or 0) or 1
        c=countries[cidx]['id']
        cur=pill_curve.setdefault(c,[0.0]*24)
        cur[int(ps)%24]+=w
# who belongs to which country: the roster files are the truth we just refreshed, so a row
# left behind by a player who moved away is not counted for his old country any more
_idsc={}
_idslen={}
_idsdir=os.path.join(STATE,'ids')
if os.path.isdir(_idsdir):
    for fn in os.listdir(_idsdir):
        if not fn.endswith('.json'): continue
        cid=fn[:-5]
        try: lst=json.load(open(os.path.join(_idsdir,fn)))
        except Exception: continue
        for pid in lst: _idsc[pid]=cid
        _idslen[cid]=len(lst)
_have={fn[:-5] for fn in os.listdir(_idsdir) if fn.endswith('.json')} if os.path.isdir(_idsdir) else set()
by_country={}; _orphans=0
for u in users:
    cid=_idsc.get(u['id'])
    if cid is None:
        # not on any roster we hold: he moved away, or joined a country we have not listed.
        # If we do hold a list for the country his row names, he is not in it any more.
        if u.get('country') in _have:
            _orphans+=1; continue
        cid=u.get('country')
    by_country.setdefault(cid,[]).append(u)
print('players off every roster: %d (not counted for any country)' % _orphans)
# fallback rate for a player we have not measured across a full window: the median of
# the measured rates in their own country, so a weekly counter that has just rolled (or a
# record still holding last week's number) cannot invent a rate from a tiny elapsed window.
def _median(xs):
    xs=sorted(xs); n=len(xs)
    if not n: return None
    return xs[n//2] if n%2 else (xs[n//2-1]+xs[n//2])/2.0
cty_med={}
for cid,uls in by_country.items():
    vals=[measured[u['id']] for u in uls if measured.get(u['id'])]
    # a country with only a handful of measured players is not a sample: one whale would
    # set the rate for everyone else in it, so small countries fall back to the world median
    if len(vals)>=20:
        m=_median(vals)
        if m: cty_med[cid]=m
_all_med=_median(list(measured.values()))
CAIRO=timezone(timedelta(hours=2))
def user_state(u):
    """'buff' / 'debuff' / 'idle' from a fresh read; 'unknown' for a row restored from
    history, which has no buff field - never guess it is idle."""
    if u.get('seed'): return 'unknown'
    be=parse(u.get('buffEnd')); de=parse(u.get('debuffEnd'))
    if be and be>now: return 'buff'
    if de and de>now: return 'debuff'
    return 'idle'
def buff_end(u):
    s=user_state(u)
    if s=='buff': return u.get('buffEnd')
    if s=='debuff': return u.get('debuffEnd')
    return None
rates_capped=0
win_forced=0   # rows whose counter restarted after we last saw them
win_young=[]   # those we first read within 6h of that restart: their window had to be forced up
PEAK={}
LAST={}
for pid,pts in _seq.items():
    if pts:
        PEAK[pid]=max(pts.values()); LAST[pid]=max(pts)
_roll_epoch=_reset_at.timestamp() if _reset_at else None
def expected6(u):
    global rates_capped, win_forced, win_young
    w=u.get('weekly') or 0
    if w<=0: return 0.0
    # the window has to match the age of the counter behind this row: a series we have
    # seen restart is counted from that restart, a series that never restarted in our
    # history keeps the long window (it may be older than anything we hold)
    eff=elapsed_h
    ss=SEG_START.get(u.get('id'))
    if ss is None or ss[1]==0:
        eff=max(eff,PREV_ELAPSED)
    else:
        # the counter restarted between our last look at the old one and our first look at
        # the new one. That first look can come days later for a row we had not re-crawled,
        # so the window is at least the week so far; the age of our own first reading would
        # divide a whole week of damage by a few minutes and inflate the row 20x.
        _seg_h=(now.timestamp()-ss[0])/3600.0
        if _seg_h < elapsed_h-1.0:
            win_forced+=1
            if _seg_h < 6.0: win_young.append((u.get('name'),round(_seg_h,2)))
        eff=max(_seg_h,elapsed_h,0.25)
    wr=w/eff
    md=measured.get(u.get('id'))
    r=md if md else wr
    if eff>=MIN_WINDOW and r>RATE_CAP*wr:
        r=RATE_CAP*wr; rates_capped+=1
    s=user_state(u)
    hb=hd=0.0
    if s=='buff':
        be=parse(u.get('buffEnd')); hb=min(6.0,max(0.0,(be-now).total_seconds()/3600)) if be else 0.0
    elif s=='debuff':
        de=parse(u.get('debuffEnd')); hd=min(6.0,max(0.0,(de-now).total_seconds()/3600)) if de else 0.0
    hn=6.0-hb-hd
    return r*(hb*BUFF_MULT+hd*DEBUFF_MULT+hn)
# ---- country intel, read from the sources EYE OF RA already uses: the live country
# fields (alliance, wars, defensive pacts, countryWealth treasury) and its newest daily
# report (Arabic names + the laws it logged). Nothing here is computed by the game.
INTEL=os.path.join(STATE,'intel.json')
intel_asof=None; alname={}
if os.path.exists(INTEL):
    try:
        d=json.load(open(INTEL))
        intel_asof=d.get('fetchedAt')
        for a in d.get('alliances') or []: alname[a['id']]=a.get('name')
    except Exception: pass
report={}; report_date=None; report_asof=None
try:
    EYEDIR=os.path.join(os.path.dirname(SPY),'eye','reports')
    reps=sorted(glob.glob(os.path.join(EYEDIR,'20*.json')))
    if reps:
        rd=json.load(open(reps[-1]))
        report_date=rd.get('date'); report_asof=rd.get('generated_at')
        for a in rd.get('alliances') or []:
            for x in a.get('countries') or []: report[x['id']]=x
        for x in rd.get('unaligned') or []: report[x['id']]=x
except Exception: pass
names={c['id']:c.get('name') for c in countries}
_eg=[c for c in countries if c.get('code')=='eg']
_eg=_eg[0] if _eg else None
stance={}
if _eg:
    eg_members={x['id'] for x in countries if x.get('alliance') and x.get('alliance')==_eg.get('alliance')}
    eg_pacts=set(_eg.get('pacts') or [])
    at_war=set(_eg.get('wars') or [])
    for x in countries:
        if x['id'] in eg_members: at_war |= set(x.get('wars') or [])
    for c in countries:
        if c['id']==_eg['id'] or c['id'] in eg_members or c['id'] in eg_pacts:
            stance[c['id']]='ally'
        else:
            bloc={x['id'] for x in countries if c.get('alliance') and x.get('alliance')==c['alliance']} or {c['id']}
            stance[c['id']]='hostile' if (bloc & at_war) else 'neutral'
def intel_of(c):
    r=report.get(c['id']) or {}
    return {'al':alname.get(c.get('alliance')) or None,'st':stance.get(c['id'],'neutral'),
            'tr':c.get('wealth'),'w':[names.get(i) or i for i in (c.get('wars') or [])][:5],
            'wp':len(c.get('pacts') or []),'ar':r.get('name_ar'),'law':(r.get('laws') or [])[:2],
            'dw':1 if (c['id'] in at_war and stance.get(c['id'])!='ally') else 0}
rows=[]
for c in countries:
    us=by_country.get(c['id'],[])
    api_weekly=c['weekly'] or 0
    crawled_w=sum(u.get('weekly') or 0 for u in us)
    # the country total is the game's own number: it counts damage done for the country,
    # which includes fighters we do not track. Our crawled sum is a sliver of it for most
    # countries, so it is published as coverage, never in the total's place.
    weekly_country=api_weekly or crawled_w
    cov_damage=round(100.0*crawled_w/api_weekly,1) if api_weekly else None
    measured_w=sum((u.get('weekly') or 0) for u in us if u.get('id') in measured)
    states={}
    for u in us: states[user_state(u)]=states.get(user_state(u),0)+1
    buffed=[u for u in us if user_state(u)=='buff']
    debuffed=[u for u in us if user_state(u)=='debuff']
    neutral=states.get('idle',0)
    unknown=states.get('unknown',0)
    raw6=sum(expected6(u) for u in us)
    if os.environ.get('DEBUG_EST6') and c.get('code')=='eg':
        dbg=sorted(((expected6(u),u) for u in us),key=lambda x:-x[0])[:10]
        for _v,_u in dbg:
            _w=_u.get('weekly') or 0; _ss=SEG_START.get(_u.get('id'))
            _eff=elapsed_h
            if _ss is None or _ss[1]==0: _eff=max(_eff,PREV_ELAPSED)
            else: _eff=max((now.timestamp()-_ss[0])/3600.0,0.25)
            print('DBG',_u.get('name'),'est6 %.0f'%_v,'weekly %.0f'%_w,'wr %.0f'%(_w/_eff if _eff else 0),'meas %.0f'%(measured.get(_u.get('id')) or 0),'eff %.2f'%_eff,'seg',_ss,'state',user_state(_u))
    # coverage of our own roster, not of the country's population: the game's member list
    # can be shorter than the pop figure, so pop would cap us below 100% for reasons that
    # have nothing to do with the crawl
    _roster=_idslen.get(c['id'], len(us)) or len(us)
    cov=(len(us)/_roster) if _roster else 0
    est6=raw6 if us else (api_weekly/elapsed_h)*6.0
    # a counter that restarted minutes ago cannot support a six-hour projection: the number
    # would be built from a sliver of a week (or from last week's rows), so we keep the last
    # projection we could actually measure and say so, instead of publishing a swing
    est6_raw=None
    if ROLL_FRESH and PREV_EST6.get(c['id']):
        est6_raw=est6; est6=PREV_EST6[c['id']]
    base6=(crawled_w/elapsed_h)*6.0
    adj=(est6/base6) if base6 else 1.0
    # a country's counter counts damage done FOR it, and its players can fight for someone
    # else. Where the players we hold project more than four times what the country itself
    # has been doing all week, we are not measuring that country's war: publish no number
    # and mark the row thin instead of putting a figure on it.
    thin=None
    if api_weekly and us:
        _cap6=(api_weekly/elapsed_h)*6.0
        if _cap6 and est6>4.0*_cap6:
            thin=est6; est6=None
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
        'weekly':weekly_country,'apiWeekly':api_weekly,'crawledWeekly':crawled_w,'covDamage':cov_damage,'weeklyRank':c['weeklyRank'],'alliance':c['alliance'],
        'wars':len(c['wars']),'crawled':len(us),'roster':_roster,'coverage':round(min(cov,1.0)*100,1),
        'avgPlayer':round(avg_player),'buffed':len(buffed),'debuffed':len(debuffed),'neutral':neutral,'unknown':unknown,
        'buffShare':round(sum(u.get('weekly') or 0 for u in buffed)/crawled_w*100,1) if crawled_w else None,
        'est6':(round(est6) if est6 is not None else None),'adj':round(adj,2),'peakHour':peak,'peakShare':peakShare,
        **({'est6raw':round(thin)} if thin is not None else {}),
        **({'est6raw':round(est6_raw)} if est6_raw is not None else {}),
        'curve':[round(v/(max(curve) or 1),3) for v in curve] if curve else None,
        'i':intel_of(c),
        'basis':('measured' if (crawled_w and measured_w>=0.2*crawled_w) else 'rate'),
        'top':sorted([{'id':u['id'],'name':u['name'],'weekly':u.get('weekly') or 0,'atk':u.get('atk'),
                       'state':user_state(u),'end':buff_end(u),
                       'hp':u.get('hp'),'hpMax':u.get('hpMax'),'lvl':u.get('level')} for u in us],
                      key=lambda x:-x['weekly'])[:25]})
rows.sort(key=lambda r:(r['est6'] is None,-(r['est6'] or 0)))
if not ROLL_FRESH:
    try: json.dump({r['id']:r['est6'] for r in rows if r.get('est6')}, open(LASTGOOD,'w'))
    except Exception: pass
# ---- guards: these run every cycle and print loudly, so a bad window shows up as a line
# in the run instead of a number someone has to notice
_bad=[]; _thin=[]
for _r in rows:
    # the baseline has to be the bigger of the two numbers we hold for the country: the sum
    # of the players we crawled, and the country's own weekly total from the API. A stale
    # roster can leave us holding a sliver of a country (Bolivia: 14% of its damage) and the
    # crawled sum then makes a sane projection look inflated.
    _wk=max(_r['weekly'] or 0,_r.get('apiWeekly') or 0)
    _base=(_wk/elapsed_h)*6.0 if _wk else 0
    if _base and _r['est6'] is not None and _r['est6']/_base>6.0:
        _bad.append((_r['name'],round(_r['est6']/1e6,1),'M','%.1fx the country week rate'%(_r['est6']/_base)))
    if _r.get('apiWeekly') and _r['apiWeekly']>0 and (_r['weekly'] or 0) < 0.6*_r['apiWeekly']:
        _thin.append((_r['name'],round(100.0*(_r['weekly'] or 0)/_r['apiWeekly']),'%'))
print('GUARD window: %d rows restarted after our last look, %d of them first read within 6h of the restart'
      % (win_forced,len(win_young)))
if win_young:
    print('GUARD window detail (name, hours since restart):',win_young[:8])
print('GUARD coverage: %d countries where the players we hold cover under 60%% of the country weekly' % len(_thin), _thin[:6])
if _bad:
    print('GUARD FAIL: %d rows project implausibly against their own week rate:' % len(_bad),_bad[:8])
else:
    print('GUARD ok: no implausible projection across %d rows' % len(rows))
snap={'generated':now.isoformat(),'weekStart':week_start.isoformat(),'elapsedHours':round(elapsed_h,2),'players':len(users),
      'historyDays':len(days),'measuredPlayers':len(measured),'measuredMinHours':round(MIN_WINDOW,1),'rateCap':RATE_CAP,'ratesCapped':rates_capped,'est6Provisional':ROLL_FRESH,'seededPlayers':sum(1 for u in users if u.get('seed')),
      'guards':{'windowForced':win_forced,'windowYoung':len(win_young),'implausible':[b[0] for b in _bad]},
      'countriesCrawled':sum(1 for r in rows if r['crawled']),
      'params':{'buffHours':BUFF_H,'debuffHours':DEBUFF_H,'buffMult':BUFF_MULT,'debuffMult':DEBUFF_MULT},
      'intelAsOf':intel_asof,'reportDate':report_date,'reportAsOf':report_asof,
      'countries':rows}
json.dump(snap,open(os.path.join(OUT,'snapshot.json'),'w'),ensure_ascii=False,separators=(',',':'))
print('players',len(users),'seeded',snap['seededPlayers'],'measured',len(measured),'historyDays',len(days))
for r in rows[:5]: print(r['name'], 'pop',r['pop'],'weekly',round(r['weekly']/1e6,1),'M cov',r['coverage'],'%','buff',r['buffed'],'deb',r['debuffed'],'unk',r['unknown'],'est6',round(r['est6']/1e6,1),'M adj',r['adj'],'peak',r['peakHour'],r['basis'])
eg=[r for r in rows if r['code']=='eg'][0]
print('EGYPT', json.dumps({k:eg[k] for k in ('pop','weekly','apiWeekly','crawled','coverage','avgPlayer','buffed','debuffed','neutral','unknown','buffShare','est6','adj','peakHour','basis')},ensure_ascii=False))
print('top egypt', [(t['name'],t['weekly'],t['state']) for t in eg['top'][:6]])
print('bases', {b:sum(1 for r in rows if r['basis']==b) for b in ('measured','rate')})
