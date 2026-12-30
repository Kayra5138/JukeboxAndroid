import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `Ultima build: ${when}`,
  lastBuiltUnknown: 'Ultima build: disponibile dopo aver installato il nuovo APK',

  sections: {
    sound: 'Audio',
    player: 'Lettore',
    miniPlayer: 'Mini lettore',
    tapes: 'Cassette',
    library: 'Libreria',
    downloads: 'Download e Scopri',
    data: 'I tuoi dati',
    views: 'Viste della libreria',
    experimental: 'Sperimentale',
    credits: 'Crediti',
    layout: 'Disposizione dello schermo',
    rows: 'Liste e righe',
    motion: 'Movimento e vibrazione',
    queue: 'Cosa suona dopo',
    lists: 'Liste',
    storage: 'Spazio',
    about: 'Informazioni',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: 'Aspetto', listening: 'Ascolto', other: 'Altro' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `Apre ${where}, dove si imposta.`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: 'Riordina',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: 'Salti di una cassetta',
  /** About: which build this is. */
  version: 'Versione',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: 'Fatto da altri e incluso nell’app, con la sua fonte. Una riga apre la sua pagina.',
    uses: { aero: 'Sfondo di Aero', sundown: 'Sfondo di Sundown', dorfic: 'Sfondo di DORFic', frost: 'Sfondo di Smerigliato', night: 'Sfondo di Notte', rain: 'Sfondo di Vetro di pioggia', abyss: 'Sfondo di Abisso', grove: 'Sfondo di Foresta', amber: 'Sfondo di Ambra', obsidian: 'Sfondo di Ossidiana', sakura: 'Sfondo di Sakura', seaglass: 'Sfondo di Aqua', citrus: 'Sfondo di Agrumi', recapType: 'Carattere del riepilogo' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: 'Con permesso' },
    edited: 'modificato qui',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: 'La foto di un amico',
  },
  categories: {
    waiting: (count) => `${format.number(count)} da decidere`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: 'Barra di scorrimento', note: 'La barra accanto a un elenco lungo, da afferrare per andare lontano in un colpo.', always: 'Sempre', moving: 'Durante lo scorrimento', never: 'Mai' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: 'Suggerimenti sotto un elenco', note: 'Sotto i brani di un elenco, altri della libreria che potrebbero starci, in base ai tag su cui l’elenco si basa.' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: 'Annulla dopo aver tolto', note: 'Per qualche secondo dopo che un brano è stato tolto da un elenco, lasciato andare dal lettore o scartato in Scopri, un pulsante per riaverlo.' },
  search: {
    open: 'Cerca nelle impostazioni',
    title: 'Cerca nelle impostazioni',
    placeholder: 'Una parola di qualsiasi impostazione',
    none: (query: string) => `Nessuna impostazione contiene «${query}».`,
  },
  language: {
    title: 'Lingua',
    note: 'La lingua dell’app. Non segue quella del telefono.',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: 'È attivo, quindi il vetro di questo tema è disegnato senza sfocatura, sotto una pellicola più densa che mantiene leggibile il testo. Si può disattivare in Impostazioni › Movimento e vibrazione.',
    title: 'Tema',
    open: 'Colori, vetro o un tema tutto tuo.',
    note: '«Sistema» segue la modalità chiara o scura del telefono.',
    pair: {
      light: 'In modalità chiara',
      dark: 'In modalità scura',
      note: 'I due temi tra cui «Sistema» si alterna, come fa il telefono.',
    },
    corners: {
      title: 'Angoli',
      note: 'Quanto sono arrotondati schede, pulsanti e barre. Le copertine hanno un’impostazione propria qui sotto; pulsanti e immagini tondi restano tondi.',
      steps: { sharp: 'Squadrati', slight: 'Leggeri', normal: 'Normali', round: 'Rotondi', rounder: 'Molto rotondi', roundest: 'Ancora più rotondi', fullest: 'Rotondissimi' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: 'Angoli delle copertine',
      note: 'Quanto sono arrotondate le copertine e le altre immagini di ciò che suona, a parte schede e pulsanti.',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: 'Mostra solo il tema in uso', show: 'Mostra tutti i temi' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: 'Segui il chiaro e lo scuro del telefono',
      note: 'Scegli un lato, poi tocca un tema per quel lato.',
      side: { light: 'Per il chiaro', dark: 'Per lo scuro' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: 'Un tema scuro di giorno o chiaro di notte: nessuno te lo impedisce, te lo segnaliamo solo.',
      /** What a screen reader says of a theme on a side. */
      used: { light: 'In modalità chiara', dark: 'In modalità scura' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: 'Modifica il tema personalizzato',
    plainGlass: { title: 'Sfondo vetro semplice', note: 'I temi in vetro mostrano una sfumatura delicata nei loro colori invece di una foto o del cielo della copertina.' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: 'Un tema diverso ogni volta',
      note: 'A ogni apertura dell’app, un tema a caso tra quelli che spunti.',
      tick: 'Spunta i temi',
      done: 'Fatto',
      all: 'Tutti',
      none: 'Nessuno',
      now: 'Cambia ora',
      split: (light: number, dark: number) => `${light} chiari · ${dark} scuri`,
      empty: 'Spunta almeno un tema perché serva a qualcosa.',
    },
  },
  customTheme: {
    open: 'Colori del tema personalizzato',
    openNote: 'Scegli uno sfondo e un colore d’accento per il tema «Personalizzato». Tutto il resto viene ricavato da questi.',
    preview: 'Anteprima',
    background: 'Sfondo',
    accent: 'Accento',
    surface: 'Schede',
    automatic: 'Automatico',
    automaticNote: 'Ricavato dallo sfondo',
    presets: 'Colori suggeriti',
    hue: 'Tinta',
    saturation: 'Saturazione',
    lightness: 'Luminosità',
    degrees: (value) => `${value}°`,
    hex: 'Codice colore',
    nudged: (colour) => `Mostrato come ${colour}, così che tutto ciò che c’è sopra resti leggibile.`,
    note:
      'I colori del testo vengono ricavati da questi, così che sia sempre leggibile. Per lo stesso motivo un colore che scegli potrebbe essere reso un po’ più chiaro o più scuro.',
    use: 'Usa questo tema',
    reset: 'Ripristina',
    sample: {
      title: 'Titolo del brano',
      line: 'Artista · Album',
      chip: 'Casuale',
      button: 'Riproduci',
    },
  },

  tags: { note: 'Informazioni sui brani e copertine degli album' },
  favoritesShown: { title: "Preferiti", note: "Una lista sempre presente, i più recenti in alto, riempita da un cuore nel lettore e da Aggiungi ai Preferiti nel menu di un brano. Disattivati, i tre sono nascosti e il contenuto resta." },
  listButton: {
    title: 'Pulsante Aggiungi a una lista',
    note:
      'Un pulsante nel lettore che aggiunge il brano in riproduzione a una delle tue liste, senza passare dal suo menu.',
  },
  autoplaySizes: { title: 'Brani simili alla volta', library: 'Dalla tua libreria', fresh: 'Nuovi da Discover', note: 'Quanti ne vengono aggiunti a ogni riempimento della coda, per «Continua con canzoni simili» e per un brano riprodotto con brani simili. Ogni brano nuovo è un download. Misto prende tre quarti di ciascuno.' },
  tap: {
    title: 'Quando tocchi un brano',
    note: 'Cosa suona dopo un brano toccato in Tracks o nei risultati di ricerca.',
    sheetNote: 'Play e Shuffle sopra un album o una lista, Shuffle all e Discover non cambiano. Il menu di ogni brano ha «Riproduci con brani simili» e «Riproduci solo questo» per una volta.',
    list: { label: 'Il resto della lista', note: 'I brani successivi, nell’ordine mostrato.' },
    shuffled: { label: 'Il resto della lista, in ordine casuale', note: 'Prima questo, poi gli altri della lista a caso.' },
    similar: { label: 'Brani simili', note: 'Questo, poi un gruppo di brani simili dalla tua libreria o da Discover, come scegli. Dopo, la coda continua come dice «Continua con canzoni simili».' },
    only: { label: 'Solo quel brano', note: 'Niente dopo, a meno che «Continua con canzoni simili» ne aggiunga.' },
    source: { title: 'Brani simili da', note: 'Da dove arrivano i primi brani dopo quello toccato. Dopo, decide «Continua con canzoni simili».' },
    everywhere: { title: 'Anche in album e liste', note: 'Anche quando tocchi un brano nella pagina di un album, una lista, un artista o una cartella. Spento, suonano nel loro ordine.' },
  },
  autoplay: {
    title: 'Continua con canzoni simili',
    note: 'Quando la coda sta per finire, in fondo vengono aggiunte canzoni simili a quelle che stavi ascoltando.',
    sheetNote: 'Si aggiungono alcune canzoni prima della fine, così proseguono come il resto della coda, anche a schermo bloccato. Mai con la ripetizione attiva.',
    off: {
      label: 'Disattivato',
      note: 'Non viene aggiunto nulla. La musica si ferma alla fine della coda.',
    },
    library: {
      label: 'Dalla tua libreria',
      note: 'Scelte in base a tag, artisti e a ciò che ascolti insieme. Funziona offline.',
    },
    fresh: {
      label: 'Canzoni nuove',
      note: 'Canzoni che non hai ancora, trovate da Scopri. Usa la rete e scarica da YouTube come Scopri, e segue la sua impostazione del Wi-Fi.',
    },
    mixed: {
      label: 'Mix',
      note: 'Due dalla tua libreria, poi una nuova. Le nuove usano la rete e i download da YouTube come Scopri, e seguono la sua impostazione del Wi-Fi.',
    },
  },
  downloads: {
    listen: { title: 'Brani ascoltati e non tenuti', note: 'Eliminati dopo questi giorni dal download, a meno che non li tieni: con il cuore, in una lista o dal loro menu.', days: (days) => oneOrMany(days, '1 giorno', `${format.number(days)} giorni`)  },
    note: 'Cosa si sta scaricando, cosa è in attesa e cosa è finito.',
    button: {
      title: 'Pulsante mobile dei download',
      note: 'Un pulsante rotondo sopra l’app mentre c’è qualcosa in download, e per qualche minuto dopo. Toccalo per vedere a che punto è.',
    },
    check: {
      title: 'Cerca un downloader di YouTube più recente',
      note: 'Al massimo una volta al giorno, e solo quando apri Download o scarichi qualcosa, Jukebox chiede a GitHub qual è l’ultima versione di yt-dlp. Non viene inviato niente su di te o sulla tua libreria, e non viene scaricato niente finché non lo dici tu.',
    },
  },
  discover: { note: 'Quanto è lunga la lista, ogni quanto viene rifatta e cosa è stato scartato.' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: 'Aspetto del lettore', open: 'Cosa appare al posto della copertina e cosa si muove con la musica.' },
  coverLook: {
    songs: 'Brani',
    tapes: 'Cassette',
    cover: 'Copertina',
    record: 'Vinile',
    cassette: 'Cassetta',
    note: 'Cosa appare nel lettore al posto della copertina. Un vinile gira mentre suona; una cassetta avvolge il nastro da una bobina all’altra man mano che la parte va avanti. Con «Riduci le animazioni» entrambi restano fermi.',
    tonearm: 'Braccio',
    tonearmNote: 'Un braccio sopra il vinile, la cui puntina va dal bordo all’etichetta man mano che il brano avanza.',
    motion: 'Con la musica',
    none: 'Niente',
    spectrum: 'Spettro',
    ripple: 'Onde',
    breathe: 'Respiro',
    scope: 'Oscilloscopio',
    motionNote: 'Cosa si muove con la musica intorno, insieme a ciò che senti, anche in cuffia. Solo mentre suona e il lettore è aperto.',
    punch: 'Battito',
    spectrogram: 'Spettrogramma',
    sparks: 'Scintille',
    aurora: 'Aurora',
    notes: {
      spectrum: 'Barre di quanto è forte ogni altezza; raggi intorno a un vinile.',
      ripple: 'Anelli che partono dal bordo a ogni battito.',
      breathe: 'Cresce un po’ con la musica, con un bagliore dietro.',
      punch: 'Si ingrandisce un po’ a ogni battito e torna al suo posto.',
      scope: 'La linea del suono stesso.',
      spectrogram: 'Gli ultimi secondi di ogni altezza, che scorrono.',
      sparks: 'Scintille lanciate dal bordo a ogni battito, per tutto il lettore.',
      aurora: 'Nuvole dei colori della copertina dietro tutto il lettore, ognuna cresce con una parte del suono.',
    },
  },
  liveTabs: { title: 'Mostra le schede scorrendo', note: 'Apre la scheda o la scelta che il dito raggiunge, dopo una breve pausa o subito. Impegna molto di più il telefono.', ways: { off: 'Disattivato', pause: 'Dopo una pausa', live: 'Subito' } },
  still: {
    title: 'Riduci le animazioni',
    note: 'Meno animazioni, niente sfocatura né effetti vetro, per i telefoni che scattano.',
  },
  scriptNames: { title: 'Nomi in altre scritture', latin: 'Lettere latine', original: 'Originale', note: 'Se una ricerca ha trovato il nome di un brano in lettere latine e nella sua scrittura (giapponese, cinese, coreano), quale mostra la libreria. I brani cercati prima si completano alla prossima ricerca.' },
  haptics: {
    title: "Vibrazione",
    mode: "Vibra",
    modes: { off: "No", essential: "L’essenziale", balanced: "Bilanciato", all: "Tutto", custom: "Su misura" },
    modeNotes: {
      off: "L’app non vibra mai.",
      essential: "Solo dove dice di più: una pressione lunga, se qualcosa ha funzionato o no, e il gioco.",
      balanced: "Come arriva l’app: pressioni lunghe, interruttori e scelte, risultati, pulsanti del lettore e gioco; non gli scatti di un cursore né l’apertura dei menu.",
      all: "Tutto: pressioni lunghe e trascinamenti, interruttori e scelte, scatti di un cursore, risultati, pulsanti del lettore, apertura di menu e schede, e il gioco.",
      custom: "Scegli sotto quali momenti vibrano.",
    },
    strength: "Intensità",
    strengthNote: "Si sente quando lasci. Il 100% è il valore consigliato; oltre, gli stessi tocchi diventano più forti, fino al massimo al 200%. I telefoni il cui motore non si regola mantengono la propria intensità.",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "consigliato",
    groupsHeading: "Cosa vibra",
    groups: {
      holds: { title: "Premere e trascinare", note: "Una pressione lunga, una riga sollevata per spostarla, il dito sulle caselle." },
      choices: { title: "Interruttori e scelte", note: "Interruttori, le schede di una scelta, un’opzione scelta." },
      notches: { title: "Scatti e passi", note: "Velocità normale, 0 dB, il centro di un cursore, le colonne di un grafico." },
      results: { title: "Risultati", note: "Ciò che hai chiesto ha funzionato o no: trovato, scritto, aggiunto, importato." },
      player: { title: "Tasti del lettore", note: "Riproduci, salta, ripeti, il cuore, toccare una riga del testo." },
      menus: { title: "Menu e schede", note: "Un menu o una scheda che si apre. Solo con Tutto." },
      fun: { title: "Gioco e divertimento", note: "I tasti di Piano Tiles, e altro." },
    },
    phone: "Se il feedback tattile è disattivato nelle impostazioni del telefono, nemmeno l’app vibra.",
  },
  moreButton: {
    title: 'Tre puntini su ogni riga',
    note:
      'Alla fine di ogni riga di brani e album, aprono lo stesso menu della pressione prolungata. Anche senza, basta tenere premuta una riga.',
  },
  removeButton: {
    queue: 'Croce su ogni riga della coda',
    lists: 'Croce su ogni riga di una playlist',
    note: 'Toglie un brano con un tocco. Senza, scorri la riga a sinistra o usa il suo menu.',
  },
  miniPlayer: {
    shows: 'Cosa mostra',
    progress: {
      title: 'Avanzamento',
      none: 'Nessuno',
      line: 'Linea',
      fill: 'Riempimento',
      note: 'A che punto è il brano: una linea sottile sul bordo inferiore o tutta la barra che si riempie mentre il brano va avanti.',
    },
    line: {
      title: 'Sotto il nome',
      artist: 'Artista',
      album: 'Album',
      both: 'Artista e album',
      left: 'Tempo rimanente',
      next: 'Dopo',
      note: 'Cosa dice la seconda riga.',
    },
    cover: {
      title: 'Copertina',
      square: 'Quadrata',
      round: 'Rotonda',
      record: 'Disco',
      note: 'Il disco gira mentre il brano suona.',
    },
    buttons: {
      title: 'Pulsanti',
      aside: 'Fino a quattro, nell’ordine mostrato qui.',
      names: {
        previous: 'Precedente',
        playPause: 'Riproduci e pausa',
        next: 'Successivo',
        back: 'Salta indietro',
        forward: 'Salta avanti',
        heart: 'Preferito',
        shuffle: 'Casuale',
        repeat: 'Ripeti',
      },
    },
    handling: 'Tocco',
    swipe: {
      title: 'Scorrendo',
      none: 'Niente',
      track: 'Altro brano',
      seek: 'Avanti e indietro',
      volume: 'Volume',
      note: 'Trascinata di lato: il brano precedente o successivo; il punto del brano dove si trova il dito sulla barra, il bordo sinistro l’inizio e il destro la fine; o più forte e più piano.',
    },
    hold: {
      title: 'Tenendola premuta si apre',
      none: 'Niente',
      menu: 'Il menu del brano',
      queue: 'La coda',
      lyrics: 'Il testo',
      note: 'Cosa fa una pressione lunga sul brano.',
    },
    look: 'Aspetto',
    floating: {
      title: 'Fluttuante',
      note: 'Arrotondata e staccata dai bordi, invece che larga quanto lo schermo.',
    },
    tint: {
      title: 'Colore della copertina',
      note: 'Tinta con il colore della copertina di ciò che suona.',
    },
    leftHanded: {
      title: 'Per mancini',
      note: 'I pulsanti a sinistra e il brano a destra.',
    },
  },
  tabs: {
    title: 'Schede',
    notes: {
      library: 'I tuoi brani, album, artisti, cassette e cartelle.',
      lists: 'Le tue playlist, playlist intelligenti e preferiti.',
      search: 'Scopri e download da YouTube. Se nascondi questa scheda, spariscono entrambi con lei.',
      stats: 'Quello che hai ascoltato e i tuoi resoconti di ascolto.',
      settings: 'Come l’app appare, suona e si comporta.',
    },
    aside: 'Libreria e Impostazioni ci sono sempre.',
    names: 'Nomi sotto le icone',
    namesNote: 'Se disattivato, la barra mostra solo le icone ed è un po’ più bassa. In orizzontale è sempre così.',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: 'Barre fluttuanti',
    floatingBarsNote: 'La barra superiore, la barra delle schede e il mini player stanno staccati dai bordi su pannelli di vetro, invece di occupare tutta la larghezza.',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: 'Nascondi la barra superiore durante lo scorrimento',
    autoHideNote: 'Si toglie di mezzo quando una lista scorre verso il basso e torna al primo movimento verso l’alto.',
    floatingApart: 'Ogni barra a parte',
    floatingApartNote: 'Un interruttore per la barra superiore, la barra delle schede e il mini player, e come si uniscono. In orizzontale fluttuano tutte insieme: se una fluttua, fluttuano tutte.',
    floating: 'Barra delle schede fluttuante',
    floatingNote: 'Una capsula staccata dai bordi, invece di una striscia a tutta larghezza. Con il mini player fluttuante i due sono un unico pannello di vetro.',
    topFloating: 'Barra superiore fluttuante',
    topFloatingNote: 'I comandi in cima a ogni scheda stanno su un unico pannello di vetro staccato dai bordi, invece che su una barra a tutta larghezza.',
    miniFloating: 'Mini player fluttuante',
    miniFloatingNote: 'Arrotondato e staccato dai bordi, invece che a tutta larghezza.',
    miniLocked: 'Fluttua finché fluttua la barra delle schede: i due sono un unico pannello.',
        topMerged: 'Un pannello in alto',
    topMergedNote: 'Le schede, la ricerca e ciò che sta sotto su un unico pannello di vetro. Disattivato, le schede hanno un pannello proprio. Solo con la barra superiore fluttuante.',
    bottomMerged: 'Un pannello in basso',
    bottomMergedNote: 'La barra delle schede e il mini player su un unico pannello di vetro. Disattivato, ognuno è una capsula. Solo con la barra delle schede fluttuante.',
  },

  views: {
    notes: {
      tracks: 'Ogni canzone, una per riga.',
      albums: 'Album, ricostruiti da ciò che dicono i tag.',
      artists: 'Tutti quelli a cui è attribuita una canzone. Una canzone di due artisti compare sotto entrambi.',
      folders: 'Le cartelle in cui sono conservati i file, dentro la cartella della libreria.',
      tapes: 'Audiolibri, podcast e registrazioni lunghe dalla cartella Tapes della libreria, che riprendono da dove li hai lasciati.',
    },
    onlyHint: 'È l’unica vista attiva, quindi non si può disattivare',
    toggleHint: 'Mostra o nasconde questa vista nella libreria',
    asideOne: 'Con una sola vista attiva, la libreria mostra quella e non ha selettore. Una resta sempre attiva.',
    asideMany: 'Il selettore della libreria offre quelle attive. Una resta sempre attiva.',
  },

  sameSong: {
    note: (count) =>
      oneOrMany(
        count,
        'Un file che sembra una canzone che avevi già sotto un altro file. La sua cronologia resta separata finché non decidi.',
        `${format.number(count)} file che sembrano canzoni che avevi già sotto un altro file. La loro cronologia resta separata finché non decidi.`
      ),
  },
  exportAll: {
    title: 'Esporta tutto',
    note:
      'Cronologia degli ascolti, liste, tag, testi e impostazioni, i podcast che segui e dove sei arrivato in ogni cassetta con i segni messi, in un unico file da salvare dove vuoi. Non la musica.',
    failed: 'Impossibile salvare il backup.',
  },
  autoBackup: {
    title: 'Backup automatico',
    off: 'Lo stesso file di «Esporta tutto», salvato da solo ogni giorno o ogni settimana in una cartella che scegli tu.',
    folder: 'Cartella',
    folderUnnamed: 'Cartella scelta',
    chooseOther: 'Scegli un’altra cartella',
    lost: 'Jukebox non riesce più a raggiungere questa cartella: è stata spostata o eliminata, oppure il permesso è stato revocato. Sceglila di nuovo per continuare i backup.',
    chooseAgain: 'Scegli di nuovo la cartella',
    every: 'Ogni quanto',
    daily: 'Ogni giorno',
    weekly: 'Ogni settimana',
    keep: 'Backup conservati',
    keepNote: (count) =>
      oneOrMany(
        count,
        'Nella cartella resta solo il più recente e i precedenti vengono eliminati. Nient’altro nella cartella viene toccato.',
        `Nella cartella restano i ${format.number(count)} più recenti e i precedenti vengono eliminati. Nient’altro nella cartella viene toccato.`
      ),
    last: (when) => `Ultimo backup: ${when}.`,
    never: 'Ancora nessun backup.',
    failed: 'Non è stato possibile fare l’ultimo backup. Si riproverà la prossima volta.',
    now: 'Fai il backup ora',
    made: 'Backup fatto.',
  },
  importBackup: {
    title: 'Importa',
    note: 'Importa un backup. Ti viene mostrato cosa contiene e ti viene chiesta conferma prima di cambiare qualsiasi cosa.',
    failed: 'Importazione non riuscita.',
    refused: (reason) => `${reason} Non è stato modificato niente su questo telefono.`,
  },

  equalizer: { note: 'Bande, bassi, surround e loudness' },
  effects: { note: 'Ampiezza, crossfeed, rotazione e livello' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: 'Riavvolgimento intelligente',
      note: 'Una cassetta riprodotta di nuovo dopo un po’ riparte poco prima di dove era stata lasciata, tanto più indietro quanto più lunga è stata la pausa: tre secondi dopo una breve pausa, mezzo minuto dopo un giorno. Disattivato, riprende esattamente da dove si era fermata.',
    },
    skipSilence: { title: 'Salta i silenzi', note: 'Le pause nel parlato vengono saltate e la cassetta dura un po’ meno. La musica non viene mai toccata.' },
    voiceClarity: { title: 'Voce più chiara', note: 'Il rimbombo sotto la voce viene abbassato e la parte che distingue le parole un po’ alzata, sopra il tuo equalizzatore. Solo con le cassette.' },
    skipSponsors: { title: 'Salta gli sponsor', note: 'Nelle cassette da YouTube vengono saltate le parti segnate dagli ascoltatori di SponsorBlock: messaggi degli sponsor, autopromozione, inviti a iscriversi.' },
    back: 'Salta indietro',
    forward: 'Salta avanti',
    jumpNote: 'Di quanti secondi saltano i due pulsanti ai lati di play in una cassetta. La musica ha il suo, in Lettore.',
    podcasts: 'Podcast',
    deletePlayed: {
      title: 'Elimina gli episodi ascoltati',
      off: 'Gli episodi dei podcast che segui restano sul telefono dopo l’ascolto.',
      after: (days) => oneOrMany(days, 'Un episodio di un podcast che segui viene eliminato un giorno dopo averlo ascoltato fino in fondo, se l’app lo ha scaricato. Uno con segni resta.', `Un episodio di un podcast che segui viene eliminato ${format.number(days)} giorni dopo averlo ascoltato fino in fondo, se l’app lo ha scaricato. Uno con segni resta.`),
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: 'Porta con te i podcast',
      export: 'Salva i podcast che segui',
      exportNote: 'Come file OPML, leggibile da altre app di podcast.',
      import: 'Segui podcast da un file',
      importNote: 'Un file OPML da un’altra app di podcast. I programmi vengono seguiti senza scaricare nulla da soli; attivalo per ciascuno nella sua schermata.',
      importing: (done, total) => `Lettura ${format.number(done)} di ${format.number(total)}…`,
      imported: (followed, already, failed) => [oneOrMany(followed, '1 podcast seguito.', `${format.number(followed)} podcast seguiti.`), already > 0 ? `${format.number(already)} erano già seguiti.` : '', failed > 0 ? `${format.number(failed)} non leggibili.` : ''].filter(Boolean).join(' '),
      nothing: 'In quel file non ci sono podcast.',
      failed: 'Impossibile leggere o scrivere il file.',
      none: 'Non segui ancora nessun podcast.',
      saved: (count) => oneOrMany(count, '1 podcast salvato.', `${format.number(count)} podcast salvati.`),
    },
  },
  jump: {
    title: 'Salta di',
    note: 'Di quanti secondi si spostano nel brano i due pulsanti ai lati di quello di riproduzione.',
  },
  crossfade: { note: 'Come un brano lascia il posto al successivo' },
  loudness: {
    title: 'Uniforma il volume',
    note:
      'I brani a basso volume vengono alzati e quelli forti abbassati. Un album ascoltato in ordine conserva le proprie differenze di volume.',
  },
  lyricsLanguage: {
    title: 'Traduci i testi in',
    note:
      'I testi vengono tradotti sul telefono. Qualsiasi lingua diversa dall’inglese passa per l’inglese e la prima volta scarica un secondo modello.',
  },
};
