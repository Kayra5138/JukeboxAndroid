import { counted } from './plural.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Песня, которой поделились',
  unreadable: 'Из этой ссылки не понять, что это за песня.',
  inLibrary: 'В вашей медиатеке',
  otherCut: (length: string) => `В вашей медиатеке, другой длины (${length})`,
  notInLibrary: 'Пока нет в вашей медиатеке',
  play: 'Воспроизвести',
  queue: 'В очередь',
  listen: 'Слушать',
  download: 'Скачать',
  queued: 'В очереди загрузок',
  finding: 'Ищем…',
  notFound: 'Не найдено на YouTube.',
  /** The card a song or several are shared from (`ShareMenu`): how they go. */
  ways: {
    title: 'Поделиться',
    songs: (count: number) => counted(count, 'трек', 'трека', 'треков'),
    link: 'Ссылкой',
    linkDetail: 'Откроется в Jukebox, файл не отправляется',
    sound: 'Как аудио',
    soundDetail: 'Чат проиграет его на месте',
    document: 'Документом',
    documentDetail: 'Сам файл, как есть',
  },
};
