import { csvRows, SHORTEST_LISTEN_SEC, type ForeignListen } from './import.ts';

/**
 * YouTube Music's history, as Google's copy of an account's data (Takeout)
 * gives it: the history of what was watched on YouTube, songs heard on
 * YouTube Music among the videos, as a page (HTML, the way it comes unless
 * asked otherwise) or as JSON; and beside it, the songs of the YouTube Music
 * library, a table that says which song a video is (2 Dec, Kayra).
 *
 * What it says of a listen is less than Spotify does: the song, the channel
 * it was on, and when, to the second; nothing of how long it was heard or
 * what album it is on. The channel is the artist where it is the artist's
 * own ("Artist - Topic", most of them); a song somebody uploaded is on their
 * channel, and its artist is told only where its title gives it.
 *
 * The phone hands over only the songs (`HistoryFiles.kt`): somebody's every
 * video and search is no business of this app's, and the whole of it is
 * several times what may be read at once.
 */

/** A song of the YouTube Music library, by the video it is. */
export type YouTubeSong = { title: string; album: string | null; artist: string | null };

/** Where a listen is a song heard on YouTube Music: the address of its video. */
const MUSIC_VIDEO = /^https?:\/\/music\.youtube\.com\/watch\?v=([\w-]{11})/;

/** The video an address is of, where it is a song heard on YouTube Music. */
function musicVideo(address: unknown): string | null {
  return typeof address === 'string' ? (MUSIC_VIDEO.exec(address)?.[1] ?? null) : null;
}

/** An artist's own channel, which YouTube names after them. */
const TOPIC = / - Topic$/;

/**
 * The artist and title of a song from the title of its video and the
 * channel it is on: the channel's name where it is the artist's own; else
 * the title's `Artist - Song`, where it is written so; else no artist.
 */
function named(title: string, channel: string | null): { title: string; artist: string | null } {
  if (channel && TOPIC.test(channel)) return { title, artist: channel.replace(TOPIC, '').trim() || null };
  const dash = title.indexOf(' - ');
  if (dash > 0 && dash < title.length - 3) return { title: title.slice(dash + 3).trim(), artist: title.slice(0, dash).trim() };
  return { title, artist: null };
}

/**
 * How the JSON says a video was watched, in the account's own language,
 * around the video's title. As far as they are known: English and Turkish
 * seen in a copy (2 Dec), the rest as Google words them. A title in a
 * language none of these is, is kept whole, and where the library's table
 * has the song, its own title is taken instead ({@link withYouTubeSongs}).
 */
const WATCHED = [
  /^Watched\s+(.+)$/,
  /^(.+?)\s+adlı videoyu izlediniz$/,
  /^(.+?)\s+angesehen$/,
  /^Vous avez regardé\s+(.+)$/,
  /^Has visto\s+(.+)$/,
  /^Hai guardato\s+(.+)$/,
  /^(?:Você )?[Aa]ssistiu (?:a|ao|à)\s+(.+)$/,
  /^Просмотрено:?\s+(.+)$/,
  /^(.+?)\s*を視聴しました$/,
  /^已观看\s*(.+)$/,
];

function watchedTitle(said: string): string {
  for (const pattern of WATCHED) {
    const found = pattern.exec(said);
    if (found?.[1]) return found[1].trim();
  }
  return said.trim();
}

/**
 * The songs heard in the JSON of what was watched, or undefined where these
 * rows are not that. Videos that are not songs heard on YouTube Music, and
 * searches, are passed over.
 */
export function youtubeJsonListens(rows: readonly unknown[]): ForeignListen[] | undefined {
  const shaped = rows.some((row) => row != null && typeof row === 'object' && 'titleUrl' in row && 'time' in row && 'header' in row);
  if (!shaped) return undefined;
  const listens: ForeignListen[] = [];
  for (const row of rows) {
    if (row == null || typeof row !== 'object') continue;
    const entry = row as Record<string, unknown>;
    const video = musicVideo(entry.titleUrl);
    const startedAt = typeof entry.time === 'string' ? Date.parse(entry.time) : NaN;
    if (!video || !Number.isFinite(startedAt) || typeof entry.title !== 'string') continue;
    const subtitles = Array.isArray(entry.subtitles) ? entry.subtitles : [];
    const first = subtitles[0] as Record<string, unknown> | undefined;
    const channel = typeof first?.name === 'string' ? first.name : null;
    listens.push(listen(video, watchedTitle(entry.title), channel, startedAt));
  }
  return settled(listens);
}

const MONTH_NAMES: readonly (readonly string[])[] = [
  ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
  ['oca', 'şub', 'mar', 'nis', 'may', 'haz', 'tem', 'ağu', 'eyl', 'eki', 'kas', 'ara'],
];

function monthOf(name: string): number {
  const short = name.toLocaleLowerCase('tr').slice(0, 3);
  for (const names of MONTH_NAMES) {
    const at = names.indexOf(short);
    if (at >= 0) return at;
  }
  // English in a Turkish lowering: `Mar`, `May` are the same either way; others are not dotted.
  return MONTH_NAMES[0]!.indexOf(name.toLowerCase().slice(0, 3));
}

/**
 * A moment as the page writes one, in the account's language, with its
 * offset from UTC: `2 Ara 2026 18:15:45 GMT+03:00`, `Dec 2, 2026, 6:15:45 PM
 * GMT+03:00`. English and Turkish; another language's page is not read, and
 * the JSON, which is the same in every language, is the way for it.
 */
export function pageMoment(said: string): number | null {
  const plain = said.replace(/[  ]/g, ' ').trim();
  const zone = /GMT([+-])(\d{1,2}):?(\d{2})?$/.exec(plain);
  const offset = zone ? (zone[1] === '-' ? -1 : 1) * (Number(zone[2]) * 60 + Number(zone[3] ?? 0)) : 0;
  const before = zone ? plain.slice(0, zone.index).trim() : plain;

  const dayFirst = /^(\d{1,2})\s+(\p{L}+)\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})$/u.exec(before);
  const monthFirst = /^(\p{L}+)\.?\s+(\d{1,2}),\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?$/iu.exec(before);
  let year: number, month: number, day: number, hour: number, minute: number, second: number;
  if (dayFirst) {
    [day, month, year, hour, minute, second] = [+dayFirst[1]!, monthOf(dayFirst[2]!), +dayFirst[3]!, +dayFirst[4]!, +dayFirst[5]!, +dayFirst[6]!];
  } else if (monthFirst) {
    [month, day, year, hour, minute, second] = [monthOf(monthFirst[1]!), +monthFirst[2]!, +monthFirst[3]!, +monthFirst[4]!, +monthFirst[5]!, +monthFirst[6]!];
    const half = monthFirst[7]?.toUpperCase();
    if (half === 'PM' && hour < 12) hour += 12;
    if (half === 'AM' && hour === 12) hour = 0;
  } else return null;
  if (month < 0) return null;
  const at = Date.UTC(year, month, day, hour, minute, second) - offset * 60_000;
  return Number.isFinite(at) ? at : null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Writing on the page as it reads. */
function unescaped(html: string): string {
  return html
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (whole, name: string) => {
      if (name[0] === '#') {
        const code = name[1] === 'x' || name[1] === 'X' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : whole;
      }
      return ENTITIES[name.toLowerCase()] ?? whole;
    })
    .trim();
}

/** One entry of the page: its links, each address and words, and the lines of writing between them. */
const LINK = /<a href="([^"]*)">([\s\S]*?)<\/a>/g;

/**
 * The songs heard on the page of what was watched, or undefined where the
 * page is not that. An entry is a box: a song's has a link to its video on
 * YouTube Music, then a link to its channel, then the moment, a line each.
 */
export function youtubeHtmlListens(html: string): ForeignListen[] | undefined {
  if (!html.includes('outer-cell') || !html.includes('youtube.com/watch')) return undefined;
  const listens: ForeignListen[] = [];
  for (const cell of html.split('<div class="outer-cell').slice(1)) {
    const body = /<div class="content-cell[^"]*">([\s\S]*?)<\/div>/.exec(cell)?.[1];
    if (!body) continue;
    const links = [...body.matchAll(LINK)];
    const video = musicVideo(links[0]?.[1]);
    if (!video) continue;
    const title = unescaped(links[0]![2]!.replace(/<[^>]+>/g, ''));
    const channelLink = links.find((link) => /youtube\.com\/(channel|@|c\/|user\/)/.test(link[1]!));
    const channel = channelLink ? unescaped(channelLink[2]!.replace(/<[^>]+>/g, '')) : null;
    // The moment is the last line with something on it.
    const lines = body.split(/<br\s*\/?>/).map((line) => unescaped(line.replace(/<[^>]+>/g, ''))).filter(Boolean);
    const startedAt = lines.length > 0 ? pageMoment(lines[lines.length - 1]!) : null;
    if (!title || startedAt == null) continue;
    listens.push(listen(video, title, channel, startedAt));
  }
  return settled(listens);
}

function listen(video: string, title: string, channel: string | null, startedAt: number): ForeignListen {
  return { ...named(title, channel), album: null, startedAt, secondsPlayed: null, completed: null, source: 'youtubemusic', videoId: video };
}

/**
 * The listens oldest first, each as long as it can at most have run where
 * the next began soon after it: a song skipped within half a minute is told
 * by the one after it, as YouTube does not say it, and is left out as
 * Spotify's are (`SHORTEST_LISTEN_SEC`). A song followed by a longer wait
 * may have been heard to its end or paused; that is not known.
 */
function settled(listens: ForeignListen[]): ForeignListen[] {
  listens.sort((a, b) => a.startedAt - b.startedAt);
  for (let at = 0; at < listens.length - 1; at++) {
    const gap = (listens[at + 1]!.startedAt - listens[at]!.startedAt) / 1000;
    if (gap >= 0 && gap < SHORTEST_LISTEN_SEC) listens[at] = { ...listens[at]!, secondsPlayed: gap, completed: false };
  }
  return listens;
}

/**
 * The songs of the YouTube Music library by their videos, from the table of
 * them (`music library songs.csv`), or null where the table is not that one.
 * Its first column is the video's id under a heading in the account's
 * language; the rest are headed in English whatever the language.
 */
export function youtubeSongs(table: string): Map<string, YouTubeSong> | null {
  const body = table.replace(/^﻿/, '');
  const rows = csvRows(body, ',');
  const heading = rows[0]?.map((cell) => cell.trim().toLowerCase());
  if (!heading) return null;
  const title = heading.indexOf('song title');
  const album = heading.indexOf('album title');
  const artist = heading.indexOf('artist name 1');
  if (title < 0 || artist < 0) return null;
  const songs = new Map<string, YouTubeSong>();
  for (const row of rows.slice(1)) {
    const video = row[0]?.trim();
    const name = row[title]?.trim();
    if (!video || !/^[\w-]{11}$/.test(video) || !name) continue;
    songs.set(video, { title: name, album: album >= 0 ? row[album]?.trim() || null : null, artist: row[artist]?.trim() || null });
  }
  return songs;
}

/** Listens of songs the YouTube Music library has, under the library's own names for them, and with their albums. */
export function withYouTubeSongs(listens: readonly ForeignListen[], songs: ReadonlyMap<string, YouTubeSong>): ForeignListen[] {
  if (songs.size === 0) return [...listens];
  return listens.map((listen) => {
    const song = listen.videoId ? songs.get(listen.videoId) : undefined;
    return song ? { ...listen, title: song.title, artist: song.artist ?? listen.artist, album: song.album ?? listen.album } : listen;
  });
}
