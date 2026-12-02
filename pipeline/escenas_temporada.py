# Genera las escenas del tiempo litúrgico de la portada (site/img/temporada/*.svg): python3 pipeline/escenas_temporada.py
import math, random, json
random.seed(7)
F=lambda v:f'{v:.1f}'
DEFS='''<defs>
<radialGradient id="tSky" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#3a1a22"/><stop offset=".55" stop-color="#22100f"/><stop offset="1" stop-color="#140909"/></radialGradient>
<radialGradient id="tWarm" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf6e" stop-opacity=".55"/><stop offset=".45" stop-color="#e59a3a" stop-opacity=".18"/><stop offset="1" stop-color="#e59a3a" stop-opacity="0"/></radialGradient>
<linearGradient id="tFlame" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6d6"/><stop offset=".35" stop-color="#ffd36b"/><stop offset=".8" stop-color="#ff9a2e"/><stop offset="1" stop-color="#ff7a1a" stop-opacity=".2"/></linearGradient>
<radialGradient id="tCore" cx="50%" cy="70%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="tPur" x1="0" x2="1"><stop offset="0" stop-color="#3e1a57"/><stop offset=".35" stop-color="#7a4aa0"/><stop offset=".6" stop-color="#6a3a8e"/><stop offset="1" stop-color="#2e1242"/></linearGradient>
<linearGradient id="tRose" x1="0" x2="1"><stop offset="0" stop-color="#8e4a66"/><stop offset=".35" stop-color="#e5a3bd"/><stop offset=".6" stop-color="#d48aa8"/><stop offset="1" stop-color="#6e3049"/></linearGradient>
<linearGradient id="tLeafA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4f8a5a"/><stop offset="1" stop-color="#1c3a25"/></linearGradient>
<linearGradient id="tLeafB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6aa36d"/><stop offset="1" stop-color="#24482f"/></linearGradient>
<radialGradient id="tBerry" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ff8f80"/><stop offset=".4" stop-color="#c62a2a"/><stop offset="1" stop-color="#5e0d10"/></radialGradient>
<radialGradient id="tGold" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff1c2"/><stop offset=".45" stop-color="#d9a83c"/><stop offset="1" stop-color="#6b4a10"/></radialGradient>
<linearGradient id="tRing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3d58a"/><stop offset=".5" stop-color="#9b7428"/><stop offset="1" stop-color="#f0cf7e"/></linearGradient>
<clipPath id="tClip"><circle cx="120" cy="120" r="112"/></clipPath>
<filter id="tBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
<filter id="tSoft"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>'''
def frame(inner,bg='url(#tSky)'):
    return f'<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">{DEFS}<circle cx="120" cy="120" r="118" fill="url(#tRing)" opacity=".9"/><circle cx="120" cy="120" r="114" fill="#140909"/><g clip-path="url(#tClip)"><rect width="240" height="240" fill="{bg}"/>{inner}</g><circle cx="120" cy="120" r="112" fill="none" stroke="#f3d58a" stroke-opacity=".25"/></svg>'
def leaf(x,y,ang,L,W,grad):
    a=math.radians(ang); ca,sa=math.cos(a),math.sin(a)
    tip=(x+ca*L,y+sa*L); n=(-sa*W,ca*W)
    m1=(x+ca*L*.45+n[0],y+sa*L*.45+n[1]); m2=(x+ca*L*.45-n[0],y+sa*L*.45-n[1])
    return f'<path d="M{F(x)} {F(y)}Q{F(m1[0])} {F(m1[1])} {F(tip[0])} {F(tip[1])}Q{F(m2[0])} {F(m2[1])} {F(x)} {F(y)}z" fill="url(#{grad})"/><path d="M{F(x)} {F(y)}L{F(x+ca*L*.8)} {F(y+sa*L*.8)}" stroke="#a8d4a0" stroke-opacity=".25" stroke-width=".5"/>'
def flame(cx,top,h=20,w=6.5,cls='lx-flame'):
    # glow + flame + core
    return (f'<circle cx="{F(cx)}" cy="{F(top+h*.55)}" r="{F(h*1.9)}" fill="url(#tWarm)" class="lx-glow"/>'
            f'<g class="{cls}"><path d="M{F(cx)} {F(top)}C{F(cx+w*.9)} {F(top+h*.45)} {F(cx+w)} {F(top+h*.8)} {F(cx)} {F(top+h)}C{F(cx-w)} {F(top+h*.8)} {F(cx-w*.9)} {F(top+h*.45)} {F(cx)} {F(top)}z" fill="url(#tFlame)"/>'
            f'<ellipse cx="{F(cx)}" cy="{F(top+h*.78)}" rx="{F(w*.45)}" ry="{F(h*.22)}" fill="url(#tCore)"/></g>')
def candle(cx,base,h,grad,lit,i):
    w=15; top=base-h
    s=f'<g class="vela" data-v="{i}">'
    s+=f'<rect x="{F(cx-w/2)}" y="{F(top)}" width="{w}" height="{F(h)}" rx="2" fill="url(#{grad})"/>'
    s+=f'<ellipse cx="{F(cx)}" cy="{F(top)}" rx="{w/2}" ry="2.6" fill="{"#c9a3dc" if grad=="tPur" else "#f6cfe0"}" opacity=".85"/>'
    s+=f'<path d="M{F(cx-3)} {F(top+1)}q-1 8 1 12q2 2 2-3q0-5-1-9z" fill="{"#8f62b4" if grad=="tPur" else "#efb7cc"}" opacity=".7" class="cera"/>'
    s+=f'<rect x="{F(cx-w/2+2.5)}" y="{F(top+2)}" width="2.2" height="{F(h-4)}" rx="1.1" fill="#fff" opacity=".18"/>'
    s+=f'<path d="M{F(cx)} {F(top)}l.6 -5" stroke="#2a1508" stroke-width="1.3" stroke-linecap="round"/>'
    s+=f'<g class="llama">{flame(cx+.6,top-27)}</g>'
    s+='</g>'
    return s
def wreath():
    cx,cy,rx,ry=120,160,84,27
    back=[];front=[]
    for k in range(620):
        t=random.uniform(0,2*math.pi)
        r=random.gauss(1,.09)
        x=cx+math.cos(t)*rx*r; y=cy+math.sin(t)*ry*r
        ang=math.degrees(t)+90+random.uniform(-70,70)
        L=random.uniform(12,21); W=random.uniform(2.4,3.8)
        g=random.choice(['tLeafA','tLeafA','tLeafB'])
        (front if math.sin(t)>0 else back).append((y,leaf(x,y,ang,L,W,g)))
    for k in range(22):
        t=random.uniform(0,2*math.pi); x=cx+math.cos(t)*rx*.98; y=cy+math.sin(t)*ry*.98-2
        el=f'<circle cx="{F(x)}" cy="{F(y)}" r="{F(random.uniform(2.6,3.6))}" fill="url(#tBerry)"/>'
        (front if math.sin(t)>0 else back).append((y+.1,el))
    for k in range(6):
        t=random.uniform(0,2*math.pi); x=cx+math.cos(t)*rx*1.0; y=cy+math.sin(t)*ry
        el=f'<circle cx="{F(x)}" cy="{F(y-1)}" r="{F(random.uniform(3.2,4.2))}" fill="url(#tGold)"/>'
        (front if math.sin(t)>0 else back).append((y+.2,el))
    back.sort(); front.sort()
    # candles: order back-left, back-right, front-left(rose? no: rose is 3rd), front-right
    pos=[(-0.62,-0.55),(0.62,-0.55),(-0.48,0.7),(0.48,0.7)]
    grads=['tPur','tPur','tRose','tPur']
    cand=[]
    for i,(ux,uy) in enumerate(pos):
        x=cx+ux*rx; y=cy+uy*ry
        cand.append((y,candle(x,y,62 if uy<0 else 58,grads[i],True,i+1)))
    shadow=f'<ellipse cx="{cx}" cy="{cy+18}" rx="{rx+12}" ry="{ry*.55}" fill="#000" opacity=".45" filter="url(#tBlur)"/>'
    light=f'<circle cx="{cx}" cy="98" r="105" fill="url(#tWarm)" opacity=".55" class="lx-room"/>'
    base=f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="#16301f" stroke-width="16"/>'
    body=light+shadow+base+''.join(e for _,e in back)
    back_c=[c for c in cand if c[0]<cy]; front_c=[c for c in cand if c[0]>=cy]
    body+=''.join(e for _,e in sorted(back_c))
    body+=''.join(e for _,e in front)  # front foliage over back candles' bases
    body+=''.join(e for _,e in sorted(front_c))
    return frame(body)

print('ok')

def stars(n,ymax=150,seed=3):
    rnd=random.Random(seed); s=''
    for _ in range(n):
        x=rnd.uniform(10,230); y=rnd.uniform(10,ymax); r=rnd.uniform(.4,1.3)
        s+=f'<circle cx="{F(x)}" cy="{F(y)}" r="{F(r)}" fill="#fff" opacity="{F(rnd.uniform(.3,.9))}" class="tw" style="animation-delay:{F(rnd.uniform(0,4))}s"/>'
    return s
def grad(id,stops,x2='0',y2='1',kind='linear',extra=''):
    st=''.join(f'<stop offset="{o}" stop-color="{c}"{"" if a is None else f" stop-opacity=\"{a}\""}/>' for o,c,a in stops)
    if kind=='linear': return f'<linearGradient id="{id}" x1="0" y1="0" x2="{x2}" y2="{y2}" {extra}>{st}</linearGradient>'
    return f'<radialGradient id="{id}" {extra}>{st}</radialGradient>'

def navidad():
    d=grad('nSky',[(0,'#0b1430',None),(.6,'#1a2550',None),(1,'#3a2a4a',None)])
    d+=grad('nStar',[(0,'#fffbe6',None),(.25,'#ffe39a',.9),(1,'#ffcf6e',0)],kind='radial',extra='cx="50%" cy="50%" r="50%"')
    sx,sy=150,62
    rays=''.join(f'<path d="M{sx} {sy}L{F(sx+math.cos(math.radians(a))*L)} {F(sy+math.sin(math.radians(a))*L)}" stroke="#ffe7a8" stroke-width="{w}" stroke-linecap="round" opacity="{o}"/>' for a,L,w,o in [(90,120,1.6,.55),(270,40,1.4,.7),(0,36,1.4,.7),(180,36,1.4,.7),(45,22,1,.5),(135,22,1,.5),(225,22,1,.5),(315,22,1,.5)])
    star=f'<circle cx="{sx}" cy="{sy}" r="34" fill="url(#nStar)" class="lx-glow"/>{rays}<path d="M{sx} {sy-11}l2.4 8.6 8.6 2.4-8.6 2.4-2.4 8.6-2.4-8.6-8.6-2.4 8.6-2.4z" fill="#fffdf2"/>'
    hills=f'<path d="M0 190Q60 160 120 178T240 168V240H0z" fill="#120c1c"/><path d="M0 205Q70 186 140 200T240 196V240H0z" fill="#0b0712"/>'
    # stable with warm light
    st=f'<g transform="translate(58 150)"><path d="M0 34L30 8 60 34z" fill="#0b0712"/><rect x="6" y="32" width="48" height="26" fill="#0b0712"/><rect x="20" y="38" width="20" height="20" fill="#ffcf6e" opacity=".9"/><circle cx="30" cy="48" r="26" fill="url(#tWarm)"/><path d="M24 58q0-10 6-12q6 2 6 12z" fill="#2a1a10"/><circle cx="30" cy="44" r="3" fill="#2a1a10"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#nSky)"/>'+stars(70,170)+star+hills+st,'url(#nSky)')

def cuaresma():
    d=grad('cSky',[(0,'#1e1030',None),(.55,'#4a2a5e',None),(1,'#c49a6a',None)])
    sun='<circle cx="120" cy="176" r="60" fill="url(#tWarm)" opacity=".8"/>'
    dunes='<path d="M0 182Q60 165 120 180T240 172V240H0z" fill="#5a3a2a"/><path d="M0 200Q80 180 150 198T240 192V240H0z" fill="#3a2418"/><path d="M0 218Q90 204 240 216V240H0z" fill="#24150e"/>'
    cross='<g transform="translate(120 60)"><rect x="-4" y="0" width="8" height="122" rx="1.5" fill="#1a0e0a"/><rect x="-28" y="26" width="56" height="7" rx="1.5" fill="#1a0e0a"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#cSky)"/>'+stars(25,90,5)+sun+dunes+cross)

def ramos():
    d=grad('rSky',[(0,'#1d0e12',None),(1,'#5a1a26',None)])
    def frond(sx,sy,cx,cy,ex,ey,col,seed):
        rnd=random.Random(seed); s=f'<path d="M{sx} {sy}Q{cx} {cy} {ex} {ey}" stroke="{col}" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
        N=26
        for i in range(2,N):
            t=i/N; px=(1-t)**2*sx+2*(1-t)*t*cx+t*t*ex; py=(1-t)**2*sy+2*(1-t)*t*cy+t*t*ey
            tx=2*(1-t)*(cx-sx)+2*t*(ex-cx); ty=2*(1-t)*(cy-sy)+2*t*(ey-cy); ang=math.atan2(ty,tx)
            l=30*math.sin(math.pi*min(1,t*1.1))+6
            for sg in (1,-1):
                b2=ang+sg*1.0
                qx=px+math.cos(b2)*l*.55; qy=py+math.sin(b2)*l*.55+3
                fx=px+math.cos(b2)*l; fy=py+math.sin(b2)*l+l*.35
                s+=f'<path d="M{F(px)} {F(py)}Q{F(qx)} {F(qy)} {F(fx)} {F(fy)}" stroke="{col}" stroke-width="1.5" fill="none" stroke-linecap="round" opacity="{F(.75+rnd.random()*.25)}"/>'
        return s
    g='<circle cx="120" cy="96" r="96" fill="url(#tWarm)" opacity=".75" class="lx-glow"/>'
    g+=frond(112,222,60,120,52,40,'#d7b257',1)+frond(128,222,180,120,188,40,'#ecc96e',2)+frond(120,226,118,120,122,30,'#f6db8c',3)
    g+='<path d="M104 214q16 10 32 0l-2 10q-14 6-28 0z" fill="#8a2a3d"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#rSky)"/>'+g)

def jueves():
    d=grad('jSky',[(0,'#1c0a0e',None),(1,'#3a141c',None)])
    d+=grad('jCup',[(0,'#7a5410',None),(.45,'#f6dc8e',None),(.6,'#e2b54a',None),(1,'#6b4a10',None)],x2='1',y2='0')
    host='<circle cx="120" cy="70" r="40" fill="url(#tWarm)" class="lx-glow"/><circle cx="120" cy="70" r="20" fill="#fbf3dc"/><circle cx="120" cy="70" r="20" fill="none" stroke="#d9c28a" stroke-width="1"/><path d="M120 58v24M108 70h24" stroke="#d9c28a" stroke-width="1.6"/>'
    cup='<path d="M88 96h64q-2 38-32 44q-30-6-32-44z" fill="url(#jCup)"/><rect x="116" y="138" width="8" height="34" fill="url(#jCup)"/><path d="M96 182q24-14 48 0z" fill="url(#jCup)"/><ellipse cx="120" cy="96" rx="32" ry="4" fill="#5a1020"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#jSky)"/>'+host+cup)

def viernes():
    d=grad('vSky',[(0,'#0d0608',None),(.6,'#3a0e14',None),(1,'#8a3a1e',None)])
    hill='<path d="M-10 240L70 170Q120 140 170 170L250 240z" fill="#0c0606"/>'
    def cr(x,y,s): return f'<g transform="translate({x} {y}) scale({s})"><rect x="-3" y="0" width="6" height="90" fill="#0c0606"/><rect x="-22" y="18" width="44" height="6" fill="#0c0606"/></g>'
    glow='<circle cx="120" cy="150" r="80" fill="url(#tWarm)" opacity=".45"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#vSky)"/>'+glow+cr(120,60,1)+cr(78,110,.62)+cr(162,110,.62)+hill)

def pascua():
    d=grad('pSky',[(0,'#2a1830',None),(.45,'#b85a44',None),(.75,'#f0ac58',None),(1,'#ffe6a0',None)])
    d+=grad('pSun',[(0,'#fff8e0',None),(.3,'#ffe39a',.9),(1,'#ffcf6e',0)],kind='radial',extra='cx="50%" cy="50%" r="50%"')
    d+=grad('pRock',[(0,'#4a2e26',None),(1,'#1e120e',None)])
    d+=grad('pIn',[(0,'#fff6d8',None),(1,'#e9b65a',None)],kind='radial',extra='cx="50%" cy="80%" r="80%"')
    sun='<circle cx="150" cy="120" r="74" fill="url(#pSun)" class="lx-glow"/>'+''.join(f'<path d="M150 120L{F(150+math.cos(math.radians(a))*140)} {F(120+math.sin(math.radians(a))*140)}" stroke="#fff3c4" stroke-width="2.4" opacity=".2"/>' for a in range(185,356,14))
    rock='<path d="M-6 240V170Q20 128 74 130Q126 128 150 168Q160 190 162 240z" fill="url(#pRock)"/>'
    door='<path d="M58 240V196Q58 172 80 172Q102 172 102 196V240z" fill="url(#pIn)"/><circle cx="80" cy="206" r="40" fill="url(#tWarm)"/>'
    stone='<circle cx="138" cy="210" r="30" fill="#3a2620"/><circle cx="138" cy="210" r="30" fill="none" stroke="#6a4636" stroke-width="2.5"/><circle cx="138" cy="210" r="18" fill="none" stroke="#2a1a14" stroke-width="1.5" opacity=".6"/>'
    ground='<path d="M0 230Q120 218 240 228V240H0z" fill="#1a100c"/>'
    lily='<g transform="translate(200 200)"><path d="M0 0v34" stroke="#5a7a3a" stroke-width="2"/><g fill="#fffaf0"><path d="M0 0q-10-14-3-28q7 13 3 28z"/><path d="M0 0q10-14 3-28q-7 13-3 28z"/><path d="M0 0q-1-16 0-30q1 14 0 30z"/></g></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#pSky)"/>'+sun+rock+door+stone+ground+lily)

def pentecostes():
    d=grad('eSky',[(0,'#2a0a0e',None),(1,'#7a1a16',None)])
    dove='<g transform="translate(120 92)" fill="#fffaf0"><path d="M0 0q-30-22-62-14q22 4 34 22q-20 0-30 12q26 4 46-6z"/><path d="M0 0q30-22 62-14q-22 4-34 22q20 0 30 12q-26 4-46-6z"/><ellipse cx="0" cy="8" rx="9" ry="18"/><circle cx="0" cy="-8" r="6"/><path d="M-4 24l4 10 4-10z"/></g>'
    rays='<circle cx="120" cy="96" r="70" fill="url(#tWarm)" class="lx-glow"/>'
    fl=''.join(f'<g transform="translate({x} {y}) scale(.8)">{flame(0,0,22,7)}</g>' for x,y in [(50,160),(85,178),(120,186),(155,178),(190,160)])
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#eSky)"/>'+rays+dove+fl)

def ordinario():
    d=grad('oSky',[(0,'#0f1a12',None),(1,'#2a3a1e',None)])
    def ear(x,y,ang):
        a=math.radians(ang); s=f'<path d="M{x} {y}L{F(x+math.cos(a)*120)} {F(y+math.sin(a)*120)}" stroke="#c9a24a" stroke-width="2"/>'
        for i in range(9):
            t=.55+i*.05; px=x+math.cos(a)*120*t; py=y+math.sin(a)*120*t
            for sg in (1,-1):
                b=a+sg*.5
                s+=f'<ellipse cx="{F(px+math.cos(b)*6)}" cy="{F(py+math.sin(b)*6)}" rx="6.5" ry="3" transform="rotate({F(math.degrees(b))} {F(px+math.cos(b)*6)} {F(py+math.sin(b)*6)})" fill="url(#tGold)"/>'
        return s
    g='<circle cx="120" cy="100" r="90" fill="url(#tWarm)" opacity=".5"/>'+ear(96,220,-100)+ear(120,224,-90)+ear(144,220,-80)
    grapes=''.join(f'<circle cx="{F(168+dx)}" cy="{F(150+dy)}" r="7" fill="url(#gr)"/>' for dx,dy in [(0,0),(12,0),(24,0),(6,11),(18,11),(12,22),(-6,11),(6,-11)])
    d+=grad('gr',[(0,'#b08ad0',None),(.5,'#5a2a7a',None),(1,'#24102e',None)],kind='radial',extra='cx="35%" cy="30%" r="70%"')
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#oSky)"/>'+g+grapes)

S={'adviento':wreath(),'navidad':navidad(),'cuaresma':cuaresma(),'ramos':ramos(),'jueves':jueves(),'viernes':viernes(),'pascua':pascua(),'pentecostes':pentecostes(),'ordinario':ordinario()}
for k,v in S.items(): open(f'site/img/temporada/{k}.svg','w').write(v)

