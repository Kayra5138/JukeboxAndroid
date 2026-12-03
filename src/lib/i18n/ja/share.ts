import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: '共有された曲',
  unreadable: 'このリンクからはどの曲かわかりません。',
  inLibrary: 'ライブラリにあります',
  otherCut: (length: string) => `ライブラリにあります(長さが違います: ${length})`,
  notInLibrary: 'まだライブラリにありません',
  play: '再生',
  queue: 'キューに追加',
  listen: '聴く',
  download: 'ダウンロード',
  queued: 'ダウンロード待ち',
  finding: '探しています…',
  notFound: 'YouTubeで見つかりませんでした。',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: '共有',
    songs: (count: number) => `${format.number(count)}曲`,
    link: 'リンクで',
    linkDetail: 'Jukeboxで開きます。ファイルは送られません',
    sound: '音声として',
    soundDetail: 'チャットでそのまま再生されます',
    document: 'ドキュメントとして',
    documentDetail: 'ファイルそのまま',
  },
};
