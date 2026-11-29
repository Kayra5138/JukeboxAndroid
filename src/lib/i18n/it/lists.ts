import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

const tracks = (count: number) => `${format.number(count)} ${oneOrMany(count, 'brano', 'brani')}`;

export const lists: Strings['lists'] = {
  favorites: { name: "Preferiti", kept: "I Preferiti non si possono eliminare. Si possono rinominare, svuotare o nascondere in Impostazioni → Liste." },
  naming: {
    heading: 'Dai un nome alla lista',
    placeholder: 'Nome della lista',
    create: 'Crea',
  },

  screen: {
    newList: 'Nuova lista',
    fromTag: 'Da un tag',
    empty: 'Ancora niente. Una lista è un ordine scelto da te: l’unica cosa che i tag non possono contenere.',
    followingTag: (count, tag) => `${tracks(count)} · segue ${tag}`,
    fromListening: 'Dai tuoi ascolti',
    count: (count) => `${format.number(count)} ${oneOrMany(count, 'playlist', 'playlist')}`,
    more: 'Altro',
    files: 'File delle playlist',
    yours: 'Le tue playlist',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Fissate',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Nuova',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Le playlist dai tuoi ascolti arrivano man mano che ascolti.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Opzioni della playlist',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Cerca nelle playlist',
    noMatch: 'Nessuna playlist con questo nome',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'La coda è vuota',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Nuova playlist',
      list: { label: 'Playlist vuota', detail: 'I brani li aggiungi tu' },
      smart: { label: 'Playlist smart', detail: 'Si riempie da sola con regole' },
      tag: { label: 'Da un tag', detail: 'Tutto ciò che ha un tag' },
      queue: { label: 'Dalla coda', detail: 'Quello che suona ora, come playlist' },
      importFiles: { label: 'Importa playlist…', detail: 'Da altri lettori e servizi' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} scelte`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Ascolti', name: 'A–Z', made: 'Nuovi', songs: 'Brani', length: 'Durata', manual: 'Mio' },
      spoken: { played: 'Ordinate per ultimo ascolto', name: 'Ordinate per nome', made: 'Ordinate per creazione', songs: 'Ordinate per numero di brani', length: 'Ordinate per durata', manual: 'Nel tuo ordine' },
      hint: 'Cambia l’ordine delle tue playlist',
    },
    showAll: (count) => `Mostra tutte (${format.number(count)})`,
    showFewer: 'Mostra meno',
    shuffleList: (list) => `Riproduci ${list} in ordine casuale`,
    holdToShuffle: 'Tieni premuto per la riproduzione casuale',

    tagSheet: {
      heading: 'Crea una lista da un tag',
      follows: 'Segue il tag',
      copy: 'Una copia',
      followsHint:
        'Sempre tutto ciò che ha il tag. Se in seguito aggiungi il tag a qualcosa, compare qui; niente può essere riordinato o rimosso.',
      copyHint:
        'Prende ciò che ha il tag in questo momento. Da lì in poi le due cose vanno per conto loro, e la lista puoi ordinarla come vuoi.',
      noTags: 'Ancora nessun tag. Prima cerca le informazioni di qualche brano.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Seleziona', hint: 'Poi spunta le altre per unirle, esportarle o eliminarle' },
    copy: { label: 'Fai una copia', hint: 'Una nuova playlist con gli stessi brani o le stesse regole' },
    copyName: (name: string) => `${name} (copia)`,
    merge: 'Unisci',
    mergeHeading: 'Nome della playlist unita',
    merged: (count: number, name: string) => `${format.number(count)} playlist unite in ${name}`,
    deleteMany: (count: number) => `Eliminare ${format.number(count)} playlist?`,
    deleted: (count: number) => `${format.number(count)} playlist eliminate`,
  },

  auto: {
    mostPlayed: { name: 'Più ascoltati', hint: 'Ciò a cui continui a tornare' },
    recentlyPlayed: { name: 'Ascoltati di recente', hint: 'Quello che hai sentito per ultimo' },
    recentlyFound: { name: 'Nuovi del mese', hint: 'Ascoltati per la prima volta da inizio mese' },
    neverPlayed: { name: 'Mai ascoltati', hint: 'Nella tua libreria, non ancora ascoltati' },
    forgotten: { name: 'Dimenticati', hint: 'Ascoltati tanto in passato, ma non negli ultimi sei mesi' },
    skipped: { name: 'Più saltati', hint: 'Quelli che continui a saltare' },
    thisHour: { name: 'A quest’ora', hint: 'Cosa ascolti a quest’ora del giorno' },
    morning: { name: 'Mattine', hint: 'Cosa ascolti di mattina' },
    evening: { name: 'Sere', hint: 'Cosa ascolti la sera' },
    night: { name: 'Notti', hint: 'Cosa ascolti a notte fonda' },
    weekend: { name: 'Fine settimana', hint: 'Cosa ascolti il sabato e la domenica' },
    recentlyAdded: { name: 'Aggiunti di recente', hint: 'Le novità della tua libreria' },
    downloaded: { name: 'Scaricati', hint: 'Ciò che è arrivato da YouTube e Scopri' },
    lastYearThisMonth: { name: 'Un anno fa', hint: 'Cosa ascoltavi questo mese l’anno scorso' },
    thisYear: { name: 'Quest’anno', hint: 'I più ascoltati da gennaio' },
    notLately: { name: 'Non di recente', hint: 'Ascoltati spesso fino a un mese fa circa' },
    neverSkipped: { name: 'Mai saltati', hint: 'Ascoltati fino alla fine ogni volta' },
    heardOnce: { name: 'Ascoltati una volta', hint: 'Suonati una volta e non più' },
    lovedRarely: { name: 'Amati, poco ascoltati', hint: 'Nei preferiti, quasi mai messi' },
  },

  picker: {
    /* The lists below finish the sentence: "Aggiungi 3 brani a" … "Preferiti". */
    heading: (count) => `Aggiungi ${tracks(count)} a`,
    noLists: 'Ancora nessuna lista.',
    newList: 'Nuova lista…',
    inIt: (count: number) => (count === 1 ? 'Già presente' : 'Tutti già presenti'),
    someInIt: (count: number, of: number) => `${format.number(count)} su ${format.number(of)} già presenti`,
    removed: (count: number, list: string) =>
      oneOrMany(count, `Tolto da ${list}`, `${format.number(count)} brani tolti da ${list}`),
    already: (list) => `Già in ${list}`,
    added: (count, list) =>
      oneOrMany(count, `1 brano aggiunto a ${list}`, `${format.number(count)} brani aggiunti a ${list}`),
  },

  trackPicker: {
    heading: 'Aggiungi brani',
    search: 'Cerca nella libreria',
    alreadyHere: 'Già in questa lista',
    add: (count) => `Aggiungi ${tracks(count)}`,
  },

  list: {
    album: 'Album',
    artist: 'Artista',
    folder: 'Cartella',
    list: 'Lista',

    everythingTagged: (tag) => `Tutto ciò che ha il tag ${tag}, così com’è ora`,
    away: (count) =>
      oneOrMany(
        count,
        'Un altro brano al momento non è nella libreria',
        `Altri ${format.number(count)} brani al momento non sono nella libreria`
      ),

    addTracks: 'Aggiungi brani',
    cover: 'Copertina',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Fissa',
    unpin: 'Non fissare più',
    deleteList: 'Elimina lista',

    albums: 'Album',
    tracks: 'Brani',
    opensAlbum: 'Apre l’album',

    empty: {
      editable: 'Ancora niente qui. Aggiungi brani qui sopra o inviali dalla libreria.',
      tag: 'Niente ha ancora questo tag. Aggiungilo a qualche brano e compariranno qui.',
      album: 'Questo album non è più nella libreria.',
      artist: 'Nella libreria non c’è più niente attribuito a questo artista.',
      folder: 'In questa cartella non c’è più niente.',
      auto: 'Ancora nessun brano corrisponde. Prima ascolta un po’ di musica.',
    },

    mightBelong: 'Potrebbero starci bene',
    mightBelongHint:
      'Scelti in base ai tag su cui la lista già si basa, pesati in modo che un tag raro conti più di uno che ha mezza libreria.',

    choosePicture: 'Scegli un’immagine…',
    firstFour: 'Usa le prime quattro copertine',

    renameHeading: 'Rinomina la lista',
    deleteQuestion: (name) => `Eliminare «${name}»?`,
    deleteHint: 'La lista viene eliminata. I brani restano sul telefono.',
  },

  files: {
    importFiles: 'Importa liste M3U…',
    exportAll: 'Esporta tutte le liste…',
    export: 'Esporta…',
    untitled: 'Lista importata',
    liked: 'Brani che ti piacciono',
    reading: 'Lettura delle liste…',

    choose: {
      heading: 'Quali playlist?',
      hint: 'Quelle spuntate diventano liste. Quelle senza nessun brano nella libreria restano senza spunta.',
      found: (found, total) => `${format.number(found)} di ${format.number(total)} nella libreria`,
      all: 'Tutte',
      none: 'Nessuna',
      bring: (count) => oneOrMany(count, 'Importa 1 playlist', `Importa ${format.number(count)} playlist`),
    },
    conflict: {
      heading: (name) => `Esiste già una lista chiamata «${name}»`,
      hint: 'Il file può prenderne il posto, mantenendo la copertina, o entrare come lista a sé.',
      replace: 'Sostituiscila',
      keepBoth: (name) => `Aggiungi come «${name}»`,
      skip: 'Salta questo file',
    },

    result: {
      heading: 'Importato',
      imported: (name, found, total) =>
        `Lista ${name} importata: ${format.number(found)} su ${format.number(total)} ${oneOrMany(found, 'trovato', 'trovati')}`,
      repeated: (count) =>
        oneOrMany(
          count,
          'Un brano compariva più volte nel file; la lista lo contiene una volta sola.',
          `${tracks(count)} comparivano più volte nel file; la lista li contiene una volta sola.`
        ),
      showMissing: (count) => oneOrMany(count, 'Mostra quello non trovato', `Mostra i ${format.number(count)} non trovati`),
      hideMissing: 'Nascondi',
      reasons: {
        notFound: 'Niente nella libreria corrisponde',
        ambiguous: 'Corrisponde più di un brano',
        web: 'Un indirizzo web, non un file',
      },
      tooBig: (file) => `${file} è troppo grande per essere una lista.`,
      unreadable: (file) => `Impossibile leggere ${file} come lista.`,
      empty: (file) => `${file} è vuoto.`,
      skipped: (file) => `${file} è stato saltato.`,
      encoding: (encoding) => `Letto come ${encoding}`,
      open: 'Apri',
    },

    exportSheet: {
      heading: 'Esporta come lista M3U',
      headingAll: 'Esporta tutte le liste',
      phone: 'Percorsi del telefono',
      phoneHint:
        'Percorsi completi come /storage/emulated/0/Music/…, che gli altri lettori di questo telefono capiscono ovunque si trovi il file.',
      library: 'Dalla cartella della libreria',
      libraryHint:
        'Percorsi che partono dalla cartella della libreria, per un computer con la stessa musica. Metti il file in cima a quella cartella.',
      save: 'Salva…',
      chooseFolder: 'Scegli una cartella…',
      allHint:
        'Un file .m3u8 per ciascuna delle tue liste, nella cartella che scegli. Un file con lo stesso nome già presente viene sostituito.',
    },

    saved: (name) => `${name} salvata come lista M3U`,
    savedAll: (count, folder) =>
      oneOrMany(count, `1 lista salvata in ${folder}`, `${format.number(count)} liste salvate in ${folder}`),
    notSaved: (names) => `Non salvato: ${names}`,
    leftOut: (count) =>
      oneOrMany(
        count,
        '1 brano è stato escluso: ora non è nella cartella della libreria.',
        `${tracks(count)} sono stati esclusi: ora non sono nella cartella della libreria.`
      ),
    failed: (reason) => `Non ha funzionato: ${reason}`,
  },
};
