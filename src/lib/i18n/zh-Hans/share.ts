import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: '分享的歌曲',
  unreadable: '这个链接没有说明是哪首歌。',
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
