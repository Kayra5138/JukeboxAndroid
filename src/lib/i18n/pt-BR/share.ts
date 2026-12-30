import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Música compartilhada',
  unreadable: 'Este link não diz qual música é.',
  links: {
    title: 'Links do YouTube Music e do Spotify',
    hint: 'Abrem no Jukebox ao tocar. Na tela que se abre, toque em “Adicionar link” e marque music.youtube.com e open.spotify.com.',
    on: 'Ativado',
    off: 'Desativado',
    only: (name: string) => `Só ${name}`,
    note: 'Links de músicas do YouTube Music e do Spotify também podem abrir aqui ao tocar. O Android pede isso uma vez, nas configurações dele.',
    setUp: 'Configurar',
    notNow: 'Agora não',
  },
  noSongLink: 'O que foi compartilhado não tem nenhum link de música.',
  onlySongs: (service: string) => `Por enquanto, só dá para abrir links de músicas do ${service}.`,
  notReached: (service: string) => `Não foi possível perguntar ao ${service} qual música é esta. Verifique a conexão e tente de novo.`,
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
