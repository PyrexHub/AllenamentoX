# Allenamento

Web app per iPhone con la scheda palestra "spalle protette".
Si apre in Safari e si aggiunge alla schermata Home (Condividi → Aggiungi alla schermata Home).
Funziona anche offline. Storico e pesi restano salvati solo sul telefono.

Quando si modifica l'app, aumentare `VERSION` in `sw.js` e `APP_V` in `index.html`.

## Notifica delle 22

La invia ogni sera `.github/workflows/notifica.yml` (script in `push/invia.js`).
Servono due secret del repository (Settings → Secrets and variables → Actions):

- `VAPID_PRIVATE_KEY`: la chiave privata delle notifiche
- `PUSH_SUBSCRIPTION`: il codice che l'app mostra in Impostazioni dopo aver attivato la notifica

Per una prova immediata: Actions → Notifica serale → Run workflow.
