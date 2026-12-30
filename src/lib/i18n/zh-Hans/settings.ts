import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const settings: Strings['settings'] = {
  lastBuilt: (when) => `构建时间：${when}`,
  lastBuiltUnknown: '构建时间：安装新版 APK 后显示',

  sections: {
    sound: '声音',
    player: '播放器',
    miniPlayer: '迷你播放器',
    tapes: '磁带',
    library: '音乐库',
    downloads: '下载与发现',
    data: '你的数据',
    views: '音乐库视图',
    experimental: '实验性功能',
    credits: '致谢',
    layout: '屏幕布局',
    rows: '列表与行',
    motion: '动效与振动',
    queue: '接下来播放',
    lists: '列表',
    storage: '存储',
    about: '关于',
  },
  /** The headings the categories stand under on the tab: Language stands alone over them, Library is the category's own name. */
  groups: { look: '外观', listening: '聆听', other: '其他' },
  /** A row that stands for a setting whose own place is another page, to a screen reader: what it opens. */
  elsewhere: (where: string) => `打开“${where}”，在那里设置。`,
  /** The heading over the library's tools for putting it in order, under its settings. */
  tidy: '整理',
  /** On the Player page, the way to a tape's own jump buttons, which are set with the tapes. */
  tapeJumps: '磁带的跳转',
  /** About: which build this is. */
  version: '版本',
  /** Settings › Credits: what the app carries that others made, and where from (`about/credits.ts`). */
  credits: {
    note: '由他人制作并包含在应用中的内容及其来源。点按一行可打开其页面。',
    uses: { aero: 'Aero 的背景', sundown: 'Sundown 的背景', dorfic: 'DORFic 的背景', frost: '磨砂的背景', night: '夜色的背景', rain: '雨夜玻璃的背景', abyss: '深邃的背景', grove: '森林的背景', amber: '琥珀的背景', obsidian: '黑曜石的背景', sakura: '樱花的背景', seaglass: '水色的背景', citrus: '柑橘的背景', recapType: '回顾的字体' },
    /** How each is licensed, beside its name: CC0 as it is called everywhere, a permission in words. */
    licences: { CC0: 'CC0', OFL: 'SIL OFL 1.1', permission: '经许可使用' },
    edited: '已在此编辑',
    /** Where a photograph a friend gave the app is from, its maker not named. */
    friend: '一位朋友拍的照片',
  },
  categories: {
    waiting: (count) => `${format.number(count)} 项待确认`,
  },

  /** Finding a setting by a word it is shown with, on any page however far in: the field over Settings and its page. */
  /** Settings → Lists and rows: whether the bar to take hold of beside a long list is there always, while it moves, or never. */
  scrollBar: { title: '滚动条', note: '长列表旁的滚动条，按住即可一下子跳到很远的位置。', always: '始终显示', moving: '滚动时', never: '从不显示' },
  /** Settings → Library: whether a list's page says what else might belong in it. */
  listSuggestions: { title: '歌单下方的推荐', note: '在歌单的歌曲下方，根据歌单常用的标签，显示资料库中可能适合的其他歌曲。' },
  /** Settings → Lists and rows: whether a song taken out can be had back for a moment after. */
  undoOffers: { title: '移除后可撤销', note: '从歌单移除歌曲、在播放器中放弃或在发现中拒绝后的几秒内，显示一个可以撤回的按钮。' },
  search: {
    open: '搜索设置',
    title: '搜索设置',
    placeholder: '任意设置中的词语',
    none: (query: string) => `没有设置包含“${query}”。`,
  },
  language: {
    title: '语言',
    note: '应用使用的语言，不跟随手机的系统语言。',
  },
  theme: {
    /** The card a theme of glass is first chosen under while the decoration is held still, under the setting's name. */
    stillGlass: '它已开启，因此此主题的玻璃不带模糊地绘制，并加上一层更厚的薄膜，让文字易于阅读。可在 设置 › 动效与振动 中关闭。',
    title: '主题',
    open: '多种配色、玻璃效果，或自己调配一款。',
    note: '“跟随系统”会按照手机的浅色或深色模式切换。',
    pair: {
      light: '浅色模式下',
      dark: '深色模式下',
      note: '“跟随系统”在这两个主题之间切换，与手机保持一致。',
    },
    corners: {
      title: '圆角',
      note: '卡片、按钮和栏的圆角程度。封面在下方另有设置；圆形按钮和图片保持圆形。',
      steps: { sharp: '直角', slight: '微圆', normal: '标准', round: '圆润', rounder: '很圆', roundest: '更圆', fullest: '最圆' },
    },
    /** The covers' own corners, a step of the same seven, apart from everything else's (28 Nov). */
    coverCorners: {
      title: '封面圆角',
      note: '专辑封面等播放内容图片的圆角程度，与卡片和按钮分开。',
    },
    /** The shelves of themes on the page of the theme, folded to the one in use or shown whole. */
    shelves: { hide: '只显示正在使用的主题', show: '显示所有主题' },
    /** Following the phone's light and dark: a switch under the shelves, and which side a tapped theme is for. */
    follow: {
      title: '跟随手机的浅色和深色模式',
      note: '先选一侧，再点选该侧的主题。',
      side: { light: '浅色用', dark: '深色用' },
      /** Under the switch where a side is the other way up: said, not stopped (28 Nov, Kayra). */
      crossed: '白天用深色、夜里用浅色主题也可以：没人拦你，只是提醒一下。',
      /** What a screen reader says of a theme on a side. */
      used: { light: '浅色模式使用', dark: '深色模式使用' },
    },
    /** The pencil on the Custom theme's tile, to a screen reader. */
    edit: '编辑自定义主题',
    plainGlass: { title: '简洁玻璃背景', note: '玻璃主题显示其配色的柔和渐变，而不是照片或封面的天空。' },
    /** The setting that draws a theme at random each time the app is opened. */
    shuffle: {
      title: '每次换个主题',
      note: '每次打开应用时，从勾选的主题中随机选一个。',
      tick: '勾选主题',
      done: '完成',
      all: '全部',
      none: '全不选',
      now: '立即更换',
      split: (light: number, dark: number) => `浅色 ${light} · 深色 ${dark}`,
      empty: '至少勾选一个主题，这项设置才会生效。',
    },
  },
  customTheme: {
    open: '自定义主题颜色',
    openNote: '为自定义主题选择背景色和强调色，其余颜色会据此自动生成。',
    preview: '预览',
    background: '背景',
    accent: '强调色',
    surface: '卡片',
    automatic: '自动',
    automaticNote: '根据背景色自动生成',
    presets: '推荐颜色',
    hue: '色相',
    saturation: '饱和度',
    lightness: '亮度',
    degrees: (value) => `${value}°`,
    hex: '颜色代码',
    nudged: (colour) => `已调整为 ${colour}，以便上面的内容清晰可读。`,
    note: '文字颜色会根据这些颜色自动计算，确保始终清晰可读。出于同样的原因，你选择的颜色可能会被稍微调亮或调暗。',
    use: '使用此主题',
    reset: '重置',
    sample: {
      title: '歌曲名称',
      line: '艺人 · 专辑',
      chip: '随机播放',
      button: '播放',
    },
  },

  tags: { note: '歌曲信息和专辑封面' },
  favoritesShown: { title: "收藏", note: "一个始终存在的列表，最新的在最上面，由播放器上的爱心和歌曲菜单中的“加入收藏”填充。关闭后三者都会隐藏，内容保留。" },
  listButton: {
    title: '添加到歌单按钮',
    note:
      '播放器上的一个按钮，无需打开菜单即可把正在播放的歌曲加入你的歌单。',
  },
  autoplaySizes: { title: '每次添加的相似歌曲', library: '来自曲库', fresh: '来自 Discover 的新歌', note: '每次补充队列时添加多少首，适用于“用相似歌曲继续播放”和与相似歌曲一起播放的歌曲。每首新歌都需要下载。混合模式各取四分之三。' },
  tap: {
    title: '点击歌曲时',
    note: '在 Tracks 或搜索结果中点击一首歌后接着播放什么。',
    sheetNote: '专辑或歌单上方的 Play 和 Shuffle、Shuffle all 以及 Discover 不受影响。每首歌的菜单里还有一次性的“播放并接相似歌曲”和“只播放这首”。',
    list: { label: '列表的其余部分', note: '之后的歌曲，按显示顺序。' },
    shuffled: { label: '列表的其余部分，随机', note: '先播这首，然后列表中其他歌曲随机播放。' },
    similar: { label: '相似歌曲', note: '先播这首，然后从你选择的来源（曲库或 Discover）加入一批相似歌曲。之后队列按“用相似歌曲继续播放”的设置继续。' },
    only: { label: '只播这首', note: '之后不播放，除非“用相似歌曲继续播放”加入歌曲。' },
    source: { title: '相似歌曲来源', note: '点击的歌曲之后最先播放的歌曲从哪里来。之后由“用相似歌曲继续播放”接管。' },
    everywhere: { title: '专辑和歌单中也适用', note: '在专辑、歌单、艺人或文件夹页面点击歌曲时也适用。关闭时，它们按自身顺序播放。' },
  },
  autoplay: {
    title: '用相似歌曲继续播放',
    note: '播放队列快结束时，会在末尾添加与你正在听的歌曲相似的歌曲。',
    sheetNote: '会在结束前几首就添加，因此即使锁屏，也会像播放队列中的其他歌曲一样接着播放。开启循环播放时不会添加。',
    off: {
      label: '关闭',
      note: '不添加任何歌曲，播放队列结束时音乐停止。',
    },
    library: {
      label: '来自音乐库',
      note: '根据标签、艺人以及你常一起听的歌曲挑选。无需联网。',
    },
    fresh: {
      label: '新歌',
      note: '由“发现”找到你还没有的歌曲。与“发现”一样使用网络并从 YouTube 下载，并遵循它的 Wi-Fi 设置。',
    },
    mixed: {
      label: '混合',
      note: '先播放两首音乐库中的歌曲，再播放一首新歌。新歌与“发现”一样使用网络并从 YouTube 下载，并遵循它的 Wi-Fi 设置。',
    },
  },
  downloads: {
    listen: { title: '收听过但未保存的歌曲', note: '除非你保存（点心、加入列表或从菜单保存），下载后这么多天会被删除。', days: (days) => `${format.number(days)} 天`  },
    note: '正在下载、等待中和已完成的内容。',
    button: {
      title: '下载悬浮按钮',
      note: '有内容正在下载时及之后几分钟内，应用上方会显示一个圆形按钮。点按即可查看进度。',
    },
    check: {
      title: '检查 YouTube 下载器更新',
      note: '每天最多一次，且仅在你打开“下载”页面或开始下载时，Jukebox 会向 GitHub 查询 yt-dlp 的最新版本。不会发送任何关于你或你的音乐库的信息，未经你同意也不会下载任何内容。',
    },
  },
  discover: { note: '列表的长度、多久重新生成一次，以及已排除的内容。' },
  /** What stands where the cover is in the player: Settings → Player. See `ui/coverLook.ts`. */
  /** Settings → Player: the row that opens how the player looks. */
  playerLook: { title: '播放器外观', open: '代替封面显示的内容，以及随音乐而动的效果。' },
  coverLook: {
    songs: '歌曲',
    tapes: '磁带',
    cover: '封面',
    record: '唱片',
    cassette: '磁带',
    note: '播放器中代替封面显示的内容。唱片在播放时旋转；磁带随着这一段的播放把磁带从一个卷轴绕到另一个。开启“减少装饰动效”时两者都不动。',
    tonearm: '唱臂',
    tonearmNote: '唱片上方的唱臂，随着歌曲播放，唱针从边缘移向标签。',
    motion: '随音乐而动',
    none: '无',
    spectrum: '频谱',
    ripple: '涟漪',
    breathe: '呼吸',
    scope: '示波器',
    motionNote: '在其周围随音乐而动的内容，与你听到的声音同步，耳机中也一样。仅在播放且播放器打开时。',
    punch: '律动',
    spectrogram: '声谱图',
    sparks: '火花',
    aurora: '极光',
    notes: {
      spectrum: '显示每个音高响度的柱条；唱片周围则是光线。',
      ripple: '每个节拍从边缘向外扩散的圆环。',
      breathe: '随音乐微微放大，背后有光晕。',
      punch: '每个节拍微微放大，然后回落。',
      scope: '声音本身的波形。',
      spectrogram: '最近几秒所有音高的流动。',
      sparks: '每个节拍从边缘飞向整个播放器的火花。',
      aurora: '整个播放器后方的封面颜色云团，各自随声音的一部分膨胀。',
    },
  },
  liveTabs: { title: '滑动时显示标签页', note: '手指到达的标签页或选项，在短暂停顿后或立即打开。会大大增加手机负担。', ways: { off: '关', pause: '停顿后', live: '立即' } },
  still: {
    title: '减少装饰动效',
    note: '减少动画，不用模糊和玻璃效果，适合卡顿的手机。',
  },
  scriptNames: { title: '其他文字的名称', latin: '拉丁字母', original: '原文', note: '当查找同时找到歌曲的拉丁字母名和原文名（日文、中文、韩文）时，曲库显示哪一个。之前查找过的歌曲在重新查找后补全。' },
  haptics: {
    title: "振动",
    mode: "振动",
    modes: { off: "关闭", essential: "仅重要", balanced: "均衡", all: "全部", custom: "自定义" },
    modeNotes: {
      off: "应用完全不振动。",
      essential: "只在最有意义的时候：长按生效、操作成功与否，以及游戏。",
      balanced: "应用默认：长按、开关和选择、结果、播放器按钮和游戏；不包括滑块刻度和打开菜单。",
      all: "全部：长按和拖动、开关和选择、滑块刻度、结果、播放器按钮、打开菜单和卡片，以及游戏。",
      custom: "在下方选择哪些时刻振动。",
    },
    strength: "强度",
    strengthNote: "松手时可感受到。100% 为推荐值；超过后同样的触感会更重，在 200% 时最重。电机无法调节强弱的手机保持其自身强度。",
    /** Beside the strength where it is the one the app comes with and suggests. */
    recommended: "推荐",
    groupsHeading: "哪些会振动",
    groups: {
      holds: { title: "长按和拖动", note: "长按生效、抬起一行以移动、手指划过复选框。" },
      choices: { title: "开关和选项", note: "开关、选项的标签、选中的选项。" },
      notches: { title: "刻度和步进", note: "正常速度、0 dB、滑块中点、图表的列。" },
      results: { title: "结果", note: "操作成功或失败：找到、写入、添加、导入。" },
      player: { title: "播放器按钮", note: "播放、跳过、重复、爱心、点按歌词的一行。" },
      menus: { title: "菜单和卡片", note: "菜单或卡片打开时。仅在“全部”下。" },
      fun: { title: "游戏和乐趣", note: "Piano Tiles 的按键等。" },
    },
    phone: "如果手机设置中关闭了触摸反馈，应用也不会振动。",
  },
  moreButton: {
    title: '每行的三点按钮',
    note:
      '显示在每首歌曲和每张专辑行的末尾，打开与长按相同的菜单。关闭后仍可长按打开。',
  },
  removeButton: {
    queue: '队列每一行上的 ×',
    lists: '列表每一行上的 ×',
    note: '轻点一下移除歌曲。关闭时，可向左滑动该行或使用其菜单。',
  },
  miniPlayer: {
    shows: '显示内容',
    progress: {
      title: '进度',
      none: '无',
      line: '线条',
      fill: '填充',
      note: '歌曲播放到哪里：底部的一条细线，或随歌曲推进逐渐填满整个播放栏。',
    },
    line: {
      title: '歌名下方',
      artist: '艺人',
      album: '专辑',
      both: '艺人和专辑',
      left: '剩余时间',
      next: '下一首',
      note: '第二行显示的内容。',
    },
    cover: {
      title: '封面',
      square: '方形',
      round: '圆形',
      record: '唱片',
      note: '播放时唱片会转动。',
    },
    buttons: {
      title: '按钮',
      aside: '最多四个，按此处的顺序显示。',
      names: {
        previous: '上一首',
        playPause: '播放和暂停',
        next: '下一首',
        back: '后退',
        forward: '快进',
        heart: '收藏',
        shuffle: '随机',
        repeat: '重复',
      },
    },
    handling: '触控',
    swipe: {
      title: '滑动',
      none: '无',
      track: '切换歌曲',
      seek: '快进快退',
      volume: '音量',
      note: '向侧边拖动：上一首或下一首；按手指在条上的位置跳到歌曲中的对应处，左边缘为开头，右边缘为结尾；或调节音量。',
    },
    hold: {
      title: '长按时打开',
      none: '无',
      menu: '歌曲菜单',
      queue: '播放队列',
      lyrics: '歌词',
      note: '长按其中的歌曲时的操作。',
    },
    look: '外观',
    floating: {
      title: '悬浮',
      note: '圆角并与屏幕边缘留出间距，而不是占满整个宽度。',
    },
    tint: {
      title: '封面颜色',
      note: '用正在播放歌曲的封面颜色着色。',
    },
    leftHanded: {
      title: '左手模式',
      note: '按钮在左，歌曲在右。',
    },
  },
  tabs: {
    title: '标签页',
    notes: {
      library: '你的歌曲、专辑、艺人、磁带和文件夹。',
      lists: '你的播放列表、智能列表和收藏。',
      search: '发现与从 YouTube 下载。隐藏此标签页时，两者也会一起隐藏。',
      stats: '你听过的内容和收听报告。',
      settings: '应用的外观、声音和行为。',
    },
    aside: '音乐库和设置始终显示。',
    names: '图标下方显示名称',
    namesNote: '关闭后，底栏只显示图标，并会矮一些。横屏时始终如此。',
    /** The one switch for all the bars, and the row each bar's own fold out of (`ui/floatingBars.ts`). */
    floatingBars: '悬浮栏',
    floatingBarsNote: '顶栏、标签栏和迷你播放器显示在远离屏幕边缘的玻璃面板上，而不是横跨整个宽度。',
    /** The bar along the top of every tab going out of the way as a list is scrolled down (`ui/topHide.ts`). */
    autoHide: '滚动时隐藏顶栏',
    autoHideNote: '向下滚动列表时让开，向上一动就立即回来。',
    floatingApart: '逐个设置各栏',
    floatingApartNote: '顶栏、标签栏和迷你播放器各有自己的开关，并可设置如何合并。横屏时它们一起悬浮：只要有一个悬浮，全部都会悬浮。',
    floating: '悬浮标签栏',
    floatingNote: '与边缘留出距离的胶囊，而不是横贯整个宽度的条。迷你播放器也悬浮时，两者合为一块玻璃。',
    topFloating: '悬浮顶栏',
    topFloatingNote: '每个标签页顶部的控件放在一块与边缘留出距离的玻璃上，而不是横贯整个宽度的栏。',
    miniFloating: '悬浮迷你播放器',
    miniFloatingNote: '圆角并与边缘留出距离，而不是横贯整个宽度。',
    miniLocked: '标签栏悬浮时它也悬浮：两者是一块玻璃。',
        topMerged: '顶部合为一块',
    topMergedNote: '标签、搜索及其下方内容放在一块玻璃上。关闭后标签单独一块。仅在顶栏悬浮时。',
    bottomMerged: '底部合为一块',
    bottomMergedNote: '标签栏和迷你播放器放在一块玻璃上。关闭后各为一个胶囊。仅在标签栏悬浮时。',
  },

  views: {
    notes: {
      tracks: '所有歌曲，每行一首。',
      albums: '根据标签信息整理成的专辑。',
      artists: '歌曲署名的所有艺人。两位艺人合作的歌曲在两人名下都会出现。',
      folders: '音乐库文件夹下存放文件的各个文件夹。',
      tapes: '音乐库文件夹中“Tapes”文件夹里的有声书、播客和长录音，会从你上次停下的地方继续播放。',
    },
    onlyHint: '这是唯一开启的视图，因此保持开启',
    toggleHint: '在音乐库中显示或隐藏此视图',
    asideOne: '只开启一个视图时，音乐库直接显示它，不显示切换按钮。至少会保留一个视图。',
    asideMany: '音乐库的切换按钮中只列出已开启的视图。至少会保留一个视图。',
  },

  sameSong: {
    note: (count) =>
      `${format.number(count)} 个文件看起来与你已有的另一个文件是同一首歌。在你做出决定之前，它们的播放记录会分开保存。`,
  },
  exportAll: {
    title: '导出全部内容',
    note: '你的收听记录、歌单、标签、歌词和设置、关注的播客，以及每盘磁带听到的位置和做的标记，保存为一个文件，位置由你选择。不包括音乐文件本身。',
    failed: '无法保存备份。',
  },
  autoBackup: {
    title: '自动备份',
    off: '与“导出全部内容”相同的文件，每天或每周自动保存到你选择的文件夹。',
    folder: '文件夹',
    folderUnnamed: '已选文件夹',
    chooseOther: '选择其他文件夹',
    lost: 'Jukebox 无法再访问此文件夹：它可能已被移动或删除，或权限已被收回。请重新选择文件夹以继续备份。',
    chooseAgain: '重新选择文件夹',
    every: '频率',
    daily: '每天',
    weekly: '每周',
    keep: '保留份数',
    keepNote: (count) => `文件夹中保留最新的 ${format.number(count)} 份备份，更早的会被删除。文件夹中的其他文件不会被改动。`,
    last: (when) => `上次备份：${when}`,
    never: '尚未备份。',
    failed: '上次备份未能完成，下次会再试。',
    now: '立即备份',
    made: '已备份。',
  },
  importBackup: {
    title: '导入',
    note: '导入一份备份。在做出任何更改之前，会先向你展示其中的内容并征得你的同意。',
    failed: '导入失败。',
    refused: (reason) => `${reason}这台手机上的内容没有任何更改。`,
  },

  equalizer: { note: '频段、低音、环绕声和响度' },
  effects: { note: '宽度、交叉馈送、旋转和电平' },
  /** The tape settings, apart from the music's: see `app/settings-tapes.tsx`. */
  tapes: {
    smartRewind: {
      title: '智能回退',
      note: '隔一段时间再播放的磁带，会从停下的位置稍早一点开始，离开越久退得越多：短暂停顿后退 3 秒，隔一天退半分钟。关闭后从停下的位置原样继续。',
    },
    skipSilence: { title: '跳过静音', note: '跳过说话中的停顿，磁带会短一些。不影响音乐。' },
    voiceClarity: { title: '更清晰的人声', note: '在你的均衡器之上，压低人声下的低频嗡声，并稍微提升分辨字词的频段。仅在播放磁带时。' },
    skipSponsors: { title: '跳过赞助', note: '来自 YouTube 的磁带中，SponsorBlock 用户标记的部分（赞助信息、频道自我推广、订阅提醒）会被跳过。' },
    back: '后退',
    forward: '前进',
    jumpNote: '播放磁带时，播放键两侧按钮跳转的秒数。音乐的步长在“播放器”中单独设置。',
    podcasts: '播客',
    deletePlayed: {
      title: '删除已听单集',
      off: '已关注播客的单集听完后仍保留在手机上。',
      after: (days) => `已关注播客的单集若由应用获取，在完整听完 ${format.number(days)} 天后删除。做过标记的会保留。`,
    },
    /** The podcasts followed, as an OPML file: see `podcasts/opml.ts`. */
    opml: {
      heading: '迁移播客',
      export: '保存已关注的播客',
      exportNote: '保存为其他播客应用也能读取的 OPML 文件。',
      import: '从文件关注播客',
      importNote: '来自其他播客应用的 OPML 文件。节目会被关注，但不会自动获取任何内容；可在每个节目的页面中开启。',
      importing: (done, total) => `正在读取第 ${format.number(done)} 个，共 ${format.number(total)} 个…`,
      imported: (followed, already, failed) => [`已关注 ${format.number(followed)} 个播客。`, already > 0 ? `${format.number(already)} 个已在关注中。` : '', failed > 0 ? `${format.number(failed)} 个无法读取。` : ''].filter(Boolean).join(''),
      nothing: '该文件中没有播客。',
      failed: '无法读取或写入该文件。',
      none: '你还没有关注任何播客。',
      saved: (count) => `已保存 ${format.number(count)} 个播客。`,
    },
  },
  jump: {
    title: '跳转步长',
    note: '播放键两侧的两个按钮每次在歌曲中前进或后退的秒数。',
  },
  crossfade: { note: '一首歌如何过渡到下一首' },
  loudness: {
    title: '音量均衡',
    note: '提高安静歌曲的音量，降低响亮歌曲的音量。按顺序播放的专辑会保留其自身的强弱起伏。',
  },
  lyricsLanguage: {
    title: '歌词翻译为',
    note: '歌词在手机上本地翻译。除英语外的其他语言都需经由英语中转，首次使用时还会下载第二个模型。',
  },
};
