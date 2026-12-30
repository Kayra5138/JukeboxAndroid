import { useEffect, useMemo, useState } from 'react';

import { Artwork } from '../Artwork';
import { HeadCover, HeadNote, MediaHead, MediaPage } from '../MediaPage';
import { useT } from '../../lib/i18n/index';
import { chooseVideo, findQuery } from '../../lib/discover/video';
import { listenTo } from '../../lib/listen/index';
import { useLibraryTracks } from '../../lib/library/useLibrary';
import { trackArtworkNow } from '../../lib/media/artwork';
import { usePlayerActions } from '../../lib/player/PlayerProvider';
import { foreignLink, songOfForeign } from '../../lib/share/foreign';
import { ForeignLinksNote } from './ForeignLinks';
import { matchesOf, songOfCode, type SharedSong } from '../../lib/share/song';
import { isTape } from '../../lib/tapes/tape';
import { HEAD_COVER } from '../../lib/theme/measures';
import { haptic } from '../../lib/ui/haptics';
import { useDownloads } from '../../lib/youtube/DownloadsProvider';
import { downloads } from '../../lib/youtube/native';
import { durationLabel, type YouTubeVideo } from '../../lib/youtube/types';

/** The video a song came from, as the download queue and the listening want one. */
function videoOf(song: SharedSong, id: string): YouTubeVideo {
  return {
    id,
    url: `https://www.youtube.com/watch?v=${id}`,
    title: song.title,
    channel: song.artist ?? '',
    thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    duration: song.durationSec,
  };
}

/**
 * The page a song sent as a link opens on (`lib/share/song.ts`): the song,
 * and what can be done with it here. Where the library has it, it is played
 * from there, or put in the queue; where it has another cut of it, that is
 * said. Where it has not, it is listened to from YouTube without being kept,
 * a preview of it playing while it is fetched (`listenTo`), or fetched into
 * the library, after which it is played from there like any other. Nothing
 * plays by itself: a link is from anyone, and the likeness may be wrong.
 */
export function SharedSongPage({ code, from }: { code: string | null | undefined; from?: string | null }) {
  const t = useT();
  const said = t.share;
  const own = useMemo(() => (code ? songOfCode(code) : null), [code]);
  /*
    Or a link of YouTube Music's or Spotify's (`share/foreign.ts`, 4 Dec,
    Kayra): which song it is asked of them, as they say it to anyone, and
    the page is then the same as for one of the app's own.
  */
  const outside = useMemo(() => (own ? null : foreignLink(from)), [own, from]);
  const [read, setRead] = useState<{ from: string; tries: number; song: SharedSong | null; failed: boolean } | null>(null);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!from || !outside || outside.kind === 'unsupported') return;
    const stop = new AbortController();
    songOfForeign(outside, stop.signal).then(
      (song) => setRead({ from, tries, song, failed: false }),
      () => {
        if (!stop.signal.aborted) setRead({ from, tries, song: null, failed: true });
      }
    );
    return () => stop.abort();
  }, [from, outside, tries]);
  const answered = read != null && read.from === from && read.tries === tries ? read : null;
  const song = own ?? answered?.song ?? null;
  const reading = !own && outside != null && outside.kind !== 'unsupported' && answered == null;
  const service = outside == null ? null : outside.kind === 'unsupported' ? outside.service : outside.kind === 'spotify' ? 'Spotify' : 'YouTube';
  const library = useLibraryTracks();
  const songs = useMemo(() => library.filter((track) => !isTape(track)), [library]);
  const found = useMemo(() => (song ? matchesOf(song, songs)[0] ?? null : null), [song, songs]);
  const { playQueue, addToQueue } = usePlayerActions();
  const { enqueueFind } = useDownloads();
  const [busy, setBusy] = useState<'listen' | 'download' | null>(null);
  const [asked, setAsked] = useState(false);
  const [missing, setMissing] = useState(false);

  /** The video for the song: the one it came from, or the likeliest a search finds. */
  const findVideo = async (wanted: SharedSong): Promise<YouTubeVideo | null> => {
    if (wanted.video) return videoOf(wanted, wanted.video);
    if (!downloads?.searchAsync || !wanted.artist) return null;
    const videos = await downloads.searchAsync(findQuery(wanted.artist, wanted.title), `shared-${Date.now()}`);
    return chooseVideo({ title: wanted.title, artist: wanted.artist, durationSec: wanted.durationSec }, videos);
  };

  /*
    Neither ends in a `finally`: the React Compiler leaves alone a component
    with one in it. Nothing in them is thrown on, so the line after says the
    same thing.
  */
  const listen = async (wanted: SharedSong) => {
    setBusy('listen');
    setMissing(false);
    let video: YouTubeVideo | null = null;
    try {
      video = await findVideo(wanted);
      // Named as it was shared, which is better than what its video is called, for the bar while its preview plays.
      if (video) await listenTo(video, { title: wanted.title, artist: wanted.artist });
    } catch {
      video = null;
    }
    if (!video) {
      setMissing(true);
      haptic('results', 'reject');
    }
    setBusy(null);
  };

  const download = async (wanted: SharedSong) => {
    setBusy('download');
    // Made before the asking: the React Compiler takes no choice made inside a `try`.
    const artist = wanted.artist ?? '';
    const known = wanted.video ? videoOf(wanted, wanted.video) : null;
    const asking = {
      id: known?.id ?? '',
      url: known?.url ?? '',
      title: wanted.title,
      channel: artist,
      thumbnail: null,
      duration: wanted.durationSec,
      find: { query: findQuery(artist, wanted.title), artist, title: wanted.title, durationSec: wanted.durationSec },
      // The file is tagged as the song was shared, not as the video is called.
      discoveryTitle: wanted.title,
      discoveryArtist: artist,
    };
    let done = false;
    try {
      await enqueueFind(asking, 'original');
      done = true;
    } catch {
      done = false;
    }
    if (done) setAsked(true);
    haptic('results', done ? 'confirm' : 'reject');
    setBusy(null);
  };

  const lines = song
    ? [song.artist, [song.album, song.durationSec != null ? durationLabel(song.durationSec) : null].filter(Boolean).join(' · ')].filter(
        (line): line is string => !!line
      )
    : [];

  return (
    <MediaPage
      head={(side) =>
        song ? (
          <MediaHead
            side={side}
            cover={
              found ? (
                <Artwork uri={trackArtworkNow(found.track)} size={HEAD_COVER} />
              ) : (
                <HeadCover uri={song.video ? `https://i.ytimg.com/vi/${song.video}/hqdefault.jpg` : null} />
              )
            }
            title={song.title}
            lines={lines}
            actions={
              found
                ? [
                    { label: said.play, kind: 'primary', onPress: () => void playQueue([found.track], 0) },
                    { label: said.queue, onPress: () => void addToQueue(found.track) },
                  ]
                : [
                    { label: said.listen, kind: 'primary', busy: busy === 'listen', disabled: busy != null, onPress: () => void listen(song) },
                    {
                      label: said.download,
                      busy: busy === 'download',
                      disabled: busy != null || asked || !song.artist,
                      onPress: () => void download(song),
                    },
                  ]
            }>
            <HeadNote bad={missing}>
              {missing
                ? said.notFound
                : found
                  ? found.likeness === 'same'
                    ? said.inLibrary
                    : said.otherCut(durationLabel(found.track.durationSec))
                  : asked
                    ? said.queued
                    : said.notInLibrary}
            </HeadNote>
          </MediaHead>
        ) : null
      }
      items={reading ? null : []}
      error={
        song || reading
          ? null
          : outside?.kind === 'unsupported'
            ? said.onlySongs(outside.service)
            : answered?.failed && service
              ? said.notReached(service)
              : said.unreadable
      }
      onRetry={answered?.failed ? () => setTries((n) => n + 1) : undefined}
      // Come from YouTube Music or Spotify: once, that their links can open here when tapped too.
      footer={outside ? <ForeignLinksNote /> : null}
    />
  );
}
