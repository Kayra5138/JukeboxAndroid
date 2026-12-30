import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Zuschneiden',
  start: 'Anfang',
  end: 'Ende',
  startEarlier: 'Etwas früher beginnen',
  startLater: 'Etwas später beginnen',
  endEarlier: 'Etwas früher enden',
  endLater: 'Etwas später enden',
  startHere: 'Hier beginnen',
  endHere: 'Hier enden',
  play: 'Abspielen',
  stop: 'Stoppen',
  how: 'Halte ein Ende und bewege es: Du hörst es dabei. Tippe auf den Titel, um ab dort zu hören.',
  findSilence: 'Stille finden',
  noSilence: 'An keinem Ende gibt es Stille zum Entfernen.',
  reset: 'Zurücksetzen',
  plays: (length: string) => `Spieldauer: ${length}`,
  note: 'Die Datei bleibt unverändert. Beim gerade laufenden Titel gilt es ab dem nächsten Start.',
};
