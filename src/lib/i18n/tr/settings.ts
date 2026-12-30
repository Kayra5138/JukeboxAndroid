import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `Son derleme: ${when}`,
  lastBuiltUnknown: 'Son derleme: güncel sürüm yüklendikten sonra görünür',

  sections: {
    sound: 'Ses',
    player: 'Oynatıcı',
    miniPlayer: 'Mini oynatıcı',
    tapes: 'Kasetler',
    library: 'Kütüphane',
    downloads: 'İndirmeler ve Keşfet',
    data: 'Verilerin',
    views: 'Kütüphane görünümleri',
    experimental: 'Deneysel',
    credits: 'Emeği geçenler',
    layout: 'Ekran düzeni',
    rows: 'Listeler ve satırlar',
    motion: 'Hareket ve titreşim',
    queue: 'Sırada ne çalsın',
    lists: 'Listeler',
    storage: 'Depolama',
    about: 'Hakkında',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: 'Görünüş', listening: 'Dinleme', other: 'Diğer' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `${where} sayfasını açar; bu ayar orada.`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: 'Düzenle',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: 'Kasetin atlaması',
  /** About: which build this is. */
  version: 'Sürüm',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: 'Başkalarının yapıp uygulamada yer alanlar ve her birinin kaynağı. Satıra dokununca sayfası açılır.',
    uses: { aero: 'Aero’nun arka planı', sundown: 'Sundown’un arka planı', dorfic: 'DORFic’in arka planı', frost: 'Buzlu’nun arka planı', night: 'Gece’nin arka planı', rain: 'Yağmurlu cam’ın arka planı', abyss: 'Derin’in arka planı', grove: 'Orman’ın arka planı', amber: 'Kehribar’ın arka planı', obsidian: 'Obsidyen’in arka planı', sakura: 'Sakura’nın arka planı', seaglass: 'Aqua’nın arka planı', citrus: 'Narenciye’nin arka planı', recapType: 'Özetin yazı tipi' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: 'İzinle' },
    edited: 'burada düzenlendi',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: 'Bir arkadaşın fotoğrafı',
  },
  categories: {
    waiting: (count) => `${format.number(count)} karar bekliyor`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: 'Kaydırma çubuğu', note: 'Uzun listelerin yanındaki, tutup bir anda uzağa gidebileceğin çubuk.', always: 'Her zaman', moving: 'Kaydırırken', never: 'Hiçbir zaman' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: 'Listelerin altında öneriler', note: 'Bir listenin şarkılarının altında, listenin dayandığı etiketlere bakarak kütüphaneden ona uyabilecek başka şarkılar.' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: 'Çıkardıktan sonra geri al', note: 'Bir şarkı listeden çıkarıldıktan, oynatıcıdan bırakıldıktan ya da Keşfet’te reddedildikten sonra birkaç saniye, onu geri getiren bir düğme.' },
  search: {
    open: 'Ayarlarda ara',
    title: 'Ayarlarda ara',
    placeholder: 'Herhangi bir ayardan bir kelime',
    none: (query: string) => `Ayarlarda “${query}” geçmiyor.`,
  },
  language: {
    title: 'Dil',
    note: 'Uygulamanın dili. Telefonun dilinden bağımsızdır.',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: 'Açık olduğu için bu temanın camı bulanıklık olmadan, yazıları okunur kalsın diye daha kalın bir filmle çizilir. Ayarlar › Hareket ve titreşim\'den kapatılabilir.',
    title: 'Tema',
    open: 'Renkler, cam ya da kendi yaptığın bir tema.',
    note: 'Sistem seçeneği, telefonun açık ya da koyu tema ayarına uyar.',
    pair: {
      light: 'Açık modda',
      dark: 'Koyu modda',
      note: 'Sistem seçiliyken, telefon mod değiştirdikçe bu iki tema arasında geçilir.',
    },
    corners: {
      title: 'Köşeler',
      note: 'Kartların, düğmelerin ve barların ne kadar yuvarlak olduğu. Kapakların ayrı ayarı aşağıda; yuvarlak düğmeler ve resimler yuvarlak kalır.',
      steps: { sharp: 'Köşeli', slight: 'Hafif', normal: 'Normal', round: 'Yuvarlak', rounder: 'Çok yuvarlak', roundest: 'Daha da yuvarlak', fullest: 'En yuvarlak' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: 'Kapak köşeleri',
      note: 'Albüm kapaklarının ve çalınanların resimlerinin ne kadar yuvarlak olduğu; kartlardan ve düğmelerden ayrı.',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: 'Yalnız kullanılan temayı göster', show: 'Tüm temaları göster' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: 'Telefonun açık ve koyu ayarını izle',
      note: 'Bir taraf seç, sonra o taraf için bir temaya dokun.',
      side: { light: 'Açık için', dark: 'Koyu için' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: 'Gündüz koyu, gece açık tema seçebilirsin; seni durduran yok, yalnızca haber veriyoruz.',
      /** What a screen reader says of a theme on a side. */
      used: { light: 'Açık modda', dark: 'Koyu modda' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: 'Özel temayı düzenle',
    plainGlass: { title: 'Sade cam arka planı', note: 'Cam temalar fotoğraf ya da kapağın göğü yerine kendi renklerinde yumuşak bir gradyan gösterir.' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: 'Her açılışta farklı tema',
      note: 'Uygulama her açıldığında, tik attıkların arasından rastgele bir tema.',
      tick: 'Tema seç',
      done: 'Bitti',
      all: 'Tümü',
      none: 'Hiçbiri',
      now: 'Şimdi değiştir',
      split: (light: number, dark: number) => `${light} açık · ${dark} koyu`,
      empty: 'Bunun bir işe yaraması için en az bir temaya tik at.',
    },
  },
  customTheme: {
    open: 'Özel tema renkleri',
    openNote: 'Özel tema için bir arka plan ve bir vurgu rengi seç. Gerisi bunlardan hesaplanır.',
    preview: 'Önizleme',
    background: 'Arka plan',
    accent: 'Vurgu',
    surface: 'Kartlar',
    automatic: 'Otomatik',
    automaticNote: 'Arka plandan hesaplanır',
    presets: 'Önerilen renkler',
    hue: 'Ton',
    saturation: 'Doygunluk',
    lightness: 'Açıklık',
    degrees: (value) => `${value}°`,
    hex: 'Renk kodu',
    nudged: (colour) => `Üzerindeki her şey okunabilsin diye ${colour} olarak gösteriliyor.`,
    note:
      'Yazı renkleri, her zaman okunabilsin diye bu renklerden hesaplanır. Seçtiğin bir renk de aynı nedenle biraz açılabilir ya da koyulaşabilir.',
    use: 'Bu temayı kullan',
    reset: 'Sıfırla',
    sample: {
      title: 'Şarkı adı',
      line: 'Sanatçı · Albüm',
      chip: 'Karıştır',
      button: 'Çal',
    },
  },

  tags: { note: 'Parça bilgileri ve albüm kapakları' },
  favoritesShown: { title: "Favoriler", note: "Her zaman duran, en yenisi en üstte bir liste. Oynatıcıdaki kalp ve şarkı menüsündeki Favorilere ekle onu doldurur. Kapalıyken üçü de gizlenir, içindekiler bekler." },
  listButton: {
    title: 'Listeye ekle düğmesi',
    note:
      'Oynatıcıda, çalan şarkıyı menüsüne girmeden listelerinden birine ekleyen bir düğme.',
  },
  autoplaySizes: { title: 'Bir seferde benzer şarkı', library: 'Kütüphanenden', fresh: 'Discover’dan yeni', note: 'Sıra her doldurulduğunda kaç şarkı ekleneceği; “Benzer şarkılarla devam et” ve benzerleriyle çalınan şarkılar için. Her yeni şarkı bir indirme demek. Karışık mod ikisinin dörtte üçünü alır.' },
  tap: {
    title: 'Bir şarkıya dokununca',
    note: 'Tracks’te ya da arama sonuçlarında dokunduğun şarkıdan sonra ne çalacağı.',
    sheetNote: 'Albüm ya da liste üstündeki Play ve Shuffle, Shuffle all ve Discover bundan etkilenmez. Her şarkının menüsünde bir seferlik “Benzerleriyle çal” ve “Sadece bunu çal” var.',
    list: { label: 'Listenin geri kalanı', note: 'Ondan sonraki şarkılar, gösterildikleri sırayla.' },
    shuffled: { label: 'Listenin geri kalanı, karışık', note: 'Önce bu, sonra listedeki diğerleri rastgele sırayla.' },
    similar: { label: 'Benzer şarkılar', note: 'Önce bu, sonra seçtiğin yerden (kütüphanen ya da Discover) bir grup benzer şarkı. Onlardan sonra sıra “Benzer şarkılarla devam et” ayarına göre sürer.' },
    only: { label: 'Sadece o şarkı', note: 'Ardından bir şey çalmaz; “Benzer şarkılarla devam et” eklerse başka.' },
    source: { title: 'Benzer şarkılar nereden', note: 'Dokunduğun şarkıdan sonraki ilk şarkıların nereden geleceği. Onlardan sonrasını “Benzer şarkılarla devam et” belirler.' },
    everywhere: { title: 'Albümlerde ve listelerde de', note: 'Albüm, liste, sanatçı ya da klasör sayfasında bir şarkıya dokununca da. Kapalıyken onlar kendi sıralarıyla çalar.' },
  },
  autoplay: {
    title: 'Benzer şarkılarla devam et',
    note: 'Sıra bitmek üzereyken, dinlediklerine benzeyen şarkılar sıranın sonuna eklenir.',
    sheetNote: 'Şarkılar sıra bitmeden birkaç şarkı önce eklenir; ekran kilitli olsa da sıradaki diğer şarkılar gibi çalar. Tekrarlama açıkken hiç eklenmez.',
    off: {
      label: 'Kapalı',
      note: 'Hiçbir şey eklenmez; sıra bitince müzik durur.',
    },
    library: {
      label: 'Kütüphanenden',
      note: 'Etiketlere, sanatçılara ve birlikte dinlediklerine göre seçilir. İnternet gerekmez.',
    },
    fresh: {
      label: 'Yeni şarkılar',
      note: 'Henüz sende olmayan şarkıları Keşfet bulur. Keşfet gibi interneti ve YouTube indirmesini kullanır, onun Wi-Fi ayarına uyar.',
    },
    mixed: {
      label: 'Karışık',
      note: 'Kütüphanenden iki şarkı, ardından bir yeni şarkı. Yeniler Keşfet gibi interneti ve YouTube indirmesini kullanır, onun Wi-Fi ayarına uyar.',
    },
  },
  downloads: {
    listen: { title: 'Dinlenip saklanmayan şarkılar', note: 'Saklamazsan (kalp, listeye ekleme ya da menüden “Kütüphaneye al”) indirildikten bu kadar gün sonra silinir.', days: (days) => `${format.number(days)} gün`  },
    note: 'İndirilmekte olanlar, sırada bekleyenler ve tamamlananlar.',
    button: {
      title: 'Yüzen indirmeler düğmesi',
      note: 'Bir şey indirilirken ve bittikten sonra birkaç dakika boyunca uygulamanın üzerinde duran yuvarlak bir düğme. Ne durumda olduğunu görmek için dokun.',
    },
    check: {
      title: 'Yeni YouTube indiricisine bak',
      note: 'Jukebox günde en çok bir kez, yalnızca İndirmeler’i açtığında ya da bir şey indirdiğinde GitHub’a en yeni yt-dlp sürümünü sorar. Senin ya da kütüphanen hakkında hiçbir şey gönderilmez; sen söylemeden de hiçbir şey indirilmez.',
    },
  },
  discover: { note: 'Listenin uzunluğu, ne sıklıkla yenilendiği ve hariç tutulanlar.' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: 'Oynatıcı görünümü', open: 'Kapağın yerinde ne duracağı ve müzikle ne hareket edeceği.' },
  coverLook: {
    songs: 'Şarkılar',
    tapes: 'Kasetler',
    cover: 'Kapak',
    record: 'Plak',
    cassette: 'Kaset',
    note: 'Oynatıcıda kapağın yerinde ne duracağı. Plak çalarken döner; kaset, bölüm ilerledikçe bandı bir makaradan ötekine sarar. «Animasyonları azalt» açıkken ikisi de durur.',
    tonearm: 'İğne kolu',
    tonearmNote: 'Plağın üstünde bir pikap kolu; şarkı ilerledikçe iğnesi kenardan etikete doğru ilerler.',
    motion: 'Müzikle birlikte',
    none: 'Hiçbiri',
    spectrum: 'Spektrum',
    ripple: 'Dalgalar',
    breathe: 'Nefes',
    scope: 'Osiloskop',
    motionNote: 'Çevresinde müzikle ne hareket edeceği, duyduğunla aynı anda, kulaklıkta da. Yalnızca çalarken ve oynatıcı açıkken.',
    punch: 'Vuruş',
    spectrogram: 'Spektrogram',
    sparks: 'Kıvılcımlar',
    aurora: 'Renk bulutu',
    notes: {
      spectrum: 'Her perdenin ne kadar yüksek olduğunu gösteren çubuklar; plakta etiketin çevresinde ışınlar.',
      ripple: 'Her vuruşta kenardan dışa yayılan halkalar.',
      breathe: 'Müzikle biraz büyür, arkasında bir parıltı.',
      punch: 'Her vuruşta biraz büyüyüp geri oturur.',
      scope: 'Sesin kendi dalga çizgisi.',
      spectrogram: 'Son birkaç saniyenin tüm perdeleri, akıp giderek.',
      sparks: 'Her vuruşta kenarından oynatıcıya saçılan kıvılcımlar.',
      aurora: 'Tüm oynatıcının arkasında kapağın kendi renklerinden bulutlar, her biri sesin bir kısmıyla büyür.',
    },
  },
  liveTabs: { title: 'Kaydırırken sekmeleri göster', note: 'Parmağın geldiği sekme ya da seçenek, kısa bir duraksamadan sonra ya da hemen açılır. Telefonu çok daha fazla yorar.', ways: { off: 'Kapalı', pause: 'Durunca', live: 'Hemen' } },
  still: {
    title: 'Animasyonları azalt',
    note: 'Daha az animasyon, bulanıklık ve cam efekti yok: takılan telefonlar için.',
  },
  scriptNames: { title: 'Diğer yazılardaki adlar', latin: 'Latin harfleri', original: 'Orijinal', note: 'Bir arama şarkının adını hem kendi yazısıyla (Japonca, Çince, Korece) hem Latin harfleriyle bulduysa kütüphanenin hangisini göstereceği. Bu eklenmeden önce aranmış şarkılar yeniden arandığında dolar.' },
  haptics: {
    title: "Titreşim",
    mode: "Titreşim",
    modes: { off: "Kapalı", essential: "Temel", balanced: "Dengeli", all: "Tamamı", custom: "Özel" },
    modeNotes: {
      off: "Uygulama hiç titreşmez.",
      essential: "Yalnızca en çok şey anlattığı yerlerde: uzun basma, istediğin bir şeyin olup olmadığı ve oyun.",
      balanced: "Uygulamanın varsayılanı: uzun basma, anahtarlar ve seçimler, sonuçlar, oynatıcı düğmeleri ve oyun; kaydırıcı durakları ve menü açılışları yok.",
      all: "Her şey: uzun basma ve sürükleme, anahtarlar ve seçimler, kaydırıcı durakları, sonuçlar, oynatıcı düğmeleri, menülerin ve kartların açılması ve oyun.",
      custom: "Aşağıdan hangi anların titreşeceğini seç.",
    },
    strength: "Şiddet",
    strengthNote: "Bıraktığında hissedilir. %100 önerilen ayardır; üstünde aynı dokunuşlar ağırlaşır, %200'de en ağır haline ulaşır. Motoru hafifletilip güçlendirilemeyen telefonlar kendi şiddetinde titreşir.",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "önerilen",
    groupsHeading: "Neler titreşsin",
    groups: {
      holds: { title: "Uzun basma ve sürükleme", note: "Uzun basmanın tutması, taşımak için kaldırılan satır, onay kutularında kaydırılan parmak." },
      choices: { title: "Anahtarlar ve seçimler", note: "Anahtarlar, bir seçimin sekmeleri, seçilen bir seçenek." },
      notches: { title: "Duraklar ve adımlar", note: "Normal hız, 0 dB, kaydırıcının ortası, grafiğin sütunları." },
      results: { title: "Sonuçlar", note: "İstediğin şey oldu ya da olmadı: bulundu, yazıldı, eklendi, içe aktarıldı." },
      player: { title: "Oynatıcı düğmeleri", note: "Oynat, atla, tekrarla, kalp, sözlerde bir satıra dokunma." },
      menus: { title: "Menüler ve kartlar", note: "Bir menünün ya da kartın açılması. Yalnızca Tamamı'nda." },
      fun: { title: "Oyun ve eğlence", note: "Piano Tiles'ın tuşları ve daha fazlası." },
    },
    phone: "Telefonun kendi ayarlarında dokunma titreşimi kapalıysa uygulama da titreşmez.",
  },
  moreButton: {
    title: 'Satırlarda üç nokta',
    note:
      'Her şarkı ve albüm satırının sonunda durur ve basılı tutunca açılan menünün aynısını açar. Kapalıyken de satıra basılı tutabilirsin.',
  },
  removeButton: {
    queue: 'Kuyruk satırlarında ✕',
    lists: 'Liste satırlarında ✕',
    note: 'Şarkıyı tek dokunuşla çıkarır. Kapalıyken satırı sola kaydırın ya da menüsünü kullanın.',
  },
  miniPlayer: {
    shows: 'Gösterdikleri',
    progress: {
      title: 'İlerleme',
      none: 'Yok',
      line: 'Çizgi',
      fill: 'Dolgu',
      note: 'Şarkının neresinde olduğun: altında ince bir çizgi ya da şarkı ilerledikçe dolan çubuk.',
    },
    line: {
      title: 'Adın altında',
      artist: 'Sanatçı',
      album: 'Albüm',
      both: 'Sanatçı ve albüm',
      left: 'Kalan süre',
      next: 'Sıradaki',
      note: 'İkinci satırda ne yazacağı.',
    },
    cover: {
      title: 'Kapak',
      square: 'Kare',
      round: 'Yuvarlak',
      record: 'Plak',
      note: 'Plak, şarkı çalarken döner.',
    },
    buttons: {
      title: 'Düğmeler',
      aside: 'En fazla dört; burada göründükleri sırayla.',
      names: {
        previous: 'Önceki',
        playPause: 'Oynat ve duraklat',
        next: 'Sonraki',
        back: 'Geri atla',
        forward: 'İleri atla',
        heart: 'Favori',
        shuffle: 'Karıştır',
        repeat: 'Tekrarla',
      },
    },
    handling: 'Dokunma',
    swipe: {
      title: 'Kaydırınca',
      none: 'Hiçbir şey',
      track: 'Şarkı değiştir',
      seek: 'Şarkıda ileri-geri',
      volume: 'Ses',
      note: 'Yana çekince: önceki ya da sonraki şarkı; şarkıda parmağın bar üzerindeki yerine, sol kenar başı, sağ kenar sonu; ya da sesi açıp kısma.',
    },
    hold: {
      title: 'Basılı tutunca',
      none: 'Hiçbir şey',
      menu: 'Şarkının menüsü',
      queue: 'Sıra',
      lyrics: 'Şarkı sözleri',
      note: 'Üstündeki şarkıya uzun basınca ne açılacağı.',
    },
    look: 'Görünüm',
    floating: {
      title: 'Yüzen',
      note: 'Tüm genişlik boyunca uzanmak yerine köşeleri yuvarlak, kenarlardan ayrık.',
    },
    tint: {
      title: 'Kapak rengi',
      note: 'Çalan şarkının kapak rengine boyanır.',
    },
    leftHanded: {
      title: 'Solak',
      note: 'Düğmeler solda, şarkı sağda.',
    },
  },
  tabs: {
    title: 'Sekmeler',
    notes: {
      library: 'Parçaların, albümlerin, sanatçıların, kasetlerin ve klasörlerin.',
      lists: 'Çalma listelerin, akıllı listelerin ve favorilerin.',
      search: 'Keşfet ve YouTube\'dan indirme. Bu sekmeyi kapatırsan ikisi de onunla birlikte gizlenir.',
      stats: 'Ne dinlediğin ve dinleme raporların.',
      settings: 'Uygulamanın nasıl göründüğü, nasıl ses verdiği ve nasıl davrandığı.',
    },
    aside: 'Kütüphane ve Ayarlar her zaman görünür.',
    names: 'Simgelerin altında adlar',
    namesNote: 'Kapalıyken bar yalnızca simgeleri gösterir ve biraz daha alçak olur. Yatayda hep öyledir.',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: 'Yüzen barlar',
    floatingBarsNote: 'Üst bar, sekme barı ve mini oynatıcı tüm genişlik boyunca uzanmak yerine kenarlardan ayrık cam panolarda durur.',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: 'Kaydırırken üst barı gizle',
    autoHideNote: 'Liste aşağı kaydırılınca çekilir, yukarı doğru ilk harekette geri gelir.',
    floatingApart: 'Barları tek tek ayarla',
    floatingApartNote: 'Üst bar, sekme barı ve mini oynatıcı için ayrı anahtarlar ve nasıl birleşecekleri. Yatayda hepsi birlikte yüzer: biri yüzerse hepsi yüzer.',
    floating: 'Yüzen sekme barı',
    floatingNote: 'Tüm genişlik boyunca uzanan bir şerit yerine kenarlardan ayrık bir kapsül. Mini oynatıcı da yüzüyorsa ikisi tek bir cam olur.',
    topFloating: 'Yüzen üst bar',
    topFloatingNote: 'Her sekmenin üstündeki denetimler, tüm genişlik boyunca uzanan bir bar yerine kenarlardan ayrık tek bir cam üzerinde durur.',
    miniFloating: 'Yüzen mini oynatıcı',
    miniFloatingNote: 'Tüm genişlik boyunca uzanmak yerine köşeleri yuvarlak, kenarlardan ayrık.',
    miniLocked: 'Sekme barı yüzerken o da yüzer: ikisi tek bir camdır.',
        topMerged: 'Tek üst cam',
    topMergedNote: 'Sekmeler ile arama ve altındakiler tek bir camda. Kapalıyken sekmeler ayrı bir camda durur. Yalnız üst bar yüzerken.',
    bottomMerged: 'Tek alt cam',
    bottomMergedNote: 'Sekme barı ile mini oynatıcı tek bir camda. Kapalıyken ikisi ayrı kapsüller. Yalnız sekme barı yüzerken.',
  },

  views: {
    notes: {
      tracks: 'Bütün parçalar, her biri bir satırda.',
      albums: 'Etiketlerdeki bilgilere göre bir araya getirilen albümler.',
      artists: 'Şarkılarda adı geçen herkes. İki sanatçılı bir şarkı ikisinin de altında yer alır.',
      folders: 'Dosyaların bulunduğu, kütüphane klasörünün altındaki klasörler.',
      tapes: 'Kütüphane klasöründeki Tapes klasöründen sesli kitaplar, podcast’ler ve uzun kayıtlar; kaldığın yerden devam eder.',
    },
    onlyHint: 'Açık kalan tek görünüm olduğu için kapatılamaz',
    toggleHint: 'Bu görünümü kütüphanede gösterir ya da gizler',
    asideOne:
      'Yalnızca bir görünüm açıkken kütüphane onu gösterir ve görünüm seçici olmaz. Biri her zaman açık kalır.',
    asideMany: 'Kütüphanedeki görünüm seçici, açık olanları sunar. Biri her zaman açık kalır.',
  },

  sameSong: {
    note: (count) =>
      `Daha önce başka bir dosya olarak eklediğin bir şarkıya benzeyen ${format.number(count)} dosya var. Sen karar verene kadar geçmişi ayrı tutulur.`,
  },
  exportAll: {
    title: 'Her şeyi dışa aktar',
    note:
      'Dinleme geçmişin, listelerin, etiketlerin, şarkı sözlerin ve ayarların, takip ettiğin podcast\'ler, her kasette kaldığın yer ve koyduğun işaretler; yerini senin seçtiğin tek bir dosyada. Müziğin kendisi dahil değildir.',
    failed: 'Yedek kaydedilemedi.',
  },
  autoBackup: {
    title: 'Otomatik yedekle',
    off: '"Her şeyi dışa aktar" ile aynı dosya, her gün ya da her hafta seçtiğin bir klasöre kendiliğinden kaydedilir.',
    folder: 'Klasör',
    folderUnnamed: 'Seçilen klasör',
    chooseOther: 'Başka bir klasör seç',
    lost: 'Jukebox bu klasöre artık ulaşamıyor: taşınmış ya da silinmiş, veya izin geri alınmış. Yedeklemeye devam etmek için klasörü yeniden seç.',
    chooseAgain: 'Klasörü yeniden seç',
    every: 'Ne sıklıkla',
    daily: 'Her gün',
    weekly: 'Her hafta',
    keep: 'Saklanan yedekler',
    keepNote: (count) =>
      `Klasörde en yeni ${format.number(count)} yedek saklanır, daha eskileri silinir. Klasördeki başka hiçbir şeye dokunulmaz.`,
    last: (when) => `Son yedek: ${when}.`,
    never: 'Henüz yedek alınmadı.',
    failed: 'Son yedek alınamadı. Bir dahaki sefere yeniden denenecek.',
    now: 'Şimdi yedekle',
    made: 'Yedeklendi.',
  },
  importBackup: {
    title: 'İçe aktar',
    note:
      'Bir yedeği geri yükle. Önce içinde ne olduğu gösterilir, herhangi bir şey değişmeden önce de sana sorulur.',
    failed: 'İçe aktarma başarısız oldu.',
    refused: (reason) => `${reason} Bu telefonda hiçbir şey değişmedi.`,
  },

  equalizer: { note: 'Bantlar, bas, surround ve ses yüksekliği' },
  effects: { note: 'Genişlik, crossfeed, döndürme ve seviye' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: 'Akıllı geri sarma',
      note: 'Bir süre sonra yeniden çalınan kaset, bırakıldığı yerin biraz gerisinden başlar; ne kadar uzun ara verildiyse o kadar geriden: kısa bir aradan sonra üç saniye, bir günden sonra yarım dakika. Kapalıyken tam durduğu yerden devam eder.',
    },
    skipSilence: { title: 'Sessizliği atla', note: 'Konuşmadaki duraklamalar atlanır, kaset biraz daha kısa sürer. Müziğe hiç dokunulmaz.' },
    voiceClarity: { title: 'Daha net ses', note: 'Sesin altındaki uğultu kısılır, kelimeleri ayırt ettiren bölüm ekolayzerinin üstüne biraz yükseltilir. Yalnızca kaset çalarken.' },
    skipSponsors: { title: 'Sponsorları atla', note: 'YouTube’dan gelen kasetlerde SponsorBlock dinleyicilerinin işaretlediği bölümler (sponsor mesajı, kanalın kendi reklamı, abone ol çağrısı) geldiğinde atlanır.' },
    back: 'Geri atla',
    forward: 'İleri atla',
    jumpNote: 'Kasette oynat düğmesinin iki yanındaki düğmelerin kaç saniye atladığı. Müziğin kendi ayarı Oynatıcı’da.',
    podcasts: 'Podcast’ler',
    deletePlayed: {
      title: 'Dinlenen bölümleri sil',
      off: 'Takip ettiğin podcast’lerin bölümleri dinledikten sonra da telefonda kalır.',
      after: (days) => `Takip ettiğin bir podcast’in bölümü, uygulama indirdiyse, sonuna kadar dinlendikten ${format.number(days)} gün sonra silinir. İşaret koyduğun bölüm kalır.`,
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: 'Podcast’lerini taşı',
      export: 'Takip ettiğin podcast’leri kaydet',
      exportNote: 'Başka podcast uygulamalarının okuyabildiği bir OPML dosyası olarak.',
      import: 'Dosyadan podcast takip et',
      importNote: 'Başka bir podcast uygulamasından bir OPML dosyası. Programlar takip edilir ama kendiliğinden bir şey indirilmez; bunu her birinin kendi ekranında açabilirsin.',
      importing: (done, total) => `${format.number(total)} programdan ${format.number(done)} okundu…`,
      imported: (followed, already, failed) => [`${format.number(followed)} podcast takip edildi.`, already > 0 ? `${format.number(already)} tanesi zaten takip ediliyordu.` : '', failed > 0 ? `${format.number(failed)} tanesi okunamadı.` : ''].filter(Boolean).join(' '),
      nothing: 'Bu dosyada hiç podcast yok.',
      failed: 'Dosya okunamadı ya da yazılamadı.',
      none: 'Henüz hiçbir podcast’i takip etmiyorsun.',
      saved: (count) => `${format.number(count)} podcast kaydedildi.`,
    },
  },
  jump: {
    title: 'Atlama süresi',
    note: 'Çal düğmesinin iki yanındaki düğmelerin parçada kaç saniye ileri ya da geri gittiği.',
  },
  crossfade: { note: 'Bir parçanın yerini sonrakine nasıl bıraktığı' },
  loudness: {
    title: 'Ses düzeyini dengele',
    note:
      'Kısık parçalar yükseltilir, yüksek olanlar kısılır. Sırayla çalınan bir albümde sessiz ve gürültülü bölümler olduğu gibi kalır.',
  },
  lyricsLanguage: {
    title: 'Şarkı sözü çeviri dili',
    note:
      'Şarkı sözleri telefonda çevrilir. İngilizce dışındaki diller için çeviri İngilizce üzerinden yapılır ve ilk seferde ikinci bir model indirilir.',
  },
};
