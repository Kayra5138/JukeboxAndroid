import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `Última compilación: ${when}`,
  lastBuiltUnknown: 'Última compilación: disponible tras instalar el nuevo APK',

  sections: {
    sound: 'Sonido',
    player: 'Reproductor',
    miniPlayer: 'Minirreproductor',
    tapes: 'Casetes',
    library: 'Biblioteca',
    downloads: 'Descargas y Descubrir',
    data: 'Tus datos',
    views: 'Vistas de la biblioteca',
    experimental: 'Experimental',
    credits: 'Créditos',
    layout: 'Diseño de la pantalla',
    rows: 'Listas y filas',
    motion: 'Movimiento y vibración',
    queue: 'Qué suena después',
    lists: 'Listas',
    storage: 'Almacenamiento',
    about: 'Acerca de',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: 'Aspecto', listening: 'Escucha', other: 'Otros' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `Abre ${where}, donde se ajusta.`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: 'Ordenar',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: 'Saltos de un casete',
  /** About: which build this is. */
  version: 'Versión',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: 'Hecho por otros e incluido en la app, con su origen. Una fila abre su página.',
    uses: { aero: 'Fondo de Aero', sundown: 'Fondo de Sundown', dorfic: 'Fondo de DORFic', frost: 'Fondo de Esmerilado', night: 'Fondo de Noche', rain: 'Fondo de Cristal de lluvia', abyss: 'Fondo de Profundo', grove: 'Fondo de Bosque', amber: 'Fondo de Ámbar', obsidian: 'Fondo de Obsidiana', sakura: 'Fondo de Sakura', seaglass: 'Fondo de Aqua', citrus: 'Fondo de Cítricos', recapType: 'Tipografía del resumen' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: 'Con permiso' },
    edited: 'editado aquí',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: 'La foto de un amigo',
  },
  categories: {
    waiting: (count) => `${format.number(count)} por decidir`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: 'Barra de desplazamiento', note: 'La barra junto a una lista larga, para agarrarla y llegar lejos de una vez.', always: 'Siempre', moving: 'Al desplazar', never: 'Nunca' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: 'Sugerencias bajo una lista', note: 'Bajo las canciones de una lista, otras de la biblioteca que podrían encajar, según las etiquetas en que se apoya la lista.' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: 'Deshacer tras quitar', note: 'Durante unos segundos después de quitar una canción de una lista, descartarla en el reproductor o rechazarla en Descubrir, un botón para recuperarla.' },
  search: {
    open: 'Buscar en los ajustes',
    title: 'Buscar en los ajustes',
    placeholder: 'Una palabra de cualquier ajuste',
    none: (query: string) => `Ningún ajuste dice «${query}».`,
  },
  language: {
    title: 'Idioma',
    note: 'El idioma de la app. No sigue el del teléfono.',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: 'Está activado, así que el cristal de este tema se dibuja sin desenfoque, bajo una película más densa que mantiene su texto legible. Se puede desactivar en Ajustes › Movimiento y vibración.',
    title: 'Tema',
    open: 'Colores, cristal o uno tuyo.',
    note: 'Sistema sigue el modo claro u oscuro del teléfono.',
    pair: {
      light: 'En modo claro',
      dark: 'En modo oscuro',
      note: 'Los dos temas entre los que cambia Sistema, igual que el teléfono.',
    },
    corners: {
      title: 'Esquinas',
      note: 'Lo redondeados que son tarjetas, botones y barras. Las portadas tienen su propio ajuste abajo; los botones e imágenes redondos siguen redondos.',
      steps: { sharp: 'Rectas', slight: 'Suaves', normal: 'Normales', round: 'Redondas', rounder: 'Muy redondas', roundest: 'Aún más redondas', fullest: 'Lo más redondas' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: 'Esquinas de portadas',
      note: 'Lo redondeadas que son las portadas y demás imágenes de lo que suena, aparte de tarjetas y botones.',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: 'Mostrar solo el tema en uso', show: 'Mostrar todos los temas' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: 'Seguir el modo claro u oscuro del teléfono',
      note: 'Elige un lado y luego toca un tema para él.',
      side: { light: 'Para claro', dark: 'Para oscuro' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: 'Un tema oscuro de día o uno claro de noche: nadie te lo impide, solo te lo comentamos.',
      /** What a screen reader says of a theme on a side. */
      used: { light: 'En modo claro', dark: 'En modo oscuro' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: 'Editar el tema personalizado',
    plainGlass: { title: 'Fondo de cristal sencillo', note: 'Los temas de cristal muestran un degradado suave en sus colores en lugar de una foto o del cielo de la portada.' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: 'Un tema distinto cada vez',
      note: 'Cada vez que se abre la app, un tema al azar entre los que marques.',
      tick: 'Marcar temas',
      done: 'Listo',
      all: 'Todos',
      none: 'Ninguno',
      now: 'Cambiar ahora',
      split: (light: number, dark: number) => `${light} claros · ${dark} oscuros`,
      empty: 'Marca al menos un tema para que esto haga algo.',
    },
  },
  customTheme: {
    open: 'Colores del tema personalizado',
    openNote: 'Elige un fondo y un color de acento para el tema personalizado. Todo lo demás se calcula a partir de ellos.',
    preview: 'Vista previa',
    background: 'Fondo',
    accent: 'Acento',
    surface: 'Tarjetas',
    automatic: 'Automático',
    automaticNote: 'Calculado a partir del fondo',
    presets: 'Colores sugeridos',
    hue: 'Matiz',
    saturation: 'Saturación',
    lightness: 'Luminosidad',
    degrees: (value) => `${value}°`,
    hex: 'Código de color',
    nudged: (colour) => `Se muestra como ${colour} para que todo lo que tenga encima se pueda leer.`,
    note:
      'Los colores del texto se calculan a partir de estos para que siempre se pueda leer. Por eso mismo, un color que elijas puede aclararse u oscurecerse un poco.',
    use: 'Usar este tema',
    reset: 'Restablecer',
    sample: {
      title: 'Título de la canción',
      line: 'Artista · Álbum',
      chip: 'Aleatorio',
      button: 'Reproducir',
    },
  },

  tags: { note: 'Información de las pistas y portadas de álbumes' },
  favoritesShown: { title: "Favoritos", note: "Una lista que siempre está, lo más nuevo arriba, que llenan un corazón en el reproductor y Añadir a Favoritos en el menú de una canción. Desactivada, los tres se ocultan y lo que tiene espera." },
  listButton: {
    title: 'Botón de añadir a lista',
    note:
      'Un botón en el reproductor que añade la canción que suena a una de tus listas sin pasar por su menú.',
  },
  autoplaySizes: { title: 'Canciones parecidas cada vez', library: 'De tu biblioteca', fresh: 'Nuevas de Discover', note: 'Cuántas se añaden cada vez que se rellena la cola, para «Seguir con canciones parecidas» y para una canción reproducida con parecidas. Cada canción nueva es una descarga. Mezcla toma tres cuartos de cada una.' },
  tap: {
    title: 'Al tocar una canción',
    note: 'Qué suena después de una canción que tocas en Tracks o en los resultados de búsqueda.',
    sheetNote: 'Play y Shuffle sobre un álbum o una lista, Shuffle all y Discover no cambian con esto. El menú de cada canción tiene «Reproducir con canciones parecidas» y «Reproducir solo esta» para una vez.',
    list: { label: 'El resto de la lista', note: 'Las canciones siguientes, en el orden mostrado.' },
    shuffled: { label: 'El resto de la lista, aleatorio', note: 'Primero esta, luego las demás de la lista en orden aleatorio.' },
    similar: { label: 'Canciones parecidas', note: 'Esta, y luego un grupo de canciones parecidas de tu biblioteca o de Discover, como elijas. Después, la cola sigue según «Seguir con canciones parecidas».' },
    only: { label: 'Solo esa canción', note: 'Nada después, salvo que «Seguir con canciones parecidas» añada algo.' },
    source: { title: 'Canciones parecidas de', note: 'De dónde vienen las primeras canciones tras una que tocas. Después, manda «Seguir con canciones parecidas».' },
    everywhere: { title: 'También en álbumes y listas', note: 'También al tocar una canción en la página de un álbum, lista, artista o carpeta. Desactivado, suenan en su propio orden.' },
  },
  autoplay: {
    title: 'Seguir con canciones parecidas',
    note: 'Cuando la cola está a punto de acabarse, se añaden al final canciones parecidas a las que estabas escuchando.',
    sheetNote: 'Se añaden unas canciones antes del final, así que suenan como el resto de la cola, también con la pantalla bloqueada. Nunca con la repetición activada.',
    off: {
      label: 'Desactivado',
      note: 'No se añade nada. La música se detiene al acabar la cola.',
    },
    library: {
      label: 'De tu biblioteca',
      note: 'Elegidas por etiquetas, artistas y lo que sueles escuchar junto. Funciona sin conexión.',
    },
    fresh: {
      label: 'Canciones nuevas',
      note: 'Canciones que aún no tienes, encontradas por Descubrir. Usa la red y descarga de YouTube como Descubrir, y respeta su ajuste de Wi-Fi.',
    },
    mixed: {
      label: 'Mezcla',
      note: 'Dos de tu biblioteca y luego una nueva. Las nuevas usan la red y las descargas de YouTube como Descubrir, y respetan su ajuste de Wi-Fi.',
    },
  },
  downloads: {
    listen: { title: 'Canciones escuchadas y no guardadas', note: 'Se borran estos días después de descargarse, salvo que las guardes: con el corazón, en una lista o desde su menú.', days: (days) => oneOrMany(days, '1 día', `${format.number(days)} días`)  },
    note: 'Lo que se está descargando, lo que espera y lo que ha terminado.',
    button: {
      title: 'Botón flotante de descargas',
      note: 'Un botón redondo sobre la app mientras se descarga algo, y durante unos minutos después. Tócalo para ver cómo va.',
    },
    check: {
      title: 'Buscar un descargador de YouTube más reciente',
      note: 'Como mucho una vez al día, y solo cuando abres Descargas o descargas algo, Jukebox pregunta a GitHub cuál es la última versión de yt-dlp. No se envía nada sobre ti ni sobre tu biblioteca, y no se descarga nada hasta que tú lo digas.',
    },
  },
  discover: { note: 'Cuántas canciones tiene la lista, cada cuánto se renueva y lo que has descartado.' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: 'Aspecto del reproductor', open: 'Lo que aparece en lugar de la portada y lo que se mueve con la música.' },
  coverLook: {
    songs: 'Canciones',
    tapes: 'Cintas',
    cover: 'Portada',
    record: 'Disco',
    cassette: 'Casete',
    note: 'Lo que aparece en el reproductor en lugar de la portada. Un disco gira mientras suena; un casete pasa la cinta de un carrete al otro a medida que avanza la parte. Con «Sin animaciones decorativas» ambos se quedan quietos.',
    tonearm: 'Brazo',
    tonearmNote: 'Un brazo sobre el disco; su aguja va del borde a la etiqueta a medida que avanza la canción.',
    motion: 'Con la música',
    none: 'Nada',
    spectrum: 'Espectro',
    ripple: 'Ondas',
    breathe: 'Respiración',
    scope: 'Osciloscopio',
    motionNote: 'Lo que se mueve con la música a su alrededor, a la vez que lo que oyes, también con auriculares. Solo mientras suena y el reproductor está abierto.',
    punch: 'Golpe',
    spectrogram: 'Espectrograma',
    sparks: 'Chispas',
    aurora: 'Aurora',
    notes: {
      spectrum: 'Barras de lo fuerte que suena cada tono; rayos alrededor de un disco.',
      ripple: 'Anillos que salen del borde en cada golpe.',
      breathe: 'Crece un poco con la música, con un brillo detrás.',
      punch: 'Crece un poco en cada golpe y vuelve a su sitio.',
      scope: 'La línea del propio sonido.',
      spectrogram: 'Los últimos segundos de cada tono, pasando.',
      sparks: 'Chispas que salen de su borde en cada golpe, por todo el reproductor.',
      aurora: 'Nubes con los colores de la portada detrás de todo el reproductor; cada una crece con una parte del sonido.',
    },
  },
  liveTabs: { title: 'Mostrar pestañas al deslizar', note: 'Abre la pestaña u opción a la que llega el dedo, tras una breve pausa o al instante. Exige mucho más al teléfono.', ways: { off: 'Desactivado', pause: 'Tras una pausa', live: 'Al instante' } },
  still: {
    title: 'Sin animaciones decorativas',
    note: 'Menos animaciones, sin desenfoque ni efectos de cristal, para teléfonos que se traban.',
  },
  scriptNames: { title: 'Nombres en otras escrituras', latin: 'Letras latinas', original: 'Original', note: 'Si una búsqueda encontró el nombre de una canción en letras latinas y en su propia escritura (japonés, chino, coreano), cuál muestra la biblioteca. Las canciones buscadas antes se completan al buscarlas de nuevo.' },
  haptics: {
    title: "Vibración",
    mode: "Vibrar",
    modes: { off: "No", essential: "Lo esencial", balanced: "Equilibrado", all: "Todo", custom: "A medida" },
    modeNotes: {
      off: "La app no vibra nunca.",
      essential: "Solo donde más dice: una pulsación larga, si algo funcionó o no, y el juego.",
      balanced: "Como viene la app: pulsaciones largas, interruptores y opciones, resultados, botones del reproductor y el juego; no las paradas de un deslizador ni la apertura de menús.",
      all: "Todo: pulsaciones largas y arrastres, interruptores y opciones, paradas de un deslizador, resultados, botones del reproductor, la apertura de menús y tarjetas, y el juego.",
      custom: "Elige abajo qué momentos vibran.",
    },
    strength: "Intensidad",
    strengthNote: "Se nota al soltar. El 100 % es lo recomendado; por encima, los mismos toques se hacen más fuertes, hasta lo más fuerte al 200 %. Los teléfonos cuyo motor no se puede graduar mantienen su propia intensidad.",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "recomendado",
    groupsHeading: "Qué vibra",
    groups: {
      holds: { title: "Pulsar y arrastrar", note: "Una pulsación larga, una fila levantada para moverla, el dedo por las casillas." },
      choices: { title: "Interruptores y opciones", note: "Interruptores, las pestañas de una opción, una opción elegida." },
      notches: { title: "Topes y pasos", note: "Velocidad normal, 0 dB, el centro de un control, las columnas de un gráfico." },
      results: { title: "Resultados", note: "Algo funcionó o no: encontrado, escrito, añadido, importado." },
      player: { title: "Botones del reproductor", note: "Reproducir, saltar, repetir, el corazón, tocar una línea de la letra." },
      menus: { title: "Menús y tarjetas", note: "Un menú o una tarjeta que se abre. Solo con Todo." },
      fun: { title: "Juego y diversión", note: "Las teclas de Piano Tiles, y más." },
    },
    phone: "Si la respuesta táctil está desactivada en los ajustes del teléfono, la app tampoco vibra.",
  },
  moreButton: {
    title: 'Tres puntos en cada fila',
    note:
      'Al final de cada fila de pistas y álbumes, abren el mismo menú que una pulsación larga. Mantener pulsada una fila también funciona sin ellos.',
  },
  removeButton: {
    queue: 'Cruz en cada fila de la cola',
    lists: 'Cruz en cada fila de una lista',
    note: 'Quita una canción con un toque. Sin ella, desliza la fila a la izquierda o usa su menú.',
  },
  miniPlayer: {
    shows: 'Lo que muestra',
    progress: {
      title: 'Progreso',
      none: 'Nada',
      line: 'Línea',
      fill: 'Relleno',
      note: 'Por dónde va la canción: una línea fina en el borde inferior o toda la barra llenándose a medida que avanza.',
    },
    line: {
      title: 'Bajo el nombre',
      artist: 'Artista',
      album: 'Álbum',
      both: 'Artista y álbum',
      left: 'Tiempo restante',
      next: 'A continuación',
      note: 'Lo que dice la segunda línea.',
    },
    cover: {
      title: 'Portada',
      square: 'Cuadrada',
      round: 'Redonda',
      record: 'Disco',
      note: 'El disco gira mientras suena la canción.',
    },
    buttons: {
      title: 'Botones',
      aside: 'Hasta cuatro, en el orden en que aparecen aquí.',
      names: {
        previous: 'Anterior',
        playPause: 'Reproducir y pausar',
        next: 'Siguiente',
        back: 'Retroceder',
        forward: 'Avanzar',
        heart: 'Favorito',
        shuffle: 'Aleatorio',
        repeat: 'Repetir',
      },
    },
    handling: 'Tacto',
    swipe: {
      title: 'Al deslizar',
      none: 'Nada',
      track: 'Otra canción',
      seek: 'Avanzar o retroceder',
      volume: 'Volumen',
      note: 'Deslizada de lado: la canción anterior o siguiente; el punto de la canción donde está el dedo sobre la barra, el borde izquierdo el inicio y el derecho el final; o más alto y más bajo.',
    },
    hold: {
      title: 'Mantenerla pulsada abre',
      none: 'Nada',
      menu: 'El menú de la canción',
      queue: 'La cola',
      lyrics: 'La letra',
      note: 'Lo que hace una pulsación larga sobre la canción.',
    },
    look: 'Aspecto',
    floating: {
      title: 'Flotante',
      note: 'Redondeada y separada de los bordes, en lugar de ocupar todo el ancho.',
    },
    tint: {
      title: 'Color de la portada',
      note: 'Teñida con el color de la portada de lo que suena.',
    },
    leftHanded: {
      title: 'Para zurdos',
      note: 'Los botones a la izquierda y la canción a la derecha.',
    },
  },
  tabs: {
    title: 'Pestañas',
    notes: {
      library: 'Tus pistas, álbumes, artistas, casetes y carpetas.',
      lists: 'Tus listas, listas inteligentes y favoritos.',
      search: 'Descubrir y descargar de YouTube. Si ocultas esta pestaña, ambos se ocultan con ella.',
      stats: 'Lo que has escuchado y tus informes de escucha.',
      settings: 'Cómo se ve, suena y se comporta la app.',
    },
    aside: 'Biblioteca y Ajustes siempre están.',
    names: 'Nombres bajo los iconos',
    namesNote: 'Si está desactivado, la barra solo muestra sus iconos y es un poco más baja. En horizontal siempre es así.',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: 'Barras flotantes',
    floatingBarsNote: 'La barra superior, la barra de pestañas y el minirreproductor quedan separados de los bordes sobre paneles de cristal, en lugar de ocupar todo el ancho.',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: 'Ocultar la barra superior al desplazarse',
    autoHideNote: 'Se aparta al desplazar una lista hacia abajo y vuelve con el primer movimiento hacia arriba.',
    floatingApart: 'Cada barra por separado',
    floatingApartNote: 'Un interruptor para la barra superior, la barra de pestañas y el minirreproductor, y cómo se unen. En horizontal flotan todas juntas: si una flota, flotan todas.',
    floating: 'Barra de pestañas flotante',
    floatingNote: 'Una cápsula separada de los bordes, en lugar de una franja a todo lo ancho. Con el minirreproductor flotante, ambos son un solo panel de cristal.',
    topFloating: 'Barra superior flotante',
    topFloatingNote: 'Los controles de la parte superior de cada pestaña quedan sobre un solo panel de cristal separado de los bordes, en lugar de una barra a todo lo ancho.',
    miniFloating: 'Minirreproductor flotante',
    miniFloatingNote: 'Redondeado y separado de los bordes, en lugar de a todo lo ancho.',
    miniLocked: 'Flota mientras flota la barra de pestañas: los dos son un solo panel.',
        topMerged: 'Un panel arriba',
    topMergedNote: 'Las pestañas, la búsqueda y lo de debajo en un solo panel de cristal. Desactivado, las pestañas van en un panel propio. Solo con la barra superior flotante.',
    bottomMerged: 'Un panel abajo',
    bottomMergedNote: 'La barra de pestañas y el minirreproductor en un solo panel de cristal. Desactivado, cada uno es una cápsula. Solo con la barra de pestañas flotante.',
  },

  views: {
    notes: {
      tracks: 'Todas las pistas, una por fila.',
      albums: 'Discos, reunidos según lo que dicen las etiquetas.',
      artists: 'Todos los artistas a los que se atribuye alguna canción. Una canción de dos artistas aparece en ambos.',
      folders: 'Las carpetas donde están los archivos, dentro de la carpeta de la biblioteca.',
      tapes: 'Audiolibros, pódcasts y grabaciones largas de la carpeta Tapes de la biblioteca, que siguen donde los dejaste.',
    },
    onlyHint: 'Es la única vista activada, así que sigue activada',
    toggleHint: 'Muestra u oculta esta vista en la biblioteca',
    asideOne: 'Con una sola vista activada, la biblioteca la muestra sin selector. Siempre queda al menos una activada.',
    asideMany: 'El selector de la biblioteca ofrece las vistas activadas. Siempre queda al menos una activada.',
  },

  sameSong: {
    note: (count) =>
      oneOrMany(
        count,
        'Un archivo que parece una canción que ya tenías en otro archivo. Su historial se mantiene aparte hasta que decidas.',
        `${format.number(count)} archivos que parecen canciones que ya tenías en otro archivo. Su historial se mantiene aparte hasta que decidas.`
      ),
  },
  exportAll: {
    title: 'Exportar todo',
    note:
      'Tu historial de escucha, listas, etiquetas, letras y ajustes, los pódcasts que sigues y dónde vas en cada casete y lo que marcaste, en un archivo que guardas donde quieras. No incluye la música.',
    failed: 'No se ha podido guardar la copia de seguridad.',
  },
  autoBackup: {
    title: 'Copia de seguridad automática',
    off: 'El mismo archivo que «Exportar todo», guardado solo cada día o cada semana en una carpeta que eliges tú.',
    folder: 'Carpeta',
    folderUnnamed: 'Carpeta elegida',
    chooseOther: 'Elegir otra carpeta',
    lost: 'Jukebox ya no puede acceder a esta carpeta: se movió o se borró, o se retiró el permiso. Vuelve a elegirla para seguir haciendo copias.',
    chooseAgain: 'Elegir la carpeta de nuevo',
    every: 'Frecuencia',
    daily: 'Cada día',
    weekly: 'Cada semana',
    keep: 'Copias guardadas',
    keepNote: (count) =>
      oneOrMany(
        count,
        'Solo se guarda la más reciente en la carpeta y las anteriores se borran. No se toca nada más de la carpeta.',
        `Se guardan las ${format.number(count)} más recientes en la carpeta y las anteriores se borran. No se toca nada más de la carpeta.`
      ),
    last: (when) => `Última copia: ${when}.`,
    never: 'Todavía no se ha hecho ninguna copia.',
    failed: 'No se ha podido hacer la última copia. Se volverá a intentar la próxima vez.',
    now: 'Hacer una copia ahora',
    made: 'Copia hecha.',
  },
  importBackup: {
    title: 'Importar',
    note: 'Trae una copia de seguridad. Verás lo que contiene y se te preguntará antes de cambiar nada.',
    failed: 'No se ha podido importar.',
    refused: (reason) => `${reason} No se ha cambiado nada en este teléfono.`,
  },

  equalizer: { note: 'Bandas, graves, sonido envolvente y realce de volumen' },
  effects: { note: 'Amplitud, crossfeed, rotación y nivel' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: 'Rebobinado inteligente',
      note: 'Un casete que vuelve a sonar tras un rato empieza un poco antes de donde se dejó, más atrás cuanto más tiempo pasó: tres segundos tras una pausa corta, medio minuto tras un día. Desactivado, sigue justo donde se detuvo.',
    },
    skipSilence: { title: 'Saltar silencios', note: 'Las pausas de lo que se dice se saltan y el casete dura algo menos. La música nunca se toca.' },
    voiceClarity: { title: 'Voz más clara', note: 'Se baja el retumbe bajo la voz y se realza un poco la parte que distingue las palabras, sobre tu ecualizador. Solo mientras suena un casete.' },
    skipSponsors: { title: 'Saltar patrocinios', note: 'En los casetes de YouTube se saltan las partes marcadas por los oyentes de SponsorBlock: mensajes de patrocinadores, autopromoción y peticiones de suscripción.' },
    back: 'Saltar atrás',
    forward: 'Saltar adelante',
    jumpNote: 'Cuánto saltan los dos botones a los lados de reproducir en un casete, en segundos. La música tiene el suyo en Reproductor.',
    podcasts: 'Pódcasts',
    deletePlayed: {
      title: 'Borrar episodios escuchados',
      off: 'Los episodios de los pódcasts que sigues se quedan en el teléfono después de escucharlos.',
      after: (days) => oneOrMany(days, 'Un episodio de un pódcast que sigues se borra un día después de escucharlo entero, si la app lo descargó. Uno con marcas se queda.', `Un episodio de un pódcast que sigues se borra ${format.number(days)} días después de escucharlo entero, si la app lo descargó. Uno con marcas se queda.`),
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: 'Llevar tus pódcasts',
      export: 'Guardar los pódcasts que sigues',
      exportNote: 'Como archivo OPML, que otras apps de pódcasts pueden leer.',
      import: 'Seguir pódcasts desde un archivo',
      importNote: 'Un archivo OPML de otra app de pódcasts. Se siguen sin descargar nada por sí solos; actívalo para cada uno en su propia pantalla.',
      importing: (done, total) => `Leyendo ${format.number(done)} de ${format.number(total)}…`,
      imported: (followed, already, failed) => [oneOrMany(followed, 'Seguido 1 pódcast.', `Seguidos ${format.number(followed)} pódcasts.`), already > 0 ? `${format.number(already)} ya se seguían.` : '', failed > 0 ? `${format.number(failed)} no se pudieron leer.` : ''].filter(Boolean).join(' '),
      nothing: 'Ese archivo no tiene pódcasts.',
      failed: 'No se pudo leer ni escribir el archivo.',
      none: 'Aún no sigues ningún pódcast.',
      saved: (count) => oneOrMany(count, 'Guardado 1 pódcast.', `Guardados ${format.number(count)} pódcasts.`),
    },
  },
  jump: {
    title: 'Salto',
    note: 'Cuántos segundos avanzan o retroceden en la pista los dos botones a cada lado de reproducir.',
  },
  crossfade: { note: 'Cómo una pista da paso a la siguiente' },
  loudness: {
    title: 'Igualar el volumen',
    note:
      'Las pistas suaves suben y las fuertes bajan. Un álbum escuchado en orden conserva sus partes suaves y fuertes.',
  },
  lyricsLanguage: {
    title: 'Traducir las letras a',
    note:
      'Las letras se traducen en el teléfono. Cualquier idioma que no sea el inglés pasa por el inglés, y la primera vez se descarga un segundo modelo.',
  },
};
