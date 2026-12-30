import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: '共有された曲',
  unreadable: 'このリンクからはどの曲かわかりません。',
  links: {
    title: 'YouTube Music と Spotify のリンク',
    hint: 'タップしたときに Jukebox で開きます。開いた画面で「リンクを追加」をタップし、music.youtube.com と open.spotify.com にチェックを入れてください。',
    on: 'オン',
    off: 'オフ',
    only: (name: string) => `${name} のみ`,
    note: 'YouTube Music と Spotify の曲のリンクも、タップしたときにここで開けます。Android の設定で一度だけ許可が必要です。',
    setUp: '設定する',
    notNow: '今はしない',
  },
  noSongLink: '共有された内容に曲のリンクがありません。',
  onlySongs: (service: string) => `${service} のリンクは、今のところ曲のものだけ開けます。`,
  notReached: (service: string) => `この曲が何かを ${service} に問い合わせられませんでした。接続を確認して、もう一度お試しください。`,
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
