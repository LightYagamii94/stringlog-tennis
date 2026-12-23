# StringLog Tennis v6

## Novità
- Nuova pagina **Statistiche**: ore giocate, incordature e durata media su tutte le racchette, con la durata media di ogni corda e di ogni tensione (barre ordinate dalla più lunga)
- I test si possono collegare a un'incordatura e mostrano le ore giocate con quella corda
- **Promemoria reincordatura** dalle impostazioni (⚙︎): avviso dopo un numero di ore di gioco e/o di giorni, con indicatori sull'incordatura attiva e sulla scheda della racchetta
- Tasto indietro di Android: chiude le finestre aperte e dalle pagine Test e Statistiche torna alle racchette invece di chiudere l'app
- **Tema scuro**: segue il telefono, oppure si sceglie Chiaro o Scuro nelle impostazioni
- Fino a **6 racchette**: dal pulsante "Gestisci" si aggiungono, rinominano ed eliminano
- Il backup include anche le impostazioni

## Versione 5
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

## Pubblicare una nuova versione
A ogni modifica di `app.js` o `styles.css` aumenta il numero `?v=` in `index.html` e `VERSION` in `sw.js` (devono essere uguali). Così il telefono non può caricare la pagina nuova con lo script vecchio.

## Dati
I dati continuano a essere salvati nel browser con la stessa chiave della v2, così l'aggiornamento non azzera lo storico. I test sono salvati nello stesso archivio e i backup delle versioni precedenti restano ripristinabili.
