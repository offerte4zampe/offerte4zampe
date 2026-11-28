# URL primari nelle liste strutturate delle marche

L’audit delle pagine esistenti trova riferimenti ItemList a precedenti URL prezzi-GTIN, mentre il titolo della stessa scheda visibile collega la pagina canonica /prodotto/slug. Non si deduce da questo una causa dell’esclusione da Google né si dichiara formalmente invalido ogni URL precedente: si allineano le destinazioni principali per rendere coerenti markup e schede.

Ogni ListItem ora usa l’URL assoluto HTTPS della stessa pagina /prodotto/slug resa dal titolo della card. Slug assenti, non stringa, esterni o con parametri non generano un prodotto inventato nella lista; una lista vuota è omessa. Il resto dei dati strutturati, compresi nomi, posizioni e breadcrumb, resta invariato sul catalogo corrente. Nessun nuovo tipo schema o promessa di rich result.

Replay prima/dopo sullo stesso input:265pagine marca,4821elementi,154riferimenti non primari→0. L’audit iniziale sul precedente snapshot ne contava153; il catalogo successivo è diverso, quindi le due misure non sono intercambiabili. Tutto l’HTML fuori dai blocchi strutturati è identico, inclusi prezzi, stock, schede, pulsanti e link affiliati. Sono normalizzati anche i riferimenti canonici prima relativi a URL assoluti.

389Python completi passano; test negativi sui collegamenti assenti/esterni e browser esteso per corrispondenza uno-a-uno con i titoli visibili. Revisione indipendente, CI finale e verifica pubblica richieste prima della chiusura. La modifica si appoggia alla PR119, senza modificarne l’intento del pulsante.

Rischio: dati senza collegamento di identità, esclusi dal markup anziché inventati. Rollback: revert della PR e rigenerazione delle pagine. Cataloghi, matching, prezzi, merchant, URL affiliati, segreti e flag Amazon invariati.
