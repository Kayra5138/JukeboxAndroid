import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const backup: Strings['backup'] = {
  imported: 'İçe aktarıldı',
  importedBody:
    'Her şey aktarıldı. Bunları gösterebilmesi için Jukebox’ın yeniden başlaması gerekiyor: şu anda ekranda olanlar içe aktarmadan önce okunmuştu.',
  restart: 'Jukebox’ı yeniden başlat',

  question: 'Bu yedek içe aktarılsın mı?',
  made: (when, app) =>
    when
      ? app
        ? `${when} tarihinde Jukebox ${app} ile alındı.`
        : `${when} tarihinde alındı.`
      : app
        ? `Jukebox ${app} ile alınmış bir yedek.`
        : 'Bir yedek.',
  listens: (count) => `${format.number(count)} dinleme`,
  tagged: (count) => `${format.number(count)} etiketli şarkı`,
  followed: (count) => `${format.number(count)} takip edilen show`,
  withLyrics: (count) => `${format.number(count)} sözlü şarkı`,

  songs: (found, total) => {
    if (total === 0) return 'İçinde hiçbir şarkı geçmiyor.';
    const missing = total - found;
    const here = `İçindeki ${format.number(total)} şarkıdan ${format.number(found)} tanesi kütüphanende.`;
    return missing > 0
      ? `${here} Kalan ${format.number(missing)} şarkı bu telefonda yok. Dinlemeleri korunur; ama etiketleri, sözleri ve listelerdeki yerleri bağlanacak bir şarkı olmadığı için dışarıda bırakılır.`
      : here;
  },

  importing: 'İçe aktarılıyor…',
  merge: 'Birleştir',
  mergeHint: 'Burada olanlara ekler. Bu telefondan hiçbir şey silinmez.',
  replace: 'Değiştir',
  replaceHint: 'Burada olanları siler ve yerine yedeği koyar. Bu işlem geri alınamaz.',

  notABackup: 'Bu dosya bir Jukebox yedeği değil.',
  newer: 'Bu yedek daha yeni bir Jukebox ile alınmış. Okuyabilmek için uygulamayı güncelle.',
  needsBuildToExport: 'Dışa aktarmak için güncel sürümü yükle.',
  needsBuildToImport: 'İçe aktarmak için güncel sürümü yükle.',

  history: {
    title: 'Dinleme geçmişini içe aktar',
    note: 'Last.fm, Spotify, Apple Music, YouTube Music ya da ListenBrainz’deki dinlemelerin, oradan indirebildiğin dosyalardan. Ne bulunduğunu görürsün; bir şey değişmeden önce sana sorulur.',
    question: 'Bu dinlemeler içe aktarılsın mı?',
    range: (from, to) => (from === to ? `Hepsi ${from} tarihinde.` : `${from} ile ${to} arasında.`),
    matched: (matched, total) =>
      `${format.number(total)} dinlemeden ${format.number(matched)} tanesi kütüphanendeki şarkılara ait. Kalanlar kendi adlarıyla saklanır ve istatistiklerinde yine sayılır.`,
    short: (count) => `Yarım dakikadan kısa ${format.number(count)} dinleme dışarıda bırakılır.`,
    already: (count) => `Geçmişinde zaten olan ${format.number(count)} dinleme dışarıda bırakılır.`,
    nothing: 'İçlerindeki tüm dinlemeler ya zaten geçmişinde ya da sayılamayacak kadar kısa.',
    added: (count) => `Geçmişine ${format.number(count)} dinleme eklendi.`,
    notHistory:
      'Bu, Jukebox’ın okuyabildiği bir dinleme geçmişi değil. Last.fm, Spotify, Apple Music, YouTube Music ya da ListenBrainz’in sana verdiği dosyaları seç: CSV, JSON ya da HTML veya geldikleri zip.',
    tooBig: 'Bu dosya okunamayacak kadar büyük.',
    youtubeLibraryOnly: 'Bu, YouTube Music kitaplığındaki şarkıların listesi; ne zaman dinlendiklerini söylemez. Aynı Takeout’taki izleme geçmişiyle birlikte seç.',
    failed: 'Dinlemeler içe aktarılamadı. Hiçbir şey değişmedi.',
    intro: 'Dinleme geçmişini aşağıdaki her uygulamadan indir, sonra dosyaları burada seç: hepsini birden ya da uygulama uygulama. Bulunanları görüp onay verene kadar hiçbir şey değişmez.',
    choose: 'Dosyaları seç',
    open: (place) => `${place} sayfasını aç`,
    how: {
      spotify: 'Spotify’ın gizlilik sayfasından genişletilmiş dinleme geçmişini iste: dinlediğin her yıl, saniyesine kadar. Hazırlanması 30 güne kadar sürebilir; hesap verileri daha çabuk gelir ve son bir yılı içerir. Hazır olunca Spotify e-posta gönderir: zip dosyasını indir ve olduğu gibi burada seç.',
      youtube: 'Google Takeout’ta önce tüm seçimleri kaldır, sonra yalnızca YouTube ve YouTube Music’i işaretle. Verilerinde geçmişi ve music-library-songs’u bırak, biçimlerde geçmiş için JSON’u seç. Hazır olunca Google e-posta gönderir: zip dosyasını indir ve olduğu gibi burada seç. YouTube bir şarkının ne kadar çaldığını söylemez; yarım dakika içinde geçilen şarkı bir sonrakinden anlaşılır ve sayılmaz.',
      apple: 'Apple’ın Veriler ve Gizlilik sayfasından Apple Medya Hizmetleri bilgilerinin bir kopyasını iste. Bir hafta içinde hazır olunca Apple e-posta gönderir: zip dosyasını indir ve olduğu gibi burada seç.',
      lastfm: 'Last.fm’in kendi dışa aktarması yok. Dinleyicilerinin yaptığı, buradaki gibi ücretsiz bir aktarıcı scrobble’larını bir CSV dosyasına yazar: o dosyayı burada seç.',
      listenbrainz: 'ListenBrainz’de Ayarlar › Dışa aktar’dan dinlemelerini dışa aktar ve dosyayı burada seç.',
    },
    topSongs: 'En çok dinlenen şarkılar',
    topArtists: 'En çok dinlenen sanatçılar',
  },
  missing: {
    title: 'Bu telefonda olmayanlar',
    row: 'Bu telefonda olmayan şarkılar',
    rowNote: 'Dinlediğin ama burada olmayan şarkıları bul ve indir; en çok dinlenenler önce.',
    note: 'Başka bir uygulamada dinlediğin ama bu telefonda olmayan şarkılar, en çok dinlenenler önce. Bulunup indirilecekleri işaretle; sen demeden hiçbir şey indirilmez.',
    none: 'Dinleme geçmişindeki her şarkı bu telefonda.',
    showLabel: 'En çok dinlenenlerden kaçı gösterilsin',
    shown: (count, total) => `${format.number(total)} şarkının en çok dinlenen ${format.number(count)} tanesi.`,
    intoList: 'Yeni bir listeye ekle',
    intoListNote: 'Her şarkı geldikçe listeye eklenir.',
    listTitle: 'Liste adı',
    listName: 'Dinleme geçmişimden',
    listFrom: (app) => `${app} geçmişinden`,
    chosen: (count) => `${format.number(count)} seçildi`,
    fetch: (count) => `${format.number(count)} şarkıyı indir`,
    asked: (count) => `${format.number(count)} şarkı istendi. İndirilenler’e gelecekler; dinlemeleri de her birine taşınacak.`,
    refused: 'Şarkılar istenemedi.',
  },
};
