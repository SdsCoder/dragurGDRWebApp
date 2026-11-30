# Test della scheda

Batteria automatica: apre `index.html` in un browser senza finestra, la usa come un giocatore e controlla che i conti tornino e che niente esca dallo schermo.

```sh
sh tests/run.sh
```

Serve Node.js con Playwright (`npm i playwright` e `npx playwright install chromium`). Alla fine stampa ogni controllo con OK o FAIL e il totale (es. `105/105 OK`).

Cosa copre: i quattro personaggi, effetti combinati (condizioni, pozioni, oggetti), Fine round e Fine scena, Annulla/Ripeti, persistenza dopo la ricarica, inventario (gruppi, quantità, scheda azioni), incantesimi e schermata di lancio (conferma sull'ultimo pulsante utile, dadi, Pelle di Pietra, Armatura Mentale), riposo e Dormi con i DTM, barra dei comandi e tratto, Upgrade con conferma dei PE, testi delle abilità uniformati, libri con pagine, Annulla/Ripeti dopo la ricarica, borsa, backup, testi lunghi a 390 e 320 px.
