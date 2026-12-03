import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const backup: Strings['backup'] = {
  imported: '导入完成',
  importedBody: '所有内容均已导入。Jukebox 需要重新启动才能显示：当前屏幕上的内容是导入之前读取的。',
  restart: '重启 Jukebox',

  question: '导入此备份？',
  made: (when, app) => {
    if (when && app) return `由 Jukebox ${app} 于 ${when} 创建。`;
    if (when) return `创建于 ${when}。`;
    if (app) return `由 Jukebox ${app} 创建的备份。`;
    return '一份备份。';
  },
  listens: (count) => `${format.number(count)} 条收听记录`,
  tagged: (count) => `${format.number(count)} 首带标签的歌曲`,
  followed: (count) => `${format.number(count)} 个关注的节目`,
  withLyrics: (count) => `${format.number(count)} 首带歌词的歌曲`,

  songs: (found, total) => {
    if (total === 0) return '其中不包含任何歌曲。';
    const missing = total - found;
    const here = `备份中的 ${format.number(total)} 首歌曲里，有 ${format.number(found)} 首在你的音乐库中。`;
    return missing > 0
      ? `${here}其余 ${format.number(missing)} 首不在这台手机上。它们的收听记录会保留，但标签、歌词和在歌单中的位置找不到对应的歌曲，将不会导入。`
      : here;
  },

  importing: '正在导入…',
  merge: '合并',
  mergeHint: '添加到现有内容中。不会删除这台手机上的任何内容。',
  replace: '替换',
  replaceHint: '删除现有的全部内容，改用备份中的内容。此操作无法撤销。',

  notABackup: '该文件不是 Jukebox 备份。',
  newer: '该备份由较新版本的 Jukebox 创建。请更新应用后再读取。',
  needsBuildToExport: '请安装新版应用以使用导出功能。',
  needsBuildToImport: '请安装新版应用以使用导入功能。',

  history: {
    title: '导入收听记录',
    note: '从 Last.fm、Spotify、Apple Music、YouTube Music 或 ListenBrainz 允许你下载的文件中导入你的收听记录。在做出任何更改之前，会先向你展示找到的内容并征得你的同意。',
    question: '要导入这些收听记录吗？',
    range: (from, to) => (from === to ? `全部来自 ${from}。` : `从 ${from} 到 ${to}。`),
    matched: (matched, total) =>
      `${format.number(total)} 条中有 ${format.number(matched)} 条是你音乐库里的歌曲。其余的按原名保存，同样计入你的统计。`,
    short: (count) => `${format.number(count)} 条不足半分钟，将被略过。`,
    already: (count) => `${format.number(count)} 条已在你的收听记录中，将被略过。`,
    nothing: '其中所有收听记录都已在你的记录中，或太短而不计入。',
    added: (count) => `已向你的收听记录添加 ${format.number(count)} 条。`,
    notHistory: '这不是 Jukebox 能读取的收听记录。请选择 Last.fm、Spotify、Apple Music、YouTube Music 或 ListenBrainz 给你的文件：CSV、JSON 或 HTML，或装着它们的 zip。',
    tooBig: '该文件太大，无法读取。',
    youtubeLibraryOnly: '这是你 YouTube Music 媒体库中的歌曲列表，不包含收听时间。请与同一 Takeout 中的观看记录一起选择。',
    failed: '无法导入收听记录。没有做任何更改。',
    intro: '从下面的每个应用获取你的收听记录，然后在这里选择文件：可以一次全选，也可以逐个应用选择。在你看到找到的内容并同意之前，不会有任何更改。',
    choose: '选择文件',
    open: (place) => `打开${place}`,
    how: {
      spotify: '在 Spotify 的隐私页面申请“扩展流媒体播放记录”：包含你收听的每一年，精确到秒。可能需要长达 30 天；“账户数据”来得更快，包含最近一年。准备好后 Spotify 会发邮件给你：下载 zip，直接在这里选择。',
      youtube: '在 Google Takeout 中先取消全部选择，然后只勾选 YouTube 和 YouTube Music。在其数据中保留 history 和 music-library-songs，在格式中为 history 选择 JSON。准备好后 Google 会发邮件给你：下载 zip，直接在这里选择。YouTube 不会记录一首歌播放了多久，因此半分钟内被跳过的歌会根据下一首判断出来并不计入。',
      apple: '在 Apple 的“数据与隐私”页面申请一份 Apple 媒体服务信息的副本。一周内准备好后 Apple 会发邮件给你：下载 zip，直接在这里选择。',
      lastfm: 'Last.fm 没有自己的导出功能。由听众制作的免费导出工具（如这里链接的这个）会把你的 scrobble 写入 CSV 文件：在这里选择该文件。',
      listenbrainz: '在 ListenBrainz 的“设置 › 导出”中导出你的收听记录，然后在这里选择文件。',
    },
    topSongs: '最常听的歌曲',
    topArtists: '最常听的艺术家',
  },
  missing: {
    title: '不在此手机上',
    row: '不在此手机上的歌曲',
    rowNote: '查找并下载你听过但这里没有的歌曲，最常听的在前。',
    note: '你在其他应用中听过、但此手机上没有的歌曲，最常听的在前。勾选要查找并下载的歌曲；在你确认之前不会下载任何内容。',
    none: '你收听记录中的每首歌都在此手机上。',
    showLabel: '显示最常听的多少首',
    shown: (count, total) => `${format.number(total)} 首中最常听的 ${format.number(count)} 首。`,
    intoList: '放入新歌单',
    intoListNote: '每首歌下载完成后会加入歌单。',
    listTitle: '歌单名称',
    listName: '来自我的收听记录',
    listFrom: (app) => `来自 ${app}`,
    chosen: (count) => `已选 ${format.number(count)} 首`,
    fetch: (count) => `下载 ${format.number(count)} 首`,
    asked: (count) => `已请求 ${format.number(count)} 首歌曲。它们会出现在下载中，收听记录也会随之转移。`,
    refused: '无法请求这些歌曲。',
  },
};
