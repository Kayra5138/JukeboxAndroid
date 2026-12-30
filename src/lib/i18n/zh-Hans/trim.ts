import type { Strings } from '../en/index.ts';

export const trim: Strings['trim'] = {
  title: '裁剪',
  start: '开头',
  end: '结尾',
  startEarlier: '稍早开始',
  startLater: '稍晚开始',
  endEarlier: '稍早结束',
  endLater: '稍晚结束',
  startHere: '从这里开始',
  endHere: '在这里结束',
  play: '播放',
  stop: '停止',
  how: '按住一端移动，即可边移边听。点按歌曲可从该处播放。',
  findSilence: '查找静音',
  noSilence: '两端都没有可去掉的静音。',
  reset: '重置',
  plays: (length: string) => `播放时长：${length}`,
  note: '文件不会改动。正在播放的歌曲从下次开始时生效。',
};
