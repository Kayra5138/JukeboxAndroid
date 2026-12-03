import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const welcome: Strings['welcome'] = {
  language: {
    heading: 'Scegli la lingua',
    note: 'Puoi cambiarla quando vuoi in Impostazioni.',
    go: 'Continua',
    made:
      'Jukebox è sviluppato da una sola persona. A parte l’inglese, le lingue sono state tradotte da un’IA e non sono ancora state controllate da madrelingua. Se qualcosa suona strano, segnalalo su GitHub.',
  },

  setup: {
    step: (at: number, of: number) =>
      `Passo ${format.number(at)} di ${format.number(of)}`,
    skip: 'Salta',
    skipHint: 'Lascia il resto com’è e apre Jukebox',
    back: 'Indietro',
    next: 'Continua',
    done: 'Fatto',
    update:
      'Alcune impostazioni, nuove in questa versione. Puoi cambiarle quando vuoi in Impostazioni.',
    folder: {
      heading: "La tua cartella musicale",
      note: "La cartella da cui Jukebox legge la tua musica e in cui salva i download.",
      jukebox: { label: (folder: string) => `La cartella di Jukebox (${folder})`, note: "Solo ciò che è in questa cartella. I download vengono salvati qui e la musica che altre app tengono in Music resta fuori." },
      music: { label: (folder: string) => `Tutta Music (${folder})`, note: "Tutto ciò che è nella cartella Music e nelle sue sottocartelle, come prima." },
      current: "La cartella scelta in precedenza.",
      songs: (count: number) => `${format.number(count)} ${count === 1 ? 'brano' : 'brani'}`,
      more: "Si può cambiare quando vuoi in Impostazioni → Libreria → Cartella della libreria, dove si può scegliere anche qualsiasi altra cartella.",
    },
    look: {
      heading: 'Scegli un aspetto',
      note: 'Toccane uno per provarlo.',
      more: 'Puoi cambiarlo quando vuoi nelle Impostazioni.',
    },
    views: {
      heading: 'Cosa mostra la libreria',
      note: 'I modi di guardare la tua musica, come un selettore sopra la libreria. Attiva quelli che vuoi.',
      more: 'Puoi cambiarli quando vuoi in Impostazioni → Libreria.',
    },
    discover: {
      heading: 'Scopri',
      note:
        'Scopri trova canzoni che non hai ancora, degli artisti della tua libreria e di altri simili, e le scarica da YouTube quando le ascolti.',
      more:
        'La lunghezza della lista, ogni quanto viene rinnovata e altro sono in Impostazioni di Scopri.',
    },
  },

  offer: {
    heading: 'Cercare copertine e dettagli?',
    body: (count) =>
      `${
        count === 1
          ? 'Una delle tue canzoni non è ancora stata cercata.'
          : `${format.number(count)} delle tue canzoni non sono ancora state cercate.`
      } Jukebox può trovarne copertine, artisti e album su MusicBrainz e nel catalogo iTunes di Apple.`,
    privacy:
      'A questi due servizi vengono inviati solo i nomi delle canzoni, nient’altro. La ricerca avviene in background mentre ascolti, e puoi farla anche più tardi da Impostazioni → Libreria → Tag.',
    accept: 'Cerca',
    decline: 'Non ora',
  },

  progress: {
    starting: 'Ricerca di copertine e dettagli…',
    counting: (done, total) =>
      `Ricerca di copertine e dettagli · ${format.number(done)} di ${format.number(total)}`,
    album: (album, done, total) =>
      `Ricerca di «${album}» · ${format.number(done)} di ${format.number(total)}`,
    covers: (done, total) =>
      `Ricerca di copertine · ${format.number(done)} di ${format.number(total)}`,
    lyrics: (done, total) =>
      `Ricerca di testi · ${format.number(done)} di ${format.number(total)}`,
    hint: 'Apre la schermata Tag, dove puoi seguire e interrompere la ricerca',
  },

  tips: {
    library:
      'Tieni premuta una canzone e sotto il dito si apre un anello: scorri su uno spicchio e rilascia. Rilascia senza muoverti per il menu completo, Piano Tiles compreso. Trascina una canzone a destra per riprodurla dopo, o a sinistra per aggiungerla alla coda.',
    player:
      'Sotto i comandi, il pulsante del testo mostra le parole mentre la canzone suona e, quando sono visibili, il pulsante che compare accanto le traduce. L’ingranaggio contiene velocità e tonalità, effetti e timer di spegnimento.',
    discover:
      'Scopri trova canzoni che non hai ancora. Finché non avrai ascoltato per un po’, parte dagli artisti di cui hai più canzoni, e impara da ciò che ascolti.',
    history: 'Arrivi da Spotify, YouTube Music, Apple Music o Last.fm? Porta la tua cronologia di ascolto in Jukebox e le tue statistiche partiranno da anni fa invece che da oggi.',
    historyGo: 'Mostra',
    dismiss: 'Ho capito',
    dismissHint: 'Nasconde questo suggerimento per sempre',
  },

  settings: {
    title: 'Primo avvio',
    note:
      'Mostra Jukebox com’era il giorno dell’installazione: le prime impostazioni, la proposta di cercare le copertine e i suggerimenti. La tua musica, le liste e le impostazioni restano come sono.',
    again: 'Rivedi',
    /** Asked before the first start is shown again: it takes over the screen. */
    ask: { title: 'Rivedere il primo avvio?', body: 'Tornano le prime impostazioni, la proposta di cercare le copertine e i suggerimenti. La tua musica, le liste e le impostazioni restano come sono.' },
  },

  discoverEarly:
    'Con pochi ascolti finora, Scopri parte dagli artisti di cui hai più canzoni, e impara da ciò che ascolti.',
};
