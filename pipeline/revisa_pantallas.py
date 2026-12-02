# Revisa que la web se ajusta en móviles y tabletas (320–1024 px): busca desbordes y textos aplastados.
# Uso: sirve site/ en http://localhost:8799 (python3 -m http.server 8799 en site/) y ejecuta este script.
import asyncio
from playwright.async_api import async_playwright
JS="""()=>{const out=[];const W=innerWidth;
if(document.documentElement.scrollWidth>W+1)out.push('OVERFLOW '+document.documentElement.scrollWidth);
document.querySelectorAll('body *').forEach(e=>{const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return;
 const r=e.getBoundingClientRect(); if(!r.width||!r.height)return;
 const t=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).join(' ');
 if(t.length>12 && r.width<90 && r.height>110)out.push('SQUISH '+e.tagName+'.'+e.className+' "'+t.slice(0,30)+'" '+Math.round(r.width)+'x'+Math.round(r.height));
 if(r.right>W+2 && s.position!=='fixed' && !e.closest('.leaflet-container,.chips,.qrow,.days,.rt-tablew,.ap-shelf,.ap-deck,.ap-flip,[style*=overflow]'))out.push('OUT '+e.tagName+'.'+String(e.className).slice(0,30)+' r='+Math.round(r.right));});
return [...new Set(out)].slice(0,12)}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for w in (320,360,390,430,768,1024):
      ctx=await b.new_context(viewport={'width':w,'height':800},geolocation={'latitude':40.4168,'longitude':-3.7038},permissions=['geolocation'])
      pg=await ctx.new_page()
      await pg.goto('http://localhost:8799/#inicio'); await pg.wait_for_timeout(900)
      try: await pg.click('text=Rechazar',timeout=1500)
      except: pass
      for h in ['inicio','cerca','semana','favoritas','evangelio','oraciones','oraciones/rosario','oraciones/o/angelus','retiros','aprender','aprender/historia/noe','aprender/mandamientos','aprender/sacramentos','aprender/misa','aprender/creemos','aprender/ano','aprender/iglesia','aprender/bienaventuranzas','aprender/obras','aprender/reto','aprender/historia/zaqueo']:
        await pg.goto('http://localhost:8799/#'+h); await pg.wait_for_timeout(1800)
        r=await pg.evaluate(JS)
        if r: print(w,h,r)
      await ctx.close()
    await b.close()
asyncio.run(main())
