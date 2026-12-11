"""Simulatie van een hele avonddienst (F-4057-achtig) inclusief na middernacht.
Nep-NS gedraagt zich als de echte: /v2/journey zonder datum geeft de rit van de
vervoersdag = kalenderdatum van 'nu' (dus na 00:00 de rit van de volgende nacht).
Modus 'respect': NS begrijpt dateTime; modus 'ignore': NS negeert dateTime.
GPS volgt de dienst. Elke minuut controleren we treinnummer, aftelklok en station.
"""
import json, sys, re, math, os, datetime as dt, time
from zoneinfo import ZoneInfo
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

TZ = ZoneInfo('Europe/Amsterdam')
MODE = sys.argv[1] if len(sys.argv) > 1 else 'ignore'
URL = sys.argv[2] if len(sys.argv) > 2 else 'http://localhost:8767/index.html?test'
D = dt.date(2026, 12, 10)                       # dienstdag

LINE = [('Dordrecht',51.80726,4.66755),('Dordrecht Stadspolders',51.80187,4.71694),('Sliedrecht Baanhoek',51.82873,4.74258),('Sliedrecht',51.82959,4.77826),
        ('Hardinxveld Blauwe Zoom',51.82964,4.81582),('Hardinxveld-Giessendam',51.83045,4.83546),('Boven-Hardinxveld',51.83247,4.87954),('Gorinchem',51.83382,4.96765),
        ('Arkel',51.87219,4.99311),('Leerdam',51.89466,5.09364),('Beesd',51.89947,5.19601),('Geldermalsen',51.88270,5.27140)]
OFF = [0,4,10,13,18,20,23,29,34,42,49,55]          # minuten vanaf Dordrecht
UIC = {n: str(8400100+i) for i,(n,_,_) in enumerate(LINE)}
ms = lambda d: int(d.timestamp()*1000)
def at(day, h, m): return dt.datetime.combine(day, dt.time(0,0), TZ) + dt.timedelta(hours=h, minutes=m)

def trips_for(opday):
    """Alle ritten van één vervoersdag (16:00 – 02:00)."""
    T = []
    for h in range(16, 25):
        for mm, base_odd, base_even in ((11, None, None), (41, None, None)):
            hh = h
            # oneven: Dordrecht -> Geldermalsen
            if mm == 41: nr = 7265 + 4*(h-17)
            else: nr = 7283 + 4*(h-22)
            if 7200 < nr < 7300 and not (h == 24 and mm == 41):
                T.append(dict(nr=str(nr), dir=1, dep=at(opday, hh, mm)))
            # even: Geldermalsen -> Dordrecht
            if mm == 41: nr = 7264 + 4*(h-18)
            else: nr = 7282 + 4*(h-23)
            if 7200 < nr < 7300 and not (h == 24 and mm == 41):
                T.append(dict(nr=str(nr), dir=-1, dep=at(opday, hh, mm)))
    T.append(dict(nr='7290', dir=-1, dep=at(opday, 25, 4)))
    # kort ritje Dordrecht -> Gorinchem
    T.append(dict(nr='7193', dir=1, dep=at(opday, 24, 41), short=True))
    for t in T:
        names = [n for n,_,_ in LINE]; offs = OFF[:]
        if t.get('short'): names, offs = names[:8], offs[:8]
        if t['dep'].hour < 4: offs = [round(o*48/55) for o in offs]   # nachtritten rijden sneller (zoals 0:11-0:59)
        if t['dir'] < 0: names = names[::-1]; offs = [offs[-1]-o for o in offs[::-1]]
        delay = 60 if int(t['nr']) % 3 == 0 else 0
        t['stops'] = []
        for i,(n,o) in enumerate(zip(names, offs)):
            arr = t['dep'] + dt.timedelta(minutes=o)
            dep = arr + dt.timedelta(seconds=30 if 0 < i < len(names)-1 else 0)
            t['stops'].append(dict(name=n, pa=arr if i else None, pd=dep if i < len(names)-1 else None, delay=delay, track='1' if t['dir']>0 else '2'))
        t['opday'] = opday
    return T

ALL = []
for k in (-1, 0, 1): ALL += trips_for(D + dt.timedelta(days=k))

def iso(d): return d.strftime('%Y-%m-%dT%H:%M:%S%z') if d else None
CUT = os.environ.get('SIM_CUT')   # bv. 19:55 → vanaf dan keert 7273 in Gorinchem en begint 7272 daar
def jstop(s, cx=False):
    a = {'cancelled': cx, 'plannedTime': iso(s['pa']), 'actualTime': iso(s['pa'] + dt.timedelta(seconds=s['delay'])) if s['pa'] else None, 'plannedTrack': s['track'], 'actualTrack': s['track']} if s['pa'] else None
    d = {'cancelled': cx, 'plannedTime': iso(s['pd']), 'actualTime': iso(s['pd'] + dt.timedelta(seconds=s['delay'])) if s['pd'] else None, 'plannedTrack': s['track'], 'actualTrack': s['track']} if s['pd'] else None
    i = [n for n,_,_ in LINE].index(s['name'])
    return {'stop': {'name': s['name'], 'uicCode': UIC[s['name']], 'lat': LINE[i][1], 'lng': LINE[i][2]}, 'status': 'STOP',
            'arrivals': [a] if a else [], 'departures': [d] if d else []}

NOW = {'t': None}
LOG = {'journey': 0, 'journey_dt': 0}
def handle(route, request):
    u = urlparse(request.url); q = parse_qs(u.query); p = u.path
    now = dt.datetime.fromtimestamp(NOW['t']/1000, TZ)
    body = None
    if p.endswith('/v2/stations'):
        body = {'payload': [{'namen': {'lang': n}, 'code': n[:4].upper(), 'UICCode': UIC[n]} for n,_,_ in LINE]}
    elif p.endswith('/v2/journey'):
        nr = q.get('train', [''])[0]; LOG['journey'] += 1
        cands = [t for t in ALL if t['nr'] == nr]
        if 'dateTime' in q and MODE == 'respect':
            LOG['journey_dt'] += 1
            s = q['dateTime'][0]
            try: want = dt.datetime.fromisoformat(s.replace('Z', '+00:00')) if 'T' in s else dt.datetime.combine(dt.date.fromisoformat(s), dt.time(12), TZ)
            except Exception: want = now
            t = min(cands, key=lambda t: abs((t['dep'] - want).total_seconds())) if cands else None
        else:
            t = next((t for t in cands if t['opday'] == now.date()), None)   # zoals echte NS: vervoersdag = kalenderdatum
        cut = set()
        if t and CUT and now >= at(D, *map(int, CUT.split(':'))):
            if t['nr'] == '7273': cut = {'Arkel','Leerdam','Beesd','Geldermalsen'}
            if t['nr'] == '7272': cut = {'Geldermalsen','Beesd','Leerdam','Arkel'}
        body = {'payload': {'stops': [jstop(s, s['name'] in cut) for s in t['stops']]}} if t else {'payload': {'stops': []}}
    elif p.endswith('/v2/departures') or p.endswith('/v2/arrivals'):
        kind = 'departures' if 'departures' in p else 'arrivals'; uic = q.get('uicCode', [''])[0]
        name = next(n for n,c in UIC.items() if c == uic); out = []
        for t in ALL:
            for i,s in enumerate(t['stops']):
                if s['name'] != name: continue
                tt = s['pd'] if kind == 'departures' else s['pa']
                if not tt: continue
                act = tt + dt.timedelta(seconds=s['delay'])
                if act < now - dt.timedelta(minutes=1) or tt > now + dt.timedelta(minutes=120): continue
                e = {'plannedDateTime': iso(tt), 'actualDateTime': iso(act), 'product': {'number': t['nr'], 'categoryCode': 'ST'}, 'plannedTrack': s['track'], 'actualTrack': s['track'], 'cancelled': False}
                if kind == 'departures': e['direction'] = t['stops'][-1]['name']
                else: e['origin'] = t['stops'][0]['name']
                out.append(e)
        out.sort(key=lambda e: e['plannedDateTime'])
        body = {'payload': {kind: out[:30]}}
    elif 'disruptions' in p:
        body = []
    if body is None: return route.fulfill(status=404, body='{}')
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps(body))

def pdok(route, request):
    u = urlparse(request.url)
    feats = []
    if 'kilometrering' in u.path:
        km = 46.0; pts = [(la, lo) for _,la,lo in LINE][::-1]   # vanaf Geldermalsen
        for (a1,o1),(a2,o2) in zip(pts, pts[1:]):
            L = 6371000*math.hypot(math.radians(a2-a1), math.radians(o2-o1)*math.cos(math.radians(a1)))
            n = max(1, int(L/100))
            for k in range(n):
                f = k/n; feats.append({'properties': {'geocode_nr': 118, 'km_geocode': round(km + f*L/1000, 3)}, 'geometry': {'coordinates': [o1+(o2-o1)*f, a1+(a2-a1)*f]}})
            km += L/1000
        feats.append({'properties': {'geocode_nr': 118, 'km_geocode': round(km, 3)}, 'geometry': {'coordinates': [pts[-1][1], pts[-1][0]]}})
    route.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'}, body=json.dumps({'features': feats, 'links': []}))

# dienst zoals op het kaartje (sample F-4057)
DIENST = {'id': 'F-4057', 'date': D.isoformat(), 'plaats': 'Dordrecht', 'start': '17:31', 'end': '26:00', 'follow': True, 'items': [
 {'type':'opstap','dep':'17:31','arr':'17:41'},
 {'type':'rit','code':'72','nr':'7265','dep':'17:41','from':'Ddr15','to':'Gdm7','arr':'18:36'},{'type':'rit','code':'72','nr':'7264','dep':'18:41','from':'Gdm7','to':'Ddr15','arr':'19:35'},
 {'type':'rit','code':'72','nr':'7273','dep':'19:41','from':'Ddr15','to':'Gdm7','arr':'20:36'},{'type':'rit','code':'72','nr':'7272','dep':'20:41','from':'Gdm7','to':'Ddr15','arr':'21:35'},
 {'type':'pauze','dep':'21:35','arr':'22:11'},
 {'type':'rit','code':'72','nr':'7283','dep':'22:11','from':'Ddr15','to':'Gdm7','arr':'23:06'},{'type':'rit','code':'72','nr':'7282','dep':'23:11','from':'Gdm7','to':'Ddr15','arr':'0:05'},
 {'type':'rit','code':'72','nr':'7291','dep':'0:11','from':'Ddr15','to':'Gdm7','arr':'0:59'},{'type':'rit','code':'72','nr':'7290','dep':'1:04','from':'Gdm7','to':'Ddr15','arr':'1:53'}]}

def trip(nr, opday=D): return next(t for t in ALL if t['nr'] == nr and t['opday'] == opday)
RITS = [trip(i['nr']) for i in DIENST['items'] if i['type'] == 'rit']
if CUT:   # GPS volgt de aangepaste route: 7273 keert in Gorinchem, 7272 begint daar
    import copy
    for k,r in enumerate(RITS):
        if r['nr'] in ('7273','7272'):
            r=copy.deepcopy(r);gi=[q['name'] for q in r['stops']].index('Gorinchem')
            r['stops']=r['stops'][:gi+1] if r['nr']=='7273' else r['stops'][gi:]
            r['stops'][-1]['pd']=None;r['stops'][0]['pa']=None;RITS[k]=r

def expected(now):
    """Welke rit hoort nu, en waar is de trein (lat,lng)."""
    for k,t in enumerate(RITS):
        st = t['stops']; d0 = st[0]['pd'] + dt.timedelta(seconds=st[0]['delay']); a1 = st[-1]['pa'] + dt.timedelta(seconds=st[-1]['delay'])
        nxt = RITS[k+1] if k+1 < len(RITS) else None
        if now < d0 and (k == 0 or now >= RITS[k-1]['stops'][-1]['pa']):
            n = st[0]['name']; i = [x for x,_,_ in LINE].index(n); return t['nr'], (LINE[i][1], LINE[i][2]), 'wacht'
        if d0 <= now <= a1:
            for s1, s2 in zip(st, st[1:]):
                t1 = s1['pd'] + dt.timedelta(seconds=s1['delay']); t2 = s2['pa'] + dt.timedelta(seconds=s2['delay'])
                i1 = [x for x,_,_ in LINE].index(s1['name']); i2 = [x for x,_,_ in LINE].index(s2['name'])
                if now <= t1: return t['nr'], (LINE[i1][1], LINE[i1][2]), 'station'
                if now <= t2:
                    f = (now-t1)/(t2-t1); return t['nr'], (LINE[i1][1]+(LINE[i2][1]-LINE[i1][1])*f, LINE[i1][2]+(LINE[i2][2]-LINE[i1][2])*f), 'rijdt'
            return t['nr'], (LINE[-1][1], LINE[-1][2]), 'aankomst'
    return None, (LINE[0][1], LINE[0][2]), 'klaar'

def clock_secs(s):
    s = s.strip().lstrip('+-')
    if not re.fullmatch(r'[\d:]+', s): return None
    p = [int(x) for x in s.split(':')]; v = 0
    for x in p: v = v*60 + x
    return v

import os
start = at(D, *((23,40) if 'nacht' in sys.argv else (17,25))); end = at(D, *((18,25) if 'kort' in sys.argv else (26,5)))
if os.environ.get('SIM_FROM'): start = at(D, *map(int, os.environ['SIM_FROM'].split(':')))
if os.environ.get('SIM_TO'): end = at(D, *map(int, os.environ['SIM_TO'].split(':')))
problems = []; samples = []; FIN = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={'width': 393, 'height': 852}, timezone_id='Europe/Amsterdam', geolocation={'latitude': LINE[0][1], 'longitude': LINE[0][2]}, permissions=['geolocation'])
    ctx.route(re.compile(r'gateway\.apiportal\.ns\.nl'), handle)
    ctx.route(re.compile(r'api\.pdok\.nl'), pdok)
    ctx.route(re.compile(r'(fonts\.g|open-meteo|openfreemap|jsdelivr|tile)'), lambda r, q: r.abort())
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    NOW['t'] = ms(start)
    pg.clock.install(time=start)
    pg.add_init_script("""(()=>{const W=[];window.__gps=(la,lo)=>{const p={coords:{latitude:la,longitude:lo,accuracy:8,speed:null,heading:null},timestamp:Date.now()};W.forEach(f=>f(p))};
      Object.defineProperty(navigator,'geolocation',{value:{watchPosition:(ok)=>{W.push(ok);return W.length},clearWatch:()=>{},getCurrentPosition:(ok)=>ok({coords:{latitude:51.8077,longitude:4.6681,accuracy:8},timestamp:Date.now()})}})})()""")
    pg.add_init_script(f"""localStorage.setItem('tl_key','test');localStorage.setItem('tl_srv','');localStorage.setItem('tl_train','7265');
      localStorage.setItem('tl_auto','1');localStorage.setItem('tl_theme','donker');localStorage.setItem('tl_dienst',{json.dumps(json.dumps(DIENST))});""")
    pg.goto(URL); pg.clock.run_for(8000); print('pagina-tijd:', pg.evaluate('new Date().toString()'))
    pg.click('#gpsBtn'); pg.clock.run_for(2000)
    t0 = time.time(); cur = start
    while cur < end:
        for k in range(6):   # GPS elke 10 s
            exp, (la, lo), what = expected(cur + dt.timedelta(seconds=10*k))
            pg.evaluate(f'window.__gps({la},{lo})'); pg.clock.run_for(10000); NOW['t'] = ms(cur + dt.timedelta(seconds=10*(k+1)))
        cur += dt.timedelta(minutes=1); NOW['t'] = ms(cur); exp, (la, lo), what = expected(cur)
        if cur.minute % 2: continue
        tn = pg.inner_text('#tn').split('·')[0].strip(); clk = pg.inner_text('#clock'); nx = pg.inner_text('#next'); lab = pg.inner_text('#clockLab'); mode = pg.inner_text('#mode')
        if pg.is_visible('#fin'): FIN.append(f"{cur:%H:%M} {pg.inner_text('#finSt')} · {pg.inner_text('#finNext')[:60]}".replace('\n',' '))
        cs = clock_secs(clk)
        row = f"{cur:%H:%M} verwacht {exp or '-':>5} ({what:8}) app {tn:>5} {nx[:22]:22} {clk:>9} {lab[:14]:14} {mode[:40]}"
        samples.append(row)
        bad = []
        ok_next = False
        if exp and tn != exp:   # vlak voor aankomst al door naar de volgende rit uit de dienst is prima
            k = [r['nr'] for r in RITS].index(exp)
            arr = RITS[k]['stops'][-1]['pa'] + dt.timedelta(seconds=RITS[k]['stops'][-1]['delay'])
            ok_next = k+1 < len(RITS) and tn == RITS[k+1]['nr'] and (arr - cur).total_seconds() <= 300
        if exp and what in ('rijdt', 'station') and tn != exp and not ok_next: bad.append('verkeerde trein')
        if cs is not None and cs > 90*60: bad.append('absurde tijd')
        if bad:
            if len(problems) < 3: row += '\n      ' + pg.evaluate("()=>{const T=window.__T;if(!T)return 'geen __T';const ds=T.DN?T.dnState(Date.now()):null;return JSON.stringify({train:T.S.train,auto:T.S.auto,turn:T.S.turn,manual:T.S.manualFor,lock:T.S.gpsLock,dn:!!T.DN,follow:T.DN?.follow,active:ds?.active,rit:ds?.rit?.nr,err:T.S.err,info:T.S.info})}")
            problems.append(row + '  <-- ' + ', '.join(bad))
    print(f"modus={MODE} · {len(samples)} metingen · {time.time()-t0:.0f}s · NS journey-calls {LOG['journey']} (met datum {LOG['journey_dt']})")
    print('\n'.join(samples[::6]))
    print(f"\nPROBLEMEN ({len(problems)}):"); print('\n'.join(problems[:40]) or 'geen')
    print('JS-fouten:', errs[:5])
    print('melding:', pg.evaluate("JSON.stringify((window.__T.LE?.list||[]).filter(e=>e.k==='msg').map(e=>e.title+' — '+e.body))"))
    print('assistent:', pg.evaluate('JSON.stringify(window.__T.AS.log||[])'))
    print('gebeurtenissen:', pg.evaluate("JSON.stringify((window.__T.LE?.list||[]).slice(0,6).map(e=>new Date(e.t).toTimeString().slice(0,5)+' '+e.k+' '+(e.nr||e.title)+' '+(e.stn||'')))"))
    pg.screenshot(path=f'/tmp/sim_{MODE}.png')
    b.close()
