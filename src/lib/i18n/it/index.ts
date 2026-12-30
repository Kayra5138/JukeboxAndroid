import type { Strings } from '../en/index.ts';
import { backup } from './backup.ts';
import { common } from './common.ts';
import { details } from './details.ts';
import { discover } from './discover.ts';
import { downloads } from './downloads.ts';
import { format } from './format.ts';
import { languages } from './languages.ts';
import { library } from './library.ts';
import { listenbrainz } from './listenbrainz.ts';
import { lists } from './lists.ts';
import { lyrics } from './lyrics.ts';
import { nav } from './nav.ts';
import { player } from './player.ts';
import { search } from './search.ts';
import { settings } from './settings.ts';
import { smart } from './smart.ts';
import { sound } from './sound.ts';
import { share } from './share.ts';
import { space } from './space.ts';
import { stats } from './stats.ts';
import { support } from './support.ts';
import { themes } from './themes.ts';
import { tiles } from './tiles.ts';
import { dj } from './dj.ts';
import { sync } from './sync.ts';
import { trim } from './trim.ts';
import { welcome } from './welcome.ts';

/*
  Glossary, kept the same everywhere (informal "tu"):

  track = brano (brani)            song = canzone (canzoni)
  album = album (invariable)       artist = artista (artisti)
  list = lista (liste)             YouTube playlist = playlist
  library = libreria               folder = cartella
  queue = coda                     play next = riproduci dopo
  tag = tag (invariable, m.)       genre = genere
  cover = copertina                lyrics = testo (testi)
  look up = cerca online           a lookup = una ricerca
  Look up missing = Cerca mancanti listen (noun) = ascolto (ascolti)
  shuffle (button, mode) = Casuale shuffle (verb) = mescola
  repeat = ripeti                  heart = cuore
  player = lettore                 sleep timer = timer di spegnimento
  speed = velocità                 pitch = tonalità
  crossfade = dissolvenza incrociata (short: dissolvenza)
  equalizer = equalizzatore        band = banda; gain = guadagno; Q = Q
  preset = preset                  preamp = preamplificazione
  effects = effetti                width = ampiezza
  even loudness = volume uniforme  loudness (phone effect) = Loudness
  download = download (m., inv.)   downloader = downloader
  Discover = Scopri                recap = riepilogo
  stats = statistiche              theme = tema; glass = vetro
  piano tiles = Piano Tiles        key (in the game) = tasto
  backup = backup; import = importa; export = esporta; merge = unisci
  token = token                    build (app version) = versione
  Last built = Ultima build (a build date, not a version number)
  Off = Disattivato                On = Attivato
  Settings path names: Impostazioni → Libreria → Tag
  Quotation marks around names: «…»
*/

/**
 * Everything the app says, in Italian.
 *
 * Declared as a `Strings`, which is the shape of the English table: a line
 * missing here, or one here that English does not have, is a type error in the
 * area file it belongs to rather than a blank on somebody's screen.
 */
export const it: Strings = {
  format,
  common,
  nav,
  themes,
  languages,
  settings,
  player,
  library,
  lists,
  smart,
  search,
  downloads,
  stats,
  details,
  sound,
  lyrics,
  discover,
  backup,
  tiles,
  dj,
  sync,
  trim,
  listenbrainz,
  welcome,
  support,
  space,
  share,
};
