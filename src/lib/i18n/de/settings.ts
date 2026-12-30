import { format, NNBSP } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `Letzter Build: ${when}`,
  lastBuiltUnknown: 'Letzter Build: nach Installation der neuen APK verfügbar',

  sections: {
    sound: 'Klang',
    player: 'Player',
    miniPlayer: 'Mini-Player',
    tapes: 'Kassetten',
    library: 'Bibliothek',
    downloads: 'Downloads & Entdecken',
    data: 'Deine Daten',
    views: 'Bibliotheksansichten',
    experimental: 'Experimentell',
    credits: 'Danksagungen',
    layout: 'Bildschirmaufbau',
    rows: 'Listen und Zeilen',
    motion: 'Bewegung und Vibration',
    queue: 'Was als Nächstes läuft',
    lists: 'Listen',
    storage: 'Speicher',
    about: 'Über',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: 'Aussehen', listening: 'Hören', other: 'Weiteres' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `Öffnet ${where}, wo das eingestellt wird.`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: 'Aufräumen',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: 'Sprünge einer Kassette',
  /** About: which build this is. */
  version: 'Version',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: 'Von anderen gemacht und in der App enthalten, jeweils mit Quelle. Eine Zeile öffnet ihre Seite.',
    uses: { aero: 'Hintergrund von Aero', sundown: 'Hintergrund von Sundown', dorfic: 'Hintergrund von DORFic', frost: 'Hintergrund von Milchig', night: 'Hintergrund von Nacht', rain: 'Hintergrund von Regenglas', abyss: 'Hintergrund von Tiefe', grove: 'Hintergrund von Wald', amber: 'Hintergrund von Bernstein', obsidian: 'Hintergrund von Obsidian', sakura: 'Hintergrund von Sakura', seaglass: 'Hintergrund von Aqua', citrus: 'Hintergrund von Zitrus', recapType: 'Schrift des Rückblicks' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: 'Mit Erlaubnis' },
    edited: 'hier bearbeitet',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: 'Das Foto eines Freundes',
  },
  categories: {
    waiting: (count) => `${format.number(count)} offen`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: 'Scrollleiste', note: 'Die Leiste neben einer langen Liste, an der du sie greifen und weit springen kannst.', always: 'Immer', moving: 'Beim Scrollen', never: 'Nie' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: 'Vorschläge unter einer Liste', note: 'Unter den Titeln einer Liste weitere aus der Mediathek, die hineinpassen könnten, nach den Tags, auf die sich die Liste stützt.' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: 'Rückgängig nach dem Entfernen', note: 'Ein paar Sekunden lang, nachdem ein Titel aus einer Liste genommen, im Player losgelassen oder in Entdecken abgelehnt wurde, eine Taste, um ihn zurückzuholen.' },
  search: {
    open: 'Einstellungen durchsuchen',
    title: 'Einstellungen durchsuchen',
    placeholder: 'Ein Wort aus einer Einstellung',
    none: (query: string) => `Keine Einstellung enthält „${query}“.`,
  },
  language: {
    title: 'Sprache',
    note: 'Die Sprache der App. Sie richtet sich nicht nach der des Geräts.',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: 'Es ist an, daher wird das Glas dieses Designs ohne Unschärfe gezeichnet, unter einer dichteren Schicht, die seine Schrift gut lesbar hält. Es lässt sich unter Einstellungen › Bewegung und Vibration ausschalten.',
    title: 'Design',
    open: 'Farben, Glas oder ein eigenes.',
    note: 'System folgt der Hell/Dunkel-Einstellung des Geräts.',
    pair: {
      light: 'Im hellen Modus',
      dark: 'Im dunklen Modus',
      note: 'Die beiden Designs, zwischen denen System wechselt – so wie das Gerät.',
    },
    corners: {
      title: 'Ecken',
      note: 'Wie rund Karten, Knöpfe und Leisten sind. Cover haben unten eine eigene Einstellung; runde Knöpfe und Bilder bleiben rund.',
      steps: { sharp: 'Eckig', slight: 'Leicht', normal: 'Normal', round: 'Rund', rounder: 'Sehr rund', roundest: 'Noch runder', fullest: 'Am rundesten' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: 'Cover-Ecken',
      note: 'Wie rund Albumcover und andere Bilder des Gespielten sind, getrennt von Karten und Knöpfen.',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: 'Nur das verwendete Design zeigen', show: 'Alle Designs zeigen' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: 'Hell und Dunkel des Telefons folgen',
      note: 'Wähle eine Seite und tippe dann auf ein Design dafür.',
      side: { light: 'Für Hell', dark: 'Für Dunkel' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: 'Ein dunkles Design am Tag oder ein helles in der Nacht: niemand hält dich auf, wir sagen es nur.',
      /** What a screen reader says of a theme on a side. */
      used: { light: 'Im hellen Modus', dark: 'Im dunklen Modus' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: 'Eigenes Design bearbeiten',
    plainGlass: { title: 'Schlichter Glashintergrund', note: 'Glas-Designs zeigen statt eines Fotos oder des Himmels aus dem Cover einen sanften Verlauf in ihren eigenen Farben.' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: 'Jedes Mal ein anderes Design',
      note: 'Bei jedem Öffnen der App ein zufälliges Design aus den angehakten.',
      tick: 'Designs ankreuzen',
      done: 'Fertig',
      all: 'Alle',
      none: 'Keine',
      now: 'Jetzt wechseln',
      split: (light: number, dark: number) => `${light} hell · ${dark} dunkel`,
      empty: 'Hake mindestens ein Design an, damit das etwas bewirkt.',
    },
  },
  customTheme: {
    open: 'Farben des eigenen Designs',
    openNote: 'Wähle einen Hintergrund und eine Akzentfarbe für das Design „Eigenes“. Alles andere wird daraus abgeleitet.',
    preview: 'Vorschau',
    background: 'Hintergrund',
    accent: 'Akzent',
    surface: 'Karten',
    automatic: 'Automatisch',
    automaticNote: 'Aus dem Hintergrund abgeleitet',
    presets: 'Farbvorschläge',
    hue: 'Farbton',
    saturation: 'Sättigung',
    lightness: 'Helligkeit',
    degrees: (value) => `${value}°`,
    hex: 'Farbcode',
    nudged: (colour) => `Wird als ${colour} angezeigt, damit alles darauf lesbar bleibt.`,
    note:
      'Die Textfarben werden daraus abgeleitet, damit Text immer lesbar ist. Aus demselben Grund kann eine gewählte Farbe etwas heller oder dunkler ausfallen.',
    use: 'Dieses Design verwenden',
    reset: 'Zurücksetzen',
    sample: {
      title: 'Songtitel',
      line: 'Künstler · Album',
      chip: 'Zufällig',
      button: 'Abspielen',
    },
  },

  tags: { note: 'Titelinfos und Albumcover' },
  favoritesShown: { title: "Favoriten", note: "Eine Liste, die immer da ist, Neueste zuerst, gefüllt vom Herz im Player und von Zu Favoriten hinzufügen im Menü eines Titels. Aus sind alle drei verborgen, der Inhalt bleibt." },
  listButton: {
    title: 'Taste „Zur Liste“',
    note:
      'Eine Taste im Player, die den laufenden Song ohne Umweg über sein Menü zu einer deiner Listen hinzufügt.',
  },
  autoplaySizes: { title: 'Ähnliche Titel auf einmal', library: 'Aus deiner Bibliothek', fresh: 'Neu aus Discover', note: 'Wie viele bei jedem Auffüllen der Warteschlange hinzukommen, für „Mit ähnlichen Songs weiterspielen“ und für einen mit ähnlichen Titeln gespielten Song. Jeder neue Titel ist ein Download. Gemischt nimmt drei Viertel von beiden.' },
  tap: {
    title: 'Beim Antippen eines Titels',
    note: 'Was nach einem Titel läuft, den du unter Tracks oder in Suchergebnissen antippst.',
    sheetNote: 'Play und Shuffle über einem Album oder einer Liste, Shuffle all und Discover ändern sich dadurch nicht. Das Menü jedes Titels hat „Mit ähnlichen Titeln abspielen“ und „Nur diesen abspielen“ für einmal.',
    list: { label: 'Rest der Liste', note: 'Die Titel danach, in der angezeigten Reihenfolge.' },
    shuffled: { label: 'Rest der Liste, gemischt', note: 'Dieser zuerst, dann die anderen der Liste in zufälliger Reihenfolge.' },
    similar: { label: 'Ähnliche Titel', note: 'Dieser, dann eine Reihe ähnlicher Titel aus deiner Bibliothek oder aus Discover, wie du es wählst. Danach geht die Warteschlange weiter, wie „Mit ähnlichen Songs weiterspielen“ sagt.' },
    only: { label: 'Nur dieser Titel', note: 'Danach nichts, außer „Mit ähnlichen Songs weiterspielen“ fügt etwas hinzu.' },
    source: { title: 'Ähnliche Titel aus', note: 'Woher die ersten Titel nach einem angetippten kommen. Danach übernimmt „Mit ähnlichen Songs weiterspielen“.' },
    everywhere: { title: 'Auch in Alben und Listen', note: 'Auch beim Antippen auf der Seite eines Albums, einer Liste, eines Künstlers oder Ordners. Aus: Diese spielen in ihrer eigenen Reihenfolge.' },
  },
  autoplay: {
    title: 'Mit ähnlichen Songs weiterspielen',
    note: 'Kurz bevor die Warteschlange endet, werden Songs angehängt, die dem ähneln, was du gerade gehört hast.',
    sheetNote: 'Sie werden ein paar Songs vor dem Ende angehängt und laufen wie der Rest der Warteschlange weiter, auch bei gesperrtem Bildschirm. Nie, solange Wiederholen an ist.',
    off: {
      label: 'Aus',
      note: 'Es wird nichts angehängt. Die Musik endet mit der Warteschlange.',
    },
    library: {
      label: 'Aus deiner Bibliothek',
      note: 'Ausgewählt nach Tags, Künstlern und dem, was du zusammen hörst. Funktioniert offline.',
    },
    fresh: {
      label: 'Neue Songs',
      note: 'Songs, die du noch nicht hast, gefunden von Entdecken. Nutzt wie Entdecken das Netz und lädt von YouTube herunter; hält sich an dessen WLAN-Einstellung.',
    },
    mixed: {
      label: 'Gemischt',
      note: 'Zwei aus deiner Bibliothek, dann ein neuer Song. Die neuen nutzen wie Entdecken das Netz und YouTube-Downloads und halten sich an dessen WLAN-Einstellung.',
    },
  },
  downloads: {
    listen: { title: 'Angehörte, nicht behaltene Songs', note: 'So viele Tage nach dem Laden gelöscht, außer du behältst sie: mit dem Herz, in einer Liste oder über ihr Menü.', days: (days) => oneOrMany(days, '1 Tag', `${format.number(days)} Tage`)  },
    note: 'Was gerade heruntergeladen wird, was wartet und was fertig ist.',
    button: {
      title: 'Schwebender Download-Button',
      note: 'Ein runder Button über der App, solange etwas heruntergeladen wird und noch ein paar Minuten danach. Tippe darauf, um den Fortschritt zu sehen.',
    },
    check: {
      title: 'Nach neuerem YouTube-Downloader suchen',
      note: 'Höchstens einmal am Tag und nur, wenn du Downloads öffnest oder etwas herunterlädst, fragt Jukebox bei GitHub nach, welche yt-dlp-Version die neueste ist. Dabei wird nichts über dich oder deine Bibliothek gesendet, und nichts wird heruntergeladen, bevor du zustimmst.',
    },
  },
  discover: { note: 'Wie lang die Liste ist, wie oft sie neu erstellt wird und was abgelehnt wurde.' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: 'Player-Aussehen', open: 'Was anstelle des Covers steht und was sich zur Musik bewegt.' },
  coverLook: {
    songs: 'Songs',
    tapes: 'Tapes',
    cover: 'Cover',
    record: 'Schallplatte',
    cassette: 'Kassette',
    note: 'Was im Player anstelle des Covers steht. Eine Schallplatte dreht sich beim Abspielen; eine Kassette spult ihr Band im Lauf des Teils von einer Spule auf die andere. Mit „Weniger Bewegung“ stehen beide still.',
    tonearm: 'Tonarm',
    tonearmNote: 'Ein Tonarm über der Platte, dessen Nadel im Lauf des Songs vom Rand zum Etikett wandert.',
    motion: 'Zur Musik',
    none: 'Nichts',
    spectrum: 'Spektrum',
    ripple: 'Wellen',
    breathe: 'Atmen',
    scope: 'Oszilloskop',
    motionNote: 'Was sich darum zur Musik bewegt, im Takt mit dem, was du hörst, auch über Kopfhörer. Nur während der Wiedergabe und bei geöffnetem Player.',
    punch: 'Puls',
    spectrogram: 'Spektrogramm',
    sparks: 'Funken',
    aurora: 'Polarlicht',
    notes: {
      spectrum: 'Balken, wie laut jede Tonhöhe ist; Strahlen um eine Schallplatte.',
      ripple: 'Ringe, die bei jedem Schlag vom Rand ausgehen.',
      breathe: 'Wächst ein wenig mit der Musik, ein Leuchten dahinter.',
      punch: 'Springt bei jedem Schlag etwas größer und setzt sich wieder.',
      scope: 'Die Linie des Klangs selbst.',
      spectrogram: 'Die letzten Sekunden jeder Tonhöhe, vorbeiziehend.',
      sparks: 'Funken, die bei jedem Schlag von seinem Rand über den Player fliegen.',
      aurora: 'Wolken in den Farben des Covers hinter dem ganzen Player, jede wächst mit einem Teil des Klangs.',
    },
  },
  liveTabs: { title: 'Tabs beim Wischen zeigen', note: 'Öffnet den Tab oder die Option unter dem Finger, nach kurzem Halt oder sofort. Fordert das Telefon viel mehr.', ways: { off: 'Aus', pause: 'Nach kurzem Halt', live: 'Sofort' } },
  still: {
    title: 'Weniger Bewegung',
    note: 'Weniger Animationen, keine Unschärfe und keine Glaseffekte, für Telefone, die ruckeln.',
  },
  scriptNames: { title: 'Namen in anderen Schriften', latin: 'Lateinisch', original: 'Original', note: 'Wenn eine Suche den Namen eines Titels in lateinischer Schrift und in seiner eigenen (Japanisch, Chinesisch, Koreanisch) gefunden hat, welchen die Bibliothek zeigt. Früher gesuchte Titel füllen sich bei der nächsten Suche.' },
  haptics: {
    title: "Vibration",
    mode: "Vibrieren",
    modes: { off: "Aus", essential: "Wesentlich", balanced: "Ausgewogen", all: "Alles", custom: "Eigene" },
    modeNotes: {
      off: "Die App vibriert gar nicht.",
      essential: "Nur wo es am meisten sagt: ein langes Drücken, ob etwas geklappt hat, und das Spiel.",
      balanced: "So kommt die App: Halten, Schalter und Auswahl, Ergebnisse, die Tasten des Players und das Spiel; nicht die Stufen eines Reglers und nicht das Öffnen von Menüs.",
      all: "Alles: Halten und Ziehen, Schalter und Auswahl, Stufen eines Reglers, Ergebnisse, die Tasten des Players, das Öffnen von Menüs und Karten und das Spiel.",
      custom: "Wähle unten, welche Momente vibrieren.",
    },
    strength: "Stärke",
    strengthNote: "Zu spüren beim Loslassen. 100 % ist die Empfehlung; darüber werden dieselben Berührungen kräftiger, bis sie bei 200 % am kräftigsten sind. Telefone, deren Motor sich nicht abstufen lässt, behalten ihre eigene Stärke.",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "empfohlen",
    groupsHeading: "Was vibriert",
    groups: {
      holds: { title: "Halten und Ziehen", note: "Ein langes Drücken, eine angehobene Zeile, ein Finger über die Kästchen." },
      choices: { title: "Schalter und Auswahl", note: "Schalter, die Reiter einer Auswahl, eine gewählte Option." },
      notches: { title: "Stufen und Schritte", note: "Normales Tempo, 0 dB, die Mitte eines Reglers, die Säulen eines Diagramms." },
      results: { title: "Ergebnisse", note: "Etwas hat geklappt oder nicht: gefunden, geschrieben, hinzugefügt, importiert." },
      player: { title: "Player-Tasten", note: "Wiedergabe, Überspringen, Wiederholen, das Herz, Tippen auf eine Liedzeile." },
      menus: { title: "Menüs und Karten", note: "Ein Menü oder eine Karte öffnet sich. Nur unter Alles." },
      fun: { title: "Spiel und Spaß", note: "Die Tasten von Piano Tiles und mehr." },
    },
    phone: "Ist das Berührungsfeedback in den Einstellungen des Telefons aus, vibriert auch die App nicht.",
  },
  moreButton: {
    title: 'Drei Punkte in jeder Zeile',
    note:
      'Sie stehen am Ende jeder Titel- und Albumzeile und öffnen dasselbe Menü wie langes Drücken. Gedrückthalten funktioniert auch ohne sie.',
  },
  removeButton: {
    queue: 'Kreuz in jeder Zeile der Warteschlange',
    lists: 'Kreuz in jeder Zeile einer Liste',
    note: 'Nimmt einen Titel mit einem Tippen heraus. Ohne es die Zeile nach links wischen oder ihr Menü nutzen.',
  },
  miniPlayer: {
    shows: 'Was sie zeigt',
    progress: {
      title: 'Fortschritt',
      none: 'Keiner',
      line: 'Linie',
      fill: 'Füllung',
      note: 'Wie weit der Titel ist: eine feine Linie am unteren Rand oder die ganze Leiste, die sich im Lauf des Titels füllt.',
    },
    line: {
      title: 'Unter dem Namen',
      artist: 'Künstler',
      album: 'Album',
      both: 'Künstler und Album',
      left: 'Restzeit',
      next: 'Als Nächstes',
      note: 'Was in der zweiten Zeile steht.',
    },
    cover: {
      title: 'Cover',
      square: 'Eckig',
      round: 'Rund',
      record: 'Schallplatte',
      note: 'Die Schallplatte dreht sich, während der Titel läuft.',
    },
    buttons: {
      title: 'Tasten',
      aside: 'Bis zu vier, in der hier gezeigten Reihenfolge.',
      names: {
        previous: 'Zurück',
        playPause: 'Wiedergabe und Pause',
        next: 'Weiter',
        back: 'Zurückspringen',
        forward: 'Vorspringen',
        heart: 'Favorit',
        shuffle: 'Zufällig',
        repeat: 'Wiederholen',
      },
    },
    handling: 'Bedienung',
    swipe: {
      title: 'Wischen',
      none: 'Nichts',
      track: 'Anderer Titel',
      seek: 'Im Titel spulen',
      volume: 'Lautstärke',
      note: 'Seitlich gezogen: der vorige oder nächste Titel; an die Stelle im Titel, an der der Finger auf der Leiste ist, links der Anfang, rechts das Ende; oder lauter und leiser.',
    },
    hold: {
      title: 'Gedrückt halten öffnet',
      none: 'Nichts',
      menu: 'Das Menü des Titels',
      queue: 'Die Warteschlange',
      lyrics: 'Den Songtext',
      note: 'Was langes Drücken auf den Titel in ihr tut.',
    },
    look: 'Aussehen',
    floating: {
      title: 'Schwebend',
      note: 'Abgerundet und mit Abstand zu den Rändern statt über die ganze Breite.',
    },
    tint: {
      title: 'Cover-Farbe',
      note: 'In der Farbe des Covers des laufenden Titels getönt.',
    },
    leftHanded: {
      title: 'Linkshändig',
      note: 'Die Tasten links, der Titel rechts.',
    },
  },
  tabs: {
    title: 'Tabs',
    notes: {
      library: 'Deine Titel, Alben, Künstler, Kassetten und Ordner.',
      lists: 'Deine Playlists, smarten Listen und Favoriten.',
      search: 'Entdecken und Herunterladen von YouTube. Blendest du diesen Tab aus, verschwinden beide mit ihm.',
      stats: 'Was du gehört hast, und deine Hörberichte.',
      settings: 'Wie die App aussieht, klingt und sich verhält.',
    },
    aside: 'Bibliothek und Einstellungen sind immer da.',
    names: 'Namen unter den Symbolen',
    namesNote: 'Aus zeigt die Leiste nur ihre Symbole und ist etwas niedriger. Im Querformat immer.',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: 'Schwebende Leisten',
    floatingBarsNote: 'Obere Leiste, Tableiste und Mini-Player stehen auf Glasflächen frei von den Rändern, statt über die ganze Breite zu laufen.',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: 'Obere Leiste beim Scrollen ausblenden',
    autoHideNote: 'Verschwindet, wenn eine Liste nach unten gescrollt wird, und kommt bei der ersten Bewegung nach oben zurück.',
    floatingApart: 'Jede Leiste einzeln',
    floatingApartNote: 'Obere Leiste, Tableiste und Mini-Player je mit eigenem Schalter, dazu wie sie verbunden sind. Quer schweben alle zusammen: Schwebt eine, schweben alle.',
    floating: 'Schwebende Tableiste',
    floatingNote: 'Eine Kapsel mit Abstand zu den Rändern statt einer Leiste über die ganze Breite. Mit schwebendem Mini-Player bilden beide eine Glasfläche.',
    topFloating: 'Schwebende obere Leiste',
    topFloatingNote: 'Die Bedienelemente oben in jedem Tab stehen auf einer Glasfläche mit Abstand zu den Rändern statt auf einer Leiste über die ganze Breite.',
    miniFloating: 'Schwebender Mini-Player',
    miniFloatingNote: 'Abgerundet und mit Abstand zu den Rändern statt über die ganze Breite.',
    miniLocked: 'Schwebt, solange die Tableiste schwebt: beide sind eine Fläche.',
        topMerged: 'Eine obere Fläche',
    topMergedNote: 'Die Tabs und die Suche mit allem darunter auf einer Glasfläche. Aus: die Tabs auf einer eigenen Fläche. Nur solange die obere Leiste schwebt.',
    bottomMerged: 'Eine untere Fläche',
    bottomMergedNote: 'Tableiste und Mini-Player auf einer Glasfläche. Aus: jede eine eigene Kapsel. Nur solange die Tableiste schwebt.',
  },

  views: {
    notes: {
      tracks: 'Jeder Song, einer pro Zeile.',
      albums: 'Alben, zusammengestellt aus den Angaben in den Tags.',
      artists: 'Alle, denen ein Song zugeschrieben ist. Ein Song von zwei Künstlern steht bei beiden.',
      folders: 'Die Ordner, in denen die Dateien liegen, unterhalb des Bibliotheksordners.',
      tapes: 'Hörbücher, Podcasts und lange Aufnahmen aus dem Ordner Tapes im Bibliotheksordner, die dort weiterlaufen, wo du aufgehört hast.',
    },
    onlyHint: 'Die einzige noch aktive Ansicht, daher bleibt sie an',
    toggleHint: 'Blendet diese Ansicht in der Bibliothek ein oder aus',
    asideOne: 'Ist nur eine Ansicht an, zeigt die Bibliothek sie ohne Umschalter. Eine bleibt immer an.',
    asideMany: 'Der Umschalter der Bibliothek bietet die aktiven Ansichten an. Eine bleibt immer an.',
  },

  sameSong: {
    note: (count) =>
      oneOrMany(
        count,
        'Eine Datei, die wie ein Song aussieht, den du schon als andere Datei hattest. Ihr Verlauf bleibt getrennt, bis du entscheidest.',
        `${format.number(count)} Dateien, die wie Songs aussehen, die du schon als andere Datei hattest. Ihr Verlauf bleibt getrennt, bis du entscheidest.`
      ),
  },
  exportAll: {
    title: 'Alles exportieren',
    note:
      'Dein Hörverlauf, deine Listen, Tags, Songtexte und Einstellungen, die Podcasts, denen du folgst, und wo du in jeder Kassette bist und was du darin markiert hast, in einer Datei, deren Speicherort du wählst. Nicht die Musik selbst.',
    failed: 'Das Backup konnte nicht gespeichert werden.',
  },
  autoBackup: {
    title: 'Automatisch sichern',
    off: 'Dieselbe Datei wie bei „Alles exportieren“, von selbst jeden Tag oder jede Woche in einem Ordner deiner Wahl gespeichert.',
    folder: 'Ordner',
    folderUnnamed: 'Gewählter Ordner',
    chooseOther: 'Anderen Ordner wählen',
    lost: 'Jukebox kann diesen Ordner nicht mehr erreichen: Er wurde verschoben oder gelöscht, oder die Berechtigung wurde zurückgenommen. Wähle ihn erneut, damit weiter gesichert wird.',
    chooseAgain: 'Ordner erneut wählen',
    every: 'Wie oft',
    daily: 'Jeden Tag',
    weekly: 'Jede Woche',
    keep: 'Behaltene Backups',
    keepNote: (count) =>
      oneOrMany(
        count,
        'Nur das neueste Backup bleibt im Ordner, ältere werden gelöscht. Sonst wird im Ordner nichts angerührt.',
        `Die neuesten ${format.number(count)} Backups bleiben im Ordner, ältere werden gelöscht. Sonst wird im Ordner nichts angerührt.`
      ),
    last: (when) => `Letztes Backup: ${when}.`,
    never: 'Noch kein Backup erstellt.',
    failed: 'Das letzte Backup konnte nicht erstellt werden. Beim nächsten Mal wird es erneut versucht.',
    now: 'Jetzt sichern',
    made: 'Gesichert.',
  },
  importBackup: {
    title: 'Importieren',
    note: 'Ein Backup einspielen. Du siehst, was darin ist, und wirst gefragt, bevor sich etwas ändert.',
    failed: 'Der Import ist fehlgeschlagen.',
    refused: (reason) => `${reason} Auf diesem Gerät wurde nichts geändert.`,
  },

  equalizer: { note: 'Bänder, Bass, Surround und Lautheit' },
  effects: { note: 'Breite, Crossfeed, Rotation und Pegel' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: 'Intelligentes Zurückspulen',
      note: 'Eine Kassette, die nach einer Weile wieder abgespielt wird, beginnt etwas vor der Stelle, an der sie aufgehört hat – je länger die Pause, desto weiter: drei Sekunden nach einer kurzen Pause, eine halbe Minute nach einem Tag. Aus, spielt sie genau dort weiter, wo sie stehen blieb.',
    },
    skipSilence: { title: 'Stille überspringen', note: 'Pausen im Gesprochenen werden übersprungen, eine Kassette läuft etwas kürzer. Musik wird nie verändert.' },
    voiceClarity: { title: 'Klarere Stimme', note: 'Brummen unter der Stimme wird abgesenkt und der Bereich, in dem Wörter unterschieden werden, leicht angehoben, über deinem Equalizer. Nur bei Kassetten.' },
    skipSponsors: { title: 'Sponsoren überspringen', note: 'In Kassetten von YouTube werden die von SponsorBlock-Hörern markierten Teile – Sponsorenhinweise, Eigenwerbung, Abo-Aufrufe – übersprungen.' },
    back: 'Zurückspringen',
    forward: 'Vorspringen',
    jumpNote: 'Wie weit die beiden Tasten neben Play bei einer Kassette springen, in Sekunden. Die Musik hat ihre eigene Einstellung unter Player.',
    podcasts: 'Podcasts',
    deletePlayed: {
      title: 'Gehörte Folgen löschen',
      off: 'Folgen der Podcasts, denen du folgst, bleiben nach dem Hören auf dem Telefon.',
      after: (days) => oneOrMany(days, 'Eine Folge eines Podcasts, dem du folgst, wird einen Tag nach dem Durchhören gelöscht, wenn die App sie geladen hat. Eine Folge mit Markierungen bleibt.', `Eine Folge eines Podcasts, dem du folgst, wird ${format.number(days)} Tage nach dem Durchhören gelöscht, wenn die App sie geladen hat. Eine Folge mit Markierungen bleibt.`),
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: 'Podcasts umziehen',
      export: 'Gefolgte Podcasts speichern',
      exportNote: 'Als OPML-Datei, die andere Podcast-Apps lesen können.',
      import: 'Podcasts aus einer Datei folgen',
      importNote: 'Eine OPML-Datei aus einer anderen Podcast-App. Den Sendungen wird gefolgt, ohne dass von selbst etwas geladen wird; das schaltest du für jede auf ihrer eigenen Seite ein.',
      importing: (done, total) => `${format.number(done)} von ${format.number(total)} gelesen …`,
      imported: (followed, already, failed) => [oneOrMany(followed, '1 Podcast gefolgt.', `${format.number(followed)} Podcasts gefolgt.`), already > 0 ? `${format.number(already)} schon gefolgt.` : '', failed > 0 ? `${format.number(failed)} nicht lesbar.` : ''].filter(Boolean).join(' '),
      nothing: 'In dieser Datei sind keine Podcasts.',
      failed: 'Die Datei konnte nicht gelesen oder geschrieben werden.',
      none: 'Du folgst noch keinen Podcasts.',
      saved: (count) => oneOrMany(count, '1 Podcast gespeichert.', `${format.number(count)} Podcasts gespeichert.`),
    },
  },
  jump: {
    title: 'Sprungweite',
    note: 'Wie weit die beiden Tasten links und rechts von Play in einem Titel springen, in Sekunden.',
  },
  crossfade: { note: 'Wie ein Titel in den nächsten übergeht' },
  loudness: {
    title: 'Lautstärke angleichen',
    note:
      'Leise Titel werden lauter, laute leiser. Ein Album, das der Reihe nach läuft, behält seine eigene Dynamik.',
  },
  lyricsLanguage: {
    title: 'Songtexte übersetzen in',
    note:
      'Songtexte werden auf dem Gerät übersetzt. Jede Sprache außer Englisch läuft über Englisch und lädt beim ersten Mal ein zweites Modell herunter.',
  },
};
