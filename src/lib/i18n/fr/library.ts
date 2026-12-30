import { common } from './common.ts';
import { format } from './format.ts';
import { one } from './grammar.ts';
import type { Strings } from '../en/index.ts';

const tracks = (count: number) => `${format.number(count)} ${one(count, 'titre', 'titres')}`;

export const library: Strings['library'] = {
  views: {
    tracks: 'Titres',
    albums: 'Albums',
    artists: 'Artistes',
    folders: 'Dossiers',
    tapes: 'Cassettes',
  },

  tapes: {
    left: (minutes) => `encore ${format.number(minutes)} min`,
    played: 'Écouté',
    heard: (heard, total) => `${format.number(heard)} / ${format.number(total)} min`,
    add: 'Ajouter des cassettes',
    settings: 'Réglages des cassettes',
    /** A followed show's arrow, which lays its episodes out under it and folds them away. */
    showEpisodes: 'Afficher les épisodes',
    hideEpisodes: 'Masquer les épisodes',
    /** A tape's own details screen: see `app/tape.tsx`. */
    details: {
      title: 'Détails de la cassette',
      listening: 'Écoute',
      heard: 'Écouté',
      notBegun: 'Pas encore commencée',
      lastHeard: 'Dernière écoute',
      part: 'Partie',
      partOf: (at, of) => `${format.number(at)} sur ${format.number(of)}`,
      speed: 'Vitesse',
      marks: 'Repères',
      source: 'Source',
      from: 'Provenance',
      kinds: { youtube: 'Une vidéo YouTube', playlist: 'Une playlist YouTube', podcast: 'Un épisode de podcast', book: 'Un livre de LibriVox', byHand: 'Placée à la main dans le dossier Cassettes' },
      show: 'Émission',
      book: 'Livre',
      channel: 'Chaîne',
      list: 'Playlist',
      published: 'Parution',
      fetched: 'Téléchargée',
      chapters: 'Chapitres',
      skipped: 'Passages sautés',
      skippedUnknown: 'Vérifié à la prochaine lecture',
      skippedOff: 'Désactivé dans les réglages des cassettes',
      skippedTrouble: 'SponsorBlock injoignable ; nouvelle tentative à la prochaine lecture',
      skippedNone: 'Rien de signalé',
      skippedSome: (count, seconds) => `${format.number(count)} ${one(count, 'passage', 'passages')} · ${format.number(seconds)} s`,
      address: 'Adresse',
      listAddress: 'Adresse de la playlist',
      openSeries: 'Ouvrir l’émission',
      file: 'Fichier',
      name: 'Nom',
      folder: 'Dossier',
      format: 'Format',
      size: 'Taille',
      megabytes: (mb) => `${format.number(mb)} Mo`,
      added: 'Arrivée sur le téléphone',
      missing: 'Cette cassette n’est plus dans la bibliothèque.',
    },
    seriesHeading: 'Abonnements',
    singlesHeading: 'Cassettes',
    booksHeading: 'Livres',
    /** The tapes view's filter: all of it, or one of its parts. */
    filter: { all: 'Tout', series: 'Abonnements', books: 'Livres', tapes: 'Cassettes' },
    seriesLine: (count, fresh) => `${format.number(count)} ${one(count, 'épisode', 'épisodes')}${fresh > 0 ? ` · ${format.number(fresh)} ${one(fresh, 'nouveau', 'nouveaux')}` : ''}`,
    shelfFresh: (fresh) => `${format.number(fresh)} ${one(fresh, 'nouveau', 'nouveaux')}`,
    seriesNone: 'Aucun épisode téléchargé pour l’instant',
    /** A folder of several tapes as one row: how many parts, and how many of them not begun. */
    bookLine: (count, fresh) => `${format.number(count)} parties${fresh > 0 ? ` · ${format.number(fresh)} pas commencées` : ''}`,
    count: (count) => `${format.number(count)} ${one(count, 'cassette', 'cassettes')}`,
    /** Over the tapes view while tapes are being chosen. */
    selected: (count) => `${format.number(count)} ${one(count, 'cassette sélectionnée', 'cassettes sélectionnées')}`,
    empty: (folder) => `Mets les livres audio, les podcasts et les longs enregistrements dans un dossier nommé Tapes dans le dossier de la bibliothèque (${folder}). Ils apparaissent ici, reprennent là où tu t’es arrêté et restent à l’écart de ta musique.`,
    markPlayed: 'Marquer comme écouté',
    markUnplayed: 'Marquer comme non écouté',
  },

  nothingMatches: (query) => `Aucun résultat pour « ${query} ».`,
  noAlbums:
    'Pas encore d’albums. Un disque n’apparaît qu’une fois les infos de ses titres recherchées : le dossier où se trouve un fichier n’est pas un album.',
  back: '‹ Retour',
  trackMenu: 'Options du titre',
  albumMenu: 'Options de l’album',

  screen: {
    searchYouTube: (query: string) => `Chercher « ${query} » sur YouTube`,
    viewSwitch: 'Vue de la bibliothèque',
    searchHints: {
      tracks: 'Titres, artistes et tags',
      albums: 'Titres, artistes et tags',
      artists: 'Rechercher des artistes',
      folders: 'Rechercher des dossiers',
      tapes: 'Rechercher cassettes, émissions et auteurs',
    },
    searchShort: { tracks: 'Rechercher des titres', albums: 'Rechercher des albums', artists: 'Rechercher des artistes', folders: 'Rechercher des dossiers', tapes: 'Rechercher des cassettes' },
    sort: 'Tri',
    sortShort: { name: 'A–Z', added: 'Ajout', played: 'Écoute', colour: 'Couleur' },
    sortedBy: {
      name: 'Trié par nom',
      added: 'Trié par date d’ajout',
      played: 'Trié par date de dernière écoute',
      colour: 'Trié par la couleur de la pochette',
    },
    sortHint: 'Change l’ordre de la bibliothèque',
    lookSwitch: 'Passe cette vue à son autre affichage',
    view: 'Vue',
    looks: { list: 'Liste', shelves: 'Rayons', rack: 'Bac', map: 'Carte', tree: 'Arbre', bookcase: 'Bibliothèque' },
    shelf: { added: 'Ajoutés récemment', around: (hour: string) => `Vers ${hour}`, repeat: 'En boucle ce mois-ci', while: 'Pas écoutés depuis un moment', never: 'Jamais écoutés', all: 'Tous les titres', play: (name: string) => `Lire ${name}`, shuffle: (name: string) => `Lire ${name} en aléatoire`, queue: (name: string) => `Ajouter ${name} à la file d’attente` },
    artistMap: { drawing: 'Dessin de la carte…', shuffle: 'Lire ses titres au hasard', open: 'Ouvrir', with: 'Avec', lasso: 'Entourer des artistes pour les lire au hasard', lassoHint: 'Entoure les artistes à lire au hasard', lassoChosen: 'Entourés', putBackAll: 'Remettre en place les artistes déplacés à la main', movedByHand: 'Déplacés à la main', putBack: 'Remettre' },
    groupSortShort: { name: 'A–Z', tracks: 'Titres', played: 'Écoutes', added: 'Récents' },
    groupSortedBy: {
      name: 'Trié par nom',
      tracks: 'Trié par nombre de titres',
      played: 'Trié par nombre d’écoutes',
      added: 'Trié par ajout le plus récent',
    },

    selectTracks: 'Sélectionner des titres',

    foldAll: 'Replier tous les albums',

    unfoldAll: 'Déplier tous les albums',
    stopSelecting: 'Arrêter la sélection',
    selected: (count) =>
      `${format.number(count)} ${one(count, 'titre sélectionné', 'titres sélectionnés')}`,
    addToList: 'Ajouter à une liste',
    addTag: 'Ajouter un tag',
    writeToFiles: 'Écrire dans les fichiers',
    writeToFilesSpoken: 'Écrire les infos des titres sélectionnés dans leurs fichiers',

    swipePlayNext: 'Lire ensuite',
    swipeQueue: 'À la file',
    queuedAll: (count) =>
      `${format.number(count)} ${one(count, 'titre ajouté', 'titres ajoutés')} à la file d’attente`,

    needsAccess: 'Jukebox a besoin d’accéder aux fichiers audio de cet appareil.',
    nothingIn: (folder) => `Rien dans ${folder}.`,
    shuffleAll: 'Tout mélanger',
    shuffleSelected: 'Lecture aléatoire de la sélection',
    playsEverythingBelow: 'Jukebox lit tout ce qui se trouve dans ce dossier, sous-dossiers compris.',
    chooseFolderInSettings: 'Choisis le dossier de ta bibliothèque dans Paramètres.',

    folders: (count) => `${format.number(count)} ${one(count, 'dossier', 'dossiers')}`,
    noFolders: 'Aucun de ces titres n’indique dans quel dossier il se trouve.',
    shuffleTag: (tag) => `Mélanger « ${tag} »`,
  },

  row: {
    opensTracks: 'Ouvre ses titres',
    foldSongs: 'Masquer ses titres',
    unfoldSongs: 'Afficher ses titres',
    selectsTracks: 'Sélectionne tous ses titres',
    select: 'Sélectionner ses titres',
  },

  rack: {
    open: (album) => `Ouvrir ${album}`,
    openHint: 'Affiche les titres de l’album',
    bringForward: 'Amène ce disque au premier plan',
  },

  albumActions: {
    select: { label: 'Sélectionner', hint: 'Ses titres, puis tout ce que tu touches ensuite' },
    rest: {
      label: 'Trouver le reste de cet album',
      hint: 'Les titres que tu n’as pas encore',
    },
    lookUp: {
      label: 'Rechercher cet album',
      hint: 'Ses infos et sa pochette, en cherchant l’album entier d’un coup',
    },
    cover: {
      label: 'Choisir la pochette de l’album',
      hint: 'Une image de ta galerie, pour chacun de ses titres',
    },
    setAside: { label: 'Mettre de côté', hint: 'Ses morceaux hors de Titres et de la lecture aléatoire de tout' },
    bringBack: { label: 'Remettre', hint: 'Ses morceaux de nouveau dans Titres et la lecture aléatoire' },
  },

  albumTools: {
    lookingUp: (done, total) =>
      `Recherche de l’album… ${format.number(done)} sur ${format.number(total)}`,
    stop: 'Arrêter la recherche',
    lookedUp: (found, covers) =>
      found === 0 && covers === 0
        ? 'Rien de nouveau n’a été trouvé pour cet album.'
        : covers === 0
          ? `Infos trouvées pour ${tracks(found)}.`
          : found === 0
            ? `Pochette trouvée pour ${tracks(covers)}.`
            : `Infos trouvées pour ${tracks(found)}, pochette pour ${tracks(covers)}.`,
    offline: 'Aucune réponse. Vérifie la connexion et réessaie.',
    failed: 'La recherche s’est arrêtée de façon inattendue.',
    coverChosen: (count) => `La pochette est maintenant appliquée à ${tracks(count)}.`,
  },

  rest: {
    looking: 'Recherche de l’album…',
    release: (count, year) => (year ? `${common.tracks(count)}, ${year}` : common.tracks(count)),
    have: (have, total) => `Tu en as ${format.number(have)} sur ${format.number(total)}.`,
    complete: 'Tu as l’album complet.',
    rivals: 'Plusieurs albums portent ce nom. Voici celui qui correspond le mieux à tes titres.',
    unsure:
      'Aucun de tes titres n’y a été reconnu, donc rien n’est coché. Vérifie d’abord que c’est le bon album.',
    disc: (disc) => `Disque ${format.number(disc)}`,
    ordered: (count) =>
      `${format.number(count)} ${one(count, 'titre remis', 'titres remis')} dans l’ordre de l’album.`,
    undoOrder: 'Annuler',

    lookingTube: 'Recherche sur YouTube…',
    readingTube: 'Lecture de l’album…',
    source: {
      musicbrainz: 'Liste des titres issue de MusicBrainz',
      youtube: (playlist, channel) =>
        `Liste des titres issue de YouTube : ${[playlist, channel].filter(Boolean).join(' · ')}`,
    },
    other: { youtube: 'Chercher plutôt sur YouTube', musicbrainz: 'Utiliser plutôt MusicBrainz' },
    onTrust:
      'Tiré de l’album YouTube qui porte ce nom. Tu as trop peu de ses titres pour le vérifier, alors jette un œil avant de télécharger.',
    tubeNotFound: 'Aucune playlist YouTube n’a pu être confirmée comme étant cet album.',

    ticks: 'Coché pour le téléchargement',
    waiting: 'En attente de son tour',
    searching: 'Recherche sur YouTube…',
    noMatch: 'Aucun enregistrement correspondant trouvé',
    searchFailed: 'La recherche n’a pas abouti',
    byHand: 'Chercher à la main',
    byHandLabel: (title) => `Chercher ${title} à la main`,

    download: (count) => `Télécharger ${tracks(count)}`,
    nothingTicked: 'Coche les titres à télécharger',
    stop: 'Arrêter la recherche',

    failed: {
      unnamed:
        'Impossible de rechercher cet album. Il lui faut un nom, et un artiste commun à la plupart de ses titres.',
      notFound: 'MusicBrainz n’a aucun album de ce nom pour cet artiste.',
      offline: 'Impossible de joindre MusicBrainz. Vérifie ta connexion et réessaie.',
      throttled: 'MusicBrainz a demandé de ralentir. Attends une minute et réessaie.',
      failed: 'Impossible de rechercher l’album.',
      gone: 'Cet album n’est plus dans la bibliothèque.',
      neither:
        'Album introuvable. MusicBrainz ne le répertorie pas, et aucune playlist YouTube n’a pu être confirmée comme étant cet album.',
      tube: 'Impossible d’interroger YouTube pour cet album.',
      tooOld: 'Cette version de Jukebox ne peut pas rechercher d’albums sur YouTube. Installe une version Android plus récente.',
    },
  },

  menu: {
    quickNext: 'Ensuite',
    quickQueue: 'File',
    quickList: 'Liste',
    playNext: { label: 'Lire ensuite', hint: 'Juste après le titre en cours' },
    keepListened: { label: 'Garder dans la bibliothèque', hint: 'Copié dans ta bibliothèque, avec son historique' },
    addToQueue: { label: common.addToQueue, hint: 'À la fin' },
    playSimilar: { label: 'Écouter avec des titres proches', hint: 'Celui-ci, puis une série de titres proches' },
    playOnly: { label: 'Écouter seulement celui-ci', hint: 'La file ne contient que ce titre' },
    playFromStart: { label: 'Lire depuis le début', hint: 'L’endroit où tu t’étais arrêté est oublié' },
    series: { label: 'Ouvrir l’émission', hint: 'Ses épisodes, et comment les nouveaux sont téléchargés' },
    tapeFolder: { label: 'Ouvrir son dossier', hint: 'Tout le reste de son dossier' },
    tapeDetails: { label: 'Voir les détails', hint: 'Où vous en êtes, d’où elle vient, et le fichier' },
    share: { label: 'Partager', hint: 'Demande comment : en lien, en audio ou en document' },
    album: { label: 'Aller à l’album', hint: 'Le reste du disque, dans l’ordre' },
    addToPlaylist: { label: 'Ajouter à une liste', hint: 'Une de tes listes, ou une nouvelle' },
    setAside: { label: 'Mettre de côté', hint: 'Hors de Titres et de la lecture aléatoire de tout' },
    bringBack: { label: 'Remettre', hint: 'De nouveau dans Titres et la lecture aléatoire' },
    asideWith: { label: 'Mis de côté avec d’autres', hint: 'Avec son album, son artiste, son dossier ou un tag, à remettre depuis Mis de côté' },
    favoriteAdd: { label: "Ajouter aux Favoris", hint: "La liste que remplit le cœur, les plus récents en haut" },
    favoriteRemove: { label: "Retirer des Favoris", hint: "Hors de la liste que remplit le cœur" },
    takeOutQueue: { label: 'Retirer de la file', hint: 'De ce qui joue ensuite' },
    takeOutList: { label: 'Retirer de cette liste', hint: 'Le titre reste dans votre bibliothèque' },
    tiles: { label: 'Jouer aux piano tiles', hint: 'Des touches qui tombent en rythme avec ce morceau' },
    dj: { label: 'Platine DJ', hint: 'Deux platines, une table de mixage et des effets' },
    trim: { label: 'Rogner', hint: 'Où il commence et où il finit' },
    computer: { label: 'Sur l’ordinateur', hint: 'Le lire là-bas, ou l’ajouter à la file là-bas' },
    nextThere: { label: 'Lire ensuite sur l’ordinateur', hint: 'Juste après ce qui y joue' },
    playThere: { label: 'Lire sur l’ordinateur', hint: 'Le lance là-bas ; ce téléphone continue' },
    queueThere: { label: 'Ajouter à la file de l’ordinateur', hint: 'À la fin de ce qui y joue' },
    details: {
      label: 'Voir et modifier les infos',
      hint: 'Noms, pochette, tags et paroles, avec une recherche pour chacun',
    },
    delete: { label: 'Supprimer du téléphone', hint: 'Efface le fichier lui-même, pas seulement cette ligne' },
  },

  folders: {
    needsAccess:
      'Jukebox a besoin d’accéder aux fichiers audio de cet appareil pour afficher des dossiers.',
    note: 'Jukebox lit tout ce qui se trouve dans le dossier choisi, sous-dossiers compris. Choisir un sous-dossier permet de laisser de côté les sonneries et les sons de jeux.',
    everything: (path) => `${path}  (tout)`,
  },

  leftOut: {
    title: 'Dossiers écartés',
    none: 'Aucun. Désactive les dossiers de messages vocaux, d’enregistrements ou de sonneries.',
    some: (count) =>
      `${format.number(count)} ${one(count, 'dossier écarté', 'dossiers écartés')} de la bibliothèque`,
    note: 'Un dossier désactivé est écarté de la bibliothèque, avec tous les dossiers qu’il contient. Rien n’est supprimé : ses écoutes, ses tags et ses places dans tes listes sont conservés, et reviennent quand tu le réactives.',
    within: 'Écarté avec le dossier qui le contient',
    spoken: (path, count) => `${path}, ${tracks(count)}`,
    hint: 'Activé, le dossier est dans la bibliothèque ; désactivé, il en est écarté',
    empty: (root) => `Aucun dossier contenant de la musique dans ${root}.`,
  },

  setAside: {
    title: 'Mis de côté',
    none: 'Rien. Mets de côté un album, un artiste ou un morceau que tu ne veux ni dans Titres ni dans la lecture aléatoire.',
    some: (count) => `${format.number(count)} ${one(count, 'morceau mis', 'morceaux mis')} de côté`,
    note: 'Un morceau mis de côté n’apparaît plus dans Titres, ni dans la lecture aléatoire de tout, ni parmi les morceaux choisis pour que la musique continue. Il reste dans son album, chez son artiste et dans son dossier, dans tes listes et dans la recherche, et il est joué quand l’un d’eux l’est. Rien n’est supprimé.',
    empty: 'Rien n’est mis de côté. Maintiens un album ou un morceau, ou ouvre un artiste ou un dossier, pour le mettre de côté.',
    kinds: { album: 'Albums', artist: 'Artistes', list: 'Listes', folder: 'Dossiers', tag: 'Tags', track: 'Morceaux' },
    songs: (count) => `${format.number(count)} ${one(count, 'morceau', 'morceaux')}`,
    bringBack: 'Remettre',
    bringBackSpoken: (name) => `Remettre ${name}`,
    addTag: 'Mettre un tag de côté',
    noTags: 'Il n’y a plus de tags à mettre de côté.',
    album: { set: 'Mettre cet album de côté', back: 'Remettre cet album' },
    artist: { set: 'Mettre cet artiste de côté', back: 'Remettre cet artiste' },
    list: { set: 'Mettre cette liste de côté', back: 'Remettre cette liste' },
    folder: { set: 'Mettre ce dossier de côté', back: 'Remettre ce dossier' },
  },

  shortFiles: {
    title: 'Masquer les fichiers courts',
    note: 'Écarte les messages vocaux, les sonneries et les sons de notification d’après leur durée. Rien n’est supprimé.',
    under: (seconds) => `Moins de ${format.number(seconds)} s`,
    shorterThan: (seconds) => `Moins de ${format.number(seconds)} secondes`,
  },

  autoWrite: {
    heading: "Dans les fichiers",
    edits: { title: "Écrire ce que j’enregistre dans le fichier", note: "Quand tu enregistres les infos d’un morceau, seul ou plusieurs à la fois, elles vont aussi dans le fichier, comme avec Écrire dans le fichier. Android demande d’abord pour les fichiers que Jukebox n’a pas téléchargés." },
    lookups: { title: "Écrire ce que trouvent les recherches", note: "Les infos d’un morceau trouvé par une recherche, et que tu n’as pas modifié, sont écrites dans le fichier. Les téléchargements de Jukebox tout de suite, même en arrière-plan. Les autres fichiers attendent et sont demandés ensemble à la prochaine ouverture de l’app. Un morceau en lecture attend la fois suivante." },
  },
  copies: {
    title: 'Copies d’un même morceau',
    some: (count) =>
      `${format.number(count)} ${one(count, 'morceau est', 'morceaux sont')} en plusieurs exemplaires dans ta bibliothèque`,
    review: 'Voir',
    reviewHint: 'Ouvre les copies pour choisir laquelle garder',
    note: 'Ces fichiers ressemblent à un même enregistrement sauvegardé plusieurs fois : le même nom, ou le même artiste et le même titre, et la même durée à deux secondes près. Une copie de chacun est gardée. Avant que les autres soient supprimées, leurs écoutes, tags, paroles et places dans les listes lui sont transférés.',
    empty: 'Aucun morceau n’est en plusieurs exemplaires dans ta bibliothèque.',
    cleanAll: (count) => `Tout nettoyer (${format.number(count)})`,
    deleteOthers: (count) =>
      one(count, 'Supprimer l’autre copie', `Supprimer les ${format.number(count)} autres copies`),
    different: 'Ce sont des morceaux différents',
    choose: 'Quelle copie garder',
    keepHint: 'Garde cette copie et supprime les autres',
    keeps: 'Gardée',
    goes: 'Supprimée',
    why: {
      listens: 'Suggérée car c’est celle qui a le plus d’écoutes.',
      described: 'Suggérée car elle a des infos ou une pochette.',
      folder: 'Suggérée car elle est dans le dossier de la bibliothèque.',
      larger: 'Suggérée car c’est le fichier le plus gros.',
      older: 'Suggérée car c’est le fichier le plus ancien.',
      alike: 'Les copies sont identiques : n’importe laquelle convient.',
    },
    yourChoice: 'La copie que tu as choisie est gardée.',
    holds: (copy) => {
      const parts = [
        copy.listens > 0 ? `${format.number(copy.listens)} ${one(copy.listens, 'écoute', 'écoutes')}` : 'aucune écoute',
      ];
      if (copy.described) parts.push('infos');
      if (copy.cover) parts.push('pochette');
      if (copy.outside) parts.push('hors du dossier de la bibliothèque');
      return parts.join(' · ');
    },
    deleted: (count) => `${format.number(count)} ${one(count, 'fichier supprimé', 'fichiers supprimés')}.`,
    notDeleted: 'Les fichiers n’ont pas été supprimés. Leurs écoutes et le reste sont désormais sur la copie gardée.',
    failed: (error) => `Une partie de l’historique n’a pas pu être transférée ; ces fichiers n’ont pas été touchés. ${error}`,
  },

  wrong: {
    title: 'Téléchargements peut-être erronés',
    some: (count) =>
      `${format.number(count)} ${one(count, 'téléchargement est peut-être un autre morceau que celui qu’indique son nom', 'téléchargements sont peut-être d’autres morceaux que ceux qu’indiquent leurs noms')}`,
    review: 'Voir',
    reviewHint: 'Ouvre ces téléchargements pour corriger chacun',
    note: 'Chacun a été téléchargé comme un morceau et a reçu son nom, mais la vidéo dont il vient s’appelle autrement : c’est peut-être un autre morceau. Écoute-le pour savoir lequel, puis donne-lui le nom de la vidéo, supprime-le ou indique qu’il est correct. Rien ne change avant que tu choisisses.',
    empty: 'Aucun téléchargement ne semble être un autre morceau.',
    filedAs: 'Enregistré sous',
    videoWas: 'La vidéo était',
    facts: (length, listens) =>
      `${length} · ${listens > 0 ? `${format.number(listens)} ${one(listens, 'écoute', 'écoutes')}` : 'aucune écoute'}`,
    playHint: 'Lit ce fichier',
    rename: 'Lui donner son vrai nom',
    delete: 'Supprimer',
    right: 'C’est correct',
    sheetNote: 'Repris du titre de la vidéo. Modifie-le s’il n’est pas tout à fait juste. Il est enregistré comme ta propre modification, qu’aucune recherche ne remplace.',
    titleField: 'Titre',
    artistField: 'Artiste',
    renamed: (title) => `Renommé en « ${title} ».`,
    deleted: 'Supprimé.',
    notDeleted: 'Le fichier n’a pas été supprimé.',
    keptRight: 'Gardé tel quel. La question ne sera plus posée.',
    failed: (error) => `Impossible de le faire. ${error}`,
  },

  shuffle: {
    menu: 'Lecture aléatoire',
    everything: 'Tous les morceaux',
    change: 'Changer ce que joue le bouton…',
    heading: 'Le bouton aléatoire joue',
    note: 'Appuie longuement sur le bouton pour mélanger autre chose une seule fois. Le widget et la voiture jouent la même chose.',
    labelHeading: 'Sur le bouton aléatoire',
    label: { name: 'Le nom de ce qu’il joue', words: 'Un texte à toi', icon: 'Rien, seulement l’icône' },
    wordsHeading: 'Texte du bouton aléatoire',
    wordsPlaceholder: 'Aléatoire',
    spoken: (name) => `Aléatoire : ${name}`,
  },
};
