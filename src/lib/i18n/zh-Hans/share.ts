import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: '分享的歌曲',
  unreadable: '这个链接没有说明是哪首歌。',
  links: {
    title: 'YouTube Music 和 Spotify 链接',
    hint: '点按时在 Jukebox 中打开。在打开的界面中点按“添加链接”，并勾选 music.youtube.com 和 open.spotify.com。',
    on: '开',
    off: '关',
    only: (name: string) => `仅 ${name}`,
    note: '点按 YouTube Music 和 Spotify 上的歌曲链接，也可以在这里打开。Android 需要在其设置中允许一次。',
    setUp: '设置',
    notNow: '以后再说',
  },
  noSongLink: '分享的内容中没有歌曲链接。',
  onlySongs: (service: string) => `目前只能打开 ${service} 的单曲链接。`,
  notReached: (service: string) => `无法向 ${service} 查询这是哪首歌。请检查网络连接后重试。`,
  inLibrary: '在你的资料库中',
  otherCut: (length: string) => `在你的资料库中,长度不同(${length})`,
  notInLibrary: '还不在你的资料库中',
  play: '播放',
  queue: '加入队列',
  listen: '试听',
  download: '下载',
  queued: '在下载队列中',
  finding: '正在查找…',
  notFound: '在 YouTube 上找不到。',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: '分享',
    songs: (count: number) => `${format.number(count)} 首歌曲`,
    link: '作为链接',
    linkDetail: '在 Jukebox 中打开，不发送文件',
    sound: '作为音频',
    soundDetail: '聊天中可直接播放',
    document: '作为文档',
    documentDetail: '文件本身，原样发送',
  },
};
