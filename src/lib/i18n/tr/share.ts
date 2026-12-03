import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Paylaşılan şarkı',
  unreadable: 'Bu bağlantı hangi şarkı olduğunu söylemiyor.',
  inLibrary: 'Kütüphanende var',
  otherCut: (length: string) => `Kütüphanende, başka bir uzunlukta (${length})`,
  notInLibrary: 'Henüz kütüphanende yok',
  play: 'Çal',
  queue: 'Sıraya ekle',
  listen: 'Dinle',
  download: 'İndir',
  queued: 'İndirme sırasında',
  finding: 'Aranıyor…',
  notFound: 'YouTube’da bulunamadı.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Paylaş',
    songs: (count: number) => `${format.number(count)} şarkı`,
    link: 'Bağlantı olarak',
    linkDetail: 'Jukebox’ta açılır, dosya gönderilmez',
    sound: 'Ses olarak',
    soundDetail: 'Sohbette olduğu yerde çalınır',
    document: 'Belge olarak',
    documentDetail: 'Dosyanın kendisi, olduğu gibi',
  },
};
