import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/*
  A noun after a number stays as it is in Turkish — "1 parça", "3 parça" — so
  every count here is one wording and nothing chooses between two.
*/
export const common: Strings['common'] = {
  cancel: 'İptal',
  /** For a moment after something is taken out, the way to have it back (`ui/undo.ts`). */
  undo: 'Geri al',
  undone: { reset: 'Sıfırlandı', removedFromList: (title: string) => `Listeden çıkarıldı: ${title}`, removedFromQueue: (title: string) => `Kuyruktan çıkarıldı: ${title}`, letGo: (title: string) => `Bırakıldı: ${title}` },
  save: 'Kaydet',
  done: 'Bitti',
  ok: 'Tamam',
  typeNumber: 'Sayı yaz',
  wholeFrom: (min, max) => `${format.number(min)} ile ${format.number(max)} arasında bir tam sayı`,
  close: 'Kapat',
  back: 'Geri',
  /** What a sign at the end of a row that slides is, to a screen reader (`MoreSigns`). */
  scrollBack: 'Geri kaydır',
  scrollOn: 'İleri kaydır',
  delete: 'Sil',
  remove: 'Kaldır',
  add: 'Ekle',
  edit: 'Düzenle',
  rename: 'Yeniden adlandır',
  yes: 'Evet',
  no: 'Hayır',
  tryAgain: 'Yeniden dene',
  retry: 'Yeniden dene',
  import: 'İçe aktar',
  clear: 'Temizle',
  selectAll: 'Tümünü seç',
  off: 'Kapalı',
  saved: 'Kaydedildi.',
  loading: 'Yükleniyor…',

  search: 'Ara',
  clearSearch: 'Aramayı temizle',

  play: 'Çal',
  pause: 'Duraklat',
  nextTrack: 'Sonraki parça',
  previousTrack: 'Önceki parça',
  shuffle: 'Karıştır',
  playingShuffled: 'Karıştır, karışık çalıyor',
  addToQueue: 'Sıraya ekle',
  moveUp: 'Yukarı taşı',
  moveDown: 'Aşağı taşı',

  unknownArtist: 'Bilinmeyen sanatçı',
  unknownAlbum: 'Bilinmeyen albüm',

  tracks: (count) => `${format.number(count)} parça`,
  songs: (count) => `${format.number(count)} şarkı`,
  albums: (count) => `${format.number(count)} albüm`,
  artists: (count) => `${format.number(count)} sanatçı`,
  lists: (count) => `${format.number(count)} liste`,
  files: (count) => `${format.number(count)} dosya`,
  minutes: (count) => `${format.number(count)} dk`,
  hours: (count) => `${format.number(count)} sa`,

  fileUnreadable: 'Bu dosya okunamadı.',
  shareWith: 'Şununla paylaş',
  shareFailed: 'Paylaşılamadı.',
  pictureFailed: 'Bu resim yüklenemedi.',

  drawFailed: 'Bu ekran görüntülenirken bir sorun oluştu.',

  drawFailedCopy: 'Ayrıntıları kopyala',

  drawFailedCopied: 'Kopyalandı. Bakabilecek birine gönder.',

  drawFailedNotCopied: 'Kopyalanamadı.',
};
