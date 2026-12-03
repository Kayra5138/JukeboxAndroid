import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const backup: Strings['backup'] = {
  imported: 'Importado',
  importedBody:
    'Ya está todo dentro. Jukebox tiene que reiniciarse para mostrarlo: lo que ves ahora en pantalla se leyó antes de importar.',
  restart: 'Reiniciar Jukebox',

  question: '¿Importar esta copia de seguridad?',
  made: (when, app) =>
    when
      ? app
        ? `Creada el ${when} con Jukebox ${app}.`
        : `Creada el ${when}.`
      : app
        ? `Una copia creada con Jukebox ${app}.`
        : 'Una copia de seguridad.',
  listens: (count) => `${format.number(count)} ${oneOrMany(count, 'escucha', 'escuchas')}`,
  tagged: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'canción etiquetada', 'canciones etiquetadas')}`,
  followed: (count) => oneOrMany(count, '1 programa seguido', `${format.number(count)} programas seguidos`),
  withLyrics: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'canción con letra', 'canciones con letra')}`,

  songs: (found, total) => {
    if (total === 0) return 'No incluye ninguna canción.';
    const missing = total - found;
    const rest = oneOrMany(
      missing,
      'Sus escuchas se conservan, pero sus etiquetas, su letra y sus posiciones en listas no tienen canción a la que asociarse y se descartan.',
      'Sus escuchas se conservan, pero sus etiquetas, letras y posiciones en listas no tienen canción a la que asociarse y se descartan.'
    );
    if (total === 1) {
      return found === 1
        ? 'La canción que contiene está en tu biblioteca.'
        : `La canción que contiene no está en este teléfono. ${rest}`;
    }
    if (found === 0) {
      return `Ninguna de las ${format.number(total)} canciones que contiene está en este teléfono. ${rest}`;
    }
    if (found === total) return `Las ${format.number(total)} canciones que contiene están en tu biblioteca.`;
    const here = `${format.number(found)} de las ${format.number(total)} canciones que contiene ${oneOrMany(found, 'está', 'están')} en tu biblioteca.`;
    return missing > 0
      ? `${here} ${oneOrMany(missing, 'La otra no está', `Las otras ${format.number(missing)} no están`)} en este teléfono. ${rest}`
      : here;
  },

  importing: 'Importando…',
  merge: 'Combinar',
  mergeHint: 'Se suma a lo que ya hay. No se elimina nada de este teléfono.',
  replace: 'Reemplazar',
  replaceHint: 'Se borra lo que hay y se usa la copia en su lugar. No se puede deshacer.',

  notABackup: 'Ese archivo no es una copia de seguridad de Jukebox.',
  newer: 'Esa copia se creó con una versión más reciente de Jukebox. Actualiza la app para leerla.',
  needsBuildToExport: 'Instala la versión actualizada de la app para exportar.',
  needsBuildToImport: 'Instala la versión actualizada de la app para importar.',

  history: {
    title: 'Importar historial de escucha',
    note: 'Tus escuchas de Last.fm, Spotify, Apple Music, YouTube Music o ListenBrainz, de los archivos que te dejan descargar. Verás lo que se ha encontrado y se te preguntará antes de cambiar nada.',
    question: '¿Importar estas escuchas?',
    range: (from, to) => (from === to ? `Todas del ${from}.` : `Del ${from} al ${to}.`),
    matched: (matched, total) =>
      `${format.number(matched)} de ${format.number(total)} ${oneOrMany(matched, 'es de una canción', 'son de canciones')} de tu biblioteca. Las demás se guardan con sus propios nombres y cuentan igualmente en tus estadísticas.`,
    short: (count) =>
      `${oneOrMany(count, 'Una escucha dura', `${format.number(count)} escuchas duran`)} menos de medio minuto y ${oneOrMany(count, 'se descarta', 'se descartan')}.`,
    already: (count) =>
      `${oneOrMany(count, 'Una escucha ya está', `${format.number(count)} escuchas ya están`)} en tu historial y ${oneOrMany(count, 'se descarta', 'se descartan')}.`,
    nothing: 'Todas sus escuchas ya están en tu historial o son demasiado cortas para contar.',
    added: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'escucha añadida', 'escuchas añadidas')} a tu historial.`,
    notHistory:
      'Eso no es un historial de escucha que Jukebox pueda leer. Elige los archivos que te dio Last.fm, Spotify, Apple Music, YouTube Music o ListenBrainz: CSV, JSON o HTML, o el zip en el que venían.',
    tooBig: 'Ese archivo es demasiado grande para leerlo.',
    youtubeLibraryOnly: 'Esa es la lista de canciones de tu biblioteca de YouTube Music, que no dice cuándo se escucharon. Elígela junto con el historial de reproducciones del mismo Takeout.',
    failed: 'No se han podido importar las escuchas. No se ha cambiado nada.',
    intro: 'Consigue tu historial de escucha de cada app de abajo y elige aquí los archivos: todos a la vez o app por app. No cambia nada hasta que hayas visto lo encontrado y digas que sí.',
    choose: 'Elegir archivos',
    open: (place) => `Abrir ${place}`,
    how: {
      spotify: 'En la página de privacidad de Spotify, pide tu historial de reproducción ampliado: cada año que has escuchado, al segundo. Puede tardar hasta 30 días; los datos de la cuenta llegan antes y cubren el último año. Spotify te envía un correo cuando está listo: descarga el zip y elígelo aquí tal cual.',
      youtube: 'En Google Takeout, desmarca todo y marca solo YouTube y YouTube Music. En sus datos deja el historial y music-library-songs, y en los formatos elige JSON para el historial. Google te envía un correo cuando está listo: descarga el zip y elígelo aquí tal cual. YouTube no dice cuánto sonó una canción; una saltada en menos de medio minuto se nota por la siguiente y no se cuenta.',
      apple: 'En la página Datos y privacidad de Apple, pide una copia de tu información de los servicios multimedia de Apple. Apple te envía un correo cuando está listo, en una semana: descarga el zip y elígelo aquí tal cual.',
      lastfm: 'Last.fm no tiene exportación propia. Un exportador gratuito hecho por sus oyentes, como el enlazado aquí, guarda tus scrobbles en un archivo CSV: elige ese archivo aquí.',
      listenbrainz: 'En ListenBrainz, exporta tus escuchas desde Ajustes › Exportar y elige el archivo aquí.',
    },
    topSongs: 'Canciones más escuchadas',
    topArtists: 'Artistas más escuchados',
  },
  missing: {
    title: 'No están en este teléfono',
    row: 'Canciones que no están en este teléfono',
    rowNote: 'Busca y descarga las canciones que escuchaste y no están aquí, las más escuchadas primero.',
    note: 'Canciones que escuchaste en otra app y no están en este teléfono, las más escuchadas primero. Marca las que buscar y descargar; no se descarga nada hasta que lo digas.',
    none: 'Todas las canciones de tu historial de escucha están en este teléfono.',
    showLabel: 'Cuántas de las más escuchadas mostrar',
    shown: (count, total) => `Las ${format.number(count)} más escuchadas de ${format.number(total)}.`,
    intoList: 'Ponerlas en una lista nueva',
    intoListNote: 'Cada canción se suma a la lista al llegar.',
    listTitle: 'Nombre de la lista',
    listName: 'De mi historial de escucha',
    listFrom: (app) => `De ${app}`,
    chosen: (count) => `${format.number(count)} ${oneOrMany(count, 'elegida', 'elegidas')}`,
    fetch: (count) => `Descargar ${format.number(count)}`,
    asked: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'canción pedida', 'canciones pedidas')}. Llegan a Descargas, y sus escuchas van con ellas.`,
    refused: 'No se han podido pedir las canciones.',
  },
};
