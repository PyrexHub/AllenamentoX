/* Miniature degli esercizi: disegna ogni figura 3D ferma e le mette tutte in mini.webp (8 per riga, 138 px l'una).
   Scrive anche l'ordine in index.html (const MINI). Uso: node tools/mini.js  (serve playwright) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const DIR = path.join(__dirname, '..'), IDX = path.join(DIR, 'index.html');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  await p.route('http://mini/**', r => {
    const u = new URL(r.request().url()).pathname, f = path.join(DIR, u === '/' ? 'index.html' : u);
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    let body = fs.readFileSync(f);
    if (u === '/') body = body.toString().replace('Object.assign(EX,HX);', 'Object.assign(EX,HX);window.EX=EX;window.A3={EX,joints,lerpP,ph,T0};');
    r.fulfill({ body, contentType: /js$/.test(f) ? 'text/javascript' : /html$/.test(f) ? 'text/html' : 'application/octet-stream' });
  });
  await p.goto('http://mini/');
  for (const u of ['/corpo3d.js', '/esercizi3d.js']) await p.addScriptTag({ url: u });
  const { ks, url } = await p.evaluate(async () => {
    await Corpo3D.init('/corpo.bin');
    const G = Esercizi3D(A3), S = 138, ks = Object.keys(EX), c = document.createElement('canvas'), q = document.createElement('canvas');
    c.width = S * 8; c.height = S * Math.ceil(ks.length / 8); q.width = q.height = S;
    const x = c.getContext('2d'), y = q.getContext('2d');
    ks.forEach((k, i) => { const d = G.defCam(k); y.clearRect(0, 0, S, S); G.draw(y, k, S, S, { fixed: .85, yaw: d[0], pitch: d[1], guides: false }); x.drawImage(q, (i % 8) * S, (i >> 3) * S); });
    return { ks, url: c.toDataURL('image/webp', .82) };
  });
  fs.writeFileSync(path.join(DIR, 'mini.webp'), Buffer.from(url.split(',')[1], 'base64'));
  const s = fs.readFileSync(IDX, 'utf8'), n = s.replace(/const MINI='[^']*'/, `const MINI='${ks.join(' ')}'`);
  if (!n.includes(ks[0] + ' ' + ks[1])) throw Error('MINI non trovato in index.html');
  fs.writeFileSync(IDX, n);
  console.log(ks.length, 'miniature', Math.round(fs.statSync(path.join(DIR, 'mini.webp')).size / 1024), 'KB');
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
