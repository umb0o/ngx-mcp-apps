# Lavorare con il modello

## Seguire il modello mentre l'app è aperta

Il risultato di un tool arriva all'app una volta sola, quando l'app si apre. Perché il modello possa continuare a
scrivere in un'app già aperta, fagli chiamare un tool normale che salva i dati sul tuo server, e fai seguire all'app
quello stato:

```ts
// The model calls `write_note`; the app reads `read_note` every second
protected readonly note = this.mcp.pollServerTool('read_note', { intervalMs: 1000, guard: isNote });
```

Sul server marca il tool di lettura come riservato all'app (`_meta: { ui: { visibility: ['app'] } }`), così il
modello non lo vede.
`pollServerTool` va chiamato in un injection context (l'inizializzatore di un campo o il costruttore), oppure gli
passi `{ injector }`.

Per rispondere al modello:

```ts
await this.mcp.updateModelContext('The user is on exercise 3'); // silent, read on the model's next turn
const sent = await this.mcp.sendMessage('I am done'); // a chat message; false if the host refuses
```

Gli host possono chiedere all'utente di confermare `sendMessage` oppure rifiutarlo. In Claude per Android si risolve
con `true` ma mette soltanto il testo nella casella della chat: è l'utente a premere invio. Preferisci
`updateModelContext` e lascia che sia l'utente a scrivere nella chat.

## Dove vive lo stato

Sul tuo server MCP, mai nell'app. Il server possiede i dati (una partita, un documento, i progressi di chi studia), li
salva dopo ogni modifica e, con più utenti, li divide per utente, che ricava dal token di accesso. L'app mostra
soltanto quello stato e manda le azioni dell'utente con i tool riservati all'app.

- **Una chat nuova non ricorda niente, e non ne ha bisogno.** Il tool che apre l'app carica dal server lo stato
  dell'utente, così l'app si apre dove l'utente l'aveva lasciata, in qualunque chat e su qualunque dispositivo.
- **La memoria dell'app non dura.** In Claude il riquadro ha un'origine diversa in ogni conversazione (un indirizzo
  come `https://<hash>.claudemcpcontent.com`), quindi `localStorage` e simili ripartono vuoti ogni volta.
- **Mai segreti nell'app.** Il suo HTML viene consegnato all'host e chiunque può leggerlo. Chiavi API, credenziali
  del database e token restano sul server; l'app ci arriva con `callServerTool`.

## Cosa legge il modello

Tutto quello che il modello legge si paga in token a ogni turno della chat. Dagli poco, e lascia che chieda di più.

- **`content` è per il modello, `structuredContent` è per l'app.** In Claude per Android (1.261124.19, novembre 2026)
  al modello arriva solo il `content` del risultato di un tool; `structuredContent` e `_meta` arrivano all'app e non
  al modello. Così il server può mandare all'app i dati completi e al modello una frase o due.
- **Metti i dati per l'app in `structuredContent`, non in risorse incorporate.** Claude per Android passa all'app una
  risorsa incorporata (`{ type: 'resource', … }`) come testo (`[Resource from … at …]` seguito dal contenuto): il
  `mimeType` si perde, e quel testo arriva anche al modello. Vedi [A2UI dentro una MCP App](a2ui.html).
- **Dai al modello tool stretti per leggere di più.** Un tool che restituisce una lezione, un capitolo o le righe che
  corrispondono a una ricerca costa una frazione di uno che restituisce tutto.
- **Tieni brevi le descrizioni dei tool.** Il modello legge descrizione e schema di input di ogni tool che vede, a
  ogni turno: in uno dei nostri server 17 tool con descrizioni lunghe facevano circa 30.000 caratteri. I tool
  riservati all'app (`visibility: ['app']`), per la specifica, non vengono offerti al modello.

## Chi fa partire il turno del modello

L'utente. L'app non può far rispondere il modello: `updateModelContext` aggiunge contesto per il turno successivo, e
`sendMessage` in Claude per Android riempie soltanto la casella della chat. Quindi dividi il lavoro per velocità:

- **Quello che deve essere veloce gira nell'app**, con il server che tiene lo stato: un gioco in tempo reale, un
  trascinamento, un modulo.
- **Il modello interviene ogni tanto**, quando l'utente manda un messaggio: legge un riassunto, decide (una mossa,
  una tattica, una correzione) e chiama un tool. L'app aperta segue il server con `pollServerTool`, come sopra.

Un gioco a mosse funziona un turno alla volta; un gioco in tempo reale può lasciare al modello la strategia tra un
tempo e l'altro, mentre l'app gioca.

## Controllare i tuoi dati

I messaggi del protocollo li controlla la libreria. Per i dati che manda il tuo server, passa una guard: va bene
qualsiasi `(value: unknown) => value is T` (scritta a mano, generata da typia, un `is` di valibot...). Il tipo viene
dedotto da lì.

```ts
interface Note {
  id: number;
  text: string;
}
const isNote = (v: unknown): v is Note =>
  isObject(v) && typeof v['id'] === 'number' && typeof v['text'] === 'string';

note = this.mcp.pollServerTool('read_note', { guard: isNote }); // Signal<Note | undefined>
opened = this.mcp.structuredContentAs(isNote); // Signal<Note | undefined>
```

Con `pollServerTool`, un valore non valido viene scartato e registrato nel log, e il signal tiene l'ultimo valore
valido. `structuredContentAs` vale `undefined` finché il risultato della chiamata al tool non supera la guard.
