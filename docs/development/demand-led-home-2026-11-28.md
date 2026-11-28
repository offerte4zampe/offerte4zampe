# P3-COMMERCIAL-DEMAND-01 — vetrina guidata dalla domanda

Priorità P2 (miglioramento funzionale misurabile). Richiesta e autorizzazione del proprietario: selezionare prodotti effettivamente cercati e pubblicare il lavoro autorizzato fino al risultato verificabile.

## Evidenza iniziale
La homepage privilegia ribassi/confronti verificati, con diversità di marca. Prodotti ricorrenti di famiglie cercate possono rimanere fuori dalla prima selezione. Il ranking non misura la domanda del mercato.

Fonti osservate28/11/2026, precisione giorno:
- https://www.trovaprezzi.it/ sezione prodotti più cercati alimenti cani/gatti: Monge Sterilised pollo/trota, Monge Adult gatto pollo, BWild Adult anatra/patate, Prolife Sensitive Medium/Large maiale/patate.
- https://www.trovaprezzi.it/prezzi_cani-gatti.aspx prodotti popolari: Gemon Maxi Adult pollo/riso15kg.
Sono segnali di popolarità del comparatore, non volumi Google, posizioni universali o vendite. La popolarità è della famiglia; i formati vengono scelti dal nostro catalogo. Nessun prezzo del concorrente viene importato o pubblicizzato come nostro risparmio.

## Modifica
Vetrina SSR e JS prima dei social, massimo sei prodotti esistenti selezionati tramite GTIN esatto e massa verificata esatta, senza cambiare il matching. Identità canonica verificata obbligatoria, no conflitti quantità, nessuna sostituzione basata solo sul nome. Una riga per prodotto, minimo prezzo osservato tra i negozi ammessi freschi. Pulsante principale diretto al negozio tramite il redirect esistente /go/ID?from=home (target_blank, sponsored/nofollow/noopener/noreferrer); resta il pulsante secondario al confronto. Non richiede un passaggio obbligatorio nella scheda per chi vuole già riordinare. Conteggio negozi distinti ricalcolato dopo i filtri. Eventuale risparmio ricalcolato contro il secondo prezzo di un altro negozio sullo stesso formato, spedizione esclusa. Un solo negozio non viene presentato come confronto.

Elenco: Monge Sterilised pollo1,5kg; Gemon Maxi Adult pollo/riso15kg; Prolife Sensitive Medium/Large maiale/patate10kg; Monge Sterilised trota1,5kg; Monge Adult gatto pollo1,5kg; BWild Adult anatra/patate12kg.

Le prove di domanda scadono28/12/2026,00:00UTC. I prezzi richiedono il gate12ore e fonte sana già esistente. SSR e JS nascondono prove scadute; JS ricontrolla anche su cambio visibilità e ogni60secondi per schede lasciate aperte. Nessun prezzo inventato, countdown o sconto senza prova. Nessuna dieta veterinaria nella vetrina generalista. Se un prodotto esatto sparisce la vetrina si riduce, senza sostituzioni silenziose.

## Misurazione
Nuovo evento aggregato demand_select per clic sui link marcati della vetrina. Usa il consenso statistico e rispetta DNT/GPC; nessun evento senza consenso e nessuna richiesta analytics artificiale in produzione. Non identifica SKU, non rappresenta clic merchant né commissione. Gli outbound esistenti restano separati: il pulsante diretto usa la telemetria first-party con page=home, sempre subordinata al consenso, senza doppio evento browser. Prima rilevazione dopo il deploy: contare demand_select e merchant_click dove disponibili, mantenendo ignoto il fatturato non confermato. Il traffico attuale ridotto non consente promesse di conversioni.

## Test e regressioni
-18test homepage/merchandising, inclusi7nuovi: quantità/GTIN/identità, duplicati negozio, dati fonte vecchi/falliti, expiry/futuro, SSR idempotente e prezzo senza sconto, competitor non verificato escluso dal risparmio.
-7test metrics e controlli GA4/consenso: evento solo su prodotto interno marcato e dopo consenso.
-Replay snapshot reale:6SKU; conteggi negozi2/2/2/3/3/1. Offerte home precedenti e daily_pick invariati. Catalogo, URL affiliati e matching non modificati.
-Browser CI esteso: orologio browser, link e CTA, navigazione scheda, overflow mobile, vetrina che sparisce a scadenza o dopo12ore nella scheda già aperta.
-Revisione indipendente: nessun blocco produttivo rilevato; risolte osservazioni su orologio del test e stale/expiry a scheda aperta. Risolto anche il limite della prova concorrente che scade prima: demand_valid_until è il minimo fra tutti i timestamp offerta e fonte contati +12ore. Test asimmetrico dedicato. Esiti finali CI e HTTP/browser pubblici da allegare dopo rilascio.

## Rischi e rollback
La domanda è un indicatore esterno limitato al comparatore e può cambiare: scadenza esplicita, riverifica necessaria. Maggior peso di Monge dipende dai segnali raccolti, non dalla commissione. Il costo totale dipende dalla spedizione e non è dichiarato universalmente minimo. Revert di questa PR e normale rigenerazione del catalogo per rimuovere vetrina/evento; nessun dato commerciale migrato e nessuna modifica a segreti, contratti, Brevo o PRICE_TRACKING_ENABLED.
