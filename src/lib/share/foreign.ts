import { nameOfVideo } from '../discover/verify.ts';
import { request, USER_AGENT } from '../metadata/http.ts';
import { plainTitle } from '../metadata/text.ts';
import type { SharedSong } from './song.ts';

/**
 * A song another app's link is to, opened in Jukebox as one of its own links
 * is (4 Dec, Kayra): a song on YouTube Music or Spotify, tapped or shared to
 * the app, is found in the library or played and fetched from YouTube on
 * the same page (`SharedSongPage`). Songs alone for now; a record, a list or
 * an artist is said to be not yet something the app can open.
 */
export type ForeignLink =
  | { kind: 'youtube'; video: string }
  | { kind: 'spotify'; track: string }
  /** A link of theirs, but to a record, a list, an artist or a show rather than a song. */
  | { kind: 'unsupported'; service: 'YouTube' | 'Spotify' };

const YOUTUBE_HOSTS = new Set(['music.youtube.com', 'www.youtube.com', 'youtube.com', 'm.youtube.com']);
const VIDEO_ID = /^[\w-]{11}$/;
/** A Spotify id: twenty-two letters and figures. */
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

/** What [link] is a link to, where it is YouTube's or Spotify's; null for any other. */
export function foreignLink(link: string | null | undefined): ForeignLink | null {
  if (!link) return null;
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    const video = parts[0] ?? '';
    return VIDEO_ID.test(video) ? { kind: 'youtube', video } : { kind: 'unsupported', service: 'YouTube' };
  }
  if (YOUTUBE_HOSTS.has(host)) {
    const video = parts[0] === 'watch' ? (url.searchParams.get('v') ?? '') : '';
    return VIDEO_ID.test(video) ? { kind: 'youtube', video } : { kind: 'unsupported', service: 'YouTube' };
  }
  if (host === 'open.spotify.com') {
    // `/track/…`, or `/intl-tr/track/…` where Spotify names the country it was shared from.
    const at = parts.indexOf('track');
    const track = at >= 0 ? (parts[at + 1] ?? '') : '';
    return SPOTIFY_ID.test(track) ? { kind: 'spotify', track } : { kind: 'unsupported', service: 'Spotify' };
  }
  return null;
}

/** The first address of YouTube's or Spotify's in [text], as a share from another app carries it among its words. */
export function foreignLinkIn(text: string): string | null {
  for (const word of text.split(/\s+/)) {
    if (/^https?:\/\//i.test(word) && foreignLink(word)) return word;
  }
  return null;
}

/** What YouTube says of a video, to anyone, without a key: its title and the channel it is on. */
type OEmbed = { title?: unknown; author_name?: unknown };

/**
 * The song [link] is to, as YouTube or Spotify name it to anyone who asks:
 * YouTube by its video's title and channel (its oEmbed), Spotify by the
 * page it shows a browser, whose tags name the song, the artist, the record
 * and its length. Null where neither says.
 */
export async function songOfForeign(link: ForeignLink, signal?: AbortSignal): Promise<SharedSong | null> {
  if (link.kind === 'youtube') {
    const watch = `https://www.youtube.com/watch?v=${link.video}`;
    const said = await request<OEmbed>(
      'YouTube',
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watch)}&format=json`,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } },
      signal
    );
    const title = typeof said.title === 'string' ? said.title : '';
    const channel = typeof said.author_name === 'string' ? said.author_name : '';
    if (!title) return null;
    const named = nameOfVideo({ title, channel }, null);
    return { title: named.title, artist: named.artist || null, album: null, durationSec: null, video: link.video };
  }
  if (link.kind === 'spotify') {
    const page = await request<string>(
      'Spotify',
      `https://open.spotify.com/track/${link.track}`,
      { headers: { 'User-Agent': USER_AGENT, Accept: 'text/html' } },
      signal,
      (response) => response.text()
    );
    return spotifySong(page);
  }
  return null;
}

/** The song a Spotify track's page is of, from the tags it carries for anyone who links it: see {@link songOfForeign}. */
export function spotifySong(page: string): SharedSong | null {
  const name = metaOf(page, 'og:title');
  if (!name) return null;
  const artist = metaOf(page, 'music:musician_description');
  // `Artist · Record · Song · 1975`: the record is the second of what the description says.
  const album = metaOf(page, 'og:description')?.split(' · ')[1]?.trim() || null;
  const seconds = Number(metaOf(page, 'music:duration'));
  return {
    title: plainTitle(name, artist),
    artist,
    album,
    durationSec: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null,
    video: null,
  };
}

/** The content of a page's `<meta>` named or of the property [key], its entities read; null where it has none. */
function metaOf(page: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tag = new RegExp(`<meta[^>]*(?:property|name)="${escaped}"[^>]*>`, 'i').exec(page)?.[0];
  const content = tag ? /content="([^"]*)"/i.exec(tag)?.[1] : undefined;
  if (content == null) return null;
  const read = content
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
  return read || null;
}
