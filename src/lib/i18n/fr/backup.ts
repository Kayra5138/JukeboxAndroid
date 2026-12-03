import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

/*
  « Une sauvegarde » is feminine, and the sentences about it say « elle ».
  How many of its songs are here is spelled out case by case, because French
  agrees the verb with the number found and words « none » and « the only
  one » differently.
*/
export const backup: Strings['backup'] = {
  imported: 'Importation terminée',
  importedBody:
    'Tout est là. Jukebox doit redémarrer pour l’afficher : ce qui est à l’écran a été lu avant l’importation.',
  restart: 'Redémarrer Jukebox',

  question: 'Importer cette sauvegarde ?',
  made: (when, app) => {
    if (when && app) return `Créée le ${when} par Jukebox ${app}.`;
    if (when) return `Créée le ${when}.`;
    if (app) return `Créée par Jukebox ${app}.`;
    return 'Sauvegarde sans date ni version.';
  },
  listens: (count) => `${format.number(count)} ${one(count, 'écoute', 'écoutes')}`,
  tagged: (count) => `${format.number(count)} ${one(count, 'morceau tagué', 'morceaux tagués')}`,
  followed: (count) => `${format.number(count)} ${one(count, 'émission suivie', 'émissions suivies')}`,
  withLyrics: (count) =>
    `${format.number(count)} ${one(count, 'morceau avec paroles', 'morceaux avec paroles')}`,

  songs: (found, total) => {
    if (total === 0) return 'Elle ne contient aucun morceau.';
    const missing = total - found;
    let here: string;
    if (total === 1) {
      here =
        found === 1
          ? 'Le morceau qu’elle contient est dans ta bibliothèque.'
          : 'Le morceau qu’elle contient n’est pas dans ta bibliothèque.';
    } else if (found === 0) {
      here = `Aucun des ${format.number(total)} morceaux qu’elle contient n’est dans ta bibliothèque.`;
    } else if (found === total) {
      here = `Les ${format.number(total)} morceaux qu’elle contient sont tous dans ta bibliothèque.`;
    } else {
      here = `${format.number(found)} des ${format.number(total)} morceaux qu’elle contient ${one(found, 'est', 'sont')} dans ta bibliothèque.`;
    }
    if (missing <= 0) return here;
    const elsewhere =
      found === 0
        ? ''
        : missing === 1
          ? ' L’autre n’est pas sur ce téléphone.'
          : ` Les ${format.number(missing)} autres ne sont pas sur ce téléphone.`;
    const kept =
      missing === 1
        ? ' Ses écoutes sont conservées, mais ses tags, ses paroles et sa place dans les listes ne sont pas importés, faute de morceau auquel les rattacher.'
        : ' Leurs écoutes sont conservées, mais leurs tags, leurs paroles et leur place dans les listes ne sont pas importés, faute de morceau auquel les rattacher.';
    return `${here}${elsewhere}${kept}`;
  },

  importing: 'Importation…',
  merge: 'Fusionner',
  mergeHint: 'L’ajouter à ce qui est déjà là. Rien n’est supprimé de ce téléphone.',
  replace: 'Remplacer',
  replaceHint:
    'Supprimer ce qui est sur ce téléphone et utiliser la sauvegarde à la place. Cette action est irréversible.',

  notABackup: 'Ce fichier n’est pas une sauvegarde Jukebox.',
  newer: 'Cette sauvegarde vient d’une version plus récente de Jukebox. Mets l’app à jour pour la lire.',
  needsBuildToExport: 'Installe la version Android à jour pour exporter.',
  needsBuildToImport: 'Installe la version Android à jour pour importer.',

  history: {
    title: 'Importer l’historique d’écoute',
    note: 'Tes écoutes sur Last.fm, Spotify, Apple Music, YouTube Music ou ListenBrainz, depuis les fichiers qu’ils te laissent télécharger. Tu vois ce qui a été trouvé, et ta confirmation est demandée avant tout changement.',
    question: 'Importer ces écoutes ?',
    range: (from, to) => (from === to ? `Toutes le ${from}.` : `Du ${from} au ${to}.`),
    matched: (matched, total) =>
      `${format.number(matched)} sur ${format.number(total)} ${one(matched, 'concerne un morceau', 'concernent des morceaux')} de ta bibliothèque. Les autres sont gardées sous leur propre nom et comptent quand même dans tes statistiques.`,
    short: (count) =>
      `${format.number(count)} ${one(count, 'écoute dure', 'écoutes durent')} moins d’une demi-minute et ${one(count, 'est écartée', 'sont écartées')}.`,
    already: (count) =>
      `${format.number(count)} ${one(count, 'écoute est', 'écoutes sont')} déjà dans ton historique et ${one(count, 'est écartée', 'sont écartées')}.`,
    nothing: 'Toutes leurs écoutes sont déjà dans ton historique, ou trop courtes pour compter.',
    added: (count) => `${format.number(count)} ${one(count, 'écoute ajoutée', 'écoutes ajoutées')} à ton historique.`,
    notHistory:
      'Ce n’est pas un historique d’écoute que Jukebox sait lire. Choisis les fichiers que Last.fm, Spotify, Apple Music, YouTube Music ou ListenBrainz t’ont donnés : CSV, JSON ou HTML, ou le zip dans lequel ils sont arrivés.',
    tooBig: 'Ce fichier est trop volumineux pour être lu.',
    youtubeLibraryOnly: 'C’est la liste des titres de ta bibliothèque YouTube Music, qui ne dit pas quand ils ont été écoutés. Choisis-la avec l’historique des vidéos regardées, du même Takeout.',
    failed: 'Les écoutes n’ont pas pu être importées. Rien n’a été modifié.',
    intro: 'Récupère ton historique d’écoute dans chaque application ci-dessous, puis choisis les fichiers ici : tous à la fois ou une application à la fois. Rien ne change avant que tu aies vu ce qui a été trouvé et dit oui.',
    choose: 'Choisir les fichiers',
    open: (place) => `Ouvrir ${place}`,
    how: {
      spotify: 'Sur la page de confidentialité de Spotify, demande ton historique de streaming étendu : chaque année d’écoute, à la seconde près. Cela peut prendre jusqu’à 30 jours ; les données du compte arrivent plus vite et couvrent la dernière année. Spotify t’envoie un e-mail quand c’est prêt : télécharge le zip et choisis-le ici tel quel.',
      youtube: 'Sur Google Takeout, désélectionne tout, puis coche seulement YouTube et YouTube Music. Dans ses données, garde l’historique et music-library-songs, et dans les formats choisis JSON pour l’historique. Google t’envoie un e-mail quand c’est prêt : télécharge le zip et choisis-le ici tel quel. YouTube ne dit pas combien de temps un titre a joué ; un titre passé en moins d’une demi-minute se voit au suivant et n’est pas compté.',
      apple: 'Sur la page Données et confidentialité d’Apple, demande une copie de tes informations sur les services multimédias Apple. Apple t’envoie un e-mail quand c’est prêt, sous une semaine : télécharge le zip et choisis-le ici tel quel.',
      lastfm: 'Last.fm n’a pas d’export à lui. Un exporteur gratuit fait par ses auditeurs, comme celui en lien ici, écrit tes scrobbles dans un fichier CSV : choisis ce fichier ici.',
      listenbrainz: 'Sur ListenBrainz, exporte tes écoutes depuis Paramètres › Exporter, puis choisis le fichier ici.',
    },
    topSongs: 'Titres les plus écoutés',
    topArtists: 'Artistes les plus écoutés',
  },
  missing: {
    title: 'Pas sur ce téléphone',
    row: 'Titres absents de ce téléphone',
    rowNote: 'Trouve et télécharge les titres écoutés qui ne sont pas ici, les plus écoutés d’abord.',
    note: 'Les titres écoutés dans une autre application qui ne sont pas sur ce téléphone, les plus écoutés d’abord. Coche ceux à trouver et télécharger ; rien n’est téléchargé avant que tu le dises.',
    none: 'Chaque titre de ton historique d’écoute est sur ce téléphone.',
    showLabel: 'Combien des plus écoutés afficher',
    shown: (count, total) => `Les ${format.number(count)} plus écoutés sur ${format.number(total)}.`,
    intoList: 'Les mettre dans une nouvelle liste',
    intoListNote: 'Chaque titre rejoint la liste à son arrivée.',
    listTitle: 'Nom de la liste',
    listName: 'De mon historique d’écoute',
    listFrom: (app) => `De ${app}`,
    chosen: (count) => `${format.number(count)} ${one(count, 'choisi', 'choisis')}`,
    fetch: (count) => `Télécharger ${format.number(count)}`,
    asked: (count) =>
      `${format.number(count)} ${one(count, 'titre demandé', 'titres demandés')}. Ils arrivent dans Téléchargements, et leurs écoutes les suivent.`,
    refused: 'Les titres n’ont pas pu être demandés.',
  },
};
