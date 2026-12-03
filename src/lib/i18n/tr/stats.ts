import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period is not one word dropped into three sentences here: it is "bugün" in
  one, "düne göre" in another and "bugünün" in a third, so every sentence is
  written out for every period.
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

/** One sentence for each reading of each period, and one for all time, which has a single reading. */
const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

const weekdays = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const months = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'Gün', week: 'Hafta', month: 'Ay', year: 'Yıl', all: 'Tümü' },
    which: {
      day: { last: 'Dün', this: 'Bugün', rolling: 'Son 24 saat' },
      week: { last: 'Geçen hafta', this: 'Bu hafta', rolling: 'Son 7 gün' },
      month: { last: 'Geçen ay', this: 'Bu ay', rolling: 'Son 30 gün' },
      year: { last: 'Geçen yıl', this: 'Bu yıl', rolling: 'Son 12 ay' },
    },
    allTime: 'Tüm zamanlar',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    versus: (period, which) =>
      by(period, which, {
        this: { day: 'düne göre', week: 'geçen haftaya göre', month: 'geçen aya göre', year: 'geçen yıla göre' },
        last: { day: 'önceki güne göre', week: 'önceki haftaya göre', month: 'önceki aya göre', year: 'önceki yıla göre' },
        rolling: {
          day: 'önceki 24 saate göre',
          week: 'önceki 7 güne göre',
          month: 'önceki 30 güne göre',
          year: 'önceki 12 aya göre',
        },
        all: '',
      }),
  },

  /*
    Written tight, `4sa 12dk`, as the English is: these sit in a headline and
    in cards a few characters wide, where the spaced form does not fit.
  */
  duration: {
    seconds: (seconds) => `${seconds}sn`,
    minutes: (minutes) => `${minutes}dk`,
    hours: (hours) => `${hours}sa`,
    hoursMinutes: (hours, minutes) => `${hours}sa ${minutes}dk`,
  },

  figures: {
    plays: 'Dinlenme',
    minutes: 'Dakika',
    listened: 'Dinleme süresi',
    tracks: 'Parça',
    artists: 'Sanatçı',
    finished: 'Tamamlanan',
    aDay: 'Günlük',
    peakHour: 'En yoğun saat',
    streak: 'Seri',
    days: (count) => `${count} gün`,
  },

  chart: {
    day: (date) =>
      `${date.getDate()} ${months[date.getMonth()]} ${weekdays[(date.getDay() + 6) % 7]}`,
    month: (date) => `${months[date.getMonth()]} ${date.getFullYear()}`,
    date: (date) => `${date.getDate()} ${months[date.getMonth()]}`,
    monthName: (date) => months[date.getMonth()]!,
  },

  screen: {
    emptyTitle: 'Henüz bir şey dinlenmedi.',
    emptyBody:
      'Bir parça, otuz saniyesini dinlediğinde sayılır; bir dakikadan kısa parçalarda yarısı yeterlidir.',
    recap: 'Özet',
    openRecap: 'Özetini aç',
    changeFigure: (change) => `${arrow(change)} %${Math.abs(change)}`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'Bu dönemde henüz bir şey yok',
    time: 'Süre',
    plays: 'Dinlenme',
    playsCount: (count) => `${count} dinlenme`,
    was: (before) => `önceki: ${before}`,
    lists: { tracks: 'Parçalar', artists: 'Sanatçılar', genres: 'Türler' },
    lookUpForGenres: 'Türlerin toplanması için parçaların bilgilerini ara.',
    nothingInPeriod: 'Bu dönemde bir şey yok.',
  },

  report: {
    tracksHeading: 'En çok dinlediğin parçalar',
    tracksLead: (period, which) =>
      by(period, which, {
        this: { day: 'Bugün en çok dinlediklerin', week: 'Bu hafta en çok dinlediklerin', month: 'Bu ay en çok dinlediklerin', year: 'Bu yıl en çok dinlediklerin' },
        last: { day: 'Dün en çok dinlediklerin', week: 'Geçen hafta en çok dinlediklerin', month: 'Geçen ay en çok dinlediklerin', year: 'Geçen yıl en çok dinlediklerin' },
        rolling: { day: 'Son 24 saatte en çok dinlediklerin', week: 'Son 7 günde en çok dinlediklerin', month: 'Son 30 günde en çok dinlediklerin', year: 'Son 12 ayda en çok dinlediklerin' },
        all: 'Bugüne kadar en çok dinlediklerin',
      }),
    artistsHeading: 'En çok dinlediğin sanatçılar',
    artistsLead: (period, which) =>
      by(period, which, {
        this: { day: 'Bugün sana eşlik edenler', week: 'Bu hafta sana eşlik edenler', month: 'Bu ay sana eşlik edenler', year: 'Bu yıl sana eşlik edenler' },
        last: { day: 'Dün sana eşlik edenler', week: 'Geçen hafta sana eşlik edenler', month: 'Geçen ay sana eşlik edenler', year: 'Geçen yıl sana eşlik edenler' },
        rolling: { day: 'Son 24 saatte sana eşlik edenler', week: 'Son 7 günde sana eşlik edenler', month: 'Son 30 günde sana eşlik edenler', year: 'Son 12 ayda sana eşlik edenler' },
        all: 'Bugüne kadar sana eşlik edenler',
      }),
    genresHeading: 'Tarzın',
    genresLead: (period, which) =>
      by(period, which, {
        this: { day: 'Bugünün havası', week: 'Bu haftanın havası', month: 'Bu ayın havası', year: 'Bu yılın havası' },
        last: { day: 'Dünün havası', week: 'Geçen haftanın havası', month: 'Geçen ayın havası', year: 'Geçen yılın havası' },
        rolling: { day: 'Son 24 saatin havası', week: 'Son 7 günün havası', month: 'Son 30 günün havası', year: 'Son 12 ayın havası' },
        all: 'Bugüne kadarki havan',
      }),
    clockHeading: 'Saatlerin',
    clockLead: (hour) => `En çok ${hour} sularında dinledin`,
    numbersHeading: 'Rakamlarla',
    tapesHeading: 'Kasetlerin',
    tapesLead: 'Müzik dışında dinlediklerin',
    tapeLead: 'Müzik dışında en çok dinlediğin',
    streakDays: (count) => `${count} gün`,
    firstHeading: {
      day: 'Günün bununla başladı',
      week: 'Haftan bununla başladı',
      month: 'Ayın bununla başladı',
      year: 'Yılın bununla başladı',
      all: 'Her şey bununla başladı',
    },
    obsessionHeading: 'Takıntın',
    newFacesHeading: 'Yeni yüzler',
    albumHeading: {
      day: 'Günün albümü',
      week: 'Haftanın albümü',
      month: 'Ayın albümü',
      year: 'Yılın albümü',
      all: 'Tüm zamanların albümü',
    },
    monthsHeading: 'Ay ay',
    listenerHeading: 'Dinleyici tipin',
  },

  cards: {
    listenedFor: 'Dinleme süren',
    change: (change, comparison) => `${comparison} ${arrow(change)} %${Math.abs(change)}`,
    numberOne: 'BİR NUMARA',
    plays: (count) => `${count} dinlenme`,
    minutesWord: (count) => 'dakika',
    minutesShort: (count) => `${count} dk`,
    minutes: (count) => `${count} dakika`,
    perDay: (amount) => `Günde ortalama ${amount}`,
    total: (amount) => `Toplam ${amount}`,
    mostPlayed: 'En çok dinlenen',
    mostPlayedArtist: 'En çok dinlenen sanatçı',
    tapesCount: (heard, finished) => `${heard} kaset${finished > 0 ? ` · ${finished} tanesi bitti` : ''}`,
    tapeFinished: 'bitti',
    episodes: (count) => `${count} bölüm`,
    progressIn: (share) => `${share} tamam`,
    andMore: (names) => `ve ${names}`,
    photos: (count, names, licences) => `Fotoğraf: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…ve ${date} günü ${title} ile bitti`,
    obsessionLine: (date, count) => `${date} günü onu ${count} kez dinledin.`,
    obsessionOneDay: 'Tek bir günde.',
    newFacesWord: () => 'ilk kez dinlediğin sanatçı',
    stuck: 'Akılda kalan',
    biggestMonth: (month, amount) => `En yoğun ayın: ${month}, ${amount}`,
    mostIn: (month) => `${month} ayında en çok dinlenen`,
    listeners: {
      night: { name: 'Gece kuşu', line: 'Müziğin hava kararınca başlıyor.' },
      early: { name: 'Erkenci', line: 'Güne bir şarkıyla başlıyorsun.' },
      devoted: { name: 'Sadık hayran', line: 'Bir sanatçı kalbini çalmış.' },
      repeat: { name: 'Başa sar', line: 'Bir şarkı seni yakaladı mı, yeniden çalıyorsun.' },
      explorer: { name: 'Kâşif', line: 'Hep yeni birilerinin peşindesin.' },
      restless: { name: 'Huzursuz kulak', line: 'Sıradaki, sıradaki, sıradaki: ne istediğini biliyorsun.' },
      whole: { name: 'Sonuna kadar', line: 'Her şarkıyı sonuna kadar dinliyorsun.' },
      allRounder: { name: 'Karışık kaset', line: 'Tek bir alışkanlık yok: her şeyden biraz.' },
    },
    listenerChips: {
      night: (share) => `${share} gece`,
      morning: (share) => `${share} sabah`,
      top: (share) => `${share} tek sanatçı`,
      replay: (share) => `${share} tekrar`,
      fresh: (share) => `${share} yeni sanatçı`,
      finished: (share) => `${share} tamamlanan`,
    },
  },

  customize: {
    title: 'Recap\'i düzenle',
    content: 'İçerik',
    rank: 'Sıralama',
    rankTime: 'Süre',
    rankPlays: 'Çalma sayısı',
    rows: 'Listelerde',
    five: 'İlk 5',
    ten: 'İlk 10',
    time: 'Süre',
    minutes: 'Dakika',
    hours: 'Saat',
    plays: 'Satırlarda çalma sayısı',
    playsNote: 'Kaç kez çalındığı, sürenin altında.',
    totals: 'Listelerin altında toplam',
    totalsNote: 'Toplam dinleme süresi, listelerin ve saatlerin altında.',
    compare: 'Öncekiyle karşılaştır',
    compareNote: 'İlk kart, dinleme süresinin bir önceki döneme göre nasıl değiştiğini söyler.',
    daily: 'Günlük ortalama',
    dailyNote: 'Saatlerin altında: bir günün ortalama ne kadar tuttuğu.',
    minutesOnRows: 'Satırlarda süre',
    minutesNote: 'Her birinin ne kadar dinlendiği.',
    look: 'Görünüş',
    wall: 'Kapak duvarı',
    wallOff: 'Kapalı',
    wallFaint: 'Soluk',
    wallNormal: 'Orta',
    wallStrong: 'Belirgin',
    colours: 'Renkler',
    coloursCover: 'Kapaktan',
    coloursPalette: 'Palet',
    coloursTheme: 'Tema',
    backdrop: 'Arka plan',
    backdropGradient: 'Renk geçişi',
    backdropBlurred: 'Bulanık kapak',
    backdropStripes: 'Şeritler',
    backdropGrooves: 'Plak olukları',
    backdropWave: 'Ses dalgası',
    backdropShapes: 'Şekiller',
    backdropDots: 'Noktalar',
    backdropNote: 'İlk kart, şarkılar, sayılar ve son kart kendi arka planını korur.',
    size: 'Boyut',
    sizeStory: 'Hikâye 9:16',
    sizePost: 'Gönderi 4:5',
    sizeSquare: 'Kare',
    tapes: 'Kasetler ve podcastler',
    tapesCards: 'Sonda kendi kartları',
    tapesNote: 'Bu ayar nasıl olursa olsun müzikle birlikte sayılmazlar: uzun bir kitap şarkıların başına geçerdi.',
    reset: 'Varsayılanlara dön',
    resetAsk: 'Recap varsayılanlarına dönülsün mü?',
    resetNote: 'Her seçim ilk hâline, her başlık kendi başlığına döner. Gizlenenler gizli kalır.',
    resetYes: 'Varsayılana dön',
    photos: 'Sanatçı fotoğrafları',
    photosNote: 'Fotoğraflar lisansları gereği kartın altında kaynak satırıyla gösterilir. Kapalıyken sanatçının yerine en çok dinlenen şarkısının kapağı çıkar.',
    words: 'Yazılar',
    headings: 'Başlıklar',
    headingHint: 'Boş bırakılırsa kart kendi başlığını kullanır.',
    name: 'JUKEBOX ve simgesi',
    date: 'Dönem',
    home: 'Web adresi',
    hidden: 'Gizlenenler',
    hiddenNote: 'Listelerde ve son kartta görünmez. Toplam süre yine sayar: dinlendiler.',
    findToHide: 'Gizlenecek şarkı ya da sanatçı ara',
    anArtist: 'Sanatçı',
    hide: 'Gizle',
    show: 'Göster',
    nothingHidden: 'Gizlenen bir şey yok.',
    cards: 'Kartlar',
    cardsNote: 'Her biri yalnızca söyleyecek yeterince şey varsa çıkar: ay ay yalnızca bir yıl ya da tüm zamanlar için, yeni yüzler öncesinden dinleme varsa.',
    cardFirst: 'İlk şarkı',
    cardObsession: 'Takıntın',
    cardNewFaces: 'Yeni yüzler',
    cardAlbum: 'Dönemin albümü',
    cardMonths: 'Ay ay',
    cardListener: 'Dinleyici tipi',
  },

  yearRecap: {
    ready: (year) => `${year} Recap'in hazır`,
    see: 'Gör',
  },
  viewer: {
    share: 'Paylaş',
    saved: 'Galerine kaydedildi.',
    cannotSave: 'Resimleri kaydetmek için güncel sürümü yükle.',
    cannotShare: 'Resimleri paylaşmak için güncel sürümü yükle.',
    whole: 'Tam ekran göster',
    customize: 'Özelleştir',
    which: (at, of) => `Kart ${at} / ${of}`,
    failed: 'İşlem başarısız oldu. Lütfen yeniden dene.',
  },
};
