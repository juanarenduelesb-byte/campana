# Genera las escenas de Aprender (site/img/aprender/*.svg). Uso: python3 pipeline/escenas_aprender/historias_2.py
import os; AQUI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(AQUI,'..','..','site','img','aprender')
import math,random
exec(open(os.path.join(AQUI,'base.py')).read())
def stars(n,ymax=150,seed=3):
    rnd=random.Random(seed); s=''
    for _ in range(n):
        x=rnd.uniform(10,230); y=rnd.uniform(10,ymax); r=rnd.uniform(.4,1.4)
        s+=f'<circle cx="{F(x)}" cy="{F(y)}" r="{F(r)}" fill="#fff" opacity="{F(rnd.uniform(.3,.9))}" class="tw" style="animation-delay:{F(rnd.uniform(0,4))}s"/>'
    return s
def grad(id,stops,x2='0',y2='1',kind='linear',extra=''):
    st=''.join(f'<stop offset="{o}" stop-color="{c}"{"" if a is None else f" stop-opacity=\"{a}\""}/>' for o,c,a in stops)
    if kind=='linear': return f'<linearGradient id="{id}" x1="0" y1="0" x2="{x2}" y2="{y2}" {extra}>{st}</linearGradient>'
    return f'<radialGradient id="{id}" {extra}>{st}</radialGradient>'
def fig(x,y,s=1,c='#2a120e',arms=''):
    # silueta: cabeza + túnica; y = pies
    return f'<g transform="translate({x} {y}) scale({s})" fill="{c}"><circle cx="0" cy="-58" r="8"/><path d="M-9-49h18l9 49h-36z"/>{arms}</g>'
def sea(y,c1,c2,amp=6,cls=''):
    return f'<path d="M0 {y}q15-{amp} 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V240H0z" fill="{c1}" {cls}/><path d="M0 {y+14}q20-{amp} 40 0t40 0t40 0t40 0t40 0t40 0V240H0z" fill="{c2}"/>'

def abraham():
    d=grad('abS',[(0,'#070b22',None),(.7,'#1a2150',None),(1,'#3a2a4a',None)])
    g=stars(160,175,21)+'<circle cx="120" cy="90" r="90" fill="#8fa8ff" opacity=".06"/>'
    g+='<path d="M0 196q70-14 130-4t110 0V240H0z" fill="#1a1020"/>'
    g+='<g transform="translate(160 196)"><path d="M-30 0L0-36 30 0z" fill="#3a2430"/><path d="M-6 0L0-10 6 0z" fill="#ffcf6e" opacity=".9"/><circle cx="0" cy="-6" r="16" fill="url(#tWarm)"/></g>'
    g+=fig(80,200,1,'#0c0710','<path d="M6-44l22-22" stroke="#0c0710" stroke-width="5" stroke-linecap="round"/><path d="M-6-44l-18-20" stroke="#0c0710" stroke-width="5" stroke-linecap="round"/>')
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#abS)"/>'+g)

def jose():
    d=grad('joS',[(0,'#f3cf8a',None),(1,'#c9773e',None)])
    cols=['#c62a2a','#f08a3a','#f5d04a','#5fb36b','#3a8ad0','#7a5ac0']
    stripes=''.join(f'<rect x="{-16+i*6}" y="-48" width="6" height="52" fill="{c}"/>' for i,c in enumerate(cols))
    g='<circle cx="120" cy="96" r="60" fill="#fff3c0" opacity=".55"/>'
    g+='<path d="M0 186q60-18 120-6t120 2V240H0z" fill="#a8743a"/><path d="M0 204q90-14 240 0V240H0z" fill="#7a4e24"/>'
    g+='<g transform="translate(120 186)"><clipPath id="joC"><path d="M-16-48h32l12 52h-56z"/></clipPath><circle cx="0" cy="-60" r="10" fill="#6b3a26"/><g clip-path="url(#joC)">'+stripes+'</g><path d="M-16-44l-14 22M16-44l14 22" stroke="#6b3a26" stroke-width="6" stroke-linecap="round"/></g>'
    for x,s in [(40,.7),(64,.75),(176,.75),(200,.7)]: g+=fig(x,192,s,'#5a3420')
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#joS)"/>'+g)

def jonas():
    d=grad('jnS',[(0,'#0a1830',None),(1,'#1e4a6a',None)])
    d+=grad('jnW',[(0,'#3a7aa0',None),(1,'#0a2238',None)])
    d+=grad('jnB',[(0,'#5a8ab0',None),(1,'#1a3a58',None)])
    g=stars(40,110,8)+'<path d="M180 40a14 14 0 1 0 8 24a11 11 0 1 1-8-24z" fill="#f4f1e6"/>'
    g+=sea(150,'url(#jnW)','#0a2238',5)
    g+='<g transform="translate(112 168)"><path d="M-80 10q20-46 96-40q50 6 56 34q-10 26-70 28q-60 2-82-22z" fill="url(#jnB)"/><path d="M72 4l26-22-6 26 8 22z" fill="url(#jnB)"/><circle cx="-46" cy="-6" r="3" fill="#0a1830"/><path d="M-80 10q30 10 60 4" stroke="#0a1830" stroke-width="2" fill="none"/><path d="M-30-30q-2-16 4-26M-26-30q4-14 14-18" stroke="#bfe4ff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/></g>'
    g+=fig(60,152,.5,'#f2c46a')
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#jnS)"/>'+g)

def anunciacion():
    d=grad('anS',[(0,'#2a1a3a',None),(1,'#5a3a5a',None)])
    d+=grad('anL',[(0,'#fff8e0',.9),(1,'#ffe39a',0)],kind='radial',extra='cx="20%" cy="10%" r="90%"')
    g='<rect width="240" height="240" fill="url(#anL)" class="lx-glow"/>'
    g+=''.join(f'<path d="M20 0L{F(40+i*30)} 240" stroke="#fff3c4" stroke-width="10" opacity=".07"/>' for i in range(6))
    g+='<path d="M0 206H240V240H0z" fill="#2a1828"/><path d="M150 206V90q0-30 30-30t30 30v116z" fill="#3a2440" opacity=".7"/>'
    # ángel
    g+='<g transform="translate(76 206)" fill="#fffaf0"><path d="M-6-60q-40-30-40 10q20-6 34 10z" opacity=".85"/><path d="M6-60q40-40 46 6q-22-8-38 12z" opacity=".75"/><circle cx="0" cy="-74" r="9"/><path d="M-11-64h22l12 64h-46z"/><circle cx="0" cy="-74" r="15" fill="none" stroke="#ffd36b" stroke-width="2"/></g>'
    # María arrodillada
    g+='<g transform="translate(166 206)"><circle cx="0" cy="-48" r="8" fill="#e9d9c0"/><path d="M-12-52q12-14 24 0l6 52h-38z" fill="#3a6ab0"/><path d="M-9-40h18l4 40h-26z" fill="#f2ead8"/></g>'
    g+='<g transform="translate(120 206)"><path d="M0 0v-40" stroke="#5a7a3a" stroke-width="2"/><g fill="#fffaf0"><path d="M0-40q-8-12-2-22q6 11 2 22z"/><path d="M0-40q8-12 2-22q-6 11-2 22z"/></g></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#anS)"/>'+g)

def bautismo():
    d=grad('baS',[(0,'#5a8ac0',None),(1,'#f0d9a0',None)])
    d+=grad('baR',[(0,'#4a9ac0',None),(1,'#1a4a6a',None)])
    g='<circle cx="120" cy="20" r="90" fill="url(#tWarm)" class="lx-glow"/>'+''.join(f'<path d="M120 0L{F(120+math.sin(math.radians(a))*200)} 240" stroke="#fff3c4" stroke-width="3" opacity=".25"/>' for a in range(-24,25,8))
    g+='<path d="M0 150q40-16 80-6M160 144q40-10 80 6" stroke="#5a7a3a" stroke-width="14" fill="none" stroke-linecap="round"/>'
    g+=sea(160,'url(#baR)','#1a4a6a',4)
    g+='<g transform="translate(120 52)" fill="#fffaf0"><path d="M0 0q-20-14-40-8q14 3 22 14q-12 0-18 8q16 2 30-4z"/><path d="M0 0q20-14 40-8q-14 3-22 14q12 0 18 8q-16 2-30-4z"/><ellipse cx="0" cy="5" rx="6" ry="12"/><circle cx="0" cy="-5" r="4"/></g>'
    g+=fig(110,196,.9,'#f2ead8')+fig(150,196,.85,'#5a3420','<path d="M-6-44q-14 0-20-8" stroke="#5a3420" stroke-width="5" stroke-linecap="round" fill="none"/>')
    g+='<path d="M96 174q14-6 28 0" stroke="#bfe4ff" stroke-width="2" fill="none" opacity=".8"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#baS)"/>'+g)

def cana():
    d=grad('caS',[(0,'#3a1a10',None),(1,'#1a0c08',None)])
    d+=grad('caJ',[(0,'#d8a070',None),(.5,'#a8623a',None),(1,'#5a2e18',None)],x2='1',y2='0')
    d+=grad('caW',[(0,'#d03050',None),(1,'#6a0a1e',None)])
    g='<circle cx="120" cy="120" r="110" fill="url(#tWarm)" class="lx-glow"/>'
    g+='<path d="M0 196H240V240H0z" fill="#2a160c"/>'
    for i,x in enumerate([60,120,180]):
        g+=f'<g transform="translate({x} 196)"><path d="M-22 0q-8-40 4-62h36q12 22 4 62z" fill="url(#caJ)"/><rect x="-16" y="-68" width="32" height="8" rx="3" fill="#8a4a2a"/><ellipse cx="0" cy="-62" rx="16" ry="4" fill="url(#caW)"/><path d="M-16-40q16 6 32 0" stroke="#5a2e18" stroke-width="1.5" fill="none" opacity=".6"/></g>'
    g+='<g transform="translate(120 70)"><path d="M-14 0h28q-2 20-14 24q-12-4-14-24z" fill="#f2d38a"/><path d="M-12 2h24q-2 12-12 16q-10-4-12-16z" fill="url(#caW)"/><rect x="-2" y="24" width="4" height="14" fill="#f2d38a"/><path d="M-10 40q10-6 20 0z" fill="#f2d38a"/></g>'
    g+=''.join(f'<circle cx="{x}" cy="{y}" r="1.6" fill="#fff3c4" class="tw" style="animation-delay:{i*.4}s"/>' for i,(x,y) in enumerate([(92,58),(150,52),(100,92),(146,90),(120,40)]))
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#caS)"/>'+g)

def tempestad():
    d=grad('teS',[(0,'#0a0e18',None),(1,'#2a3a4a',None)])
    d+=grad('teW',[(0,'#2a5a7a',None),(1,'#08182a',None)])
    g='<path d="M20 30q30-20 60 0q30-16 50 6q34-10 40 16q30 0 40 20H0q0-30 20-42z" fill="#1a2230" opacity=".9"/>'
    g+='<path d="M170 60l-14 30h12l-10 28 26-38h-12l12-20z" fill="#ffe39a" class="lx-glow"/>'
    g+=''.join(f'<path d="M{x} {y}l-6 18" stroke="#7aa0c0" stroke-width="1.2" opacity=".5"/>' for x,y in [(40,80),(70,96),(110,84),(200,100),(150,110),(20,120),(230,70)])
    g+=sea(176,'url(#teW)','#08182a',12)
    g+='<g transform="translate(120 172) rotate(-8)"><path d="M-60-6h120l-18 26h-84z" fill="#4a2a1a"/><path d="M0-6v-70" stroke="#3a2010" stroke-width="3"/><path d="M2-74l40 50h-40z" fill="#d8cbb0" opacity=".85"/></g>'
    g+='<g transform="translate(96 166) rotate(-8)">'+fig(0,0,.55,'#f2ead8','<path d="M8-44l16-22" stroke="#f2ead8" stroke-width="6" stroke-linecap="round"/>')+'<circle cx="0" cy="-30" r="30" fill="url(#tWarm)"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#teS)"/>'+g)

def samaritano():
    d=grad('saS',[(0,'#f6c66a',None),(.6,'#e09050',None),(1,'#8a4a3a',None)])
    g='<circle cx="190" cy="80" r="26" fill="#fff3c0" opacity=".9"/><circle cx="190" cy="80" r="60" fill="url(#tWarm)" class="lx-glow"/>'
    g+='<path d="M0 150q50-40 100-20t140-10V240H0z" fill="#b07a4a"/><path d="M0 180q70-30 140-10t100 0V240H0z" fill="#8a5a34"/>'
    g+='<path d="M60 240q30-50 80-72q40-18 100-22" stroke="#d8b07a" stroke-width="18" fill="none" opacity=".7"/>'
    # burro
    g+='<g transform="translate(170 192)" fill="#4a3a34"><ellipse cx="0" cy="-22" rx="22" ry="11"/><path d="M-18-16v18M-8-14v16M10-14v16M18-16v18" stroke="#4a3a34" stroke-width="4"/><path d="M18-26q12-10 16-2l-4 10z"/><path d="M28-34l4-10M32-32l6-8" stroke="#4a3a34" stroke-width="3"/></g>'
    # samaritano inclinado sobre herido
    g+='<g transform="translate(110 200)"><ellipse cx="-12" cy="-4" rx="26" ry="7" fill="#e9d9c0"/><circle cx="-38" cy="-8" r="6" fill="#c9a080"/></g>'
    g+='<g transform="translate(118 196) rotate(20)" fill="#3a5a8a"><circle cx="0" cy="-50" r="7" fill="#6b3a26"/><path d="M-9-42h18l8 42h-34z"/><path d="M-8-36q-14 8-22 20" stroke="#3a5a8a" stroke-width="5" stroke-linecap="round" fill="none"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#saS)"/>'+g)

def oveja():
    d=grad('ovS',[(0,'#3a2a4a',None),(.6,'#c07050',None),(1,'#f2c46a',None)])
    g='<circle cx="120" cy="190" r="100" fill="url(#tWarm)" class="lx-glow"/>'
    g+='<path d="M0 170l40-40 30 26 40-50 50 44 30-20 50 40V240H0z" fill="#4a3040" opacity=".8"/><path d="M0 200q60-20 120-4t120-4V240H0z" fill="#2a1a20"/>'
    g+='<g transform="translate(120 206)" fill="#1a0e12"><path d="M-12-62h24l12 62h-48z"/><path d="M30-90v92" stroke="#1a0e12" stroke-width="4"/><path d="M30-90q-12-4-12 8" stroke="#1a0e12" stroke-width="4" fill="none"/></g>'
    g+='<g transform="translate(120 146)"><ellipse cx="0" cy="0" rx="26" ry="11" fill="#f6f0e4"/>'+''.join(f'<circle cx="{x}" cy="{y}" r="6" fill="#fffaf0"/>' for x,y in [(-16,-4),(-6,-8),(6,-8),(16,-4),(0,2)])+'<ellipse cx="-28" cy="2" rx="7" ry="5" fill="#3a2a2a"/><path d="M-20 6v12M24 4v14" stroke="#3a2a2a" stroke-width="3"/></g><circle cx="120" cy="128" r="10" fill="#1a0e12"/>'
    g+=stars(25,90,4)
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#ovS)"/>'+g)

def zaqueo():
    d=grad('zaS',[(0,'#8ac0e8',None),(1,'#f2e2b0',None)])
    d+=grad('zaL',[(0,'#6aa36d',None),(1,'#24482f',None)],kind='radial',extra='cx="40%" cy="30%" r="70%"')
    g='<path d="M0 200q120-16 240 0V240H0z" fill="#b8a070"/>'
    g+='<path d="M150 210q-6-60 4-110M154 130q-30-20-60-24M156 118q20-24 44-26" stroke="#5a3a20" stroke-width="12" fill="none" stroke-linecap="round"/>'
    g+=''.join(f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#zaL)"/>' for x,y,r in [(150,70,44),(100,96,30),(200,88,30),(124,56,30),(178,52,30)])
    g+='<g transform="translate(110 112)"><circle cx="0" cy="-22" r="6" fill="#6b3a26"/><path d="M-7-16h14l4 18h-22z" fill="#8a2a3d"/><path d="M6-12l12-6" stroke="#6b3a26" stroke-width="4" stroke-linecap="round"/></g>'
    g+=fig(70,212,.8,'#f2ead8','<path d="M7-44q16-14 24-28" stroke="#f2ead8" stroke-width="6" stroke-linecap="round" fill="none"/>')
    for x,s in [(30,.7),(46,.65),(206,.7),(224,.65)]: g+=fig(x,214,s,'#5a4030')
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#zaS)"/>'+g)

S={'abraham':abraham(),'jose':jose(),'jonas':jonas(),'anunciacion':anunciacion(),'bautismo':bautismo(),'cana':cana(),'tempestad':tempestad(),'samaritano':samaritano(),'oveja':oveja(),'zaqueo':zaqueo()}
for k,v in S.items(): open(os.path.join(OUT,f'{k}.svg'),'w').write(v)
print('ok')
