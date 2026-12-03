import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const backup: Strings['backup'] = {
  imported: 'インポートしました',
  importedBody:
    'すべて取り込みました。反映するにはJukeboxの再起動が必要です。いま画面に表示されている内容は、インポート前に読み込まれたものです。',
  restart: 'Jukeboxを再起動',

  question: 'このバックアップをインポートしますか？',
  made: (when, app) =>
    when
      ? app
        ? `${when}にJukebox ${app}で作成されたバックアップです。`
        : `${when}に作成されたバックアップです。`
      : app
        ? `Jukebox ${app}で作成されたバックアップです。`
        : 'バックアップです。',
  listens: (count) => `再生記録${format.number(count)}件`,
  tagged: (count) => `タグ付き${format.number(count)}曲`,
  followed: (count) => `フォロー中の番組 ${format.number(count)} 件`,
  withLyrics: (count) => `歌詞付き${format.number(count)}曲`,

  songs: (found, total) => {
    if (total === 0) return '曲は含まれていません。';
    const missing = total - found;
    const here = `含まれている${format.number(total)}曲のうち、${format.number(found)}曲がライブラリにあります。`;
    return missing > 0
      ? `${here}残りの${format.number(missing)}曲はこの端末にありません。それらの再生記録は保持されますが、タグ、歌詞、リスト内の位置は対応する曲がないため取り込まれません。`
      : here;
  },

  importing: 'インポート中…',
  merge: '統合',
  mergeHint: '現在のデータに追加します。この端末のデータは何も削除されません。',
  replace: '置き換え',
  replaceHint: '現在のデータを削除し、バックアップの内容に置き換えます。この操作は元に戻せません。',

  notABackup: 'このファイルはJukeboxのバックアップではありません。',
  newer: 'このバックアップは新しいバージョンのJukeboxで作成されています。読み込むにはアプリを更新してください。',
  needsBuildToExport: 'エクスポートするには、更新版のAndroidアプリをインストールしてください。',
  needsBuildToImport: 'インポートするには、更新版のAndroidアプリをインストールしてください。',

  history: {
    title: '再生履歴をインポート',
    note: 'Last.fm、Spotify、Apple Music、YouTube Music、ListenBrainzの再生記録を、それぞれでダウンロードできるファイルから取り込みます。見つかった内容が表示され、何かが変更される前に確認されます。',
    question: 'これらの再生記録をインポートしますか？',
    range: (from, to) => (from === to ? `すべて${from}の記録です。` : `${from}から${to}までの記録です。`),
    matched: (matched, total) =>
      `${format.number(total)}件のうち${format.number(matched)}件はライブラリにある曲の記録です。残りは曲名のまま保存され、統計にもそのまま数えられます。`,
    short: (count) => `30秒未満の${format.number(count)}件は除外されます。`,
    already: (count) => `すでに履歴にある${format.number(count)}件は除外されます。`,
    nothing: 'どの再生記録もすでに履歴にあるか、短すぎて数えられません。',
    added: (count) => `${format.number(count)}件の再生記録を履歴に追加しました。`,
    notHistory:
      'Jukeboxで読み込める再生履歴ではありません。Last.fm、Spotify、Apple Music、YouTube Music、ListenBrainzから受け取ったファイル（CSV、JSON、HTML、またはそれらが入ったzip）を選んでください。',
    tooBig: 'このファイルは大きすぎて読み込めません。',
    youtubeLibraryOnly: 'これはYouTube Musicのライブラリの曲リストで、いつ再生されたかは含まれていません。同じTakeoutの再生履歴と一緒に選んでください。',
    failed: '再生記録をインポートできませんでした。何も変更されていません。',
    intro: '下の各アプリから再生履歴を入手し、ここでファイルを選んでください。まとめてでも、アプリごとでも構いません。見つかった内容を確認して承認するまで、何も変更されません。',
    choose: 'ファイルを選択',
    open: (place) => `${place}を開く`,
    how: {
      spotify: 'Spotifyのプライバシーページで「拡張ストリーミング履歴」をリクエストしてください。再生したすべての年が秒単位で含まれます。最大30日かかることがあります。「アカウントデータ」はより早く届き、過去1年分です。準備ができるとSpotifyからメールが届きます。zipをダウンロードし、そのままここで選んでください。',
      youtube: 'Google Takeoutで一度すべての選択を解除し、YouTubeとYouTube Musicだけを選んでください。データでは履歴とmusic-library-songsを残し、形式では履歴にJSONを選びます。準備ができるとGoogleからメールが届きます。zipをダウンロードし、そのままここで選んでください。YouTubeは曲がどれだけ再生されたかを記録しないため、30秒以内にスキップされた曲は次の曲から判断して除外します。',
      apple: 'Appleの「データとプライバシー」ページで、Appleメディアサービス情報のコピーをリクエストしてください。1週間以内に準備ができるとAppleからメールが届きます。zipをダウンロードし、そのままここで選んでください。',
      lastfm: 'Last.fmには公式のエクスポートがありません。ここにリンクしたような、リスナーが作った無料のエクスポーターがscrobbleをCSVファイルに書き出します。そのファイルをここで選んでください。',
      listenbrainz: 'ListenBrainzの「設定 › エクスポート」から再生記録をエクスポートし、ファイルをここで選んでください。',
    },
    topSongs: 'よく聴いた曲',
    topArtists: 'よく聴いたアーティスト',
  },
  missing: {
    title: 'この端末にない曲',
    row: 'この端末にない曲',
    rowNote: '聴いたことがあるのにここにない曲を、よく聴いた順に探してダウンロードします。',
    note: 'ほかのアプリで聴いた曲のうち、この端末にないものをよく聴いた順に表示します。探してダウンロードする曲にチェックしてください。指示するまで何もダウンロードされません。',
    none: '再生履歴の曲はすべてこの端末にあります。',
    showLabel: 'よく聴いた曲を何曲表示するか',
    shown: (count, total) => `${format.number(total)}曲のうち、よく聴いた${format.number(count)}曲。`,
    intoList: '新しいプレイリストに入れる',
    intoListNote: '曲は届いた順にプレイリストに追加されます。',
    listTitle: 'プレイリスト名',
    listName: '再生履歴から',
    listFrom: (app) => `${app}から`,
    chosen: (count) => `${format.number(count)}曲を選択`,
    fetch: (count) => `${format.number(count)}曲をダウンロード`,
    asked: (count) => `${format.number(count)}曲をリクエストしました。ダウンロードに届き、再生記録も各曲に引き継がれます。`,
    refused: '曲をリクエストできませんでした。',
  },
};
