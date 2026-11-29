import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "Favoris", kept: "Les Favoris ne peuvent pas être supprimés. On peut les renommer, les vider ou les masquer dans Réglages → Listes." },
  naming: {
    heading: 'Nomme la liste',
    placeholder: 'Nom de la liste',
    create: 'Créer',
  },

  screen: {
    newList: 'Nouvelle liste',
    fromTag: 'Depuis un tag',
    empty: 'Rien pour l’instant. Une liste, c’est un ordre que tu as choisi : la seule chose que les tags ne peuvent pas retenir.',
    followingTag: (count, tag) =>
      `${format.number(count)} ${one(count, 'titre', 'titres')} · suit le tag ${tag}`,
    fromListening: 'D’après tes écoutes',
    count: (count) => `${format.number(count)} ${one(count, 'liste', 'listes')}`,
    more: 'Plus',
    files: 'Fichiers de listes',
    yours: 'Tes listes',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Épinglées',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Nouvelle',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Les listes tirées de tes écoutes viennent à mesure que tu écoutes.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Options de la liste',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Chercher dans les listes',
    noMatch: 'Aucune liste de ce nom',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'La file d’attente est vide',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Nouvelle liste',
      list: { label: 'Liste vide', detail: 'Tu ajoutes les titres toi-même' },
      smart: { label: 'Liste intelligente', detail: 'Se remplit seule selon des règles' },
      tag: { label: 'Depuis un tag', detail: 'Tout ce qui porte un tag' },
      queue: { label: 'Depuis la file', detail: 'Ce qui joue maintenant, en liste' },
      importFiles: { label: 'Importer des playlists…', detail: 'Depuis d’autres lecteurs et services' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} sélectionnées`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Écoute', name: 'A–Z', made: 'Récents', songs: 'Titres', length: 'Durée', manual: 'Perso' },
      spoken: { played: 'Triées par dernière écoute', name: 'Triées par nom', made: 'Triées par date de création', songs: 'Triées par nombre de titres', length: 'Triées par durée', manual: 'Dans ton ordre' },
      hint: 'Change l’ordre de tes listes',
    },
    showAll: (count) => `Tout afficher (${format.number(count)})`,
    showFewer: 'Afficher moins',
    shuffleList: (list) => `Lecture aléatoire de ${list}`,
    holdToShuffle: 'Maintiens pour lire en aléatoire',

    tagSheet: {
      heading: 'Créer une liste depuis un tag',
      follows: 'Suit le tag',
      copy: 'Une copie',
      followsHint:
        'Toujours tout ce qui porte le tag. Tague quelque chose plus tard et il apparaîtra ici ; rien ne peut y être réordonné ni retiré.',
      copyHint:
        'Prend ce qui porte le tag en ce moment. Ensuite, chacun vit sa vie : la liste est à toi, tu l’organises comme tu veux.',
      noTags: 'Aucun tag pour l’instant. Recherche d’abord les infos de quelques titres.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Sélectionner', hint: 'Puis coche-en d’autres pour les fusionner, les exporter ou les supprimer' },
    copy: { label: 'Faire une copie', hint: 'Une nouvelle liste avec les mêmes titres ou les mêmes règles' },
    copyName: (name: string) => `${name} (copie)`,
    merge: 'Fusionner',
    mergeHeading: 'Nomme la liste fusionnée',
    merged: (count: number, name: string) => `${format.number(count)} listes fusionnées dans ${name}`,
    deleteMany: (count: number) => `Supprimer ${format.number(count)} listes ?`,
    deleted: (count: number) => `${format.number(count)} listes supprimées`,
  },

  auto: {
    mostPlayed: { name: 'Les plus écoutés', hint: 'Ce que tu réécoutes sans cesse' },
    recentlyPlayed: { name: 'Écoutés récemment', hint: 'Ce que tu as écouté en dernier' },
    recentlyFound: { name: 'Nouveautés du mois', hint: 'Écoutés pour la première fois depuis le début du mois' },
    neverPlayed: { name: 'Jamais écoutés', hint: 'Dans ta bibliothèque, pas encore écoutés' },
    forgotten: { name: 'Oubliés', hint: 'Très écoutés autrefois, plus du tout depuis six mois' },
    skipped: { name: 'Les plus zappés', hint: 'Ce que tu zappes sans arrêt' },
    thisHour: { name: 'À cette heure-ci', hint: 'Ce que tu écoutes à ce moment de la journée' },
    morning: { name: 'Matins', hint: 'Ce que tu écoutes le matin' },
    evening: { name: 'Soirées', hint: 'Ce que tu écoutes le soir' },
    night: { name: 'Nuits', hint: 'Ce que tu écoutes tard la nuit' },
    weekend: { name: 'Week-ends', hint: 'Ce que tu écoutes le samedi et le dimanche' },
    recentlyAdded: { name: 'Ajoutés récemment', hint: 'Les plus récents de ta bibliothèque' },
    downloaded: { name: 'Téléchargés', hint: 'Ce qui vient de YouTube et de Découvrir' },
    lastYearThisMonth: { name: 'Il y a un an', hint: 'Ce que tu écoutais ce mois-ci l’an dernier' },
    thisYear: { name: 'Cette année', hint: 'Tes plus écoutés depuis janvier' },
    notLately: { name: 'Plus ces temps-ci', hint: 'Souvent écoutés jusqu’il y a un mois environ' },
    neverSkipped: { name: 'Jamais passés', hint: 'Écoutés jusqu’au bout à chaque fois' },
    heardOnce: { name: 'Écoutés une fois', hint: 'Joués une fois, pas plus' },
    lovedRarely: { name: 'Aimés, peu écoutés', hint: 'Dans les favoris, presque jamais lancés' },
  },

  picker: {
    heading: (count) => `Ajouter ${format.number(count)} ${one(count, 'titre', 'titres')} à`,
    noLists: 'Aucune liste pour l’instant.',
    newList: 'Nouvelle liste…',
    inIt: (count: number) => (count === 1 ? 'Déjà dedans' : 'Tous déjà dedans'),
    someInIt: (count: number, of: number) => `${format.number(count)} sur ${format.number(of)} déjà dedans`,
    removed: (count, list) =>
      `${format.number(count)} ${one(count, 'titre retiré', 'titres retirés')} de ${list}`,
    already: (list) => `Déjà dans ${list}`,
    added: (count, list) =>
      `${format.number(count)} ${one(count, 'titre ajouté', 'titres ajoutés')} à ${list}`,
  },

  trackPicker: {
    heading: 'Ajouter des titres',
    search: 'Rechercher dans la bibliothèque',
    alreadyHere: 'Déjà dans cette liste',
    add: (count) => `Ajouter ${format.number(count)} ${one(count, 'titre', 'titres')}`,
  },

  list: {
    album: 'Album',
    artist: 'Artiste',
    folder: 'Dossier',
    list: 'Liste',

    everythingTagged: (tag) => `Tout ce qui porte actuellement le tag ${tag}`,
    away: (count) =>
      `${format.number(count)} ${one(count, 'autre n’est pas', 'autres ne sont pas')} dans la bibliothèque en ce moment`,

    addTracks: 'Ajouter des titres',
    cover: 'Pochette',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Épingler',
    unpin: 'Désépingler',
    deleteList: 'Supprimer la liste',

    albums: 'Albums',
    tracks: 'Titres',
    opensAlbum: 'Ouvre l’album',

    empty: {
      editable: 'Rien ici pour l’instant. Ajoute des titres ci-dessus, ou envoie-les ici depuis la bibliothèque.',
      tag: 'Rien ne porte encore ce tag. Ajoute-le à quelques titres et ils apparaîtront ici.',
      album: 'Ce disque n’est plus dans la bibliothèque.',
      artist: 'Plus rien dans la bibliothèque ne lui est crédité.',
      folder: 'Il n’y a plus rien dans ce dossier.',
      auto: 'Rien ne correspond pour l’instant. Écoute d’abord quelques morceaux.',
    },

    mightBelong: 'Pourrait aller ici',
    mightBelongHint:
      'D’après les tags sur lesquels la liste s’appuie déjà, pondérés pour qu’un tag rare compte plus qu’un tag que porte la moitié de la bibliothèque.',

    choosePicture: 'Choisir une image…',
    firstFour: 'Utiliser les quatre premières',

    renameHeading: 'Renommer la liste',
    deleteQuestion: (name) => `Supprimer la liste « ${name} » ?`,
    deleteHint: 'La liste disparaît. Les titres restent sur le téléphone.',
  },

  files: {
    importFiles: 'Importer des listes M3U…',
    exportAll: 'Exporter toutes les listes…',
    export: 'Exporter…',
    untitled: 'Liste importée',
    liked: 'Titres likés',
    reading: 'Lecture des listes…',

    choose: {
      heading: 'Quelles playlists ?',
      hint: 'Celles qui sont cochées deviennent des listes. Celles dont aucun morceau n’est dans la bibliothèque ne sont pas cochées.',
      found: (found, total) => `${format.number(found)} sur ${format.number(total)} dans la bibliothèque`,
      all: 'Toutes',
      none: 'Aucune',
      bring: (count) => (count === 1 ? 'Importer 1 playlist' : `Importer ${format.number(count)} playlists`),
    },
    conflict: {
      heading: (name) => `Une liste « ${name} » existe déjà`,
      hint: 'Le fichier peut remplacer cette liste tout en gardant sa pochette, ou être ajouté comme une nouvelle liste.',
      replace: 'La remplacer',
      keepBoth: (name) => `Ajouter sous le nom « ${name} »`,
      skip: 'Ignorer ce fichier',
    },

    result: {
      heading: 'Importé',
      imported: (name, found, total) =>
        `Liste ${name} importée : ${format.number(found)} sur ${format.number(total)} ${one(found, 'trouvé', 'trouvés')}`,
      repeated: (count) =>
        one(
          count,
          'Un titre figurait plusieurs fois dans le fichier ; la liste ne le contient qu’une fois.',
          `${format.number(count)} titres figuraient plusieurs fois dans le fichier ; la liste ne contient chacun qu’une fois.`
        ),
      showMissing: (count) => `Voir ${one(count, 'le titre introuvable', `les ${format.number(count)} titres introuvables`)}`,
      hideMissing: 'Masquer',
      reasons: {
        notFound: 'Rien ne correspond dans la bibliothèque',
        ambiguous: 'Plusieurs titres correspondent',
        web: 'Une adresse web, pas un fichier',
      },
      tooBig: (file) => `${file} est trop gros pour être une liste.`,
      unreadable: (file) => `${file} n’a pas pu être lu comme une liste.`,
      empty: (file) => `${file} est vide.`,
      skipped: (file) => `${file} a été ignoré.`,
      encoding: (encoding) => `Lu en ${encoding}`,
      open: 'Ouvrir',
    },

    exportSheet: {
      heading: 'Exporter en liste M3U',
      headingAll: 'Exporter toutes les listes',
      phone: 'Chemins du téléphone',
      phoneHint:
        'Des chemins complets comme /storage/emulated/0/Music/…, que les autres lecteurs de ce téléphone comprennent, où que soit le fichier.',
      library: 'Relatifs au dossier de la bibliothèque',
      libraryHint:
        'Des chemins qui partent du dossier de la bibliothèque, pour un ordinateur qui a la même musique. Place le fichier à la racine de ce dossier.',
      save: 'Enregistrer…',
      chooseFolder: 'Choisir un dossier…',
      allHint:
        'Un fichier .m3u8 pour chacune de tes listes, dans le dossier de ton choix. Un fichier du même nom déjà présent est remplacé.',
    },

    saved: (name) => `Liste ${name} enregistrée au format M3U`,
    savedAll: (count, folder) =>
      `${format.number(count)} ${one(count, 'liste enregistrée', 'listes enregistrées')} dans ${folder}`,
    notSaved: (names) => `Non enregistré : ${names}`,
    leftOut: (count) =>
      one(
        count,
        'Un titre a été laissé de côté : il n’est pas dans le dossier de la bibliothèque en ce moment.',
        `${format.number(count)} titres ont été laissés de côté : ils ne sont pas dans le dossier de la bibliothèque en ce moment.`
      ),
    failed: (reason) => `Ça n’a pas marché : ${reason}`,
  },
};
