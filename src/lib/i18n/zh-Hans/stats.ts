import { format } from './format.ts';
import type { Strings } from '../en/index.ts';
import type { PeriodId, Which } from '../../stats/period.ts';

/*
  A period goes at the front of a Chinese sentence, as its time: 本周你最常听的歌,
  "what you listened to most this week". The same words serve every card.
*/
function saidAs(period: PeriodId, which: Which): string {
  if (period === 'all') return '迄今为止';
  if (which === 'last') return { day: '昨天', week: '上周', month: '上个月', year: '去年' }[period];
  if (which === 'rolling') {
    return { day: '过去 24 小时', week: '过去 7 天', month: '过去 30 天', year: '过去 12 个月' }[period];
  }
  return { day: '今天', week: '本周', month: '本月', year: '今年' }[period];
}

const arrow = (change: number) => (change >= 0 ? '↑' : '↓');

/** Monday first. */
const weekdays = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日'];

export const stats: Strings['stats'] = {

  period: {
    labels: { day: '日', week: '周', month: '月', year: '年', all: '全部' },
    which: {
      day: { last: '昨天', this: '今天', rolling: '过去 24 小时' },
      week: { last: '上周', this: '本周', rolling: '过去 7 天' },
      month: { last: '上个月', this: '本月', rolling: '过去 30 天' },
      year: { last: '去年', this: '今年', rolling: '过去 12 个月' },
    },
    allTime: '全部时间',
    /** `2026年9月`: dates are written without spaces between their parts. */
    monthOf: (date) => `${date.getFullYear()}年${date.getMonth() + 1}月`,
    versus: (period, which) => {
      if (period === 'all') return '';
      if (which === 'last') {
        return { day: '较前一天', week: '较前一周', month: '较前一个月', year: '较前一年' }[period];
      }
      if (which === 'rolling') {
        return {
          day: '较之前 24 小时',
          week: '较之前 7 天',
          month: '较之前 30 天',
          year: '较之前 12 个月',
        }[period];
      }
      return { day: '较昨天', week: '较上周', month: '较上个月', year: '较去年' }[period];
    },
  },

  /*
    Written close, `4小时12分`, as a duration is in a figure: the cards it goes
    on hold about four characters at 17 points, and `4 小时 12 分钟` would be
    cut off where English's `4h 12m` fits.
  */
  duration: {
    seconds: (seconds) => `${seconds}秒`,
    minutes: (minutes) => `${minutes}分钟`,
    hours: (hours) => `${hours}小时`,
    hoursMinutes: (hours, minutes) => `${hours}小时${minutes}分`,
  },

  figures: {
    plays: '播放次数',
    minutes: '分钟',
    listened: '收听时长',
    tracks: '歌曲',
    artists: '艺人',
    finished: '完整播放',
    aDay: '日均',
    peakHour: '高峰时段',
    streak: '连续收听',
    days: (count) => `${count} 天`,
  },

  chart: {
    /** `9月24日 星期四`. */
    day: (date) => `${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[(date.getDay() + 6) % 7]}`,
    /** `2026年9月`. */
    month: (date) => `${date.getFullYear()}年${date.getMonth() + 1}月`,
    /** `3月14日`. */
    date: (date) => `${date.getMonth() + 1}月${date.getDate()}日`,
    monthName: (date) => `${date.getMonth() + 1}月`,
  },

  screen: {
    emptyTitle: '还没有收听记录。',
    emptyBody: '一首歌听满 30 秒才会被计入；不到一分钟的歌，听满一半即可。',
    recap: '回顾',
    openRecap: '查看你的听歌回顾',
    changeFigure: (change) => `${arrow(change)} ${Math.abs(change)}%`,
    against: (comparison, before) => (before ? `${comparison} · ${before}` : comparison),
    nothingYet: '此时段还没有记录',
    time: '时长',
    plays: '次数',
    playsCount: (count) => `${count} 次`,
    was: (before) => `之前 ${before}`,
    lists: { tracks: '歌曲', artists: '艺人', genres: '流派' },
    lookUpForGenres: '在线查询歌曲信息后即可统计流派。',
    nothingInPeriod: '此时段没有记录。',
  },

  report: {
    tracksHeading: '你的热门歌曲',
    tracksLead: (period, which) => `${saidAs(period, which)}你最常听的歌`,
    artistsHeading: '你的热门艺人',
    artistsLead: (period, which) => `${saidAs(period, which)}陪伴你最多的艺人`,
    genresHeading: '你的音乐风格',
    genresLead: (period, which) => `${saidAs(period, which)}你的曲风构成`,
    clockHeading: '你的听歌时间',
    clockLead: (hour) => `你最常在 ${hour} 前后听歌`,
    numbersHeading: '数据一览',
    tapesHeading: '你的磁带',
    tapesLead: '音乐之外你听的',
    tapeLead: '音乐之外听得最多的',
    streakDays: (count) => `${count} 天`,
    firstHeading: {
      day: '这一天从这首歌开始',
      week: '这一周从这首歌开始',
      month: '这个月从这首歌开始',
      year: '这一年从这首歌开始',
      all: '一切从这首歌开始',
    },
    obsessionHeading: '让你着迷的歌',
    newFacesHeading: '新面孔',
    albumHeading: {
      day: '这一天的专辑',
      week: '这一周的专辑',
      month: '这个月的专辑',
      year: '这一年的专辑',
      all: '你一直以来的专辑',
    },
    monthsHeading: '逐月回顾',
    listenerHeading: '你的听歌类型',
  },

  cards: {
    listenedFor: '你一共听了',
    /** Chinese puts what is compared against first: `较昨天 ↑ 12%`. */
    change: (change, comparison) => `${comparison} ${arrow(change)} ${Math.abs(change)}%`,
    numberOne: '第一名',
    plays: (count) => `${count} 次播放`,
    minutesWord: (count) => '分钟',
    minutesShort: (count) => `${count} 分钟`,
    minutes: (count) => `${count} 分钟`,
    perDay: (amount) => `平均每天 ${amount}`,
    total: (amount) => `总计 ${amount}`,
    mostPlayed: '最常播放',
    mostPlayedArtist: '最常播放的艺人',
    tapesCount: (heard, finished) => `${heard} 盘磁带${finished > 0 ? ` · 听完 ${finished} 盘` : ''}`,
    tapeFinished: '已听完',
    episodes: (count) => `${count} 集`,
    progressIn: (share) => `已听 ${share}`,
    andMore: (names) => `还有 ${names}`,
    photos: (count, names, licences) => `照片：${names ? `${names} · ` : ''}${licences}`,
    endedWith: (title, date) => `……收尾的是《${title}》，${date}`,
    obsessionLine: (date, count) => `${date}，你把它播放了 ${count} 次。`,
    obsessionOneDay: '仅仅一天。',
    newFacesWord: () => '位第一次听的艺人',
    stuck: '最上头的新面孔',
    biggestMonth: (month, amount) => `你听得最多的月份：${month}，${amount}`,
    mostIn: (month) => `${month}最常听`,
    listeners: {
      night: { name: '夜猫子', line: '天黑之后，你的音乐才开始。' },
      early: { name: '早起鸟', line: '你的一天从一首歌开始。' },
      devoted: { name: '死忠粉', line: '一位艺人占据了你的心。' },
      repeat: { name: '单曲循环', line: '一首歌打动了你，就再放一遍。' },
      explorer: { name: '探索者', line: '总在寻找新的声音。' },
      restless: { name: '切歌达人', line: '下一首，下一首，下一首：你知道自己要什么。' },
      whole: { name: '从头听到尾', line: '每首歌你都听到最后。' },
      allRounder: { name: '混音带', line: '没有固定习惯：什么都听一点。' },
    },
    listenerChips: {
      night: (share) => `夜间 ${share}`,
      morning: (share) => `早晨 ${share}`,
      top: (share) => `单一艺人 ${share}`,
      replay: (share) => `重播 ${share}`,
      fresh: (share) => `新艺人 ${share}`,
      finished: (share) => `听完 ${share}`,
    },
  },

  customize: {
    title: '编辑回顾',
    content: '内容',
    rank: '排序依据',
    rankTime: '时长',
    rankPlays: '播放次数',
    rows: '榜单显示',
    five: '前 5',
    ten: '前 10',
    time: '时长单位',
    minutes: '分钟',
    hours: '小时',
    plays: '行中显示播放次数',
    playsNote: '播放了几次，显示在时长下方。',
    totals: '列表下方显示总计',
    totalsNote: '在列表和时段下方显示总收听时长。',
    compare: '与之前比较',
    compareNote: '第一张卡片显示收听时长与上一时段相比的变化。',
    daily: '每日平均',
    dailyNote: '在时段下方显示每天的平均收听时长。',
    minutesOnRows: '行中显示时长',
    minutesNote: '每一项听了多久。',
    look: '外观',
    wall: '封面墙',
    wallOff: '关',
    wallFaint: '淡',
    wallNormal: '中',
    wallStrong: '浓',
    colours: '颜色',
    coloursCover: '封面',
    coloursPalette: '调色板',
    coloursTheme: '主题',
    backdrop: '背景',
    backdropGradient: '渐变',
    backdropBlurred: '模糊封面',
    backdropStripes: '条纹',
    backdropGrooves: '唱片纹路',
    backdropWave: '声波',
    backdropShapes: '图形',
    backdropDots: '网点',
    backdropNote: '第一张卡片、歌曲、数字和最后一张卡片保留各自的背景。',
    size: '尺寸',
    sizeStory: '快拍 9:16',
    sizePost: '帖子 4:5',
    sizeSquare: '方形',
    tapes: '磁带和播客',
    tapesCards: '在最后有自己的卡片',
    tapesNote: '无论此项如何都不与音乐一起计算：否则一本长书会排在歌曲前面。',
    reset: '恢复默认',
    resetAsk: '将回顾恢复为默认？',
    resetNote: '所有选项恢复默认，标题恢复原样。已隐藏的内容保持隐藏。',
    resetYes: '恢复',
    photos: '艺人照片',
    photosNote: '按照片的许可要求，卡片底部会注明出处。关闭后，以其播放最多歌曲的封面代替。',
    words: '文字',
    headings: '标题',
    headingHint: '留空则使用卡片自己的标题。',
    name: 'JUKEBOX 和标志',
    date: '时期',
    home: '网址',
    hidden: '已隐藏',
    hiddenNote: '不出现在榜单和最后一张卡片上。总计仍会计入：毕竟听过。',
    findToHide: '搜索要隐藏的歌曲或艺人',
    anArtist: '艺人',
    hide: '隐藏',
    show: '显示',
    nothingHidden: '没有隐藏任何内容。',
    cards: '卡片',
    cardsNote: '只有在有足够内容时才会显示：逐月回顾仅限一年或全部时间，新面孔需要有更早的收听记录。',
    cardFirst: '第一首歌',
    cardObsession: '让你着迷的歌',
    cardNewFaces: '新面孔',
    cardAlbum: '这段时间的专辑',
    cardMonths: '逐月回顾',
    cardListener: '听歌类型',
  },

  yearRecap: {
    ready: (year) => `你的 ${year} 回顾已就绪`,
    see: '查看',
  },
  viewer: {
    share: '分享',
    saved: '已保存到相册。',
    cannotSave: '请安装新版应用以保存图片。',
    cannotShare: '请安装新版应用以分享图片。',
    whole: '全屏显示',
    customize: '自定义',
    which: (at, of) => `第 ${at} 张，共 ${of} 张`,
    failed: '操作失败，请重试。',
  },
};
