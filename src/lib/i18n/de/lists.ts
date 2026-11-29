import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "Favoriten", kept: "Die Favoriten lassen sich nicht löschen, aber umbenennen, leeren oder in Einstellungen → Listen ausblenden." },
  naming: {
    heading: 'Liste benennen',
    placeholder: 'Name der Liste',
    create: 'Erstellen',
  },

  screen: {
    newList: 'Neue Liste',
    fromTag: 'Aus einem Tag',
    empty: 'Noch nichts hier. Eine Liste ist eine Reihenfolge, die du gewählt hast – genau das, was Tags nicht festhalten können.',
    followingTag: (count, tag) => `${format.number(count)} Titel · folgt ${tag}`,
    fromListening: 'Aus deinem Hörverhalten',
    count: (count) => `${format.number(count)} ${oneOrMany(count, 'Liste', 'Listen')}`,
    more: 'Mehr',
    files: 'Playlist-Dateien',
    yours: 'Deine Listen',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Angeheftet',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Neu',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Listen aus deinem Hören entstehen, während du hörst.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Listenoptionen',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Listen durchsuchen',
    noMatch: 'Keine Liste mit diesem Namen',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'Die Warteschlange ist leer',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Neue Liste',
      list: { label: 'Leere Liste', detail: 'Titel fügst du selbst hinzu' },
      smart: { label: 'Smarte Liste', detail: 'Füllt sich nach Regeln selbst' },
      tag: { label: 'Aus einem Tag', detail: 'Alles mit einem Tag' },
      queue: { label: 'Aus der Warteschlange', detail: 'Was gerade läuft, als Liste' },
      importFiles: { label: 'Playlists importieren…', detail: 'Aus anderen Playern und Diensten' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} ausgewählt`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Gehört', name: 'A–Z', made: 'Neueste', songs: 'Titel', length: 'Dauer', manual: 'Eigene' },
      spoken: { played: 'Nach zuletzt gehört sortiert', name: 'Nach Name sortiert', made: 'Nach Erstellung sortiert', songs: 'Nach Anzahl der Titel sortiert', length: 'Nach Dauer sortiert', manual: 'In deiner Reihenfolge' },
      hint: 'Ändert die Reihenfolge deiner Listen',
    },
    showAll: (count) => `Alle ${format.number(count)} anzeigen`,
    showFewer: 'Weniger anzeigen',
    shuffleList: (list) => `${list} zufällig abspielen`,
    holdToShuffle: 'Gedrückt halten, um zufällig abzuspielen',

    tagSheet: {
      heading: 'Liste aus einem Tag erstellen',
      follows: 'Folgt dem Tag',
      copy: 'Eine Kopie',
      followsHint:
        'Immer alles, was den Tag trägt. Versiehst du später etwas mit dem Tag, erscheint es hier; nichts darin lässt sich umsortieren oder entfernen.',
      copyHint:
        'Übernimmt, was den Tag gerade trägt. Danach gehen beide getrennte Wege, und du kannst die Liste frei ordnen.',
      noTags: 'Noch keine Tags. Schlag zuerst ein paar Titel nach.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Auswählen', hint: 'Dann weitere markieren, um sie zusammenzuführen, zu exportieren oder zu löschen' },
    copy: { label: 'Kopie erstellen', hint: 'Eine neue Liste mit denselben Titeln oder denselben Regeln' },
    copyName: (name: string) => `${name} (Kopie)`,
    merge: 'Zusammenführen',
    mergeHeading: 'Name der zusammengeführten Liste',
    merged: (count: number, name: string) => `${format.number(count)} Listen in ${name} zusammengeführt`,
    deleteMany: (count: number) => `${format.number(count)} Listen löschen?`,
    deleted: (count: number) => `${format.number(count)} Listen gelöscht`,
  },

  auto: {
    mostPlayed: { name: 'Meistgehört', hint: 'Worauf du immer wieder zurückkommst' },
    recentlyPlayed: { name: 'Zuletzt gehört', hint: 'Was du zuletzt gehört hast' },
    recentlyFound: { name: 'Neu diesen Monat', hint: 'Seit Monatsbeginn zum ersten Mal gehört' },
    neverPlayed: { name: 'Nie gespielt', hint: 'In deiner Bibliothek, noch nicht gehört' },
    forgotten: { name: 'Vergessen', hint: 'Früher oft gehört, seit einem halben Jahr nicht mehr' },
    skipped: { name: 'Oft übersprungen', hint: 'Was du immer wieder überspringst' },
    thisHour: { name: 'Um diese Zeit', hint: 'Was du zu dieser Tageszeit hörst' },
    morning: { name: 'Morgens', hint: 'Was du morgens hörst' },
    evening: { name: 'Abends', hint: 'Was du abends hörst' },
    night: { name: 'Nachts', hint: 'Was du spät nachts hörst' },
    weekend: { name: 'Wochenenden', hint: 'Was du samstags und sonntags hörst' },
    recentlyAdded: { name: 'Neu hinzugefügt', hint: 'Das Neueste in deiner Bibliothek' },
    downloaded: { name: 'Heruntergeladen', hint: 'Was von YouTube und Entdecken kam' },
    lastYearThisMonth: { name: 'Vor einem Jahr', hint: 'Was du letztes Jahr in diesem Monat gehört hast' },
    thisYear: { name: 'Dieses Jahr', hint: 'Am meisten gehört seit Januar' },
    notLately: { name: 'Länger nicht', hint: 'Oft gehört bis vor etwa einem Monat' },
    neverSkipped: { name: 'Nie übersprungen', hint: 'Jedes Mal bis zum Ende gehört' },
    heardOnce: { name: 'Einmal gehört', hint: 'Einmal gespielt und nicht wieder' },
    lovedRarely: { name: 'Geliebt, selten gespielt', hint: 'In den Favoriten, kaum aufgelegt' },
  },

  picker: {
    /*
      German puts the verb last, so the lists below cannot finish this
      sentence the way they finish the English one. It is a whole heading
      instead, which the lists then answer.
    */
    heading: (count) => `${format.number(count)} Titel zu einer Liste hinzufügen`,
    noLists: 'Noch keine Listen.',
    newList: 'Neue Liste…',
    inIt: (count: number) => (count === 1 ? 'Schon drin' : 'Alle schon drin'),
    someInIt: (count: number, of: number) => `${format.number(count)} von ${format.number(of)} schon drin`,
    removed: (count: number, list: string) =>
      oneOrMany(count, `Aus ${list} entfernt`, `${format.number(count)} Titel aus ${list} entfernt`),
    already: (list) => `Schon in ${list}`,
    added: (count, list) => `${format.number(count)} Titel zu ${list} hinzugefügt`,
  },

  trackPicker: {
    heading: 'Titel hinzufügen',
    search: 'Bibliothek durchsuchen',
    alreadyHere: 'Schon in dieser Liste',
    add: (count) => `${format.number(count)} Titel hinzufügen`,
  },

  list: {
    album: 'Album',
    artist: 'Künstler',
    folder: 'Ordner',
    list: 'Liste',

    everythingTagged: (tag) => `Alles mit dem Tag ${tag}, nach aktuellem Stand`,
    away: (count) =>
      oneOrMany(
        count,
        '1 weiterer Titel ist gerade nicht in der Bibliothek',
        `${format.number(count)} weitere Titel sind gerade nicht in der Bibliothek`
      ),

    addTracks: 'Titel hinzufügen',
    cover: 'Cover',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Anheften',
    unpin: 'Lösen',
    deleteList: 'Liste löschen',

    albums: 'Alben',
    tracks: 'Titel',
    opensAlbum: 'Öffnet das Album',

    empty: {
      editable: 'Noch nichts hier. Füge oben Titel hinzu oder schick sie aus der Bibliothek hierher.',
      tag: 'Noch trägt nichts diesen Tag. Gib ihn ein paar Titeln, dann erscheinen sie hier.',
      album: 'Dieses Album ist nicht mehr in der Bibliothek.',
      artist: 'Nichts in der Bibliothek ist diesem Künstler noch zugeschrieben.',
      folder: 'In diesem Ordner ist nichts mehr.',
      auto: 'Noch passt nichts hierher. Hör erst ein paar Sachen.',
    },

    mightBelong: 'Könnte hierher passen',
    mightBelongHint:
      'Abgeleitet aus den Tags, auf die sich die Liste schon stützt – so gewichtet, dass ein seltener Tag mehr zählt als einer, den die halbe Bibliothek trägt.',

    choosePicture: 'Bild auswählen…',
    firstFour: 'Die ersten vier verwenden',

    renameHeading: 'Liste umbenennen',
    deleteQuestion: (name) => `„${name}“ löschen?`,
    deleteHint: 'Die Liste wird gelöscht. Die Titel bleiben auf dem Gerät.',
  },

  files: {
    importFiles: 'M3U-Dateien importieren…',
    exportAll: 'Alle Listen exportieren…',
    export: 'Exportieren…',
    untitled: 'Importierte Liste',
    liked: 'Lieblingssongs',
    reading: 'M3U-Dateien werden gelesen…',

    choose: {
      heading: 'Welche Playlists?',
      hint: 'Die angehakten kommen als Listen. Playlists ohne einen einzigen Song aus der Mediathek sind nicht angehakt.',
      found: (found, total) => `${format.number(found)} von ${format.number(total)} in der Mediathek`,
      all: 'Alle',
      none: 'Keine',
      bring: (count) => oneOrMany(count, '1 Playlist importieren', `${format.number(count)} Playlists importieren`),
    },
    conflict: {
      heading: (name) => `Es gibt schon eine Liste namens „${name}“`,
      hint: 'Die Datei kann die Liste ersetzen, deren Cover dabei bleibt, oder als eigene Liste dazukommen.',
      replace: 'Ersetzen',
      keepBoth: (name) => `Als „${name}“ hinzufügen`,
      skip: 'Diese Datei überspringen',
    },

    result: {
      heading: 'Importiert',
      imported: (name, found, total) =>
        `Liste ${name} importiert: ${format.number(found)} von ${format.number(total)} gefunden`,
      repeated: (count) =>
        oneOrMany(
          count,
          'Ein Titel stand doppelt in der Datei; in der Liste steht er nur einmal.',
          `${format.number(count)} Titel standen mehrmals in der Datei; in der Liste steht jeder nur einmal.`
        ),
      showMissing: (count) => `Nicht gefundene zeigen (${format.number(count)})`,
      hideMissing: 'Ausblenden',
      reasons: {
        notFound: 'Nichts in der Bibliothek passt',
        ambiguous: 'Mehr als ein Titel passt',
        web: 'Eine Webadresse, keine Datei',
      },
      tooBig: (file) => `${file} ist zu groß für eine M3U-Datei.`,
      unreadable: (file) => `${file} konnte nicht als M3U-Datei gelesen werden.`,
      empty: (file) => `In ${file} steht nichts.`,
      skipped: (file) => `${file} wurde übersprungen.`,
      encoding: (encoding) => `Als ${encoding} gelesen`,
      open: 'Öffnen',
    },

    exportSheet: {
      heading: 'Als M3U-Datei exportieren',
      headingAll: 'Alle Listen exportieren',
      phone: 'Pfade auf dem Gerät',
      phoneHint:
        'Vollständige Pfade wie /storage/emulated/0/Music/…, die andere Player auf diesem Gerät verstehen, egal wo die Datei liegt.',
      library: 'Ab dem Bibliotheksordner',
      libraryHint:
        'Pfade, die im Bibliotheksordner beginnen, für einen Computer mit derselben Musik. Leg die Datei ganz oben in diesen Ordner.',
      save: 'Speichern…',
      chooseFolder: 'Ordner wählen…',
      allHint:
        'Eine .m3u8-Datei für jede deiner Listen, in einem Ordner deiner Wahl. Eine gleichnamige Datei dort wird ersetzt.',
    },

    saved: (name) => `${name} als M3U-Datei gespeichert`,
    savedAll: (count, folder) =>
      oneOrMany(count, `1 Liste in ${folder} gespeichert`, `${format.number(count)} Listen in ${folder} gespeichert`),
    notSaved: (names) => `Nicht gespeichert: ${names}`,
    leftOut: (count) =>
      oneOrMany(
        count,
        '1 Titel fehlt: Er liegt gerade nicht im Bibliotheksordner.',
        `${format.number(count)} Titel fehlen: Sie liegen gerade nicht im Bibliotheksordner.`
      ),
    failed: (reason) => `Das hat nicht geklappt: ${reason}`,
  },
};
