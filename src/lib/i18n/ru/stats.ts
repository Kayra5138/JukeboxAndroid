import { format } from './format.ts';
import { plural } from './plural.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period is said differently in each place it goes: «на этой неделе» at the
  end of a sentence, «к прошлой неделе» beside a percentage, «Эта неделя» as a
  title. Each sentence is written out for every period.

  The cards speak to the listener as «ты» but never in the past tense with
  «ты» as the subject, which in Russian would have to say whether the listener
  is a man or a woman («ты слушал» / «ты слушала»). The music is the subject
  instead: «что звучало», «кто звучал».
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

/** When, as the end of a sentence: «…сегодня», «…на прошлой неделе», «…за последние 7 дней». */
const when = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: 'сегодня', week: 'на этой неделе', month: 'в этом месяце', year: 'в этом году' },
    last: { day: 'вчера', week: 'на прошлой неделе', month: 'в прошлом месяце', year: 'в прошлом году' },
    rolling: {
      day: 'за последние 24 часа',
      week: 'за последние 7 дней',
      month: 'за последние 30 дней',
      year: 'за последние 12 месяцев',
    },
    all: 'за всё время',
  });

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/** Monday first. In the nominative, as the start of a date. */
const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
/** In the genitive, after the day of the month: «24 сентября». */
const monthsOf = [
  'января', 'февраля', 'марта', 'апреля', 'мая', 'июня',
  'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря',
];
/** In the nominative, standing alone before a year: «Сентябрь 2026». */
const months = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];

/** A no-break space between a figure and its unit, so that «4 ч» is never split. */
const NB = ' ';

export const stats: Strings['stats'] = {

  period: {
    labels: { day: 'День', week: 'Неделя', month: 'Месяц', year: 'Год', all: 'Всё' },
    which: {
      day: { last: 'Вчера', this: 'Сегодня', rolling: 'Последние 24 часа' },
      week: { last: 'Прошлая неделя', this: 'Эта неделя', rolling: 'Последние 7 дней' },
      month: { last: 'Прошлый месяц', this: 'Этот месяц', rolling: 'Последние 30 дней' },
      year: { last: 'Прошлый год', this: 'Этот год', rolling: 'Последние 12 месяцев' },
    },
    allTime: 'За всё время',
    monthOf: (date) => `${format.monthsShort[date.getMonth()]} ${date.getFullYear()}`,
    /* «+12% к прошлой неделе», the way Russian sets one figure against another. */
    versus: (period, which) =>
      period === 'all'
        ? ''
        : by(period, which, {
            this: {
              day: 'к вчерашнему дню',
              week: 'к прошлой неделе',
              month: 'к прошлому месяцу',
              year: 'к прошлому году',
            },
            last: {
              day: 'к предыдущему дню',
              week: 'к предыдущей неделе',
              month: 'к предыдущему месяцу',
              year: 'к предыдущему году',
            },
            rolling: {
              day: 'к предыдущим 24 часам',
              week: 'к предыдущим 7 дням',
              month: 'к предыдущим 30 дням',
              year: 'к предыдущим 12 месяцам',
            },
            all: '',
          }),
  },

  duration: {
    seconds: (seconds) => `${seconds}${NB}с`,
    minutes: (minutes) => `${minutes}${NB}мин`,
    hours: (hours) => `${hours}${NB}ч`,
    hoursMinutes: (hours, minutes) => `${hours}${NB}ч ${minutes}${NB}мин`,
  },

  figures: {
    plays: 'Прослушивания',
    minutes: 'Минуты',
    listened: 'Прослушано',
    tracks: 'Треки',
    artists: 'Исполнители',
    finished: 'Дослушано',
    aDay: 'В день',
    peakHour: 'Пиковый час',
    streak: 'Серия',
    days: (count) => `${count} ${plural(count, 'день', 'дня', 'дней')}`,
  },

  chart: {
    day: (date) =>
      `${weekdays[(date.getDay() + 6) % 7]}, ${date.getDate()} ${monthsOf[date.getMonth()]}`,
    month: (date) => `${months[date.getMonth()]} ${date.getFullYear()}`,
    /** «14 марта». */
    date: (date) => `${date.getDate()} ${monthsOf[date.getMonth()]}`,
    /** In running text, so in lower case: «июль». */
    monthName: (date) => months[date.getMonth()]!.toLowerCase(),
  },

  screen: {
    emptyTitle: 'Прослушиваний пока нет.',
    emptyBody:
      'Трек засчитывается, когда прозвучало 30 секунд, а если он короче минуты — половина.',
    recap: 'Итоги',
    openRecap: 'Открыть итоги',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'За этот период пока ничего',
    time: 'Время',
    plays: 'Прослушивания',
    playsCount: (count) =>
      `${count} ${plural(count, 'прослушивание', 'прослушивания', 'прослушиваний')}`,
    was: (before) => `было ${before}`,
    lists: { tracks: 'Треки', artists: 'Исполнители', genres: 'Жанры' },
    lookUpForGenres: 'Найди сведения о треках, чтобы собрать жанры.',
    nothingInPeriod: 'За этот период ничего нет.',
  },

  report: {
    tracksHeading: 'Твои главные треки',
    tracksLead: (period, which) => `Что звучало чаще всего ${when(period, which)}`,
    artistsHeading: 'Твои главные исполнители',
    artistsLead: (period, which) => `Кто звучал чаще всего ${when(period, which)}`,
    genresHeading: 'Твой звук',
    genresLead: (period, which) => `Твоя музыка ${when(period, which)}`,
    clockHeading: 'Твои часы',
    clockLead: (hour) => `Чаще всего музыка звучала около ${hour}`,
    numbersHeading: 'В цифрах',
    tapesHeading: 'Твои кассеты',
    tapesLead: 'Всё, что звучало, кроме музыки',
    tapeLead: 'Больше всего, кроме музыки',
    streakDays: (count) => `${count} ${plural(count, 'день', 'дня', 'дней')}`,
    firstHeading: {
      day: 'Твой день начался с этой песни',
      week: 'Твоя неделя началась с этой песни',
      month: 'Твой месяц начался с этой песни',
      year: 'Твой год начался с этой песни',
      all: 'Всё началось с этой песни',
    },
    obsessionHeading: 'Твоя одержимость',
    newFacesHeading: 'Новые лица',
    albumHeading: {
      day: 'Твой альбом дня',
      week: 'Твой альбом недели',
      month: 'Твой альбом месяца',
      year: 'Твой альбом года',
      all: 'Твой альбом всех времён',
    },
    monthsHeading: 'Месяц за месяцем',
    listenerHeading: 'Какой ты слушатель',
  },

  cards: {
    listenedFor: 'Время с музыкой',
    change: (change, comparison) => `${arrow(change)} ${Math.abs(change)}% ${comparison}`,
    numberOne: 'НОМЕР ОДИН',
    plays: (count) => `${count} ${plural(count, 'прослушивание', 'прослушивания', 'прослушиваний')}`,
    minutesWord: (count) => plural(count, 'минута', 'минуты', 'минут'),
    minutesShort: (count) => `${count} мин`,
    minutes: (count) => `${count} ${plural(count, 'минута', 'минуты', 'минут')}`,
    perDay: (amount) => `В среднем ${amount} в день`,
    total: (amount) => `Всего ${amount}`,
    mostPlayed: 'Главный трек',
    mostPlayedArtist: 'Главный исполнитель',
    tapesCount: (heard, finished) => `${heard} ${plural(heard, 'кассета', 'кассеты', 'кассет')}${finished > 0 ? ` · ${finished} дослушано` : ''}`,
    tapeFinished: 'дослушано',
    episodes: (count) => `${count} ${plural(count, 'выпуск', 'выпуска', 'выпусков')}`,
    progressIn: (share) => `${share} прослушано`,
    andMore: (names) => `и ${names}`,
    photos: (count, names, licences) => `Фото: ${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…а последней была ${title}, ${date}`,
    obsessionLine: (date, count) => `${date} она играла у тебя ${count} ${plural(count, 'раз', 'раза', 'раз')}.`,
    obsessionOneDay: 'За один день.',
    newFacesWord: (count) => plural(count, 'исполнитель, услышанный впервые', 'исполнителя, услышанных впервые', 'исполнителей, услышанных впервые'),
    stuck: 'Главное открытие',
    biggestMonth: (month, amount) => `Самый насыщенный месяц: ${month}, ${amount}`,
    mostIn: (month) => `Песня месяца: ${month}`,
    listeners: {
      night: { name: 'Сова', line: 'Твоя музыка звучит после заката.' },
      early: { name: 'Жаворонок', line: 'Твой день начинается с песни.' },
      devoted: { name: 'Верный фанат', line: 'Один исполнитель покорил твоё сердце.' },
      repeat: { name: 'На повторе', line: 'Если песня зацепила, ты ставишь её снова.' },
      explorer: { name: 'Исследователь', line: 'Всегда в поиске новых имён.' },
      restless: { name: 'Непоседа', line: 'Дальше, дальше, дальше: ты знаешь, чего хочешь.' },
      whole: { name: 'До конца', line: 'Ты дослушиваешь каждую песню.' },
      allRounder: { name: 'Микстейп', line: 'Никаких привычек: всего понемногу.' },
    },
    listenerChips: {
      night: (share) => `${share} ночью`,
      morning: (share) => `${share} утром`,
      top: (share) => `${share} один исполнитель`,
      replay: (share) => `${share} повторов`,
      fresh: (share) => `${share} новые имена`,
      finished: (share) => `${share} дослушано`,
    },
  },

  customize: {
    title: 'Изменить итоги',
    content: 'Содержание',
    rank: 'Порядок',
    rankTime: 'Время',
    rankPlays: 'Прослушивания',
    rows: 'В списках',
    five: 'Топ-5',
    ten: 'Топ-10',
    time: 'Время в',
    minutes: 'Минутах',
    hours: 'Часах',
    plays: 'Прослушивания в строках',
    playsNote: 'Сколько раз, под временем.',
    totals: 'Итог под списками',
    totalsNote: 'Общее время прослушивания под списками и часами.',
    compare: 'Сравнить с прошлым',
    compareNote: 'Первая карточка показывает, как изменилось время прослушивания по сравнению с прошлым периодом.',
    daily: 'В среднем за день',
    dailyNote: 'Под часами: сколько в среднем приходилось на день.',
    minutesOnRows: 'Время в строках',
    minutesNote: 'Сколько слушали каждое.',
    look: 'Вид',
    wall: 'Стена обложек',
    wallOff: 'Нет',
    wallFaint: 'Слабо',
    wallNormal: 'Средне',
    wallStrong: 'Ярко',
    colours: 'Цвета',
    coloursCover: 'Обложки',
    coloursPalette: 'Палитра',
    coloursTheme: 'Тема',
    backdrop: 'Фон',
    backdropGradient: 'Градиент',
    backdropBlurred: 'Размытая обложка',
    backdropStripes: 'Полосы',
    backdropGrooves: 'Бороздки',
    backdropWave: 'Звуковая волна',
    backdropShapes: 'Фигуры',
    backdropDots: 'Растр',
    backdropNote: 'Первая карточка, песни, цифры и последняя карточка сохраняют свой фон.',
    size: 'Размер',
    sizeStory: 'История 9:16',
    sizePost: 'Пост 4:5',
    sizeSquare: 'Квадрат',
    tapes: 'Кассеты и подкасты',
    tapesCards: 'Свои карточки в конце',
    tapesNote: 'Никогда не считаются вместе с музыкой: длинная книга оказалась бы выше песен.',
    reset: 'Сбросить настройки',
    resetAsk: 'Вернуть итоги к исходному виду?',
    resetNote: 'Каждая настройка вернётся к исходной, каждый заголовок — к своему. Скрытое останется скрытым.',
    resetYes: 'Сбросить',
    photos: 'Фото исполнителей',
    photosNote: 'У фото внизу карточки указан автор, как требуют их лицензии. Если выключено, исполнителя показывает обложка его самой слушаемой песни.',
    words: 'Тексты',
    headings: 'Заголовки',
    headingHint: 'Если пусто, у карточки остаётся свой.',
    name: 'JUKEBOX и значок',
    date: 'Период',
    home: 'Веб-адрес',
    hidden: 'Скрытые',
    hiddenNote: 'Не попадают в списки и на последнюю карточку. В итогах всё равно учитываются: их слушали.',
    findToHide: 'Найти песню или исполнителя, чтобы скрыть',
    anArtist: 'Исполнитель',
    hide: 'Скрыть',
    show: 'Показать',
    nothingHidden: 'Ничего не скрыто.',
    cards: 'Карточки',
    cardsNote: 'Каждая показывается, только когда есть что сказать: месяц за месяцем — для года или всего времени, новые лица — если есть прослушивания раньше.',
    cardFirst: 'Первая песня',
    cardObsession: 'Твоя одержимость',
    cardNewFaces: 'Новые лица',
    cardAlbum: 'Альбом периода',
    cardMonths: 'Месяц за месяцем',
    cardListener: 'Какой ты слушатель',
  },

  yearRecap: {
    ready: (year) => `Твои итоги ${year} готовы`,
    see: 'Смотреть',
  },
  viewer: {
    share: 'Поделиться',
    saved: 'Сохранено в галерею.',
    cannotSave: 'Чтобы сохранять изображения, установи обновлённую сборку для Android.',
    cannotShare: 'Чтобы делиться изображениями, установи обновлённую сборку для Android.',
    whole: 'Показать на весь экран',
    customize: 'Настроить',
    which: (at, of) => `Карточка ${at} из ${of}`,
    failed: 'Не получилось. Попробуй ещё раз.',
  },
};
