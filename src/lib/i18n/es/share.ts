import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Canción compartida',
  unreadable: 'Este enlace no dice qué canción es.',
  links: {
    title: 'Enlaces de YouTube Music y Spotify',
    hint: 'Se abren en Jukebox al tocarlos. En la pantalla que se abre, toca «Añadir enlace» y marca music.youtube.com y open.spotify.com.',
    on: 'Activado',
    off: 'Desactivado',
    only: (name: string) => `Solo ${name}`,
    note: 'Los enlaces a canciones de YouTube Music y Spotify también pueden abrirse aquí al tocarlos. Android lo pide una vez, en sus ajustes.',
    setUp: 'Configurar',
    notNow: 'Ahora no',
  },
  noSongLink: 'Lo que se ha compartido no contiene ningún enlace a una canción.',
  onlySongs: (service: string) => `Por ahora solo se pueden abrir enlaces de canciones de ${service}.`,
  notReached: (service: string) => `No se pudo preguntar a ${service} qué canción es. Comprueba la conexión y vuelve a intentarlo.`,
  inLibrary: 'En tu biblioteca',
  otherCut: (length: string) => `En tu biblioteca, con otra duración (${length})`,
  notInLibrary: 'Aún no está en tu biblioteca',
  play: 'Reproducir',
  queue: 'Añadir a la cola',
  listen: 'Escuchar',
  download: 'Descargar',
  queued: 'En la cola de descargas',
  finding: 'Buscando…',
  notFound: 'No se encontró en YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Compartir',
    songs: (count: number) => `${format.number(count)} ${oneOrMany(count, 'canción', 'canciones')}`,
    link: 'Como enlace',
    linkDetail: 'Se abre en Jukebox; no se envía el archivo',
    sound: 'Como audio',
    soundDetail: 'Un chat lo reproduce ahí mismo',
    document: 'Como documento',
    documentDetail: 'El archivo tal cual',
  },
};
