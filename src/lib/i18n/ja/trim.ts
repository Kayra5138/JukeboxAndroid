import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: 'トリミング',
  start: '開始',
  end: '終了',
  startEarlier: '少し早く始める',
  startLater: '少し遅く始める',
  endEarlier: '少し早く終える',
  endLater: '少し遅く終える',
  startHere: 'ここから開始',
  endHere: 'ここで終了',
  play: '再生',
  stop: '停止',
  how: '端を押さえて動かすと、その位置の音が聞こえます。曲をタップするとそこから再生します。',
  findSilence: '無音を探す',
  noSilence: '前後に取り除く無音はありません。',
  reset: 'リセット',
  plays: (length: string) => `再生時間：${length}`,
  note: 'ファイルは変更されません。再生中の曲には次に始まるときから反映されます。',
};
