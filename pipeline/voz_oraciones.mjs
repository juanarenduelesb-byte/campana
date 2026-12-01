// Genera los audios de Oraciones con Google Cloud Text-to-Speech (voces Chirp 3: HD).
// Uso: GCP_TTS_KEY=... node pipeline/voz_oraciones.mjs [voz] [--muestra]
// Solo genera los textos que aún no tienen audio; al final escribe site/audio/voz.json.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const OUT = path.join(ROOT, 'site/audio');
const VOZ = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'es-ES-Chirp3-HD-Charon';
const MUESTRA = process.argv.includes('--muestra');
const KEY = process.env.GCP_TTS_KEY;

// Carga oraciones.js sin navegador para sacar la lista de textos.
const ctx = { window: {}, localStorage: { getItem: () => null, setItem() {} }, document: { addEventListener() {} }, fetch: () => Promise.reject(), console, Intl, setTimeout, clearTimeout, Set, Date, JSON, Math };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'site/oraciones.js'), 'utf8') + '\nthis.OR = OR;', ctx);
const { textos, clave } = ctx.OR;
let T = textos();
const chars = T.reduce((a, t) => a + t.length, 0);
console.error(`${T.length} textos, ${chars} caracteres, voz ${VOZ}`);
if (MUESTRA) T = T.filter(t => t.startsWith('Dios te salve, María, llena') || t.startsWith('Santa María, Madre de Dios'));
if (!KEY) { console.error('Falta GCP_TTS_KEY'); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
const dir = MUESTRA ? path.join('/tmp/muestras', VOZ) : OUT;
fs.mkdirSync(dir, { recursive: true });
let hechos = 0;
for (const t of T) {
  const f = path.join(dir, clave(t) + '.mp3');
  if (fs.existsSync(f)) continue;
  const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
    body: JSON.stringify({ input: { text: t }, voice: { languageCode: 'es-ES', name: VOZ }, audioConfig: { audioEncoding: 'MP3', speakingRate: 0.92 } }),
  });
  if (!r.ok) { console.error(r.status, (await r.text()).slice(0, 300)); process.exit(1); }
  fs.writeFileSync(f, Buffer.from((await r.json()).audioContent, 'base64')); hechos++;
}
if (!MUESTRA) {
  const k = fs.readdirSync(OUT).filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)).filter(x => T.some(t => clave(t) === x)).sort();
  fs.writeFileSync(path.join(OUT, 'voz.json'), JSON.stringify({ voz: VOZ, k }));
}
console.error(`generados ${hechos}`);
