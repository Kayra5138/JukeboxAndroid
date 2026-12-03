import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

export const backup: Strings['backup'] = {
  imported: 'Importato',
  importedBody:
    'Tutto è stato importato. Per mostrarlo Jukebox deve riavviarsi: quello che vedi ora sullo schermo è stato letto prima dell’importazione.',
  restart: 'Riavvia Jukebox',

  question: 'Importare questo backup?',
  /* [when] is a date as `format.date` writes it, so "il 23/09/2026" reads naturally. */
  made: (when, app) =>
    when
      ? `Creato il ${when}${app ? ` con Jukebox ${app}` : ''}.`
      : app
        ? `Un backup creato con Jukebox ${app}.`
        : 'Un backup.',
  listens: (count) => `${format.number(count)} ${oneOrMany(count, 'ascolto', 'ascolti')}`,
  tagged: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'canzone con tag', 'canzoni con tag')}`,
  followed: (count) => oneOrMany(count, '1 programma seguito', `${format.number(count)} programmi seguiti`),
  withLyrics: (count) =>
    `${format.number(count)} ${oneOrMany(count, 'canzone con testo', 'canzoni con testo')}`,

  /*
    One song, or none of them here, would make "0 of 1" or "the other 5"
    awkward in Italian, so those cases are worded on their own.
  */
  songs: (found, total) => {
    if (total === 0) return 'Non contiene nessuna canzone.';
    const missing = total - found;
    const kept = (their: string, lyrics: string) =>
      `${their} ascolti vengono mantenuti, ma tag, ${lyrics} e posizioni nelle liste non hanno una canzone a cui collegarsi e vengono tralasciati.`;
    if (total === 1) {
      return found === 1
        ? 'L’unica canzone che contiene è nella tua libreria.'
        : `L’unica canzone che contiene non è su questo telefono. ${kept('I suoi', 'testo')}`;
    }
    if (found === 0) {
      return `Nessuna delle ${format.number(total)} canzoni che contiene è su questo telefono. ${kept('I loro', 'testi')}`;
    }
    if (missing === 0) {
      return total === 2
        ? 'Entrambe le canzoni che contiene sono nella tua libreria.'
        : `Tutte le ${format.number(total)} canzoni che contiene sono nella tua libreria.`;
    }
    const here = `${format.number(found)} delle ${format.number(total)} canzoni che contiene ${oneOrMany(found, 'è', 'sono')} nella tua libreria.`;
    return missing === 1
      ? `${here} L’altra non è su questo telefono. ${kept('I suoi', 'testo')}`
      : `${here} Le altre ${format.number(missing)} non sono su questo telefono. ${kept('I loro', 'testi')}`;
  },

  importing: 'Importazione…',
  merge: 'Unisci',
  mergeHint: 'Aggiunge il backup a ciò che c’è già. Niente viene rimosso da questo telefono.',
  replace: 'Sostituisci',
  replaceHint:
    'Elimina ciò che c’è ora e usa al suo posto il backup. L’operazione non può essere annullata.',

  notABackup: 'Questo file non è un backup di Jukebox.',
  newer: 'Questo backup è stato creato da una versione più recente di Jukebox. Aggiorna l’app per leggerlo.',
  needsBuildToExport: 'Installa la versione Android aggiornata per esportare.',
  needsBuildToImport: 'Installa la versione Android aggiornata per importare.',

  history: {
    title: 'Importa la cronologia degli ascolti',
    note: 'I tuoi ascolti da Last.fm, Spotify, Apple Music, YouTube Music o ListenBrainz, dai file che ti lasciano scaricare. Ti viene mostrato cosa è stato trovato e ti viene chiesta conferma prima di cambiare qualsiasi cosa.',
    question: 'Importare questi ascolti?',
    range: (from, to) => (from === to ? `Tutti del ${from}.` : `Dal ${from} al ${to}.`),
    matched: (matched, total) =>
      `${format.number(matched)} su ${format.number(total)} ${oneOrMany(matched, 'è di una canzone', 'sono di canzoni')} della tua libreria. Gli altri vengono tenuti con il loro nome e contano comunque nelle tue statistiche.`,
    short: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'ascolto dura', 'ascolti durano')} meno di mezzo minuto e ${oneOrMany(count, 'viene tralasciato', 'vengono tralasciati')}.`,
    already: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'ascolto è', 'ascolti sono')} già nella tua cronologia e ${oneOrMany(count, 'viene tralasciato', 'vengono tralasciati')}.`,
    nothing: 'Tutti i loro ascolti sono già nella tua cronologia, o troppo brevi per contare.',
    added: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'ascolto aggiunto', 'ascolti aggiunti')} alla tua cronologia.`,
    notHistory:
      'Questa non è una cronologia di ascolti che Jukebox sa leggere. Scegli i file che ti hanno dato Last.fm, Spotify, Apple Music, YouTube Music o ListenBrainz: CSV, JSON o HTML, o lo zip in cui sono arrivati.',
    tooBig: 'Il file è troppo grande per essere letto.',
    youtubeLibraryOnly: 'Questo è l’elenco dei brani della tua raccolta di YouTube Music, che non dice quando sono stati ascoltati. Sceglilo insieme alla cronologia visualizzazioni dello stesso Takeout.',
    failed: 'Non è stato possibile importare gli ascolti. Non è stato cambiato nulla.',
    intro: 'Scarica la cronologia di ascolto da ogni app qui sotto, poi scegli qui i file: tutti insieme o un’app alla volta. Non cambia nulla finché non hai visto cosa è stato trovato e detto di sì.',
    choose: 'Scegli i file',
    open: (place) => `Apri ${place}`,
    how: {
      spotify: 'Nella pagina della privacy di Spotify, richiedi la cronologia di streaming estesa: ogni anno di ascolto, al secondo. Può richiedere fino a 30 giorni; i dati dell’account arrivano prima e coprono l’ultimo anno. Spotify ti manda un’email quando è pronta: scarica lo zip e sceglilo qui così com’è.',
      youtube: 'Su Google Takeout, deseleziona tutto e seleziona solo YouTube e YouTube Music. Nei suoi dati tieni la cronologia e music-library-songs, e nei formati scegli JSON per la cronologia. Google ti manda un’email quando è pronto: scarica lo zip e sceglilo qui così com’è. YouTube non dice quanto è durato un brano; uno saltato entro mezzo minuto si capisce dal successivo e non viene contato.',
      apple: 'Nella pagina Dati e privacy di Apple, richiedi una copia delle informazioni sui servizi multimediali Apple. Apple ti manda un’email quando è pronta, entro una settimana: scarica lo zip e sceglilo qui così com’è.',
      lastfm: 'Last.fm non ha un’esportazione propria. Un esportatore gratuito fatto dai suoi ascoltatori, come quello collegato qui, scrive i tuoi scrobble in un file CSV: scegli quel file qui.',
      listenbrainz: 'Su ListenBrainz, esporta i tuoi ascolti da Impostazioni › Esporta e scegli il file qui.',
    },
    topSongs: 'Brani più ascoltati',
    topArtists: 'Artisti più ascoltati',
  },
  missing: {
    title: 'Non su questo telefono',
    row: 'Brani non su questo telefono',
    rowNote: 'Trova e scarica i brani ascoltati che non sono qui, prima i più ascoltati.',
    note: 'Brani ascoltati in un’altra app che non sono su questo telefono, prima i più ascoltati. Spunta quelli da trovare e scaricare; non si scarica nulla finché non lo dici.',
    none: 'Ogni brano della tua cronologia di ascolto è su questo telefono.',
    showLabel: 'Quanti dei più ascoltati mostrare',
    shown: (count, total) => `I ${format.number(count)} più ascoltati su ${format.number(total)}.`,
    intoList: 'Mettili in una nuova playlist',
    intoListNote: 'Ogni brano entra nella playlist appena arriva.',
    listTitle: 'Nome della playlist',
    listName: 'Dalla mia cronologia di ascolto',
    listFrom: (app) => `Da ${app}`,
    chosen: (count) => `${format.number(count)} ${oneOrMany(count, 'scelto', 'scelti')}`,
    fetch: (count) => `Scarica ${format.number(count)}`,
    asked: (count) =>
      `${format.number(count)} ${oneOrMany(count, 'brano richiesto', 'brani richiesti')}. Arrivano in Download, e i loro ascolti li seguono.`,
    refused: 'Non è stato possibile richiedere i brani.',
  },
};
