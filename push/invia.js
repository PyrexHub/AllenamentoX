// Invia la notifica serale al telefono. Lo esegue GitHub Actions (.github/workflows/notifica.yml).
// Servono due secret nel repository: VAPID_PRIVATE_KEY e PUSH_SUBSCRIPTION (il codice copiato dall'app).
const webpush = require('web-push');

const PUBLIC_KEY = 'BPBjz7bEgzHP1v6qrAc-ezlthSL3XAR1CK2o9jEaoABffZJoG-yLYUbRpTjMj10-q2tmk8mr3sHB1tGBx7YPQZI';
const ORA = 22; // ora italiana della notifica

// GitHub programma due orari (20 e 21 UTC) per coprire ora legale e ora solare:
// parte solo quello che in Italia corrisponde alle 22.
const sched = process.env.SCHEDULE || '';
if (sched) {
  const now = new Date();
  const romeNoon = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', hourCycle: 'h23' })
    .format(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12))));
  const offset = romeNoon - 12;
  const wanted = `0 ${ORA - offset} * * *`;
  if (sched !== wanted) { console.log(`Salto: questo orario (${sched}) non corrisponde alle ${ORA} italiane.`); process.exit(0); }
}

const key = process.env.VAPID_PRIVATE_KEY, raw = process.env.PUSH_SUBSCRIPTION;
if (!key || !raw) {
  console.log('Notifica non configurata: mancano i secret VAPID_PRIVATE_KEY e/o PUSH_SUBSCRIPTION.');
  process.exit(0);
}

webpush.setVapidDetails('https://pyrexhub.github.io/AllenamentoX/', PUBLIC_KEY, key.trim());
const subs = [].concat(JSON.parse(raw));
const payload = JSON.stringify({ title: "Com'è andata oggi?", body: 'Segna umore e video della giornata.', url: './?vai=umore' });

(async () => {
  let failed = false;
  for (const s of subs) {
    try {
      const r = await webpush.sendNotification(s, payload, { TTL: 4 * 3600, urgency: 'high' });
      console.log('Notifica inviata, stato', r.statusCode);
    } catch (e) {
      failed = true;
      if (e.statusCode === 404 || e.statusCode === 410)
        console.log("Il telefono non accetta più notifiche: riattivale dall'app e aggiorna il secret PUSH_SUBSCRIPTION.");
      else console.log('Invio non riuscito:', e.statusCode || '', e.body || e.message);
    }
  }
  if (failed) process.exit(1);
})();
