import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import { oneOrMany } from '../write.ts';

/*
  "Titel" (track), "Künstler" (artist) and "Ordner" (folder) are the same in
  the singular and the plural, so those counts are one wording; the others
  choose between two.
*/
export const common: Strings['common'] = {
  cancel: 'Abbrechen',
  /** For a moment after something is taken out, the way to have it back (`ui/undo.ts`). */
  undo: 'Rückgängig',
  undone: { reset: 'Zurückgesetzt', removedFromList: (title: string) => `Aus der Liste genommen: ${title}`, removedFromQueue: (title: string) => `Aus der Warteschlange genommen: ${title}`, letGo: (title: string) => `Losgelassen: ${title}` },
  save: 'Speichern',
  done: 'Fertig',
  ok: 'OK',
  typeNumber: 'Zahl eingeben',
  wholeFrom: (min, max) => `Eine ganze Zahl von ${format.number(min)} bis ${format.number(max)}`,
  close: 'Schließen',
  back: 'Zurück',
  /** What a sign at the end of a row that slides is, to a screen reader (`MoreSigns`). */
  scrollBack: 'Zurückscrollen',
  scrollOn: 'Weiterscrollen',
  delete: 'Löschen',
  remove: 'Entfernen',
  add: 'Hinzufügen',
  edit: 'Bearbeiten',
  rename: 'Umbenennen',
  yes: 'Ja',
  no: 'Nein',
  tryAgain: 'Erneut versuchen',
  retry: 'Wiederholen',
  import: 'Importieren',
  /* Beside "Alle auswählen", once everything is chosen: it un-chooses. */
  clear: 'Alle abwählen',
  selectAll: 'Alle auswählen',
  off: 'Aus',
  saved: 'Gespeichert.',
  loading: 'Wird geladen…',

  search: 'Suchen',
  clearSearch: 'Suche löschen',

  play: 'Abspielen',
  pause: 'Pause',
  nextTrack: 'Nächster Titel',
  previousTrack: 'Vorheriger Titel',
  shuffle: 'Zufällig',
  playingShuffled: 'Zufällig, läuft gemischt',
  addToQueue: 'Zur Warteschlange',
  moveUp: 'Nach oben verschieben',
  moveDown: 'Nach unten verschieben',

  unknownArtist: 'Unbekannter Künstler',
  unknownAlbum: 'Unbekanntes Album',

  tracks: (count) => `${format.number(count)} Titel`,
  songs: (count) => `${format.number(count)} ${oneOrMany(count, 'Song', 'Songs')}`,
  albums: (count) => `${format.number(count)} ${oneOrMany(count, 'Album', 'Alben')}`,
  artists: (count) => `${format.number(count)} Künstler`,
  lists: (count) => `${format.number(count)} ${oneOrMany(count, 'Liste', 'Listen')}`,
  files: (count) => `${format.number(count)} ${oneOrMany(count, 'Datei', 'Dateien')}`,
  minutes: (count) => `${format.number(count)} Min.`,
  hours: (count) => `${format.number(count)} Std.`,

  fileUnreadable: 'Diese Datei konnte nicht gelesen werden.',
  shareWith: 'Teilen mit',
  shareFailed: 'Das konnte nicht geteilt werden.',
  pictureFailed: 'Dieses Bild ließ sich nicht laden.',

  drawFailed: 'Beim Anzeigen dieses Bildschirms ist etwas schiefgelaufen.',

  drawFailedCopy: 'Details kopieren',

  drawFailedCopied: 'Kopiert. Schick es jemandem, der sich das ansehen kann.',

  drawFailedNotCopied: 'Kopieren fehlgeschlagen.',
};
