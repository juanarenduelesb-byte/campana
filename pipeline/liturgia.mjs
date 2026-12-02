// Genera el calendario litúrgico de España (romcal + calendario propio de España) con las citas de las
// lecturas de cada día (solo la cita y su título, no el texto: el texto oficial es de la CEE).
// Uso: npm i --prefix /tmp/lit breviarium   (trae romcal, el calendario de España y el índice de lecturas)
//      node pipeline/liturgia.mjs /tmp/lit site/data/liturgia
// Vuelve a ejecutarlo antes de que acabe el último año generado.
import fs from 'node:fs';
const B = process.argv[2], OUT = process.argv[3];
const nm = B + '/node_modules/breviarium/node_modules';
const { Romcal } = await import(nm + '/romcal/dist/esm/romcal.js').catch(async () => await import(nm + '/romcal/' + JSON.parse(fs.readFileSync(nm + '/romcal/package.json')).module));
const sp = await import(nm + '/@romcal/calendar.spain/esm/index.js');
const Spain = sp.Spain_Es || sp.Spain_es || Object.values(sp).find(v => v && v.particularConfig !== undefined) || sp.default;
const json = f => JSON.parse(fs.readFileSync(B + '/node_modules/breviarium/dist/' + f, 'utf8').match(/JSON\.parse\((['`])([\s\S]*)\1\)/)[2].replace(/\\\\/g, '\\'));
const dir = fs.readdirSync(B + '/node_modules/breviarium/dist');
const LECT = json(dir.find(f => f.startsWith('all_lectures-') && f.endsWith('.js')));
const REF = new Map(json(dir.find(f => f.startsWith('lecturas_referencia-') && f.endsWith('.js'))).map(x => [x.id, x.val]));
// En España la Ascensión se celebra el domingo VII de Pascua.
const r = new Romcal({ localizedCalendar: sp.Spain_Es, scope: 'gregorian', ascensionOnSunday: true });
const out = {}, miss = [];
const AÑOS = [2026, 2027, 2028, 2029, 2030];
for (const y of AÑOS) {
  const cal = await r.generateCalendar(y);
  for (const [date, days] of Object.entries(cal)) {
    if (date < '2026-11-29') continue;
    const d = days.find(x => !x.isOptional) || days[0];
    const opt = days.filter(x => x.isOptional).map(x => x.name);
    const pick = (day) => {
      const n = LECT.filter(t => t.id === day.id);
      const par = Number(String(day.calendar.endOfLiturgicalYear).split('-')[0]) % 2 === 0;
      let sel = n.filter(t => t.cycle == day.cycles.sundayCycle);
      if (!sel.length) sel = n.filter(t => t.cycle == 'MEMORY');
      if (!sel.length) sel = n.filter(t => t.cycle == 'ANY');
      if (!sel.length) sel = n.filter(t => t.cycle == (par ? 'EVEN' : 'ODD'));
      if (!sel.length && n.length) sel = [n[0]];
      const L = {}, C = {};
      for (const s of sel) for (const l of s.lecturas) {
        if (l.ref < 0) continue;
        const v = REF.get(l.ref); if (!v) continue;
        if (l.type.startsWith('CELEBRATION_')) { const k = l.type.slice(12); if (!C[k]) C[k] = v; }
        else if (!L[l.type]) L[l.type] = v;
      }
      return { L, C };
    };
    let { L, C } = pick(d);
    if (!L.GOSPEL && d.weekday) { const w = pick(d.weekday); if (w.L.GOSPEL) L = w.L; }
    if (!L.GOSPEL && C.GOSPEL) { L = C; C = {}; }
    // Solemnidades con misa de la víspera o de la noche, y el Jueves Santo: la principal es la del día / la de la Cena del Señor.
    if (C.GOSPEL && (d.rank === 'SOLEMNITY' || d.id === 'holy_thursday' || d.id === 'palm_sunday_of_the_passion_of_the_lord')) { const t = L; L = { ...C }; C = t; }
    // Erratas del índice de lecturas.
    if (d.id === 'catherine_of_siena_virgin') L = { FIRSTLECTURE: '1 Jn 1, 5 - 2, 2: _La sangre de Jesús nos limpia los pecados._', PSALM: 'Sal 102, 1-4.8-9.13-14.17-18: _Bendice, alma mía, al Señor._', GOSPEL: 'Mt 11, 25-30: _Has escondido estas cosas a los sabios y entendidos y se las has revelado a la gente sencilla._' };
    if (L.GOSPEL && !/^(Mt|Mc|Lc|Jn) /.test(L.GOSPEL.replace(/^[^\n]*:\s*\n/, ''))) miss.push(date + ' ' + d.id + ' (no es un evangelio)');
    if (!L.GOSPEL) miss.push(date + ' ' + d.id);
    out[date] = { id: d.id, nombre: d.name, rango: d.rank, color: d.colors?.[0], tiempo: d.seasons?.[0], ciclo: d.cycles?.sundayCycle, opt, l: L, c: Object.keys(C).length ? C : undefined, fer: d.weekday ? d.weekday.name : undefined };
  }
}
const parte = s => { if (!s) return undefined; s = s.replace(/^[^\n]*:\s*\n/, '').trim(); const m = s.match(/^([^:_]+?):\s*_?(.*?)_?$/s); const fix = r => r.includes(',') ? r : r.replace(/^((?:\d )?\S+ \d+)\.(\d)/, '$1, $2'); return m ? [fix(m[1].trim()), m[2].replace(/_/g, '').trim()] : [s, '']; };
fs.mkdirSync(OUT, { recursive: true });
for (const y of AÑOS) {
  const Y = {};
  for (const [k, x] of Object.entries(out)) if (k.startsWith(y + '-')) Y[k] = { n: x.nombre, r: x.rango, co: x.color, t: x.tiempo, ci: x.ciclo, ev: parte(x.l.GOSPEL), l1: parte(x.l.FIRSTLECTURE), sal: parte(x.l.PSALM), l2: parte(x.l.SECONDLECTURE), alt: x.c && x.c.GOSPEL ? parte(x.c.GOSPEL) : undefined, op: x.opt.length ? x.opt : undefined };
  fs.writeFileSync(OUT + '/' + y + '.json', JSON.stringify(Y));
}
console.log(Object.keys(out).length, 'días; sin evangelio:', miss.length); console.log(miss.slice(0, 40).join('\n'));
