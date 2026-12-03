import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period is said two ways in the recap's lines: as a time word that stands
  before a verb (今週よく聴いた曲, 過去7日間でよく聴いた曲, これまでによく聴いた曲)
  and as a noun before の (今週の傾向). Words like 今日 and 先週 take no particle
  before a verb, a span such as 過去7日間 takes で, and これまで takes に, so
  each form is written out rather than made from one word.
*/
type Said = Record<Exclude<PeriodId, 'all'>, string>;

const by = (period: PeriodId, which: Which, said: Record<Which, Said> & { all: string }) =>
  period === 'all' ? said.all : said[which][period];

/** Before a verb. */
const when = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: '今日', week: '今週', month: '今月', year: '今年' },
    last: { day: '昨日', week: '先週', month: '先月', year: '昨年' },
    rolling: { day: '過去24時間で', week: '過去7日間で', month: '過去30日間で', year: '過去12か月間で' },
    all: 'これまでに',
  });

/** Before の. */
const named = (period: PeriodId, which: Which) =>
  by(period, which, {
    this: { day: '今日', week: '今週', month: '今月', year: '今年' },
    last: { day: '昨日', week: '先週', month: '先月', year: '昨年' },
    rolling: { day: '過去24時間', week: '過去7日間', month: '過去30日間', year: '過去12か月間' },
    all: 'これまで',
  });

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/** Monday first. */
const weekdays = ['月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日', '日曜日'];

export const stats: Strings['stats'] = {

  period: {
    labels: { day: '日', week: '週', month: '月', year: '年', all: 'すべて' },
    which: {
      day: { last: '昨日', this: '今日', rolling: '過去24時間' },
      week: { last: '先週', this: '今週', rolling: '過去7日間' },
      month: { last: '先月', this: '今月', rolling: '過去30日間' },
      year: { last: '昨年', this: '今年', rolling: '過去12か月' },
    },
    allTime: 'すべての期間',
    monthOf: (date) => `${date.getFullYear()}年${format.monthsShort[date.getMonth()]}`,
    /*
      Japanese says a comparison with a period as one word ending in 比:
      前日比 is "against the day before", whichever day that is.
    */
    versus: (period, which) =>
      by(period, which, {
        this: { day: '前日比', week: '前週比', month: '前月比', year: '前年比' },
        last: { day: '前日比', week: '前週比', month: '前月比', year: '前年比' },
        rolling: {
          day: '直前24時間比',
          week: '直前7日間比',
          month: '直前30日間比',
          year: '直前12か月比',
        },
        all: '',
      }),
  },

  duration: {
    seconds: (seconds) => `${seconds}秒`,
    minutes: (minutes) => `${minutes}分`,
    hours: (hours) => `${hours}時間`,
    hoursMinutes: (hours, minutes) => `${hours}時間${minutes}分`,
  },

  figures: {
    plays: '再生回数',
    minutes: '分',
    listened: '再生時間',
    tracks: '曲数',
    artists: 'アーティスト数',
    finished: '完走率',
    aDay: '1日平均',
    peakHour: 'ピーク時間帯',
    streak: '連続記録',
    days: (count) => `${count}日`,
  },

  chart: {
    day: (date) =>
      `${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[(date.getDay() + 6) % 7]}`,
    month: (date) => `${date.getFullYear()}年${date.getMonth() + 1}月`,
    /** `3月14日`. */
    date: (date) => `${date.getMonth() + 1}月${date.getDate()}日`,
    monthName: (date) => `${date.getMonth() + 1}月`,
  },

  screen: {
    emptyTitle: 'まだ何も再生していません。',
    emptyBody:
      '曲は30秒聴くと再生としてカウントされます。1分未満の曲は半分聴くとカウントされます。',
    recap: 'まとめ',
    openRecap: 'まとめを開く',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: 'この期間はまだ何もありません',
    time: '再生時間',
    plays: '再生回数',
    playsCount: (count) => `${count}回再生`,
    was: (before) => `前回：${before}`,
    lists: { tracks: '曲', artists: 'アーティスト', genres: 'ジャンル' },
    lookUpForGenres: 'ジャンルを集めるには、曲の情報を自動取得してください。',
    nothingInPeriod: 'この期間には何もありません。',
  },

  report: {
    tracksHeading: 'トップ曲',
    tracksLead: (period, which) => `${when(period, which)}よく聴いた曲`,
    artistsHeading: 'トップアーティスト',
    artistsLead: (period, which) => `${when(period, which)}一緒に過ごしたアーティスト`,
    genresHeading: 'あなたのサウンド',
    genresLead: (period, which) => `${named(period, which)}の音楽の傾向`,
    clockHeading: 'リスニングの時間帯',
    clockLead: (hour) => `${hour}ごろに最もよく聴いていました`,
    numbersHeading: '数字で振り返る',
    tapesHeading: 'あなたのテープ',
    tapesLead: '音楽以外に聴いたもの',
    tapeLead: '音楽以外でいちばん聴いたもの',
    streakDays: (count) => `${count}日`,
    firstHeading: {
      day: 'この日の始まりはこの曲',
      week: 'この週の始まりはこの曲',
      month: 'この月の始まりはこの曲',
      year: 'この1年の始まりはこの曲',
      all: 'すべての始まりはこの曲',
    },
    obsessionHeading: '夢中になった1曲',
    newFacesHeading: '新しい出会い',
    albumHeading: {
      day: 'この日のアルバム',
      week: 'この週のアルバム',
      month: 'この月のアルバム',
      year: 'この1年のアルバム',
      all: 'これまでのアルバム',
    },
    monthsHeading: '月ごとの記録',
    listenerHeading: 'あなたのリスナータイプ',
  },

  cards: {
    listenedFor: '合計再生時間',
    /* 前日比 ↑ 12%: Japanese puts the comparison first. */
    change: (change, comparison) =>
      `${comparison ? `${comparison} ` : ''}${arrow(change)} ${Math.abs(change)}%`,
    numberOne: '第1位',
    plays: (count) => `${count}回再生`,
    minutesWord: (count) => '分',
    minutesShort: (count) => `${count}分`,
    minutes: (count) => `${count}分`,
    perDay: (amount) => `1日平均 ${amount}`,
    total: (amount) => `合計 ${amount}`,
    mostPlayed: '最も再生した曲',
    mostPlayedArtist: '最も再生したアーティスト',
    tapesCount: (heard, finished) => `${heard}本のテープ${finished > 0 ? ` · ${finished}本聴き終えた` : ''}`,
    tapeFinished: '聴き終えた',
    episodes: (count) => `${count}エピソード`,
    progressIn: (share) => `${share}まで`,
    andMore: (names) => `ほかに ${names}`,
    photos: (count, names, licences) => `写真：${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `…そして締めくくりは${title}（${date}）`,
    obsessionLine: (date, count) => `${date}、この曲を${count}回再生しました。`,
    obsessionOneDay: 'たった1日で。',
    newFacesWord: () => '初めて聴いたアーティスト',
    stuck: 'いちばんハマった新顔',
    biggestMonth: (month, amount) => `いちばん聴いた月：${month}、${amount}`,
    mostIn: (month) => `${month}にいちばん聴いた曲`,
    listeners: {
      night: { name: '夜型リスナー', line: '日が暮れてから音楽が始まる。' },
      early: { name: '朝型リスナー', line: '1日は1曲から始まる。' },
      devoted: { name: '一途なファン', line: 'ひとりのアーティストに夢中。' },
      repeat: { name: 'リピート派', line: '気に入った曲は何度でも。' },
      explorer: { name: '探検家', line: 'いつも新しい誰かを探している。' },
      restless: { name: '次々派', line: '次、次、次。欲しいものはわかっている。' },
      whole: { name: '最後まで派', line: 'どの曲も最後まで聴く。' },
      allRounder: { name: 'ミックステープ', line: '決まった癖はなし。なんでも少しずつ。' },
    },
    listenerChips: {
      night: (share) => `夜 ${share}`,
      morning: (share) => `朝 ${share}`,
      top: (share) => `1アーティスト ${share}`,
      replay: (share) => `リピート ${share}`,
      fresh: (share) => `新しいアーティスト ${share}`,
      finished: (share) => `最後まで ${share}`,
    },
  },

  customize: {
    title: 'まとめを編集',
    content: '内容',
    rank: '並び順',
    rankTime: '時間',
    rankPlays: '再生回数',
    rows: 'リストの件数',
    five: 'トップ5',
    ten: 'トップ10',
    time: '時間の表示',
    minutes: '分',
    hours: '時間',
    plays: '行に再生回数',
    playsNote: '何回再生したか、時間の下に。',
    totals: 'リストの下に合計',
    totalsNote: '合計の再生時間をリストと時間帯の下に表示します。',
    compare: '前の期間と比べる',
    compareNote: '最初のカードに、前の期間と比べた再生時間の変化を表示します。',
    daily: '1日平均',
    dailyNote: '時間帯の下に、1日あたりの平均を表示します。',
    minutesOnRows: '行に再生時間',
    minutesNote: 'それぞれ聴いた時間。',
    look: '見た目',
    wall: 'ジャケットの壁',
    wallOff: 'オフ',
    wallFaint: '薄く',
    wallNormal: '普通',
    wallStrong: '濃く',
    colours: '色',
    coloursCover: 'ジャケット',
    coloursPalette: 'パレット',
    coloursTheme: 'テーマ',
    backdrop: '背景',
    backdropGradient: 'グラデーション',
    backdropBlurred: 'ぼかしたジャケット',
    backdropStripes: 'ストライプ',
    backdropGrooves: 'レコードの溝',
    backdropWave: '音の波',
    backdropShapes: '図形',
    backdropDots: '網点',
    backdropNote: '最初のカード、曲、数字、最後のカードはそれぞれ独自の背景のままです。',
    size: 'サイズ',
    sizeStory: 'ストーリー 9:16',
    sizePost: '投稿 4:5',
    sizeSquare: '正方形',
    tapes: 'テープとポッドキャスト',
    tapesCards: '最後に専用のカード',
    tapesNote: 'この設定にかかわらず音楽と一緒には数えません。長い本が曲より上に来てしまうため。',
    reset: '初期設定に戻す',
    resetAsk: 'まとめを初期設定に戻しますか？',
    resetNote: 'すべての選択が初期状態に、見出しは元の見出しに戻ります。非表示にしたものはそのままです。',
    resetYes: '戻す',
    photos: 'アーティスト写真',
    photosNote: '写真はライセンスにより、カードの下にクレジットを表示します。オフにすると、最もよく聴いた曲のジャケットで表示します。',
    words: '文字',
    headings: '見出し',
    headingHint: '空欄ならカード本来の見出しを使います。',
    name: 'JUKEBOX とロゴ',
    date: '期間',
    home: 'ウェブアドレス',
    hidden: '非表示',
    hiddenNote: 'ランキングと最後のカードに出しません。合計には含まれます（聴いたので）。',
    findToHide: '隠す曲やアーティストを検索',
    anArtist: 'アーティスト',
    hide: '隠す',
    show: '表示',
    nothingHidden: '非表示のものはありません。',
    cards: 'カード',
    cardsNote: '伝えることが十分にあるときだけ表示されます。月ごとの記録は1年かすべての期間、新しい出会いはそれ以前の再生があるとき。',
    cardFirst: '最初の1曲',
    cardObsession: '夢中になった1曲',
    cardNewFaces: '新しい出会い',
    cardAlbum: 'この期間のアルバム',
    cardMonths: '月ごとの記録',
    cardListener: 'リスナータイプ',
  },

  yearRecap: {
    ready: (year) => `${year}年のまとめができました`,
    see: '見る',
  },
  viewer: {
    share: '共有',
    saved: 'ギャラリーに保存しました。',
    cannotSave: '画像を保存するには、更新版のAndroidアプリをインストールしてください。',
    cannotShare: '画像を共有するには、更新版のAndroidアプリをインストールしてください。',
    whole: '全画面で表示',
    customize: 'カスタマイズ',
    which: (at, of) => `カード ${at} / ${of}`,
    failed: 'うまくいきませんでした。もう一度お試しください。',
  },
};
