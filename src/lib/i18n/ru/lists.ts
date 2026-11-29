import { format } from './format.ts';
import { counted, plural } from './plural.ts';
import type { Strings } from '../en/index.ts';

const tracks = (count: number) => counted(count, 'трек', 'трека', 'треков');

export const lists: Strings['lists'] = {
  favorites: { name: "Избранное", kept: "Избранное нельзя удалить. Его можно переименовать, очистить или скрыть в Настройки → Списки." },
  naming: {
    heading: 'Название плейлиста',
    placeholder: 'Название',
    create: 'Создать',
  },

  screen: {
    newList: 'Новый плейлист',
    fromTag: 'Из тега',
    empty: 'Пока пусто. Плейлист — это порядок, который выбираешь ты, а как раз его теги и не умеют хранить.',
    followingTag: (count, tag) => `${tracks(count)} · по тегу «${tag}»`,
    fromListening: 'По твоим прослушиваниям',
    count: (count) => counted(count, 'список', 'списка', 'списков'),
    more: 'Ещё',
    files: 'Файлы плейлистов',
    yours: 'Твои списки',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'Закреплённые',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: 'Новый',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: 'Списки из прослушанного появятся по мере прослушивания.',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'Действия со списком',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'Искать списки',
    noMatch: 'Нет списка с таким названием',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'Очередь пуста',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: 'Новый список',
      list: { label: 'Пустой список', detail: 'Треки добавляются вручную' },
      smart: { label: 'Умный список', detail: 'Заполняется сам по правилам' },
      tag: { label: 'Из тега', detail: 'Всё с одним тегом' },
      queue: { label: 'Из очереди', detail: 'То, что играет сейчас, как список' },
      importFiles: { label: 'Импорт плейлистов…', detail: 'Из других плееров и сервисов' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `Выбрано: ${format.number(count)}`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: 'Недавние', name: 'А–Я', made: 'Новые', songs: 'Треки', length: 'Длина', manual: 'Своё' },
      spoken: { played: 'По последнему прослушиванию', name: 'По названию', made: 'По дате создания', songs: 'По числу треков', length: 'По длительности', manual: 'В своём порядке' },
      hint: 'Меняет порядок твоих списков',
    },
    showAll: (count) => `Показать все (${format.number(count)})`,
    showFewer: 'Свернуть',
    shuffleList: (list) => `Перемешать «${list}»`,
    holdToShuffle: 'Удерживай, чтобы перемешать и включить',

    tagSheet: {
      heading: 'Плейлист из тега',
      follows: 'Следит за тегом',
      copy: 'Копия',
      followsHint:
        'Всегда содержит всё, у чего есть этот тег. Отметишь что-то тегом позже — оно появится здесь; порядок менять и убирать треки нельзя.',
      copyHint:
        'Берёт всё, у чего есть этот тег сейчас. Дальше плейлист и тег живут каждый своей жизнью, и порядок в плейлисте — твой.',
      noTags: 'Тегов пока нет. Сначала найди сведения о нескольких треках.',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: 'Выбрать', hint: 'Затем отметить другие, чтобы объединить, экспортировать или удалить' },
    copy: { label: 'Сделать копию', hint: 'Новый список с теми же треками или теми же правилами' },
    copyName: (name: string) => `${name} (копия)`,
    merge: 'Объединить',
    mergeHeading: 'Название объединённого списка',
    merged: (count: number, name: string) => `Объединено в «${name}»: ${format.number(count)}`,
    deleteMany: (count: number) => `Удалить списки (${format.number(count)})?`,
    deleted: (count: number) => `Удалено списков: ${format.number(count)}`,
  },

  auto: {
    mostPlayed: { name: 'Чаще всего', hint: 'То, к чему ты возвращаешься снова и снова' },
    recentlyPlayed: { name: 'Недавно слушали', hint: 'То, что звучало последним' },
    recentlyFound: { name: 'Новое в этом месяце', hint: 'Впервые прозвучало с начала месяца' },
    neverPlayed: { name: 'Ни разу не слушали', hint: 'В твоей медиатеке, но ещё не звучали' },
    forgotten: { name: 'Забытое', hint: 'Когда-то звучало часто, а последние полгода — нет' },
    skipped: { name: 'Чаще пропускаешь', hint: 'То, что ты раз за разом переключаешь' },
    thisHour: { name: 'В это время', hint: 'Что звучит в это время дня' },
    morning: { name: 'Утро', hint: 'Что звучит по утрам' },
    evening: { name: 'Вечер', hint: 'Что звучит по вечерам' },
    night: { name: 'Ночь', hint: 'Что звучит поздней ночью' },
    weekend: { name: 'Выходные', hint: 'Что звучит по субботам и воскресеньям' },
    recentlyAdded: { name: 'Недавно добавленные', hint: 'Самое новое в медиатеке' },
    downloaded: { name: 'Скачанное', hint: 'Пришедшее с YouTube и из «Открытий»' },
    lastYearThisMonth: { name: 'Год назад', hint: 'Что звучало в этом месяце год назад' },
    thisYear: { name: 'Этот год', hint: 'Самое слушаемое с января' },
    notLately: { name: 'Давно не звучало', hint: 'Часто звучало до прошлого месяца' },
    neverSkipped: { name: 'Без пропусков', hint: 'Каждый раз дослушано до конца' },
    heardOnce: { name: 'Один раз', hint: 'Прозвучало один раз и больше нет' },
    lovedRarely: { name: 'Любимое, но редкое', hint: 'В избранном, но почти не звучит' },
  },

  picker: {
    /* Over the lists, which finish the sentence in the accusative: «Добавить 2 трека в» + a list. */
    heading: (count) => `Добавить ${format.number(count)} ${plural(count, 'трек', 'трека', 'треков')} в`,
    noLists: 'Плейлистов пока нет.',
    newList: 'Новый плейлист…',
    inIt: (count: number) => (count === 1 ? 'Уже в списке' : 'Все уже в списке'),
    someInIt: (count: number, of: number) => `${format.number(count)} из ${format.number(of)} уже в списке`,
    removed: (count, list) => `Убрано из «${list}»: ${tracks(count)}`,
    already: (list) => `Уже в плейлисте «${list}»`,
    added: (count, list) => `Добавлено в «${list}»: ${tracks(count)}`,
  },

  trackPicker: {
    heading: 'Добавить треки',
    search: 'Поиск в медиатеке',
    alreadyHere: 'Уже в этом плейлисте',
    add: (count) => `Добавить ${tracks(count)}`,
  },

  list: {
    album: 'Альбом',
    artist: 'Исполнитель',
    folder: 'Папка',
    list: 'Плейлист',

    everythingTagged: (tag) => `Всё с тегом «${tag}» на данный момент`,
    /* With «нет» the count would have to go into the genitive; a label keeps it nominative. */
    away: (count) => `Сейчас вне медиатеки: ещё ${tracks(count)}`,

    addTracks: 'Добавить треки',
    cover: 'Обложка',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'Закрепить',
    unpin: 'Открепить',
    deleteList: 'Удалить плейлист',

    albums: 'Альбомы',
    tracks: 'Треки',
    opensAlbum: 'Открывает альбом',

    empty: {
      editable: 'Здесь пока пусто. Добавь треки кнопкой выше или отправь их сюда из медиатеки.',
      tag: 'Пока ни у чего нет этого тега. Добавь его к нескольким трекам, и они появятся здесь.',
      album: 'Этого альбома больше нет в медиатеке.',
      artist: 'В медиатеке больше нет ничего этого исполнителя.',
      folder: 'В этой папке больше ничего нет.',
      auto: 'Сюда пока ничего не подходит. Сначала послушай что-нибудь.',
    },

    mightBelong: 'Может подойти',
    mightBelongHint:
      'Подобрано по тегам, на которых держится плейлист; редкий тег весит больше, чем тег, который есть у половины медиатеки.',

    choosePicture: 'Выбрать изображение…',
    firstFour: 'Первые четыре обложки',

    renameHeading: 'Переименовать плейлист',
    deleteQuestion: (name) => `Удалить плейлист «${name}»?`,
    deleteHint: 'Удалится только плейлист. Треки останутся на телефоне.',
  },

  files: {
    importFiles: 'Импортировать плейлисты M3U…',
    exportAll: 'Экспортировать все плейлисты…',
    export: 'Экспорт…',
    untitled: 'Импортированный плейлист',
    liked: 'Любимые треки',
    reading: 'Чтение плейлистов…',

    choose: {
      heading: 'Какие плейлисты?',
      hint: 'Отмеченные станут плейлистами. Те, в которых нет ни одной песни из медиатеки, не отмечены.',
      found: (found, total) => `${format.number(found)} из ${format.number(total)} в медиатеке`,
      all: 'Все',
      none: 'Ни одного',
      bring: (count) => `Импортировать: ${counted(count, 'плейлист', 'плейлиста', 'плейлистов')}`,
    },
    conflict: {
      heading: (name) => `Плейлист «${name}» уже есть`,
      hint: 'Файл может занять его место, сохранив обложку, или добавиться отдельным плейлистом.',
      replace: 'Заменить',
      keepBoth: (name) => `Добавить как «${name}»`,
      skip: 'Пропустить этот файл',
    },

    result: {
      heading: 'Импортировано',
      imported: (name, found, total) =>
        `Плейлист «${name}» импортирован: найдено ${format.number(found)} из ${format.number(total)}`,
      repeated: (count) =>
        count === 1
          ? 'Один трек был в файле дважды; в плейлисте он будет один раз.'
          : `Повторы в файле: ${tracks(count)}; в плейлисте каждый будет один раз.`,
      showMissing: (count) => `Показать ненайденные (${format.number(count)})`,
      hideMissing: 'Скрыть',
      reasons: {
        notFound: 'В медиатеке ничего не подходит',
        ambiguous: 'Подходит больше одного трека',
        web: 'Веб-адрес, а не файл',
      },
      tooBig: (file) => `Файл ${file} слишком большой для плейлиста.`,
      unreadable: (file) => `Не удалось прочитать файл ${file} как плейлист.`,
      empty: (file) => `В файле ${file} ничего нет.`,
      skipped: (file) => `Файл ${file} пропущен.`,
      encoding: (encoding) => `Прочитан в кодировке ${encoding}`,
      open: 'Открыть',
    },

    exportSheet: {
      heading: 'Экспорт в файл M3U',
      headingAll: 'Экспортировать все плейлисты',
      phone: 'Пути на телефоне',
      phoneHint:
        'Полные пути вида /storage/emulated/0/Music/…, которые понимают другие плееры на этом телефоне, куда бы ни положить файл.',
      library: 'От папки медиатеки',
      libraryHint:
        'Пути, начинающиеся внутри папки медиатеки, — для компьютера с той же музыкой. Положи файл в самый верх этой папки.',
      save: 'Сохранить…',
      chooseFolder: 'Выбрать папку…',
      allHint:
        'По файлу .m3u8 на каждый твой плейлист в выбранной папке. Файл с тем же именем, если он там уже есть, будет заменён.',
    },

    saved: (name) => `Плейлист «${name}» сохранён как файл M3U`,
    savedAll: (count, folder) => `Сохранено в папку ${folder}: ${counted(count, 'плейлист', 'плейлиста', 'плейлистов')}`,
    notSaved: (names) => `Не сохранено: ${names}`,
    leftOut: (count) =>
      `Не вошло: ${tracks(count)} — сейчас ${count === 1 ? 'его нет' : 'их нет'} в папке медиатеки.`,
    failed: (reason) => `Не получилось: ${reason}`,
  },
};
