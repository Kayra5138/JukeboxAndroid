import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Taglia',
  start: 'Inizio',
  end: 'Fine',
  startEarlier: 'Inizia un po’ prima',
  startLater: 'Inizia un po’ dopo',
  endEarlier: 'Finisci un po’ prima',
  endLater: 'Finisci un po’ dopo',
  startHere: 'Inizia qui',
  endHere: 'Finisci qui',
  play: 'Riproduci',
  stop: 'Ferma',
  how: 'Tieni un’estremità e spostala: la senti mentre la muovi. Tocca il brano per ascoltare da lì.',
  findSilence: 'Trova il silenzio',
  noSilence: 'Nessun silenzio da togliere alle due estremità.',
  reset: 'Ripristina',
  plays: (length: string) => `Durata: ${length}`,
  note: 'Il file non cambia. Per il brano in riproduzione vale dal prossimo avvio.',
};
