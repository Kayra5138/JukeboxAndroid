import type { HistorySource } from './import.ts';

/**
 * The apps a listening history is brought in from, in the order the page
 * of the import shows them (2 Dec, Kayra): what each is called, where its
 * history is asked for, and that place's name on the link to it. Names of
 * apps and places are their own in every language.
 *
 * Last.fm has no export of its own: the place is an exporter made by its
 * listeners, the one most often pointed to, whose table `import.ts` reads.
 */
export const HISTORY_APPS = [
  { source: 'spotify', how: 'spotify', name: 'Spotify', place: 'Spotify', url: 'https://www.spotify.com/account/privacy/' },
  { source: 'youtubemusic', how: 'youtube', name: 'YouTube Music', place: 'Google Takeout', url: 'https://takeout.google.com/' },
  { source: 'applemusic', how: 'apple', name: 'Apple Music', place: 'privacy.apple.com', url: 'https://privacy.apple.com/' },
  { source: 'lastfm', how: 'lastfm', name: 'Last.fm', place: 'lastfm.ghan.nl', url: 'https://lastfm.ghan.nl/export/' },
  { source: 'listenbrainz', how: 'listenbrainz', name: 'ListenBrainz', place: 'ListenBrainz', url: 'https://listenbrainz.org/settings/export/' },
] as const satisfies readonly { source: HistorySource; how: string; name: string; place: string; url: string }[];

/** What an app a history came from is called. */
export function historyAppName(source: HistorySource): string {
  return HISTORY_APPS.find((app) => app.source === source)?.name ?? source;
}
