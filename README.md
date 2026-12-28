# Allenamento

Web app per iPhone con la scheda palestra "spalle protette".
Si apre in Safari e si aggiunge alla schermata Home (Condividi → Aggiungi alla schermata Home).
Funziona anche offline. Storico e pesi restano salvati solo sul telefono.

Quando si modifica l'app, aumentare `VERSION` in `sw.js` e `APP_V` in `index.html`.

## Manichino 3D

- `corpo3d.js`: scheletro, pelle e disegno in WebGL2 (nessuna libreria)
- `esercizi3d.js`: attrezzi, impugnature e inquadratura di ogni esercizio, a partire dalle pose 2D di `index.html`
- `corpo.bin`: il modello, generato da `python3 tools/corpo.py` (servono numpy e scipy)

- `mini.webp`: le miniature degli esercizi, da rifare con `node tools/mini.js` quando cambia una posa o si aggiunge un esercizio (serve playwright)

Il corpo parte dalla mesh di base di [MakeHuman](https://github.com/makehumancommunity/makehuman), rilasciata in CC0 (pubblico dominio).

Se il telefono non regge il 3D, l'app usa da sola le figure semplici.

## Notifica delle 22

La invia ogni sera `.github/workflows/notifica.yml` (script in `push/invia.js`).
GitHub avvia le esecuzioni programmate con ore di ritardo, quindi si parte dal pomeriggio e lo script aspetta le 22 italiane. Oltre le 23:30 non invia.
Servono due secret del repository (Settings → Secrets and variables → Actions):

- `VAPID_PRIVATE_KEY`: la chiave privata delle notifiche
- `PUSH_SUBSCRIPTION`: il codice che l'app mostra in Impostazioni dopo aver attivato la notifica

Per una prova immediata: Actions → Notifica serale → Run workflow. Con "Solo controllo" non invia niente.
