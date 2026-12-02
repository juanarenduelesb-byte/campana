# Genera las escenas de Aprender (site/img/aprender/*.svg). Uso: python3 pipeline/escenas_aprender/historias_1.py
import os; AQUI=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(AQUI,'..','..','site','img','aprender')
exec(open(os.path.join(AQUI,'base.py')).read())
def creacion():
    d=grad('aSky',[(0,'#0b1430',None),(.5,'#2a3a6a',None),(1,'#e9a35a',None)])
    d+=grad('aEarth',[(0,'#7fc0ff',None),(.5,'#2f6fb0',None),(1,'#0f2a4a',None)],kind='radial',extra='cx="35%" cy="30%" r="70%"')
    d+=grad('aSun',[(0,'#fff6d0',None),(.4,'#ffd36b',None),(1,'#ff9a2e',0)],kind='radial',extra='cx="50%" cy="50%" r="50%"')
    g=stars(60,120,11)+'<circle cx="62" cy="70" r="38" fill="url(#aSun)" class="lx-glow"/><circle cx="62" cy="70" r="15" fill="#fff3c0"/>'
    g+='<path d="M190 44a15 15 0 1 0 8 26a12 12 0 1 1-8-26z" fill="#f4f1e6"/>'
    g+='<circle cx="120" cy="250" r="110" fill="url(#aEarth)"/><path d="M60 170q20-12 40 0t40 4q20-6 36 6" stroke="#5fb36b" stroke-width="10" fill="none" opacity=".8"/><path d="M40 200q30-10 70 2" stroke="#5fb36b" stroke-width="12" fill="none" opacity=".7"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#aSky)"/>'+g)
def noe():
    d=grad('nSea',[(0,'#3a7ab0',None),(1,'#0f2a4a',None)])
    d+=grad('nSk',[(0,'#5a8ac0',None),(1,'#f0d9a0',None)])
    rb=''.join(f'<path d="M30 160A90 90 0 0 1 210 160" stroke="{c}" stroke-width="7" fill="none" opacity=".75" transform="translate(0 {i*7}) scale(1 1)"/>' for i,c in enumerate(['#e5484d','#f08a3a','#f5d04a','#5fb36b','#3a8ad0','#7a5ac0']))
    ark='<path d="M62 168h116l-14 26H76z" fill="#6b4226"/><rect x="88" y="142" width="64" height="28" rx="3" fill="#8a5a34"/><path d="M84 144l36-20 36 20z" fill="#5a3418"/><rect x="112" y="150" width="14" height="14" fill="#ffd36b"/>'
    waves='<path d="M0 190q20-10 40 0t40 0t40 0t40 0t40 0t40 0V240H0z" fill="url(#nSea)"/><path d="M0 208q20-8 40 0t40 0t40 0t40 0t40 0t40 0V240H0z" fill="#0f2a4a" opacity=".8"/>'
    dove='<path d="M176 92q-8-6-16-2q6 2 8 6q-6 0-9 4q8 2 17-3z" fill="#fff"/><path d="M178 92l8-2" stroke="#5fb36b" stroke-width="2"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#nSk)"/>'+rb+ark+waves+dove)
def moises():
    d=grad('mSk',[(0,'#f2c46a',None),(1,'#c0643a',None)])
    d+=grad('mW',[(0,'#7fd0f0',None),(1,'#1a4a8a',None)],x2='1',y2='0')
    d+=grad('mW2',[(0,'#1a4a8a',None),(1,'#7fd0f0',None)],x2='1',y2='0')
    g='<path d="M0 60Q60 70 92 240H0z" fill="url(#mW)"/><path d="M240 60Q180 70 148 240H240z" fill="url(#mW2)"/>'
    g+='<path d="M92 240Q100 150 120 110Q140 150 148 240z" fill="#d9b07a"/>'
    g+='<g fill="#3a2418"><circle cx="120" cy="150" r="5"/><path d="M114 156h12l3 22h-18z"/><path d="M128 140l14-24" stroke="#3a2418" stroke-width="2.5"/></g>'
    g+='<g fill="#5a3a28" opacity=".8"><circle cx="108" cy="190" r="4"/><path d="M103 195h10l2 16h-14z"/><circle cx="132" cy="196" r="4"/><path d="M127 201h10l2 16h-14z"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#mSk)"/>'+g)
def david():
    d=grad('dSk',[(0,'#8ac0e8',None),(1,'#f2e2b0',None)])
    g='<path d="M0 190q60-30 120-10t120-6V240H0z" fill="#a89a5a"/><path d="M0 206q80-16 240 0V240H0z" fill="#7a6a3a"/>'
    g+='<g transform="translate(160 96)" fill="#4a4a52"><circle cx="0" cy="0" r="12"/><rect x="-16" y="12" width="32" height="70" rx="6"/><rect x="-26" y="20" width="10" height="40" rx="4"/><rect x="16" y="20" width="10" height="44" rx="4"/><path d="M26 10v80" stroke="#6a6a72" stroke-width="3"/></g>'
    g+='<g transform="translate(62 150)" fill="#6b3a26"><circle cx="0" cy="0" r="7"/><rect x="-7" y="7" width="14" height="30" rx="4"/><path d="M6 10q14-22 2-30" stroke="#3a2418" stroke-width="1.8" fill="none"/></g><circle cx="108" cy="104" r="4" fill="#d8d0c0"/><path d="M70 130q20-30 36-26" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 4" fill="none" opacity=".8"/>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#dSk)"/>'+g)
def panes():
    d=grad('pBg',[(0,'#3a1a10',None),(1,'#1a0c08',None)])
    d+=grad('loaf',[(0,'#f2c46a',None),(.6,'#c07a2a',None),(1,'#7a4214',None)],kind='radial',extra='cx="40%" cy="30%" r="80%"')
    d+=grad('fish',[(0,'#c0d8e0',None),(1,'#5a7a8a',None)])
    g='<circle cx="120" cy="110" r="100" fill="url(#tWarm)" opacity=".8" class="lx-glow"/>'
    g+='<ellipse cx="120" cy="178" rx="84" ry="22" fill="#6b4226"/><ellipse cx="120" cy="170" rx="80" ry="18" fill="#8a5a34"/>'
    for x,y in [(80,150),(110,142),(140,146),(96,166),(130,166)]: g+=f'<ellipse cx="{x}" cy="{y}" rx="20" ry="12" fill="url(#loaf)"/><path d="M{x-10} {y-4}q10-6 20 0" stroke="#7a4214" stroke-width="1.4" fill="none"/>'
    for x,y,s in [(166,126,1),(178,140,-1)]: g+=f'<g transform="translate({x} {y}) scale({s} 1)"><path d="M-22 0q14-12 30 0q-16 12-30 0z" fill="url(#fish)"/><path d="M8 0l10-8v16z" fill="url(#fish)"/><circle cx="-14" cy="-2" r="1.5" fill="#1a2a30"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#pBg)"/>'+g)
def prodigo():
    d=grad('hSk',[(0,'#f6c66a',None),(.6,'#d0703a',None),(1,'#5a2a2a',None)])
    g='<circle cx="120" cy="150" r="80" fill="url(#tWarm)" class="lx-glow"/><path d="M0 196q120-30 240 0V240H0z" fill="#3a1a14"/>'
    g+='<g transform="translate(176 110)"><path d="M0 46V8L20-6 40 8v38z" fill="#2a120e"/><rect x="14" y="20" width="12" height="26" fill="#ffd36b"/></g>'
    g+='<g fill="#2a120e"><circle cx="108" cy="128" r="9"/><path d="M96 138h24l6 52H92z"/><circle cx="128" cy="132" r="8"/><path d="M118 142h20l4 48h-26z"/><path d="M118 146q-8 10-18 6" stroke="#2a120e" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M120 150q10 6 16-2" stroke="#2a120e" stroke-width="6" fill="none" stroke-linecap="round"/></g>'
    return frame(f'<defs>{d}</defs><rect width="240" height="240" fill="url(#hSk)"/>'+g)
S={'creacion':creacion(),'noe':noe(),'moises':moises(),'david':david(),'panes':panes(),'prodigo':prodigo()}
import json
for k,v in S.items(): open(os.path.join(OUT,f'{k}.svg'),'w').write(v)
