# Codici sconto — 29 ottobre 2026

Solo codici provati nel carrello: fonte ufficiale, prova positiva su prodotto/variante specifici, condizioni e scadenza esplicite. publication_allowed indica l'autorizzazione editoriale alla pubblicazione di un codice pubblico, non remunerazione del network. Link diretti alle selezioni ufficiali, nessun tracking affiliato inventato.

## Prove reali
FC20: Forcepet Cat Adult Sterilised Digestive Soft patè 85 gr, Orata, 1 confezione: 1,50 → 1,20 €, sconto 0,30 €, codice visibile nel carrello.
LILY20: Snack Treats 70 gr Chicken Bites, 1 confezione: 3,48 → 2,79 €, riduzione osservata 0,69 € (arrotondamento del negozio). Carrello misto con Forcepet da 1,50 €, rimasto escluso da LILY20: totale 4,29 €.
Nessun acquisto. La prova non garantisce ogni variante né cumulabilità. Articoli di prova rimossi.

Fonte https://www.bauzaar.it/pages/promozioni: 20% sulle rispettive marche, senza minimo dichiarato, non cumulabile, scorte limitate, scadenza 31/10.
Non pubblicati ISOLA50 (futuro e non testato), FREE (richiede account primo ordine idoneo), Paco (ancora da testare).

## Mantenimento
verified_at usa conservativamente l'inizio UTC del giorno di prova; non è un'ora esatta inventata.
Visibilità limitata al minore fra scadenza, recheck_after e 48h dalla prova. Errori, dati incompleti, prove future o senza riduzione: esclusione. Il generatore non rinnova mai una prova.
Nuove verifiche richiedono browser e lettura del carrello, nessuna simulazione tramite chiamate HTTP nascoste. Il checkout del negozio resta il riferimento finale.
Rigenerazione ogni sei ore con workflow coupons.yml, controllo data anche nel browser ogni minuto. Automazione quotidiana al mattino Europe/Rome: controlla fonti e carrello, aggiorna solo dopo prova, esclude blocchi. Nessuna sottoscrizione, messaggio, acquisto o invio marketing.

5 test Python mirati locali passati; CI mobile e deploy da registrare a pubblicazione conclusa.

## 6 novembre 2026
MP20 (Bauzaar): prova nel carrello su due confezioni di biscotti Monopro Dog Adult All Breeds Grain Free 100 g, Tacchino, variante 56819967164741. Riga da 6,00 € a 4,80 €, sconto visibile 1,20 €. Articoli e codice rimossi a fine prova. Fonte: https://www.bauzaar.it/pages/promozioni — Monopro −20%, senza minimo, non cumulabile, fino al 13 novembre e a esaurimento scorte. Nuovo controllo entro il limite di 48 ore dalla data registrata.


## 7 novembre 2026 — audit fonti, sospensioni e policy

- **FC20 e LILY20**: marcati `expired` e `publication_allowed: false`; la scadenza ufficiale registrata era il 31/10/2026. Nessun rinnovo della prova.
- **MP20**: unica prova positiva recente ancora valida. Il sito Bauzaar continua a mostrare MP20 al -20% su Monopro fino al 13/11, senza spesa minima, non cumulabile e con scorte limitate. La prova del 06/11 (2 × biscotti Monopro Tacchino 100 g, variante 56819967164741: 6,00 € → 4,80 €) resta invariata; `verified_at` non è stato rinnovato. `recheck_after` resta 08/11/2026 00:00 UTC.
- **CIOTOLA30 (Hygge)**: non provato nel carrello, quindi sospeso dalla pubblicazione. Rimossa l'eccezione `partner_provided`: il generatore pubblica esclusivamente righe `cart_tested` con prova positiva e limite massimo di 48 ore. I test Python e browser sono stati allineati a questa regola.
- **Nuovi candidati Bauzaar, non pubblicati**: STY20 (-20% Stuzzy) e PP20 (-20% Purina Pro Plan), entrambi indicati fino al 13/11, senza minimo, non cumulabili e con scorte limitate; RELAX (-25% cucce, non cumulabile, senza scadenza espressa); BZR20 (-20% sul primo ordine dei brand esclusivi, richiede login/registrazione e non è cumulabile). Tutti attendono prova reale nel carrello.
- **Conflitto Bauzaar**: per Fish4Dogs la descrizione e il pulsante indicano FD20, mentre il riquadro copiabile mostra FC20. Registrato come `source_conflict`, escluso fino a chiarimento e prova.
- **Paco**: la pagina ufficiale elenca SCORTA3 (3% da 150 €), SCORTA4 (4% da 200 €), SCORTA5 (5% da 250 €), non cumulabili e senza scadenza indicata. La pagina prodotto The Red Oak indica RED3 (-2 € sul formato 2 kg) e RED8 (-8 € sul formato 12 kg). Tutti registrati come candidati non verificati. WPACO5 (-5% primo ordine) è escluso perché l'uso comporta l'iscrizione alla newsletter, vietata dalle istruzioni di questo controllo.
- **Isola dei Tesori**: le pagine pubbliche di promozione cane/gatto mostrano sconti sui prodotti ma non espongono un codice coupon testuale; nessun codice nuovo inserito.
- Nessun nuovo test nel carrello: in questa esecuzione non era disponibile una sessione browser interattiva autorizzata per i negozi. Non sono stati creati account, effettuate iscrizioni, completati acquisti o inviati messaggi. Nessun `verified_at` è stato modificato.
- Fonti ufficiali consultate: Bauzaar https://www.bauzaar.it/pages/promozioni ; Isola https://www.isoladeitesori.it/promozioni/promozioni-cane/ e https://www.isoladeitesori.it/promozioni/promozioni-gatto/ ; Paco https://www.pacopetshop.it/it/cms/3/codici-sconto-e-promozioni-di-paco e https://www.pacopetshop.it/it/the-red-oak/5278-the-red-oak-maiale-e-mele-grain-free-per-cani.htm .

## 8 novembre 2026 — prova reale MP20

Browser Bauzaar: Monopro lo specialista Dog Adult All Breeds Biscotti Grain Free 100 gr, Tacchino, variante 56819967164741, 1 confezione. Prezzo prima 3,00 EUR; dopo inserimento MP20 2,40 EUR; riduzione visibile 0,60 EUR con MP20 sulla riga. Nessun acquisto; codice rimosso e carrello confermato vuoto. Fonte promozioni: Monopro -20%, senza minimo, fino al 13/11. Osservato inoltre WE65 (-6 EUR da 69 EUR, indicato fino alle 23:59), non testato e non pubblicato. Conflitto FD20/FC20 ancora presente. Questa registrazione non rinnova verified_at: pubblicazione, rigenerazione, test e verifica deploy ancora da completare. Nessuna verifica odierna dei pannelli affiliati, Isola o Paco.

## 10 novembre 2026 — rinnovo MP20

Prova reale nel browser: Monopro biscotti Dog Adult All Breeds Grain Free 100 g, Tacchino, variante 56819967164741, 1 confezione; 3,00 → 2,40 EUR, MP20 visibile sulla riga e sconto 0,60 EUR. Codice e articolo rimossi; carrello vuoto confermato. Nessun acquisto. Fonte ufficiale Bauzaar conferma -20%, senza minimo, non cumulabile, scorte limitate, scadenza 13/11. verified_at conservativo 10/11 00:00 UTC; esclusione dal 12/11 00:00 UTC. Link esistenti e CIOTOLA30 conservati. Otto test coupon passati e pagina rigenerata con 2 schede. Fixture storica dei test isolata dal rinnovo dei dati reali. Fonti pubbliche Paco e Isola consultate; candidati senza nuova prova restano esclusi. Pannelli affiliati non verificati. CI e deploy ancora da confermare.

## 12 novembre 2026 — scadenza della verifica MP20

MP20 escluso automaticamente dal 12/11 00:00 UTC per raggiungimento delle 48 ore; controllo HTTP pubblico conferma assenza della scheda MP20 e presenza di CIOTOLA30. Nessun rinnovo di verified_at e nessuna nuova prova nel carrello effettuata. Fonte Bauzaar continua a dichiarare la promozione fino al 13/11: questo non rinnova l'evidenza. Otto test coupon superati; rigenerazione locale include solo CIOTOLA30. Nessuna modifica alla pagina necessaria: esclusione già online. Fonti pubbliche Isola e Paco consultate; rilettura dettagli Paco bloccata da HTTP 403. Pannelli affiliati non verificati e candidati non testati ancora esclusi. Nessun acquisto, account, newsletter o messaggio.

## 18 dicembre 2026 — GR20

Prova nel carrello Bauzaar su Grandorf Dog Adult All Breeds 400 g, Manzo e tacchino, variante 56820042367301, 6 × 400 g. Prezzo da 21,30 € a 17,04 €, sconto di 4,26 € visibile sulla riga. Codice e articolo rimossi, senza acquisto. Fonte ufficiale: https://www.bauzaar.it/pages/promozioni. Sconto non cumulabile, senza minimo, fino al 29 dicembre e a esaurimento scorte. Termine della prova il 20 dicembre alle 00:00 UTC. Gli altri candidati restano esclusi in assenza di prova.

## 20 dicembre 2026 — nuova prova GR20

Nel carrello Bauzaar, una confezione Grandorf Dog Adult All Breeds Manzo e tacchino, 6 × 400 g, variante 56820042367301, è passata da 21,30 € a 17,04 €. GR20 ha applicato 4,26 € di sconto prima della spedizione. Codice e articolo rimossi, senza acquisto. La pagina promozioni Bauzaar indica il termine del 29 dicembre, scorte limitate, nessun minimo dichiarato e nessuna cumulabilità. La prova è valida fino al 22 dicembre alle 00:00 UTC secondo la finestra conservativa di 48 ore. Gli altri candidati restano esclusi in assenza di prova.

## 22 dicembre 2026 — prova GR20

Grandorf Dog Adult Manzo e tacchino 6 × 400 g, variante 56820042367301, da 21,30 € a 17,04 € prima della spedizione. Sconto GR20 di 4,26 € visibile nel carrello. Rimosso il codice e il prodotto. Nessun acquisto. Bauzaar indica nessuna spesa minima, non cumulabile, fino al 29 dicembre e a esaurimento scorte. Prova valida fino al 24 dicembre alle 00:00 UTC.

## 23 dicembre 2026 — EDG20 e controllo delle fonti

Prova reale nel browser autorizzato Bauzaar: Edgard & Cooper Cat Kitten Patè Grain Free 85 gr, Anatra e pollo, variante 56961247772997, minimo prodotto 16 confezioni da 85 g. Carrello inizialmente vuoto; prezzo della riga 21,12 € prima del codice e 16,96 € dopo EDG20, presente sulla riga e nel riepilogo. Riduzione osservata 4,16 €, con arrotondamento unitario del negozio da 1,32 € a 1,06 €. Nessun acquisto o accesso al checkout. Rimosso EDG20, il totale è tornato a 21,12 €; poi rimossi gli articoli e confermato il carrello vuoto.

Fonte ufficiale letta nel browser: https://www.bauzaar.it/pages/promozioni — EDG20 −20% sui prodotti Edgard & Cooper, nessuna spesa minima dichiarata per la promozione, scorte limitate, termine 29/12 senza ora espressa. La cumulabilità non è stata provata. Il minimo di 16 pezzi è del prodotto di prova e non una soglia di spesa del codice. Esclusione commerciale conservativa a inizio 29 dicembre Europe/Rome; la prova termina prima, il 25/12 alle 00:00 UTC, perché verified_at usa l'inizio UTC del giorno osservato. Nessun orario esatto del test inventato. GR20 conserva la prova del 22 dicembre e il limite 24/12 00:00 UTC; la sola rilettura della fonte non la rinnova. CIOTOLA30 conserva l'eccezione del titolare e l'etichetta Da riconfermare.

Altri codici Bauzaar osservati ma non provati: ESCL20 su Dag/Ket, ALT10 su Althea e QUI20 su N&D Quinoa, con termine dichiarato 29/12; RELAX resta da provare; BZR20 richiede primo ordine/account idoneo. Nessuna pubblicazione o rinnovo senza prova. Le fonti ufficiali Paco confermano SCORTA3/4/5 (3% da 150 €, 4% da 200 €, 5% da 250 €, ripetibili, non cumulabili, senza scadenza esplicita); WPACO5 resta escluso perché implica newsletter. Isola pubblicizza KIT5 extra5% sulle pagine dei kit O-life Puppy e Monopro Cat Sterilised: ambito completo, soglie e applicabilità non provati, quindi escluso. Fonti: https://www.pacopetshop.it/it/cms/3/codici-sconto-e-promozioni-di-paco ; https://www.isoladeitesori.it/prodotto/kit-alimentazione-premium-con-carne-fresca-o-life-puppy/olife-dog-125494-127062-138968.html ; https://www.isoladeitesori.it/prodotto/kit-alimentazione-monoproteica-grain-free-monopro-cat-sterilised/monopro-cat-141218-143822.html . Awin collegato ma account3126265 inattivo/sign_in_again: pannello non verificato, nessuna riconnessione o credenziale nuova.

Otto test coupon e verifiche dei confini48h superati; generatore e prove esistenti invariati. Pagina rigenerata e navigazione normalizzata dai sorgenti main correnti. CI del nuovo candidato da controllare; nessun merge o rilascio di produzione autorizzato da questo aggiornamento.


## 30 dicembre 2026 — nuove prove RELAX e SCORTA3

RELAX, nuova prova reale nel browser autorizzato il 30/12/2026 alle 07:02:56.559 UTC: Cuccia per cani da interno Solid Blu Fabotex, Blu Misura 55, variante 56819835339077, un pezzo. URL prodotto: https://www.bauzaar.it/products/divanetto-solid-fabotex?variant=56819835339077 . Prezzo già ribassato da 37,99 € a 34,19 € prima del codice; dopo RELAX la riga e il totale risultano 25,65 €, con sconto osservato di 8,54 €. Non sostituire l’arrotondamento del negozio con un calcolo teorico. Spedizione calcolata al checkout: importo ignoto. Tolto il codice, ritorno a 34,19 €; rimossa soltanto la riga aggiunta per la prova e carrello vuoto confermato alle 07:03:20.246 UTC. Nessun acquisto, nuovo account, iscrizione o accesso al pagamento.

SCORTA3, nuova prova reale nel browser autorizzato il 30/12/2026 alle 07:06:38.681 UTC: Royal Canin Size Health Nutrition Maxi Adult 5+, prodotto 1723, variante 2006, due sacchi da 15 kg, 2 × 99,39 € = 198,78 €. SCORTA3 visibile al 3%, sconto osservato di 5,96 €, totale 192,82 €. URL: https://www.pacopetshop.it/it/royal-canin/1723-royal-canin-size-health-nutrition-maxi-adult-5-crocchette-cane.htm . Carrello inizialmente vuoto; tolto il codice, ritorno a 198,78 €; rimossa soltanto la riga di prova con i due sacchi e carrello vuoto, 0 prodotti/0 €, confermato alle 07:07:01.190 UTC. Il carrello indica spedizione Gratis, ma il preventivo finale con indirizzo resta ignoto. Nessun checkout, acquisto, nuovo account o newsletter. SCORTA4 e SCORTA5 non provati e ancora esclusi. La precedente prova del 29 dicembre non è stata rinnovata tramite sola lettura della fonte: quella sopra è una nuova osservazione del carrello.

Fonti ufficiali rilette il 30/12: https://www.bauzaar.it/pages/promozioni conferma RELAX −25% sulle cucce, non cumulabile, scorte limitate e nessuna scadenza esplicita nella relativa scheda; https://www.pacopetshop.it/it/cms/3/codici-sconto-e-promozioni-di-paco conferma SCORTA3/4/5 alle soglie 150/200/250 €, uso ripetibile, non cumulabilità e nessuna scadenza commerciale esplicita. Per RELAX verified_at conservativo è 30/12 00:00 UTC e la visibilità termina il 01/01/2027 00:00 UTC; anche per SCORTA3 la nuova data conservativa è 30/12 00:00 UTC, termine 01/01/2027 00:00 UTC. expires_at e recheck_after per questi due codici rappresentano esclusivamente il limite editoriale della prova, non una scadenza inventata del negozio. Gli orari reali sono riportati sopra.

GR20 ed EDG20 sospesi come scaduti, senza rinnovare le prove del 22/23 dicembre. Corretto il solo cutoff commerciale GR20 a 28/12 23:00 UTC, inizio conservativo del 29 dicembre Europe/Rome poiché l’ora non era indicata. La fonte continua a mostrare il 29/12, senza nuova estensione osservata. CIOTOLA30 conserva integralmente l’eccezione del titolare, il link Awin e l’etichetta “Da riconfermare”. WPACO5 resta escluso perché implica newsletter; BZR20 richiede account primo ordine idoneo. KIT5 Isola ancora presente sulla pagina ufficiale https://www.isoladeitesori.it/prodotto/kit-alimentazione-monoproteica-grain-free-monopro-cat-sterilised/monopro-cat-141218-143822.html , ma ambito completo, condizioni e prova nel carrello non verificati: escluso. Nessun pannello affiliato privato verificato, nessuna nuova credenziale o comunicazione a partner.

Correzione minima del generatore: ogni scheda usa soltanto il logo esistente del proprio negozio validato in HOSTS; in assenza di asset mostra il nome, evitando il logo Bauzaar sulla scheda Paco. Nessun nuovo asset o link affiliato. Aggiunto un test di regressione per logo corretto, fallback senza immagine e rifiuto di negozi non ammessi. La frase del layout che annunciava una futura presenza di Paco è stata sostituita da una descrizione sempre valida delle prove nelle schede. Pagina rigenerata dal layout e dalla navigazione main correnti. Nessun merge o rilascio di produzione autorizzato da questo aggiornamento.

Validazione locale del candidato: 9 test coupon PASS, inclusa regressione logo; controlli positivi al clock reale del 30 dicembre e al clock dello snapshot corrente 30/12 06:15:56.893753 UTC; esclusione esatta al confine 48 ore e delle date future; tre sole schede attese. Header e navigazione footer derivati dal main, con la trasformazione Awin già prevista dal generatore, verificati. Fonte JSON non modificata dalla generazione. CI del nuovo commit da rileggere separatamente; nessun esito storico è promosso a prova corrente.
