import { counted } from './plural.ts';
import type { Strings } from '../en/index.ts';

/** Songs sent as links and opened from one: see `lib/share/song.ts`. */
export const share: Strings['share'] = {
  title: 'Песня, которой поделились',
  unreadable: 'Из этой ссылки не понять, что это за песня.',
  links: {
    title: 'Ссылки YouTube Music и Spotify',
    hint: 'Открываются в Jukebox по нажатию. На открывшемся экране нажмите «Добавить ссылку» и отметьте music.youtube.com и open.spotify.com.',
    on: 'Вкл.',
    off: 'Выкл.',
    only: (name: string) => `Только ${name}`,
    note: 'Ссылки на песни в YouTube Music и Spotify тоже могут открываться здесь по нажатию. Android спрашивает об этом один раз, в своих настройках.',
    setUp: 'Настроить',
    notNow: 'Не сейчас',
  },
  noSongLink: 'В том, чем поделились, нет ссылки на песню.',
  onlySongs: (service: string) => `Пока можно открывать только ссылки на песни из ${service}.`,
  notReached: (service: string) => `Не удалось узнать у ${service}, что это за песня. Проверьте подключение и попробуйте ещё раз.`,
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
