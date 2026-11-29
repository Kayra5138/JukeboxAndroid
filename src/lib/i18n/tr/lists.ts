import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "Favoriler", kept: "Favoriler silinemez. Adı değiştirilebilir, içi boşaltılabilir ya da Ayarlar → Listeler’den gizlenebilir." },
  naming: {
    heading: 'Listeye ad ver',
    placeholder: 'Liste adı',
    create: 'Oluştur',
  },

  screen: {
    newList: 'Yeni liste',
    fromTag: 'Etiketten',
    empty:
      'Henüz bir şey yok. Liste, senin seçtiğin bir sıradır; etiketlerin tutamadığı tek şey de budur.',
    followingTag: (count, tag) => `${format.number(count)} parça · ${tag} etiketini izler`,
    fromListening: 'Dinlediklerinden',
    count: (count) => `${format.number(count)} liste`,
    more: 'Diğer',
    files: 'Liste dosyaları',
    yours: 'Listelerin',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Sabitlenenler',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Yeni',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Dinledikçe, dinlediklerinden yapılan listeler burada belirir.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Liste seçenekleri',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Listelerde ara',
    noMatch: 'Bu adda liste yok',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'Kuyruk boş',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Yeni liste',
      list: { label: 'Boş liste', detail: 'Şarkıları kendin eklersin' },
      smart: { label: 'Akıllı liste', detail: 'Kurallarla kendini doldurur' },
      tag: { label: 'Etiketten', detail: 'Bir etiketteki her şey' },
      queue: { label: 'Kuyruktan', detail: 'Şu an çalanlar, liste olarak' },
      importFiles: { label: 'Liste içe aktar…', detail: 'Başka oynatıcılardan ve servislerden' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)} seçili`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Dinlenme', name: 'A–Z', made: 'Yeni', songs: 'Şarkı', length: 'Süre', manual: 'Elle' },
      spoken: { played: 'Son dinlenmeye göre sıralı', name: 'Ada göre sıralı', made: 'Oluşturulmaya göre sıralı', songs: 'Şarkı sayısına göre sıralı', length: 'Süreye göre sıralı', manual: 'Kendi sıranda' },
      hint: 'Listelerinin sıralamasını değiştirir',
    },
    showAll: (count) => `Tümünü göster (${format.number(count)})`,
    showFewer: 'Daha az göster',
    shuffleList: (list) => `${list} listesini karıştır`,
    holdToShuffle: 'Karıştırıp çalmak için basılı tut',

    tagSheet: {
      heading: 'Etiketten liste oluştur',
      follows: 'Etiketi izler',
      copy: 'Kopya',
      followsHint:
        'Her zaman o etiketi taşıyan ne varsa odur. Sonradan bir şeyi etiketlersen burada görünür; içindekiler yeniden sıralanamaz ve kaldırılamaz.',
      copyHint:
        'Şu anda o etiketi taşıyan ne varsa alır. Sonrasında ikisi kendi yoluna gider, yani listeyi istediğin gibi düzenleyebilirsin.',
      noTags: 'Henüz etiket yok. Önce birkaç parçanın bilgilerini ara.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Seç', hint: 'Sonra birleştirmek, dışa aktarmak ya da silmek için başkalarını da işaretle' },
    copy: { label: 'Kopyasını oluştur', hint: 'Aynı şarkılarla ya da aynı kurallarla yeni bir liste' },
    copyName: (name: string) => `${name} (kopya)`,
    merge: 'Birleştir',
    mergeHeading: 'Birleşen listeye ad ver',
    merged: (count: number, name: string) => `${format.number(count)} liste ${name} içinde birleşti`,
    deleteMany: (count: number) => `${format.number(count)} liste silinsin mi?`,
    deleted: (count: number) => `${format.number(count)} liste silindi`,
  },

  auto: {
    mostPlayed: { name: 'En çok dinlenenler', hint: 'Dönüp dolaşıp geldiklerin' },
    recentlyPlayed: { name: 'Son çalınanlar', hint: 'En son dinlediklerin' },
    recentlyFound: { name: 'Bu ayın yenileri', hint: 'Ay başından beri ilk kez dinlediklerin' },
    neverPlayed: { name: 'Hiç çalınmayanlar', hint: 'Kütüphanende olup henüz dinlemediklerin' },
    forgotten: {
      name: 'Unutulanlar',
      hint: 'Bir zamanlar çok dinlediğin, yarım yıldır hiç dinlemediklerin',
    },
    skipped: { name: 'En çok atlananlar', hint: 'Hep sonrakine geçtiklerin' },
    thisHour: { name: 'Bu saatlerde', hint: 'Günün bu saatinde dinlediklerin' },
    morning: { name: 'Sabahlar', hint: 'Sabahları dinlediklerin' },
    evening: { name: 'Akşamlar', hint: 'Akşamları dinlediklerin' },
    night: { name: 'Geceler', hint: 'Gece geç saatte dinlediklerin' },
    weekend: { name: 'Hafta sonları', hint: 'Cumartesi ve pazar dinlediklerin' },
    recentlyAdded: { name: 'Son eklenenler', hint: 'Kütüphanene en son girenler' },
    downloaded: { name: 'İndirdiklerin', hint: 'YouTube\'dan ve Discover\'dan gelenler' },
    lastYearThisMonth: { name: 'Bir yıl önce', hint: 'Geçen yıl bu ay dinlediklerin' },
    thisYear: { name: 'Bu yıl', hint: 'Ocaktan beri en çok dinlediklerin' },
    notLately: { name: 'Bir süredir yok', hint: 'Bir ay kadar öncesine dek sık dinlediklerin' },
    neverSkipped: { name: 'Hiç atlanmayanlar', hint: 'Her seferinde sonuna kadar dinlediklerin' },
    heardOnce: { name: 'Bir kez dinlenenler', hint: 'Bir kez çalıp bir daha açmadıkların' },
    lovedRarely: { name: 'Sevilen ama az çalınan', hint: 'Favoriler\'de olup nadiren açtıkların' },
  },

  picker: {
    heading: (count) => `${format.number(count)} parçanın ekleneceği liste`,
    noLists: 'Henüz liste yok.',
    newList: 'Yeni liste…',
    inIt: (count: number) => (count === 1 ? 'Listede' : 'Hepsi listede'),
    someInIt: (count: number, of: number) => `${format.number(of)} şarkıdan ${format.number(count)} tanesi listede`,
    removed: (count, list) => `${format.number(count)} parça ${list} listesinden çıkarıldı`,
    already: (list) => `Zaten ${list} listesinde`,
    added: (count, list) => `${format.number(count)} parça ${list} listesine eklendi`,
  },

  trackPicker: {
    heading: 'Parça ekle',
    search: 'Kütüphanede ara',
    alreadyHere: 'Zaten bu listede',
    add: (count) => `${format.number(count)} parça ekle`,
  },

  list: {
    album: 'Albüm',
    artist: 'Sanatçı',
    folder: 'Klasör',
    list: 'Liste',

    everythingTagged: (tag) => `${tag} etiketli her şey, şu anki hâliyle`,
    away: (count) => `${format.number(count)} parça daha şu anda kütüphanede değil`,

    addTracks: 'Parça ekle',
    cover: 'Kapak',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Sabitle',
    unpin: 'Sabitlemeyi kaldır',
    deleteList: 'Listeyi sil',

    albums: 'Albümler',
    tracks: 'Parçalar',
    opensAlbum: 'Albümü açar',

    empty: {
      editable:
        'Burada henüz bir şey yok. Yukarıdan parça ekle ya da kütüphaneden buraya gönder.',
      tag: 'Henüz hiçbir şey bu etiketi taşımıyor. Birkaç parçaya eklersen burada görünürler.',
      album: 'O albüm artık kütüphanede değil.',
      artist: 'Kütüphanede artık ona ait bir şey yok.',
      folder: 'O klasörde artık hiçbir şey yok.',
      auto: 'Henüz buraya girecek bir şey yok. Önce biraz müzik dinle.',
    },

    mightBelong: 'Buraya yakışabilir',
    mightBelongHint:
      'Listenin zaten ağırlık verdiği etiketlere göre seçilir; nadir bir etiket, kütüphanenin yarısının taşıdığı bir etiketten daha çok sayılır.',

    choosePicture: 'Resim seç…',
    firstFour: 'İlk dördünü kullan',

    renameHeading: 'Listeyi yeniden adlandır',
    deleteQuestion: (name) => `“${name}” silinsin mi?`,
    deleteHint: 'Liste silinir. Parçalar telefonda kalır.',
  },

  files: {
    importFiles: 'Çalma listesi içe aktar…',
    exportAll: 'Tüm listeleri dışa aktar…',
    export: 'Dışa aktar…',
    untitled: 'İçe aktarılan liste',
    liked: 'Beğenilen Şarkılar',
    reading: 'Çalma listeleri okunuyor…',

    choose: {
      heading: 'Hangi listeler?',
      hint: 'İşaretli olanlar liste olarak gelir. Şarkılarından hiçbiri kütüphanede olmayanlar işaretsiz bırakıldı.',
      found: (found, total) => `${format.number(total)} şarkının ${format.number(found)} tanesi kütüphanede`,
      all: 'Tümü',
      none: 'Hiçbiri',
      bring: (count) => `${format.number(count)} listeyi içe aktar`,
    },
    conflict: {
      heading: (name) => `“${name}” adında bir liste zaten var`,
      hint: 'Çalma listesi, var olan listenin kapağını koruyarak onun yerine geçebilir ya da ayrı bir liste olarak eklenebilir.',
      replace: 'Yerine geçsin',
      keepBoth: (name) => `“${name}” olarak ekle`,
      skip: 'Bu çalma listesini atla',
    },

    result: {
      heading: 'İçe aktarıldı',
      imported: (name, found, total) =>
        `${name} listesi içe aktarıldı: ${format.number(total)} parçadan ${format.number(found)} tanesi bulundu`,
      repeated: (count) =>
        count === 1
          ? 'Bir parça çalma listesinde iki kez geçiyordu; listede bir kez yer alır.'
          : `${format.number(count)} parça çalma listesinde birden çok kez geçiyordu; listede her biri bir kez yer alır.`,
      showMissing: (count) => `Bulunamayan ${format.number(count)} parçayı göster`,
      hideMissing: 'Gizle',
      reasons: {
        notFound: 'Kütüphanede eşleşen bir şey yok',
        ambiguous: 'Birden çok parça eşleşiyor',
        web: 'Dosya değil, web adresi',
      },
      tooBig: (file) => `${file} bir çalma listesi olamayacak kadar büyük.`,
      unreadable: (file) => `${file} çalma listesi olarak okunamadı.`,
      empty: (file) => `${file} içinde hiçbir şey yok.`,
      skipped: (file) => `${file} atlandı.`,
      encoding: (encoding) => `${encoding} olarak okundu`,
      open: 'Aç',
    },

    exportSheet: {
      heading: 'Çalma listesi olarak dışa aktar',
      headingAll: 'Tüm listeleri dışa aktar',
      phone: 'Telefondaki yollar',
      phoneHint:
        '/storage/emulated/0/Music/… gibi tam yollar; dosya nereye konursa konsun bu telefondaki diğer oynatıcılar anlar.',
      library: 'Kütüphane klasöründen',
      libraryHint:
        'Kütüphane klasörünün içinden başlayan yollar; aynı müziklerin bulunduğu bir bilgisayar için. Dosyayı o klasörün en üstüne koy.',
      save: 'Kaydet…',
      chooseFolder: 'Klasör seç…',
      allHint:
        'Listelerinin her biri için, seçtiğin klasöre birer .m3u8 dosyası. Aynı adda bir dosya zaten varsa üzerine yazılır.',
    },

    saved: (name) => `${name} çalma listesi olarak kaydedildi`,
    savedAll: (count, folder) => `${format.number(count)} liste ${folder} klasörüne kaydedildi`,
    notSaved: (names) => `Kaydedilemedi: ${names}`,
    leftOut: (count) =>
      `${format.number(count)} parça dışarıda kaldı: şu anda kütüphane klasörünün içinde değil.`,
    failed: (reason) => `Yapılamadı: ${reason}`,
  },
};
