# Dalla pagina di marca al comparatore

Il28novembre il pulsante principale pubblico di /marca-farmina restituisce href /marca-farmina: resta sulla stessa pagina. Il generatore produceva un’autoreferenza e la normalizzazione dei brand riscrive anche una query solo marca verso la landing, impedendo di usare quel filtro come accesso completo.

Il generatore ora produce un comando esplicito data-brand-search con /confronta-cibo?brand=VALORE, usando urlencode per il valore ed escaping HTML per la label. La normalizzazione mantiene i normali collegamenti editoriali alle landing canoniche; soltanto l’attributo reale del comando preserva il filtro. Un titolo contenente la stessa stringa o data-brand-search-label non aggirano la regola. I link esterni non vengono modificati. Nessuna nuova pagina o modifica a canonical/robots delle landing. La vista filtrata mantiene la politica noindex/follow già esistente nel Worker.

Replay completo sullo snapshot07:44UTC:265pagine marca pubblicate. Dopo generazione e normalizzazione cambiano soltanto i265pulsanti; schede, prezzi, disponibilità, URL prodotto, inventario marche e collegamenti homepage restano identici. Farmina è il caso pubblico riprodotto; la correzione è comune al generatore. Non sono modificati brand alias, identità prodotto o URL affiliati.

Verifiche locali:13 Python mirati,383 Python completi nella branch autonoma,2test Worker (query sola marca e marca+testo) passano. Il browser smoke include apertura Farmina, click reale del comando e filtro Farmina applicato alle schede; conserva anche le verifiche Monge BWild della PR118. CI finale obbligatoria; verifica pubblica dopo rilascio, senza dichiarare risultati SEO prima di osservarli.

Rischio: perdere l’intento di ricerca in future riscritture; marker esplicito, idempotenza e regressioni su attributi falsi lo controllano. Rollback: revert della PR e rigenerazione delle pagine. Nessuna modifica a segreti, merchant, prezzi, condizioni di spedizione o flag Amazon.

La scansione accetta il case HTML e i caratteri > dentro attributi quotati; esclude elementi custom come a-card. Il confronto old/new su1041documenti HTML esistenti non marcati non produce differenze inattese. Le regressioni distinguono attributo effettivo, titolo e nomi di attributo simili.
