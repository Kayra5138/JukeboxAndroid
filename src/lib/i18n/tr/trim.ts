import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'Kırp',
  start: 'Başlangıç',
  end: 'Bitiş',
  startEarlier: 'Biraz daha erken başlat',
  startLater: 'Biraz daha geç başlat',
  endEarlier: 'Biraz daha erken bitir',
  endLater: 'Biraz daha geç bitir',
  startHere: 'Burada başlat',
  endHere: 'Burada bitir',
  play: 'Çal',
  stop: 'Durdur',
  how: 'Bir ucu tutup kaydır, kaydırdıkça duyarsın. Şarkıya dokununca oradan çalar.',
  findSilence: 'Sessizliği bul',
  noSilence: 'İki uçta da atılacak bir sessizlik yok.',
  reset: 'Sıfırla',
  plays: (length: string) => `Çalacağı süre: ${length}`,
  note: 'Dosya değişmez. Şu an çalan şarkıda bir sonraki başlayışında geçerli olur.',
};
