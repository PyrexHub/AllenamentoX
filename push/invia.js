// Invia la notifica serale al telefono. Lo esegue GitHub Actions (.github/workflows/notifica.yml).
// Servono due secret nel repository: VAPID_PRIVATE_KEY e PUSH_SUBSCRIPTION (il codice copiato dall'app).
const PUBLIC_KEY = 'BPBjz7bEgzHP1v6qrAc-ezlthSL3XAR1CK2o9jEaoABffZJoG-yLYUbRpTjMj10-q2tmk8mr3sHB1tGBx7YPQZI';
const ORA = 22; // ora italiana della notifica

const ATTESA_MAX = 340; // minuti: un'esecuzione di GitHub dura al massimo 6 ore
const RITARDO_MAX = 90; // oltre le 23:30 meglio niente che una notifica di notte

const roma = d => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(d).map(p => [p.type, p.value]));
// GitHub avvia le esecuzioni programmate anche con ore di ritardo. Per questo si parte dal pomeriggio (piu' tentativi)
// e chi arriva in tempo aspetta le 22. Minuti che mancano alle 22 italiane di oggi (negativi se sono passate).
function decidi(now) {
  const r = roma(now), manca = ORA * 60 - (Number(r.hour) * 60 + Number(r.minute));
  return { giorno: `${r.year}-${r.month}-${r.day}`, manca,
    fai: manca > ATTESA_MAX ? 'troppo presto' : manca < -RITARDO_MAX ? 'troppo tardi' : manca > 0 ? 'aspetta' : 'invia' };
}
module.exports = { decidi };

const uscita = (k, v) => process.env.GITHUB_OUTPUT && require('fs').appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
async function api(path) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/${path}`,
    { headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json' } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return r.json();
}
// Una sola notifica al giorno: si ferma se e' gia' partita o se un'altra esecuzione sta gia' aspettando.
async function giaCoperta(giorno) {
  const a = await api(`artifacts?name=inviata-${giorno}`);
  if (a.total_count) return 'notifica di oggi gia\' inviata';
  const w = await api('workflows/notifica.yml/runs?event=schedule&status=in_progress&per_page=30');
  return w.workflow_runs.some(x => x.id < Number(process.env.GITHUB_RUN_ID)) ? 'un\'altra esecuzione sta gia\' aspettando' : '';
}

async function invia() {
  const webpush = require('web-push');
  const key = process.env.VAPID_PRIVATE_KEY, raw = process.env.PUSH_SUBSCRIPTION;
  if (!key || !raw) {
    console.log('Notifica non configurata: mancano i secret VAPID_PRIVATE_KEY e/o PUSH_SUBSCRIPTION.');
    return false;
  }
  webpush.setVapidDetails('https://pyrexhub.github.io/AllenamentoX/', PUBLIC_KEY, key.trim());
  const payload = JSON.stringify({ title: "Com'è andata oggi?", body: 'Segna umore e video della giornata.', url: './?vai=umore' });
  let ok = true;
  for (const s of [].concat(JSON.parse(raw))) {
    try {
      const r = await webpush.sendNotification(s, payload, { TTL: 2 * 3600, urgency: 'high' });
      console.log('Notifica inviata, stato', r.statusCode);
    } catch (e) {
      ok = false;
      if (e.statusCode === 404 || e.statusCode === 410)
        console.log("Il telefono non accetta più notifiche: riattivale dall'app e aggiorna il secret PUSH_SUBSCRIPTION.");
      else console.log('Invio non riuscito:', e.statusCode || '', e.body || e.message);
    }
  }
  if (!ok) process.exitCode = 1;
  return ok;
}

async function main() {
  const prova = process.env.PROVA === 'true', programmata = process.env.EVENTO === 'schedule';
  if (!prova && !programmata) { await invia(); return; } // "Run workflow": subito
  let d = decidi(new Date());
  console.log(`Oggi ${d.giorno}, alle ${ORA} mancano ${d.manca} minuti: ${d.fai}.`);
  let coperta = '';
  try { coperta = await giaCoperta(d.giorno); } catch (e) { console.log('Controllo non riuscito:', e.message); }
  if (coperta) { console.log('Mi fermo:', coperta + '.'); return; }
  if (prova) { console.log('Solo controllo: non invio niente.'); return; }
  while (d.fai === 'aspetta') { await new Promise(r => setTimeout(r, 20e3)); d = decidi(new Date()); }
  if (d.fai === 'invia' && await invia()) uscita('giorno', d.giorno);
}
if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
