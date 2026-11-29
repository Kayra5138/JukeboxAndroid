import { format } from './format.ts';
import type { Strings } from '../en/index.ts';

export const lists: Strings['lists'] = {
  favorites: { name: "お気に入り", kept: "お気に入りは削除できません。名前の変更、空にすること、設定 → リストでの非表示はできます。" },
  naming: {
    heading: 'リスト名を入力',
    placeholder: 'リスト名',
    create: '作成',
  },

  screen: {
    newList: '新規リスト',
    fromTag: 'タグから作成',
    empty: 'まだ何もありません。リストには、タグでは保存できない「自分で決めた曲順」を保存できます。',
    followingTag: (count, tag) => `${format.number(count)}曲 · 「${tag}」に連動`,
    fromListening: '再生履歴から',
    count: (count) => `${format.number(count)}件のリスト`,
    more: 'その他',
    files: 'プレイリストファイル',
    yours: 'あなたのリスト',
    /** Over the lists pinned to the head of the tab. */
    pinned: 'ピン留め',
    /** Over the plus on the bar at the top of the tab, as the order's name is over the order. */
    newShort: '新規',
    /** Where the lists made from listening would be, before there is listening enough for any. */
    heardEmpty: '聴くほど、聴いた曲からリストが作られます。',
    /** What a screen reader calls the hold on a list's row, which opens its menu. */
    listMenu: 'リストのオプション',
    /** The box the round search button opens over the lists, and what it says when nothing matches. */
    search: 'リストを検索',
    noMatch: 'その名前のリストはありません',
    /** Said when a list is to be made of the queue and there is nothing in it. */
    queueEmpty: 'キューは空です',
    /** The plus at the top of the tab: every way a list is made. */
    new: {
      heading: '新しいリスト',
      list: { label: '空のリスト', detail: '曲は自分で追加' },
      smart: { label: 'スマートリスト', detail: 'ルールで自動的に集まる' },
      tag: { label: 'タグから', detail: '1つのタグが付いた曲すべて' },
      queue: { label: 'キューから', detail: 'いま再生中のものをリストに' },
      importFiles: { label: 'プレイリストを読み込む…', detail: 'ほかのプレーヤーやサービスから' },
    },
    /** Over the bar along the foot while lists are ticked. */
    chosen: (count: number) => `${format.number(count)}件を選択`,
    /** What the button over the lists says they are in, short; read out whole; and what pressing it does. */
    order: {
      short: { played: '再生日', name: 'A–Z', made: '新着', songs: '曲数', length: '長さ', manual: '手動' },
      spoken: { played: '最後に再生した順', name: '名前順', made: '作成日順', songs: '曲数順', length: '長さ順', manual: '自分で決めた順' },
      hint: 'リストの並び順を変更します',
    },
    showAll: (count) => `すべて表示（${format.number(count)}件）`,
    showFewer: '表示を減らす',
    shuffleList: (list) => `「${list}」をシャッフル再生`,
    holdToShuffle: '長押しでシャッフル再生',

    tagSheet: {
      heading: 'タグからリストを作成',
      follows: 'タグに連動',
      copy: 'コピー',
      followsHint:
        'そのタグが付いた曲が常に表示されます。後でタグを付けた曲も追加されます。曲の並べ替えや削除はできません。',
      copyHint:
        '現時点でそのタグが付いている曲を取り込みます。以後タグとは連動しないため、リストは自由に並べ替えられます。',
      noTags: 'タグはまだありません。先に曲の情報を自動取得してください。',
    },
  },

  /** What can be done to a list from the tab, held or by its dots. */
  menu: {
    select: { label: '選択', hint: 'ほかも選んで、まとめて結合・書き出し・削除' },
    copy: { label: 'コピーを作る', hint: '同じ曲、または同じルールの新しいリスト' },
    copyName: (name: string) => `${name}（コピー）`,
    merge: '結合',
    mergeHeading: '結合したリストの名前',
    merged: (count: number, name: string) => `${format.number(count)}件のリストを「${name}」に結合しました`,
    deleteMany: (count: number) => `${format.number(count)}件のリストを削除しますか？`,
    deleted: (count: number) => `${format.number(count)}件のリストを削除しました`,
  },

  auto: {
    mostPlayed: { name: 'よく聴く曲', hint: '何度も聴いている曲' },
    recentlyPlayed: { name: '最近再生した曲', hint: '最後に聴いたもの' },
    recentlyFound: { name: '今月の新顔', hint: '今月になって初めて聴いた曲' },
    neverPlayed: { name: '未再生', hint: 'ライブラリにあって、まだ聴いていない曲' },
    forgotten: { name: '忘れかけの曲', hint: 'かつてよく聴いていて、半年間聴いていない曲' },
    skipped: { name: 'よくスキップする曲', hint: 'つい「次へ」を押してしまう曲' },
    thisHour: { name: 'この時間帯', hint: '一日のこの時間に聴く曲' },
    morning: { name: '朝', hint: '朝に聴く曲' },
    evening: { name: '夕方', hint: '夕方に聴く曲' },
    night: { name: '夜', hint: '深夜に聴く曲' },
    weekend: { name: '週末', hint: '土日に聴く曲' },
    recentlyAdded: { name: '最近追加', hint: 'ライブラリの新着' },
    downloaded: { name: 'ダウンロード', hint: 'YouTubeとディスカバーから来た曲' },
    lastYearThisMonth: { name: '1年前', hint: '去年の今月に聴いた曲' },
    thisYear: { name: '今年', hint: '1月からいちばん聴いた曲' },
    notLately: { name: '最近聴いていない', hint: 'ひと月ほど前までよく聴いた曲' },
    neverSkipped: { name: 'スキップなし', hint: '毎回最後まで聴いた曲' },
    heardOnce: { name: '一度だけ', hint: '一度再生したきりの曲' },
    lovedRarely: { name: 'お気に入りなのに', hint: 'お気に入りだけどほとんど再生しない曲' },
  },

  picker: {
    heading: (count) => `${format.number(count)}曲をリストに追加`,
    noLists: 'リストはまだありません。',
    newList: '新規リスト…',
    inIt: (count: number) => (count === 1 ? '追加済み' : 'すべて追加済み'),
    someInIt: (count: number, of: number) => `${format.number(of)}曲中${format.number(count)}曲追加済み`,
    removed: (count: number, list: string) => `${list}から${format.number(count)}曲を外しました`,
    already: (list) => `${list}に追加済み`,
    added: (count, list) => `${format.number(count)}曲を${list}に追加しました`,
  },

  trackPicker: {
    heading: '曲を追加',
    search: 'ライブラリを検索',
    alreadyHere: 'このリストに追加済み',
    add: (count) => `${format.number(count)}曲を追加`,
  },

  list: {
    album: 'アルバム',
    artist: 'アーティスト',
    folder: 'フォルダ',
    list: 'リスト',

    everythingTagged: (tag) => `現在「${tag}」タグが付いているすべての曲`,
    away: (count) => `ほかに${format.number(count)}曲が現在ライブラリにありません`,

    addTracks: '曲を追加',
    cover: 'カバー画像',
    /** Pinning the list to the head of the Lists tab, and taking it off there. */
    pin: 'ピン留め',
    unpin: 'ピン留めを外す',
    deleteList: 'リストを削除',

    albums: 'アルバム',
    tracks: '曲',
    opensAlbum: 'アルバムを開きます',

    empty: {
      editable: 'まだ何もありません。上から曲を追加するか、ライブラリから曲を送ってください。',
      tag: 'このタグが付いた曲はまだありません。いくつかの曲にタグを付けると、ここに表示されます。',
      album: 'このアルバムはもうライブラリにありません。',
      artist: 'このアーティストの曲はもうライブラリにありません。',
      folder: 'このフォルダにはもう何もありません。',
      auto: '該当する曲はまだありません。まずは何曲か聴いてみてください。',
    },

    mightBelong: 'このリストに合いそうな曲',
    mightBelongHint:
      'リスト内の曲に多いタグから判断しています。ライブラリの半分に付いているようなタグより、珍しいタグほど重視されます。',

    choosePicture: '画像を選択…',
    firstFour: '最初の4曲のジャケットを使う',

    renameHeading: 'リスト名を変更',
    deleteQuestion: (name) => `「${name}」を削除しますか？`,
    deleteHint: 'リストは削除されますが、曲は端末に残ります。',
  },

  files: {
    importFiles: 'M3Uファイルをインポート…',
    exportAll: 'すべてのリストをエクスポート…',
    export: 'エクスポート…',
    untitled: 'インポートしたリスト',
    liked: 'お気に入りの曲',
    reading: 'M3Uファイルを読み込んでいます…',

    choose: {
      heading: 'どのプレイリストを取り込みますか？',
      hint: 'チェックしたものがリストとして取り込まれます。ライブラリに1曲もないものはチェックを外してあります。',
      found: (found, total) => `${format.number(total)}曲中${format.number(found)}曲がライブラリにあります`,
      all: 'すべて',
      none: 'なし',
      bring: (count) => `${format.number(count)}件のプレイリストを取り込む`,
    },
    conflict: {
      heading: (name) => `「${name}」というリストはすでにあります`,
      hint: 'カバー画像はそのままでリストの中身をファイルの内容に置き換えるか、別のリストとして追加できます。',
      replace: '置き換え',
      keepBoth: (name) => `「${name}」として追加`,
      skip: 'このファイルをスキップ',
    },

    result: {
      heading: 'インポート完了',
      imported: (name, found, total) =>
        `リスト「${name}」をインポートしました：${format.number(total)}曲中${format.number(found)}曲が見つかりました`,
      repeated: (count) =>
        `${format.number(count)}曲がファイル内に複数回ありました。リストには1回だけ入ります。`,
      showMissing: (count) => `見つからなかった${format.number(count)}曲を表示`,
      hideMissing: '隠す',
      reasons: {
        notFound: 'ライブラリに該当する曲がありません',
        ambiguous: '該当する曲が複数あります',
        web: 'ファイルではなくWebアドレスです',
      },
      tooBig: (file) => `${file}はM3Uファイルとしては大きすぎます。`,
      unreadable: (file) => `${file}をM3Uファイルとして読み込めませんでした。`,
      empty: (file) => `${file}には何も入っていません。`,
      skipped: (file) => `${file}をスキップしました。`,
      encoding: (encoding) => `${encoding}として読み込み`,
      open: '開く',
    },

    exportSheet: {
      heading: 'M3Uファイルとしてエクスポート',
      headingAll: 'すべてのリストをエクスポート',
      phone: '端末上のパス',
      phoneHint:
        '/storage/emulated/0/Music/…のようなフルパスです。ファイルをどこに置いても、この端末の他のプレーヤーで読み込めます。',
      library: 'ライブラリフォルダから',
      libraryHint:
        'ライブラリフォルダの中から始まるパスです。同じ音楽があるパソコン向けで、ファイルはそのフォルダの一番上に置いてください。',
      save: '保存…',
      chooseFolder: 'フォルダを選択…',
      allHint:
        '選んだフォルダに、リストごとに.m3u8ファイルを1つずつ保存します。同じ名前のファイルがあれば置き換えられます。',
    },

    saved: (name) => `「${name}」をM3Uファイルとして保存しました`,
    savedAll: (count, folder) => `${format.number(count)}件のリストを${folder}に保存しました`,
    notSaved: (names) => `保存できませんでした：${names}`,
    leftOut: (count) => `${format.number(count)}曲は現在ライブラリフォルダにないため、含まれていません。`,
    failed: (reason) => `うまくいきませんでした：${reason}`,
  },
};
