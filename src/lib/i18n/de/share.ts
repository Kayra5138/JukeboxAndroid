import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Geteilter Song',
  unreadable: 'Dieser Link sagt nicht, welcher Song es ist.',
  inLibrary: 'In deiner Bibliothek',
  otherCut: (length: string) => `In deiner Bibliothek, in anderer Länge (${length})`,
  notInLibrary: 'Noch nicht in deiner Bibliothek',
  play: 'Abspielen',
  queue: 'Zur Warteschlange',
  listen: 'Anhören',
  download: 'Herunterladen',
  queued: 'In der Download-Warteschlange',
  finding: 'Wird gesucht …',
  notFound: 'Auf YouTube nicht gefunden.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Teilen',
    songs: (count: number) => `${format.number(count)} Titel`,
    link: 'Als Link',
    linkDetail: 'Öffnet sich in Jukebox, die Datei wird nicht gesendet',
    sound: 'Als Audio',
    soundDetail: 'Ein Chat spielt es direkt ab',
    document: 'Als Dokument',
    documentDetail: 'Die Datei selbst, unverändert',
  },
};
