import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Morceau partagé',
  unreadable: 'Ce lien ne dit pas de quel morceau il s’agit.',
  inLibrary: 'Dans ta bibliothèque',
  otherCut: (length: string) => `Dans ta bibliothèque, d’une autre durée (${length})`,
  notInLibrary: 'Pas encore dans ta bibliothèque',
  play: 'Lire',
  queue: 'Ajouter à la file',
  listen: 'Écouter',
  download: 'Télécharger',
  queued: 'Dans la file de téléchargement',
  finding: 'Recherche…',
  notFound: 'Introuvable sur YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Partager',
    songs: (count: number) => `${format.number(count)} ${one(count, 'morceau', 'morceaux')}`,
    link: 'Comme lien',
    linkDetail: 'S’ouvre dans Jukebox, le fichier n’est pas envoyé',
    sound: 'Comme audio',
    soundDetail: 'Une discussion le lit sur place',
    document: 'Comme document',
    documentDetail: 'Le fichier lui-même, tel quel',
  },
};
