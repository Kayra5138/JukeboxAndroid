import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Morceau partagé',
  unreadable: 'Ce lien ne dit pas de quel morceau il s’agit.',
  links: {
    title: 'Liens YouTube Music et Spotify',
    hint: 'S’ouvrent dans Jukebox quand on les touche. Sur l’écran qui s’ouvre, touchez « Ajouter un lien » et cochez music.youtube.com et open.spotify.com.',
    on: 'Activé',
    off: 'Désactivé',
    only: (name: string) => `${name} seulement`,
    note: 'Les liens vers des morceaux sur YouTube Music et Spotify peuvent aussi s’ouvrir ici quand on les touche. Android le demande une fois, dans ses réglages.',
    setUp: 'Configurer',
    notNow: 'Pas maintenant',
  },
  noSongLink: 'Ce qui a été partagé ne contient aucun lien vers un morceau.',
  onlySongs: (service: string) => `Pour l’instant, seuls les liens vers des morceaux ${service} peuvent être ouverts.`,
  notReached: (service: string) => `Impossible de demander à ${service} de quel morceau il s’agit. Vérifiez la connexion et réessayez.`,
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
