"""Turns the prototype's map into data for packages/map. Run it after every change of web/campus.js, web/town.js or an obstacle.

    python tools/map/export.py

campus.json, town.json: copies of web/campus.js and web/town.js.
solids.json: every obstacle, taken from the running game, so that the server and the phones have the same walls.
places.json: where players of each residence start, and the people who stand still.
doors.json: the main door of every building, n points outside.
"""
import json,pathlib,re
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];OUT=ROOT/'packages'/'map'/'data';OUT.mkdir(exist_ok=True,parents=True)
def put(n,o):(OUT/n).write_text(json.dumps(o,separators=(',',':'),ensure_ascii=False)+'\n',encoding='utf-8',newline='\n');print(n,(OUT/n).stat().st_size)
# hop: the height of the walls between the schools, low enough to jump over
SOLIDS="""()=>{const r=v=>Math.round(v*1e3)/1e3;return game.solid.map(s=>s.low?[r(s.x),r(s.z),r(s.w),r(s.d)]:s.seg?{p:s.p.map(a=>a.map(r)),seg:s.seg.map(r),...(s.h==1.6&&{hop:s.h})}:{p:s.p.map(a=>a.map(r))})}"""
DOORS="()=>Object.entries(game.D).map(([key,d])=>({key,name:d.n,x:+d.x.toFixed(3),z:+d.z.toFixed(3),nx:+d.nx.toFixed(4),nz:+d.nz.toFixed(4)}))"
PEOPLE="()=>game.people.filter(p=>p.kind=='guard'||p.kind=='friend').map(p=>({kind:p.kind,name:p.name,x:+p.x.toFixed(2),z:+p.z.toFixed(2),post:p.st!='wander'?1:0,face:+(p.face||0).toFixed(3)}))"
with sync_playwright() as p:
    # the files themselves, before the game changes anything in memory
    b=p.chromium.launch(channel='chromium',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist']);spawn={};g=b.new_page()
    for n in('campus','town'):put(n+'.json',g.evaluate('t=>JSON.parse(JSON.stringify(new Function(t+";return '+n.upper()+'")()))',(ROOT/'web'/(n+'.js')).read_text(encoding='utf-8')))
    for girl,school in((0,'ai'),(0,'cyber'),(1,'ai'),(1,'cyber')):
        g=b.new_context().new_page();g.route('**/fonts.*/**',lambda r:r.abort());g.goto((ROOT/'web'/'index.html').as_uri()+'?q=high');g.wait_for_selector('#play:not([disabled])',timeout=90000)
        if not spawn:put('solids.json',g.evaluate(SOLIDS));put('doors.json',g.evaluate(DOORS));people=g.evaluate(PEOPLE)
        g.click('#play');g.click('[data-k=g][data-v=%s]'%'mf'[girl]);g.click(f'[data-v={school}]');n=int(re.search(r'\d',g.inner_text('#lives'))[0]);g.click('#whogo')
        spawn[n]=g.evaluate("()=>[game.me.x,game.me.z,game.me.ry].map(v=>+v.toFixed(3))");g.context.close()
    put('places.json',{'spawn':spawn,'people':people});print(spawn)
