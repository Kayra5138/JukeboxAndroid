import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "收藏", kept: "“收藏”不能删除，但可以重命名、清空，或在 设置 → 列表 中隐藏。" },
  naming: {
    heading: '为歌单命名',
    placeholder: '歌单名称',
    create: '创建',
  },

  screen: {
    newList: '新建歌单',
    fromTag: '从标签创建',
    empty: '还没有歌单。歌单是你亲自排定的顺序——这正是标签做不到的。',
    followingTag: (count, tag) => `${format.number(count)} 首歌曲 · 跟随标签“${tag}”`,
    fromListening: '根据你的收听',
    count: (count) => `${format.number(count)} 个列表`,
    more: '更多',
    files: '播放列表文件',
    yours: '你的列表',
    /** Over the lists pinned to the head of the tab. */
    pinned: '已置顶',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: '新建',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: '随着你收听，会出现由收听记录生成的列表。',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: '列表选项',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: '搜索列表',
    noMatch: '没有这个名称的列表',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: '队列是空的',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: '新建列表',
      list: { label: '空列表', detail: '歌曲由你添加' },
      smart: { label: '智能列表', detail: '按规则自动填充' },
      tag: { label: '从标签', detail: '带某个标签的全部歌曲' },
      queue: { label: '从队列', detail: '把正在播放的存成列表' },
      importFiles: { label: '导入播放列表…', detail: '来自其他播放器和服务' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `已选 ${format.number(count)} 个`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: '最近', name: '名称', made: '最新', songs: '歌曲数', length: '时长', manual: '手动' },
      spoken: { played: '按最近播放排序', name: '按名称排序', made: '按创建时间排序', songs: '按歌曲数排序', length: '按时长排序', manual: '按自己的顺序' },
      hint: '更改列表的排列顺序',
    },
    showAll: (count) => `显示全部（${format.number(count)}）`,
    showFewer: '收起',
    shuffleList: (list) => `随机播放“${list}”`,
    holdToShuffle: '长按随机播放',

    tagSheet: {
      heading: '从标签创建歌单',
      follows: '跟随标签',
      copy: '复制一份',
      followsHint: '始终包含带有该标签的所有歌曲。以后给歌曲加上这个标签，它就会出现在这里；其中的歌曲不能重新排序或移除。',
      copyHint: '获取当前带有该标签的所有歌曲。之后两者互不影响，歌单可由你随意编排。',
      noTags: '还没有标签。请先在线查询一些歌曲。',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: '选择', hint: '再勾选其他列表，一起合并、导出或删除' },
    copy: { label: '创建副本', hint: '歌曲或规则相同的新列表' },
    copyName: (name: string) => `${name}（副本）`,
    merge: '合并',
    mergeHeading: '合并后列表的名称',
    merged: (count: number, name: string) => `已将 ${format.number(count)} 个列表合并到“${name}”`,
    deleteMany: (count: number) => `删除 ${format.number(count)} 个列表？`,
    deleted: (count: number) => `已删除 ${format.number(count)} 个列表`,
  },

  auto: {
    mostPlayed: { name: '最常播放', hint: '你反复回味的歌' },
    recentlyPlayed: { name: '最近播放', hint: '你最近听过的' },
    recentlyFound: { name: '本月新听', hint: '本月初以来首次听到的歌' },
    neverPlayed: { name: '从未播放', hint: '在你的音乐库里，还没听过' },
    forgotten: { name: '被遗忘的', hint: '曾经常听，但已半年没听过的歌' },
    skipped: { name: '最常跳过', hint: '你总是按下一首跳过的歌' },
    thisHour: { name: '此时此刻', hint: '你在一天中这个时间听的' },
    morning: { name: '早晨', hint: '你早上听的' },
    evening: { name: '傍晚', hint: '你傍晚听的' },
    night: { name: '深夜', hint: '你深夜听的' },
    weekend: { name: '周末', hint: '你周六周日听的' },
    recentlyAdded: { name: '最近添加', hint: '音乐库里最新的' },
    downloaded: { name: '已下载', hint: '来自 YouTube 和发现的' },
    lastYearThisMonth: { name: '一年前', hint: '去年这个月你听的' },
    thisYear: { name: '今年', hint: '今年一月以来最常听的' },
    notLately: { name: '最近没听', hint: '一个月前还常听的' },
    neverSkipped: { name: '从不跳过', hint: '每次都听到最后的' },
    heardOnce: { name: '只听过一次', hint: '播放一次就没再听的' },
    lovedRarely: { name: '收藏却少听', hint: '在收藏里却很少播放的' },
  },

  picker: {
    heading: (count) => `将 ${format.number(count)} 首歌曲添加到歌单`,
    noLists: '还没有歌单。',
    newList: '新建歌单…',
    inIt: (count: number) => (count === 1 ? '已在列表中' : '全部已在列表中'),
    someInIt: (count: number, of: number) => `${format.number(of)} 首中 ${format.number(count)} 首已在列表中`,
    removed: (count: number, list: string) => `已从 ${list} 移出 ${format.number(count)} 首`,
    already: (list) => `已在“${list}”中`,
    added: (count, list) => `已将 ${format.number(count)} 首歌曲添加到“${list}”`,
  },

  trackPicker: {
    heading: '添加歌曲',
    search: '搜索音乐库',
    alreadyHere: '已在此歌单中',
    add: (count) => `添加 ${format.number(count)} 首歌曲`,
  },

  list: {
    album: '专辑',
    artist: '艺人',
    folder: '文件夹',
    list: '歌单',

    everythingTagged: (tag) => `当前所有带有标签“${tag}”的歌曲`,
    away: (count) => `另有 ${format.number(count)} 首目前不在音乐库中`,

    addTracks: '添加歌曲',
    cover: '封面',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: '置顶',
    unpin: '取消置顶',
    deleteList: '删除歌单',

    albums: '专辑',
    tracks: '歌曲',
    opensAlbum: '打开专辑',

    empty: {
      editable: '这里还是空的。可以在上方添加歌曲，或从音乐库中把歌曲添加到这里。',
      tag: '还没有歌曲带有这个标签。给几首歌加上它，它们就会出现在这里。',
      album: '这张专辑已不在音乐库中。',
      artist: '音乐库中已没有署名这位艺人的歌曲。',
      folder: '这个文件夹里已经没有内容了。',
      auto: '还没有符合条件的歌曲。先听一些歌吧。',
    },

    mightBelong: '可能适合这里',
    mightBelongHint: '根据这个歌单主要使用的标签来判断，并做了加权：罕见的标签比音乐库里一半歌曲都有的标签更有分量。',

    choosePicture: '选择图片…',
    firstFour: '使用前四首的封面',

    renameHeading: '重命名歌单',
    deleteQuestion: (name) => `删除“${name}”？`,
    deleteHint: '只删除歌单，歌曲仍保留在手机上。',
  },

  files: {
    importFiles: '导入 M3U 歌单…',
    exportAll: '导出全部歌单…',
    export: '导出…',
    untitled: '导入的歌单',
    liked: '已点赞的歌曲',
    reading: '正在读取 M3U 文件…',

    choose: {
      heading: '导入哪些歌单？',
      hint: '勾选的歌单会作为列表导入。曲库中一首都没有的歌单未勾选。',
      found: (found, total) => `曲库中有 ${format.number(found)}/${format.number(total)} 首`,
      all: '全选',
      none: '全不选',
      bring: (count) => `导入 ${format.number(count)} 个歌单`,
    },
    conflict: {
      heading: (name) => `已有名为“${name}”的歌单`,
      hint: '文件可以替换它的内容并保留封面，也可以作为单独的歌单导入。',
      replace: '替换',
      keepBoth: (name) => `导入为“${name}”`,
      skip: '跳过此文件',
    },

    result: {
      heading: '已导入',
      imported: (name, found, total) =>
        `已导入歌单“${name}”：${format.number(total)} 首中找到 ${format.number(found)} 首`,
      repeated: (count) => `有 ${format.number(count)} 首歌曲在文件中出现了不止一次；歌单中每首只保留一次。`,
      showMissing: (count) => `查看未找到的 ${format.number(count)} 首`,
      hideMissing: '收起',
      reasons: {
        notFound: '音乐库中没有匹配的歌曲',
        ambiguous: '匹配的歌曲不止一首',
        web: '这是网址，不是文件',
      },
      tooBig: (file) => `${file} 太大，不像是 M3U 文件。`,
      unreadable: (file) => `无法将 ${file} 作为 M3U 文件读取。`,
      empty: (file) => `${file} 中没有内容。`,
      skipped: (file) => `已跳过 ${file}。`,
      encoding: (encoding) => `按 ${encoding} 读取`,
      open: '打开',
    },

    exportSheet: {
      heading: '导出为 M3U 文件',
      headingAll: '导出全部歌单',
      phone: '手机上的路径',
      phoneHint: '完整路径，如 /storage/emulated/0/Music/…，无论文件放在哪里，这部手机上的其他播放器都能识别。',
      library: '从音乐库文件夹开始',
      libraryHint: '从音乐库文件夹内开始的路径，适用于存有相同音乐的电脑。请把文件放在该文件夹的最上层。',
      save: '保存…',
      chooseFolder: '选择文件夹…',
      allHint: '在你选择的文件夹中，为每个歌单保存一个 .m3u8 文件。同名文件会被替换。',
    },

    saved: (name) => `已将“${name}”保存为 M3U 文件`,
    savedAll: (count, folder) => `已将 ${format.number(count)} 个歌单保存到 ${folder}`,
    notSaved: (names) => `未能保存：${names}`,
    leftOut: (count) => `有 ${format.number(count)} 首歌曲当前不在音乐库文件夹中，未包含在内。`,
    failed: (reason) => `操作失败：${reason}`,
  },
};
