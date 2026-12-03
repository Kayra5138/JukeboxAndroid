import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Canción compartida',
  unreadable: 'Este enlace no dice qué canción es.',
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
