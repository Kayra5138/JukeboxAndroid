import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Música compartilhada',
  unreadable: 'Este link não diz qual música é.',
  inLibrary: 'Na sua biblioteca',
  otherCut: (length: string) => `Na sua biblioteca, com outra duração (${length})`,
  notInLibrary: 'Ainda não está na sua biblioteca',
  play: 'Tocar',
  queue: 'Adicionar à fila',
  listen: 'Ouvir',
  download: 'Baixar',
  queued: 'Na fila de downloads',
  finding: 'Procurando…',
  notFound: 'Não encontrada no YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Compartilhar',
    songs: (count: number) => `${format.number(count)} ${oneOrMany(count, 'música', 'músicas')}`,
    link: 'Como link',
    linkDetail: 'Abre no Jukebox; o arquivo não é enviado',
    sound: 'Como áudio',
    soundDetail: 'O chat toca ali mesmo',
    document: 'Como documento',
    documentDetail: 'O próprio arquivo, do jeito que está',
  },
};
