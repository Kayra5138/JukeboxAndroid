import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "Favoritos", kept: "Favoritos no se puede borrar. Se puede renombrar, vaciar u ocultar en Ajustes → Listas." },
  naming: {
    heading: 'Pon nombre a la lista',
    placeholder: 'Nombre de la lista',
    create: 'Crear',
  },

  screen: {
    newList: 'Nueva lista',
    fromTag: 'Desde una etiqueta',
    empty: 'Aún no hay nada. Una lista es un orden que tú eliges, que es justo lo que las etiquetas no pueden guardar.',
    followingTag: (count, tag) =>
      `${format.number(count)} ${oneOrMany(count, 'pista', 'pistas')} · sigue la etiqueta ${tag}`,
    fromListening: 'Según lo que escuchas',
    count: (count) => `${format.number(count)} ${oneOrMany(count, 'lista', 'listas')}`,
    more: 'Más',
    files: 'Archivos de listas',
    yours: 'Tus listas',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Fijadas',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Nueva',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Las listas hechas con lo que escuchas aparecen a medida que escuchas.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Opciones de la lista',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Buscar listas',
    noMatch: 'No hay ninguna lista con ese nombre',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'La cola está vacía',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Nueva lista',
      list: { label: 'Lista vacía', detail: 'Añades las canciones tú' },
      smart: { label: 'Lista inteligente', detail: 'Se llena sola con reglas' },
      tag: { label: 'Desde una etiqueta', detail: 'Todo lo que lleva una etiqueta' },
      queue: { label: 'Desde la cola', detail: 'Lo que suena ahora, como lista' },
      importFiles: { label: 'Importar listas…', detail: 'Desde otros reproductores y servicios' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} elegidas`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Escucha', name: 'A–Z', made: 'Nuevo', songs: 'Pistas', length: 'Duración', manual: 'Propio' },
      spoken: { played: 'Ordenadas por última escucha', name: 'Ordenadas por nombre', made: 'Ordenadas por creación', songs: 'Ordenadas por número de pistas', length: 'Ordenadas por duración', manual: 'En tu propio orden' },
      hint: 'Cambia el orden de tus listas',
    },
    showAll: (count) => `Ver las ${format.number(count)}`,
    showFewer: 'Ver menos',
    shuffleList: (list) => `Reproducir ${list} en aleatorio`,
    holdToShuffle: 'Mantén pulsado para reproducir en aleatorio',

    tagSheet: {
      heading: 'Crear una lista desde una etiqueta',
      follows: 'Sigue la etiqueta',
      copy: 'Una copia',
      followsHint:
        'Siempre lo que lleve la etiqueta. Si etiquetas algo más adelante, aparece aquí; no se puede reordenar ni quitar nada.',
      copyHint:
        'Toma lo que lleva la etiqueta ahora mismo. Después cada una va por su lado, así que puedes ordenar la lista a tu gusto.',
      noTags: 'Aún no hay etiquetas. Busca primero los datos de algunas pistas.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Seleccionar', hint: 'Luego marca otras para unirlas, exportarlas o borrarlas' },
    copy: { label: 'Hacer una copia', hint: 'Una lista nueva con las mismas canciones o las mismas reglas' },
    copyName: (name: string) => `${name} (copia)`,
    merge: 'Unir',
    mergeHeading: 'Nombre de la lista unida',
    merged: (count: number, name: string) => `${format.number(count)} listas unidas en ${name}`,
    deleteMany: (count: number) => `¿Borrar ${format.number(count)} listas?`,
    deleted: (count: number) => `${format.number(count)} listas borradas`,
  },

  auto: {
    mostPlayed: { name: 'Más escuchadas', hint: 'Lo que vuelves a poner una y otra vez' },
    recentlyPlayed: { name: 'Escuchado hace poco', hint: 'Lo último que has escuchado' },
    recentlyFound: { name: 'Nuevas este mes', hint: 'Escuchadas por primera vez desde principios de mes' },
    neverPlayed: { name: 'Nunca escuchado', hint: 'En tu biblioteca, aún sin escuchar' },
    forgotten: { name: 'Olvidadas', hint: 'Muy escuchadas en su día, y sin escuchar desde hace medio año' },
    skipped: { name: 'Más saltadas', hint: 'Las que siempre te saltas' },
    thisHour: { name: 'A esta hora', hint: 'Lo que escuchas a esta hora del día' },
    morning: { name: 'Mañanas', hint: 'Lo que escuchas por la mañana' },
    evening: { name: 'Tardes', hint: 'Lo que escuchas por la tarde' },
    night: { name: 'Noches', hint: 'Lo que escuchas tarde por la noche' },
    weekend: { name: 'Fines de semana', hint: 'Lo que escuchas sábados y domingos' },
    recentlyAdded: { name: 'Añadido recientemente', hint: 'Lo más nuevo de tu biblioteca' },
    downloaded: { name: 'Descargado', hint: 'Lo que llegó de YouTube y Descubrir' },
    lastYearThisMonth: { name: 'Hace un año', hint: 'Lo que escuchabas este mes el año pasado' },
    thisYear: { name: 'Este año', hint: 'Lo más escuchado desde enero' },
    notLately: { name: 'No últimamente', hint: 'Muy escuchado hasta hace un mes o así' },
    neverSkipped: { name: 'Nunca saltado', hint: 'Escuchado hasta el final cada vez' },
    heardOnce: { name: 'Escuchado una vez', hint: 'Sonó una vez y no más' },
    lovedRarely: { name: 'Favorito, poco escuchado', hint: 'En Favoritos, casi nunca puesto' },
  },

  picker: {
    heading: (count) =>
      oneOrMany(count, 'Añadir 1 pista a', `Añadir ${format.number(count)} pistas a`),
    noLists: 'Aún no hay listas.',
    newList: 'Nueva lista…',
    inIt: (count: number) => (count === 1 ? 'Ya está' : 'Ya están todas'),
    someInIt: (count: number, of: number) => `${format.number(count)} de ${format.number(of)} ya están`,
    removed: (count: number, list: string) =>
      oneOrMany(count, `Quitada de ${list}`, `${format.number(count)} canciones quitadas de ${list}`),
    already: (list) => `Ya estaba todo en ${list}`,
    added: (count, list) =>
      oneOrMany(
        count,
        `1 pista añadida a ${list}`,
        `${format.number(count)} pistas añadidas a ${list}`
      ),
  },

  trackPicker: {
    heading: 'Añadir pistas',
    search: 'Busca en la biblioteca',
    alreadyHere: 'Ya está en esta lista',
    add: (count) => `Añadir ${format.number(count)} ${oneOrMany(count, 'pista', 'pistas')}`,
  },

  list: {
    album: 'Álbum',
    artist: 'Artista',
    folder: 'Carpeta',
    list: 'Lista',

    everythingTagged: (tag) => `Todo lo etiquetado con ${tag}, tal como está ahora`,
    away: (count) =>
      oneOrMany(
        count,
        '1 más no está ahora en la biblioteca',
        `${format.number(count)} más no están ahora en la biblioteca`
      ),

    addTracks: 'Añadir pistas',
    cover: 'Portada',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Fijar',
    unpin: 'Dejar de fijar',
    deleteList: 'Eliminar lista',

    albums: 'Álbumes',
    tracks: 'Pistas',
    opensAlbum: 'Abre el álbum',

    empty: {
      editable: 'Aún no hay nada aquí. Añade pistas arriba o mándalas aquí desde la biblioteca.',
      tag: 'Aún nada lleva esa etiqueta. Añádela a algunas pistas y aparecerán aquí.',
      album: 'Ese disco ya no está en la biblioteca.',
      artist: 'Ya no hay nada en la biblioteca atribuido a este artista.',
      folder: 'Ya no hay nada en esa carpeta.',
      auto: 'Todavía no hay nada que encaje. Escucha unas cuantas cosas primero.',
    },

    mightBelong: 'Podrían encajar aquí',
    mightBelongHint:
      'Según las etiquetas en las que ya se apoya la lista, con más peso para las poco comunes que para una que lleve media biblioteca.',

    choosePicture: 'Elegir una imagen…',
    firstFour: 'Usar las cuatro primeras',

    renameHeading: 'Renombrar la lista',
    deleteQuestion: (name) => `¿Eliminar «${name}»?`,
    deleteHint: 'Se elimina la lista. Las pistas siguen en el teléfono.',
  },

  files: {
    importFiles: 'Importar listas M3U…',
    exportAll: 'Exportar todas las listas…',
    export: 'Exportar…',
    untitled: 'Lista importada',
    liked: 'Canciones que te gustan',
    reading: 'Leyendo las listas…',

    choose: {
      heading: '¿Qué listas?',
      hint: 'Las marcadas se importan como listas. Las que no tienen ninguna canción en la biblioteca quedan sin marcar.',
      found: (found, total) => `${format.number(found)} de ${format.number(total)} en la biblioteca`,
      all: 'Todas',
      none: 'Ninguna',
      bring: (count) => oneOrMany(count, 'Importar 1 lista', `Importar ${format.number(count)} listas`),
    },
    conflict: {
      heading: (name) => `Ya hay una lista llamada «${name}»`,
      hint: 'El archivo puede ocupar su lugar, conservando la portada, o entrar como una lista aparte.',
      replace: 'Reemplazarla',
      keepBoth: (name) => `Añadir como «${name}»`,
      skip: 'Omitir este archivo',
    },

    result: {
      heading: 'Importado',
      imported: (name, found, total) =>
        `Lista ${name} importada: ${format.number(found)} de ${format.number(total)} encontradas`,
      repeated: (count) =>
        oneOrMany(
          count,
          'Una pista aparecía más de una vez en el archivo; en la lista aparece solo una vez.',
          `${format.number(count)} pistas aparecían más de una vez en el archivo; en la lista cada una aparece solo una vez.`
        ),
      showMissing: (count) =>
        oneOrMany(count, 'Ver la no encontrada', `Ver las ${format.number(count)} no encontradas`),
      hideMissing: 'Ocultarlas',
      reasons: {
        notFound: 'Nada de la biblioteca coincide',
        ambiguous: 'Coincide más de una pista',
        web: 'Una dirección web, no un archivo',
      },
      tooBig: (file) => `${file} es demasiado grande para ser una lista.`,
      unreadable: (file) => `No se ha podido leer ${file} como lista.`,
      empty: (file) => `${file} está vacío.`,
      skipped: (file) => `Se ha omitido ${file}.`,
      encoding: (encoding) => `Leído como ${encoding}`,
      open: 'Abrir',
    },

    exportSheet: {
      heading: 'Exportar como lista M3U',
      headingAll: 'Exportar todas las listas',
      phone: 'Rutas del teléfono',
      phoneHint:
        'Rutas completas como /storage/emulated/0/Music/…, que entienden los demás reproductores de este teléfono, pongas donde pongas el archivo.',
      library: 'Desde la carpeta de la biblioteca',
      libraryHint:
        'Rutas que empiezan dentro de la carpeta de la biblioteca, para un ordenador con la misma música. Pon el archivo en la raíz de esa carpeta.',
      save: 'Guardar…',
      chooseFolder: 'Elegir una carpeta…',
      allHint:
        'Un archivo .m3u8 por cada una de tus listas, en la carpeta que elijas. Si ya hay uno con el mismo nombre, se reemplaza.',
    },

    saved: (name) => `${name} guardada como lista M3U`,
    savedAll: (count, folder) =>
      oneOrMany(count, `1 lista guardada en ${folder}`, `${format.number(count)} listas guardadas en ${folder}`),
    notSaved: (names) => `Sin guardar: ${names}`,
    leftOut: (count) =>
      oneOrMany(
        count,
        'Se ha dejado fuera 1 pista: ahora no está en la carpeta de la biblioteca.',
        `Se han dejado fuera ${format.number(count)} pistas: ahora no están en la carpeta de la biblioteca.`
      ),
    failed: (reason) => `No ha funcionado: ${reason}`,
  },
};
