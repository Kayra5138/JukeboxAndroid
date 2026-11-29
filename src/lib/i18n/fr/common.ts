import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

export const common: Strings['common'] = {
  cancel: 'Annuler',
  /** For a moment after something is taken out, the way to have it back (`ui/undo.ts`). */
  undo: 'Annuler',
  undone: { reset: 'Réinitialisé', removedFromList: (title: string) => `Retiré de la liste : ${title}`, removedFromQueue: (title: string) => `Retiré de la file : ${title}`, letGo: (title: string) => `Laissé partir : ${title}` },
  save: 'Enregistrer',
  done: 'Terminé',
  ok: 'OK',
  typeNumber: 'Saisir un nombre',
  wholeFrom: (min, max) => `Un nombre entier de ${format.number(min)} à ${format.number(max)}`,
  close: 'Fermer',
  back: 'Retour',
  /** What a sign at the end of a row that slides is, to a screen reader (`MoreSigns`). */
  scrollBack: 'Faire défiler vers l’arrière',
  scrollOn: 'Faire défiler vers l’avant',
  delete: 'Supprimer',
  remove: 'Retirer',
  add: 'Ajouter',
  edit: 'Modifier',
  rename: 'Renommer',
  yes: 'Oui',
  no: 'Non',
  tryAgain: 'Réessayer',
  retry: 'Réessayer',
  import: 'Importer',
  /* Its one use is the button that undoes « Tout sélectionner ». */
  clear: 'Tout désélectionner',
  selectAll: 'Tout sélectionner',
  off: 'Désactivé',
  saved: 'Enregistré.',
  loading: 'Chargement…',

  search: 'Rechercher',
  clearSearch: 'Effacer la recherche',

  play: 'Lire',
  pause: 'Pause',
  nextTrack: 'Titre suivant',
  previousTrack: 'Titre précédent',
  shuffle: 'Aléatoire',
  playingShuffled: 'Aléatoire, lecture aléatoire en cours',
  addToQueue: 'Ajouter à la file d’attente',
  moveUp: 'Monter',
  moveDown: 'Descendre',

  unknownArtist: 'Artiste inconnu',
  unknownAlbum: 'Album inconnu',

  tracks: (count) => `${format.number(count)} ${one(count, 'titre', 'titres')}`,
  songs: (count) => `${format.number(count)} ${one(count, 'morceau', 'morceaux')}`,
  albums: (count) => `${format.number(count)} ${one(count, 'album', 'albums')}`,
  artists: (count) => `${format.number(count)} ${one(count, 'artiste', 'artistes')}`,
  lists: (count) => `${format.number(count)} ${one(count, 'liste', 'listes')}`,
  files: (count) => `${format.number(count)} ${one(count, 'fichier', 'fichiers')}`,
  minutes: (count) => `${format.number(count)} min`,
  hours: (count) => `${format.number(count)} h`,

  fileUnreadable: 'Impossible de lire ce fichier.',
  shareWith: 'Partager avec',
  shareFailed: 'Impossible de partager.',
  pictureFailed: 'Impossible de charger cette image.',

  drawFailed: 'Un problème est survenu à l’affichage de cet écran.',

  drawFailedCopy: 'Copier les détails',

  drawFailedCopied: 'Copié. Envoyez-le à qui pourra s’en occuper.',

  drawFailedNotCopied: 'Impossible de copier.',
};
