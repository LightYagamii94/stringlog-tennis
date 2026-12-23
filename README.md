# StringLog Tennis v5

## Novità
- Le date di oggi sono quelle locali: prima, dopo la mezzanotte veniva proposta la data del giorno precedente
- Sessioni di gioco ordinate per data, anche se inserite in un secondo momento
- La data di rottura non può essere precedente a quella di incordatura, e le ore non possono essere registrate prima dell'incordatura
- L'incordatura attiva mostra da quanti giorni è montata
- Backup e ripristino riuniti in un'unica sezione, con la data dell'ultimo backup e un avviso se ne è passato più di un mese
- Se il salvataggio sul dispositivo non riesce (memoria piena o navigazione privata) viene mostrato un avviso
- Ripristino più robusto con backup danneggiati o modificati a mano
- Con rete lenta l'app si apre dalla copia salvata dopo pochi secondi, e la cache non salva più pagine d'errore

## Versione 4
- Nuova sezione **Test**, raggiungibile dalla barra in basso, con due schede: **Corde** e **Tensioni**
- Ogni test registra la corda o la tensione provata, con calibro, racchetta e voto da 1 a 5 facoltativi
- Diario di note datate per ogni test: si possono aggiungere, modificare ed eliminare
- Test e note sono modificabili ed eliminabili, e inclusi nel backup JSON
- Sul telefono il tasto **Backup** apre il menu di condivisione: scegliendo **Drive** il backup viene salvato su Google Drive. Dove la condivisione non è disponibile (ad esempio su computer) il file viene scaricato come prima

## Versione 3
- Modifica dell'incordatura attiva
- Eliminazione dell'incordatura attiva con conferma
- Modifica delle incordature nello storico
- Eliminazione delle incordature nello storico
- Modifica di ogni singola sessione di gioco
- Correzione di ore, minuti, data e note delle sessioni già registrate
- Eliminazione di sessioni inserite per errore
- Compatibilità con i dati delle versioni precedenti

## Dati
I dati continuano a essere salvati nel browser con la stessa chiave della v2, così l'aggiornamento non azzera lo storico. I test sono salvati nello stesso archivio e i backup delle versioni precedenti restano ripristinabili.
