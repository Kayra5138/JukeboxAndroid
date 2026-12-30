import { format } from './format.ts';
import { oneOrMany } from '../write.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Brano condiviso',
  unreadable: 'Questo link non dice quale brano sia.',
  links: {
    title: 'Link di YouTube Music e Spotify',
    hint: 'Si aprono in Jukebox quando li tocchi. Nella schermata che si apre, tocca «Aggiungi link» e spunta music.youtube.com e open.spotify.com.',
    on: 'Attivo',
    off: 'Disattivo',
    only: (name: string) => `Solo ${name}`,
    note: 'Anche i link ai brani di YouTube Music e Spotify possono aprirsi qui quando li tocchi. Android lo chiede una volta, nelle sue impostazioni.',
    setUp: 'Imposta',
    notNow: 'Non ora',
  },
  noSongLink: 'Quello che è stato condiviso non contiene un link a un brano.',
  onlySongs: (service: string) => `Per ora si possono aprire solo link a brani di ${service}.`,
  notReached: (service: string) => `Non è stato possibile chiedere a ${service} quale brano sia. Controlla la connessione e riprova.`,
  inLibrary: 'Nella tua libreria',
  otherCut: (length: string) => `Nella tua libreria, con un’altra durata (${length})`,
  notInLibrary: 'Non ancora nella tua libreria',
  play: 'Riproduci',
  queue: 'Aggiungi alla coda',
  listen: 'Ascolta',
  download: 'Scarica',
  queued: 'Nella coda dei download',
  finding: 'Ricerca…',
  notFound: 'Non trovato su YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Condividi',
    songs: (count: number) => oneOrMany(count, '1 brano', `${format.number(count)} brani`),
    link: 'Come link',
    linkDetail: 'Si apre in Jukebox, il file non viene inviato',
    sound: 'Come audio',
    soundDetail: 'Una chat lo riproduce lì',
    document: 'Come documento',
    documentDetail: 'Il file stesso, così com’è',
  },
};
