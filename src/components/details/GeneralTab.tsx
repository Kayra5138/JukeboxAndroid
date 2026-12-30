import { useCallback, useEffect, useRef, useState } from 'react';
import { Note } from '../Note';
import { LookUpBar } from './LookUpBar';
import { coverAtStep, SPACE, TYPE } from '../../lib/theme/measures';
import { Button, TextButton } from '../Button';
import { Image } from '../Picture';
import {
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Pressable } from '../Pressable';

import JukeboxAudio from '../../../modules/jukebox-audio';
import { Field, FormScroll } from '../FormScroll';
import { saveCredit } from '../../lib/db/credits';
import { listeningFor, type TrackListening } from '../../lib/db/history';
import {
  forgetMetadata,
  readArtwork,
  readMetadata,
  saveMetadata,
  type TrackMetadata,
} from '../../lib/db/metadata';
import { tagsFor } from '../../lib/db/tags';
import { canWriteFiles, lineFor, writable, writeToFiles } from '../../lib/filetags';
import { afterSaved, writeEditsOn } from '../../lib/filetags/auto';
import { useUnsavedBack } from './unsaved';
import { formatDateTime } from '../../lib/format/date';
import { useT, type Strings } from '../../lib/i18n/index';
import { useTrackArtwork } from '../../lib/media/artwork';
import { isStandIn } from '../../lib/media/standIns';
import { artworkChanged } from '../../lib/media/artworkEvents';
import { spreadCovers } from '../../lib/media/coverSpread';
import { recordCover } from '../../lib/media/siblingCover';
import type { EnrichedTrack } from '../../lib/media/enriched';
import { oneWithMetadata } from '../../lib/media/merge';
import { fieldsOf, manualEntry, type Fields } from '../../lib/metadata/edit';
import { isStoredCover } from '../../lib/metadata/covers';
import { isAbortError } from '../../lib/metadata/http';
import { noteError } from '../../lib/support/errorLogStore';
import { usePlayerState } from '../../lib/player/PlayerProvider';
import { lookUpGeneral, numberComplaint, recordCoverUrl, type FoundGeneral } from '../../lib/metadata/single';
import { foldForMatch } from '../../lib/metadata/text';
import { libraryState } from '../../lib/library/index';
import { makeStyles, useColours, usePressed } from '../../lib/theme/index';
import type { Track } from '../../lib/types';
import { useShared } from './styles';
import { useAnnounce } from '../../lib/ui/announce';
import { haptic } from '../../lib/ui/haptics';

const FIELDS: { key: keyof Fields; number?: 'year' | 'place' }[] = [
  { key: 'title' },
  { key: 'artist' },
  { key: 'albumArtist' },
  { key: 'album' },
  { key: 'year', number: 'year' },
  { key: 'trackNumber', number: 'place' },
  { key: 'discNumber', number: 'place' },
];

/**
 * What the cover is going to be once this is saved.
 *
 * Kept apart from the cover there is, because a picture chosen and then
 * thought better of must leave the old one exactly where it was.
 */
type Cover = { kind: 'kept' } | { kind: 'chosen'; uri: string } | { kind: 'removed' };

/** How many songs of the record called [album] the library has, for the pressing of it a catalogue sells. */
function tracksOfRecord(album: string | null): number {
  const state = libraryState();
  if (!album || state.kind !== 'library') return 1;
  const name = foldForMatch(album);
  return state.tracks.filter((track) => track.album != null && foldForMatch(track.album) === name).length || 1;
}

const SOURCE_NAMES = { musicbrainz: 'MusicBrainz', itunes: 'Apple' } as const;

function formatDuration(seconds: number, t: Strings): string {
  if (seconds <= 0) return t.details.general.unknown;
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function formatListened(seconds: number, t: Strings): string {
  const said = t.details.general;
  if (seconds < 60) return said.listenedSeconds(Math.round(seconds));
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return said.listenedMinutes(minutes);
  return said.listenedHours(Math.floor(minutes / 60), minutes % 60);
}

function formatPlayed(timestamp: number | null, t: Strings): string {
  return timestamp ? formatDateTime(new Date(timestamp), t) : t.details.general.never;
}

function cameFrom(stored: TrackMetadata | null, t: Strings): string {
  const from = t.details.general.from;
  if (!stored) return from.notLookedUp;
  if (stored.status === 'manual') return from.yourEdit;
  if (stored.status === 'not_found') return from.notFound;
  return stored.source === 'itunes' ? 'Apple' : stored.source === 'musicbrainz' ? 'MusicBrainz' : (stored.source ?? from.lookup);
}

function Row({ label, value }: { label: string; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

/**
 * Everything about a track that is not its tags or its words: what it is
 * called, whose it is, the record it is on, its cover — all of which can be
 * corrected — and, below, what the phone knows of the file and of how it has
 * been listened to, which cannot.
 *
 * Nothing here is written until Save. A lookup fills the fields in and stops,
 * because a catalogue can come back with another recording of the same song
 * and the person looking at it is the one who can tell.
 *
 * Save writes to the app's own database and never to the song. Putting what
 * is saved into the file itself is a separate button further down, pressed on
 * purpose, and nothing else on this screen does it.
 */
export function GeneralTab({
  track,
  shown: merged,
  onChanged,
}: {
  /** As the library reads it, before anything looked up or typed is laid over it. */
  track: Track;
  /** The same track as the app shows it, which is what Write to file writes. */
  shown: EnrichedTrack;
  /** Told after a save or a discard, so whatever shows the track can read it again. */
  onChanged: () => void;
}) {
  const [stored, setStored] = useState<TrackMetadata | null>(null);
  const [fields, setFields] = useState<Fields>(() => fieldsOf(track, null));
  const [cover, setCover] = useState<Cover>({ kind: 'kept' });
  /** The cover the app holds for the track: its row's own, or one its record gave it. */
  const [held, setHeld] = useState<string | null>(null);
  /** The file's own picture, for showing what removing the cover would leave. */
  const [embedded, setEmbedded] = useState<string | null>(null);
  const [listening, setListening] = useState<TrackListening | null>(null);
  const [looking, setLooking] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  // Said aloud when it appears: it comes up where nobody's attention is, after a press elsewhere.
  useAnnounce(note?.text);
  const [writing, setWriting] = useState(false);
  /** What became of the last Write to file, kept apart from what Save says. */
  const [fileNote, setFileNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const { current: playing } = usePlayerState();
  // Its cover, if it has one: the paper sleeve standing in for none is not one to choose over or take off.
  const drawn = useTrackArtwork(track);
  const current = isStandIn(drawn) ? null : drawn;
  const search = useRef<AbortController | null>(null);
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const shared = useShared();
  const pressed = usePressed();
  const said = t.details.general;

  useEffect(() => () => search.current?.abort(), []);

  /** Reads the track again from what is stored, dropping whatever was typed. */
  const reset = useCallback(() => {
    const row = readMetadata(track.id);
    setStored(row);
    setHeld(readArtwork(track.id));
    setFields(fieldsOf(track, row));
    setCover({ kind: 'kept' });
  }, [track]);

  // Keyed on the id and not on the track: the screen reads the track again
  // after every save, and a new object for the same file must not throw away
  // what is being typed in the other fields.
  useEffect(() => {
    reset();
    setListening(listeningFor(track.id));
    setNote(null);
    setFileNote(null);
    let cancelled = false;
    void JukeboxAudio.getEmbeddedArtworkAsync(track.id)
      .then((uri) => {
        if (!cancelled) setEmbedded(uri);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track.id]);

  const set = (key: keyof Fields, value: string) =>
    setFields((before) => ({ ...before, [key]: value }));

  const shown =
    cover.kind === 'chosen' ? cover.uri : cover.kind === 'removed' ? embedded : current;
  // Only a cover of the app's own can be taken off — its row's, or one the
  // rest of the record gave it. The picture inside the file is the file's,
  // and taking one out of a file is not something this app does.
  const removable =
    cover.kind === 'chosen' ||
    (cover.kind === 'kept' && (Boolean(stored?.artworkUrl) || isStoredCover(held)));

  const complaints = FIELDS.map((field) =>
    field.number ? numberComplaint(fields[field.key], field.number, t) : null
  );
  const valid = complaints.every((complaint) => complaint == null);

  const pick = useCallback(async () => {
    try {
      const picked = await JukeboxAudio.pickImageAsync?.();
      // Null is backing out of the gallery, which changes nothing.
      if (picked) {
        setCover({ kind: 'chosen', uri: picked });
        setNote({ text: said.coverChosen });
      }
    } catch (error) {
      setNote({
        text: error instanceof Error ? error.message : t.common.pictureFailed,
        bad: true,
      });
    }
  }, [said]);

  // A cover of the app's own on this track, saved or about to be.
  const hasCover =
    cover.kind === 'chosen' ||
    (cover.kind === 'kept' && (isStoredCover(stored?.artworkUrl) || isStoredCover(held)));

  const lookUp = useCallback(async () => {
    search.current?.abort();
    const controller = new AbortController();
    search.current = controller;
    setLooking(true);
    setNote(null);
    try {
      /*
        What a catalogue said, put into the fields and the cover: Apple's as
        soon as it is in, and both together once MusicBrainz has answered
        too (4 Dec, Kayra: the whole lookup waited on MusicBrainz, fifteen to
        thirty seconds). The cover is looked for once, by whichever came first.
      */
      let coverDone = false;
      const fill = async (found: FoundGeneral): Promise<boolean> => {
        if (found.credit) saveCredit(found.credit.text, found.credit.oneArtist);

        // Only what the catalogues had. A field they said nothing about keeps
        // what was in it, rather than being emptied by a silence.
        setFields((before) => ({
          title: found.title ?? before.title,
          artist: found.artist ?? before.artist,
          // The album artist goes with the album it is the artist of: a record
          // found is found with its artist, and one not found leaves both.
          albumArtist: found.album ? (found.albumArtist ?? before.albumArtist) : before.albumArtist,
          album: found.album ?? before.album,
          year: found.year != null ? String(found.year) : before.year,
          trackNumber: found.trackNumber != null ? String(found.trackNumber) : before.trackNumber,
          discNumber: found.discNumber != null ? String(found.discNumber) : before.discNumber,
        }));

        /*
          The cover the rest of the record has, before the one that came with
          this answer. A catalogue sells one song on several releases and each
          has its own picture, so the one it happened to answer with can be the
          single's while every other track of the album wears the album's.
          Asked about the album as it now stands in the field, which is the one
          just found where there was one and what was typed where there was not.

          Only ever to fill a gap. A track that has a cover saved, or one just
          picked and not saved yet, is not offered its neighbours' in place of
          it: somebody put that cover there.
        */
        const album = found.album ?? (fields.album.trim() || null);
        const albumArtist = found.album
          ? (found.albumArtist ?? (fields.albumArtist.trim() || null))
          : fields.albumArtist.trim() || null;
        const artist = found.artist ?? (fields.artist.trim() || null);
        const shared = hasCover || coverDone
          ? null
          : await recordCover(album, albumArtist, artist, track.id).catch(() => null);
        if (controller.signal.aborted) return false;
        if (shared) {
          setCover({ kind: 'chosen', uri: shared });
          coverDone = true;
        } else if (!coverDone && found.artworkUrl && JukeboxAudio.downloadArtworkAsync) {
          const uri = await JukeboxAudio.downloadArtworkAsync(found.artworkUrl).catch(() => null);
          if (controller.signal.aborted) return false;
          if (uri) {
            setCover({ kind: 'chosen', uri });
            coverDone = true;
          }
        }
        return true;
      };
      // Asked about what is in the fields, not about what is stored: fixing a
      // misspelt artist and looking again is the whole use of having both here.
      let early: Promise<boolean> | null = null;
      const found = await lookUpGeneral(
        {
          ...track,
          title: fields.title.trim() || track.title,
          artist: fields.artist.trim() || null,
          album: fields.album.trim() || null,
        },
        controller.signal,
        undefined,
        (first) => {
          setNote({ text: said.stillAsking });
          early = fill(first);
        }
      );
      if (controller.signal.aborted) return;
      // Apple's, still being put in, finished before both are.
      if (early) await early;
      if (controller.signal.aborted) return;
      if (!found) {
        haptic('results', 'reject');
        setNote({ text: said.nothingFound, bad: true });
        return;
      }
      if (!(await fill(found))) return;
      /*
        No catalogue sold a cover with the song and the record's other songs
        had none: the record's own, by its name and then by the release group
        MusicBrainz found it on (`recordCoverUrl`; 13 Dec, Kayra, the same on
        the computer). Only into a gap, as above.
      */
      if (!coverDone && !hasCover && JukeboxAudio.downloadArtworkAsync) {
        const album = found.album ?? (fields.album.trim() || null);
        const by = (found.album ? found.albumArtist : null) ?? found.artist ?? (fields.artist.trim() || null);
        const url = await recordCoverUrl(album, by, tracksOfRecord(album), found.releaseGroup, controller.signal).catch(() => null);
        if (controller.signal.aborted) return;
        const uri = url ? await JukeboxAudio.downloadArtworkAsync(url).catch(() => null) : null;
        if (controller.signal.aborted) return;
        if (uri) {
          setCover({ kind: 'chosen', uri });
          coverDone = true;
        }
      }

      haptic('results', 'confirm');
      setNote({
        text: said.found(found.sources.map((source) => SOURCE_NAMES[source]), coverDone),
      });
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) return;
      haptic('results', 'reject');
      setNote({ text: t.details.searchFailed, bad: true });
      noteError('lookup', error);
    } finally {
      if (!controller.signal.aborted) setLooking(false);
    }
  }, [track, fields.title, fields.artist, fields.album, fields.albumArtist, hasCover, t, said]);

  const save = useCallback(() => {
    if (!valid) return;
    haptic('results', 'confirm');
    const kept = readMetadata(track.id);
    saveMetadata({
      // The tags have a tab of their own and are not this one's to change. The
      // genre is the first of them, so it is read rather than carried over.
      ...manualEntry(track, kept, fields, tagsFor(track.id)[0]?.tag ?? null),
      artworkUrl:
        cover.kind === 'chosen'
          ? cover.uri
          : cover.kind === 'removed'
            ? null
            : (kept?.artworkUrl ?? null),
      // Taken off on purpose, so nothing hands it back from the rest of the
      // record; chosen again, and that is over.
      coverRemovedAt:
        cover.kind === 'removed' ? Date.now() : cover.kind === 'chosen' ? null : (kept?.coverRemovedAt ?? null),
    });
    artworkChanged();
    reset();
    setNote({ text: t.common.saved });
    onChanged();
    // A cover chosen goes to the tracks of the record that have none, and a
    // track moved onto a record by its name takes the record's.
    void spreadCovers({ trackIds: [track.id] });
    // Into the file as well, where somebody has asked for that to happen on
    // Save: what it says comes under the button that would have done it.
    if (writeEditsOn() && writable(track)) {
      void (async () => {
        setWriting(true);
        setFileNote(null);
        try {
          const result = (await afterSaved([track.id]))?.[0]?.result;
          // Save has been felt already; only a write that went wrong is felt again.
          if (result?.status === 'failed') haptic('results', 'reject');
          setFileNote(
            result
              ? { text: lineFor(result, t), bad: result.status === 'failed' || result.status === 'skipped' }
              : { text: said.nothingWritten }
          );
          if (result?.status === 'written') onChanged();
        } catch (error) {
          haptic('results', 'reject');
          setFileNote({ text: error instanceof Error ? error.message : said.couldNotWrite, bad: true });
        } finally {
          setWriting(false);
        }
      })();
    }
  }, [valid, track, fields, cover, reset, onChanged, t, said]);

  const discard = useCallback(() => {
    // The row and nothing else. The tags are edited in their own tab, and
    // what is listened to is not an edit.
    forgetMetadata([track.id], true);
    artworkChanged();
    reset();
    setNote({ text: said.editGone });
    onChanged();
    // Back on the record the file names, which may have a cover for it.
    void spreadCovers({ trackIds: [track.id] });
  }, [track.id, reset, onChanged, said]);

  // Anything typed or chosen and not yet saved. What goes into the file is
  // what is saved, so with this true the fields on screen and the file would
  // end up saying different things, and the button waits for Save.
  const asSaved = fieldsOf(track, stored);
  const unsaved =
    cover.kind !== 'kept' || FIELDS.some((field) => fields[field.key] !== asSaved[field.key]);
  useUnsavedBack(unsaved, reset, 'general');

  /**
   * Writes what the app shows for this track into the file.
   *
   * The system asks first. Backing out of that is not an error and changes
   * nothing, and is said as plainly as a write is.
   */
  const writeFile = useCallback(async () => {
    setWriting(true);
    setFileNote(null);
    try {
      // Read again rather than taken from what this screen was given: pressed
      // right after Save, that is still the track from before it.
      const now = oneWithMetadata(track);
      const outcomes = await writeToFiles([now], { playingId: playing?.id ?? null });
      const result = outcomes?.[0]?.result;
      if (!result) {
        setFileNote({ text: said.nothingWritten });
        return;
      }
      if (result.status === 'written') haptic('results', 'confirm');
      else if (result.status === 'failed' || result.status === 'skipped') haptic('results', 'reject');
      setFileNote({ text: lineFor(result, t), bad: result.status === 'failed' || result.status === 'skipped' });
      // The file's own tags are different now, and the rows below show them.
      if (result.status === 'written') onChanged();
    } catch (error) {
      haptic('results', 'reject');
      setFileNote({
        text: error instanceof Error ? error.message : said.couldNotWrite,
        bad: true,
      });
    } finally {
      setWriting(false);
    }
  }, [track, merged, playing?.id, onChanged, t, said]);

  return (
    <FormScroll contentContainerStyle={shared.content}>
      <View style={styles.coverRow}>
        <Pressable accessibilityRole="button" onPress={() => void pick()} accessibilityLabel={said.chooseCoverLabel}>
          {/* The paper sleeve where there is none: never a blank, but not a cover to take off. */}
          {shown || isStandIn(drawn) ? (
            <Image source={{ uri: (shown || drawn)! }} style={styles.cover} contentFit="cover" />
          ) : (
            <View style={[styles.cover, styles.coverEmpty]}>
              <Text style={styles.coverEmptyLabel}>{said.noCover}</Text>
            </View>
          )}
        </Pressable>
        <View style={styles.coverActions}>
          <Button kind="secondary" label={said.chooseFromGallery} onPress={() => void pick()} />
          {removable ? <Button kind="secondary" label={said.removeCover} onPress={() => setCover({ kind: 'removed' })} /> : null}
          {cover.kind !== 'kept' ? <TextButton label={said.keepCover} onPress={() => setCover({ kind: 'kept' })} /> : null}
        </View>
      </View>

      {/* Nothing changed, nothing to save: saving it anyway would mark the
          track as corrected by hand and keep lookups off it for good. */}
      <LookUpBar
        looking={looking}
        onLookUp={() => void lookUp()}
        onSave={save}
        canSave={valid && unsaved}
        note={note}
        hints={[said.lookUpHint, said.saveHint]}
        after={stored?.status === 'manual' ? <Button kind="secondary" label={said.discard} style={styles.discard} onPress={discard} /> : null}
      />

      {FIELDS.map((field, index) => (
        <View key={field.key} style={shared.field}>
          <Text style={shared.label}>{t.format.upper(said.fields[field.key])}</Text>
          <Field
            // The name over the box is a line of its own to the eye; a screen
            // reader on the box would otherwise say only what is in it.
            accessibilityLabel={said.fields[field.key]}
            value={fields[field.key]}
            onChangeText={(value) => set(field.key, value)}
            keyboardType={field.number ? 'number-pad' : 'default'}
            autoCapitalize="words"
            autoCorrect={false}
          />
          {complaints[index] ? <Note tone="warn">{complaints[index]}</Note> : null}
        </View>
      ))}

      {/* Not drawn at all where it cannot be done: Android 10, or a build of
          the native side from before it could. */}
      {canWriteFiles() ? (
        <>
          <Text style={shared.section}>{t.format.upper(said.inFile)}</Text>
          {writable(track) ? (
            <>
              <Button
                kind="secondary"
                label={said.writeToFile}
                accessibilityLabel={said.writeLabel}
                busy={writing}
                disabled={unsaved}
                style={styles.fileButton}
                onPress={() => void writeFile()}
              />
              <Text style={shared.hint}>{unsaved ? said.saveFirst : said.writeHint}</Text>
            </>
          ) : (
            <Text style={shared.hint}>{said.cannotWrite}</Text>
          )}
          {fileNote ? (
            <Note tone={fileNote.bad ? 'bad' : 'good'}>
              {fileNote.text}
            </Note>
          ) : null}
        </>
      ) : null}

      {listening ? (
        <>
          <Text style={shared.section}>{t.format.upper(said.listening)}</Text>
          <Row label={said.timesPlayed} value={t.format.number(listening.playCount)} />
          <Row label={said.playedToEnd} value={t.format.number(listening.completedCount)} />
          <Row label={said.timeSpent} value={formatListened(listening.totalSeconds, t)} />
          <Row label={said.firstPlayed} value={formatPlayed(listening.firstPlayed, t)} />
          <Row label={said.lastPlayed} value={formatPlayed(listening.lastPlayed, t)} />
        </>
      ) : null}

      <Text style={shared.section}>{t.format.upper(said.file)}</Text>
      <Row label={said.name} value={track.filename ?? said.unknown} />
      <Row label={said.folder} value={track.folder ?? said.unknown} />
      <Row label={said.length} value={formatDuration(track.durationSec, t)} />
      <Row label={said.detailsFrom} value={cameFrom(stored, t)} />
    </FormScroll>
  );
}

const useStyles = makeStyles((c) => StyleSheet.create({
  coverRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.l },
  cover: { width: 124, height: 124, borderRadius: coverAtStep(c.radius, 10) },
  coverEmpty: {
    backgroundColor: c.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.border,
  },
  coverEmptyLabel: { color: c.textMuted, fontSize: TYPE.small },
  coverActions: { flex: 1, gap: SPACE.s, alignItems: 'flex-start' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: SPACE.l, paddingVertical: SPACE.s },
  rowLabel: { color: c.textMuted, fontSize: TYPE.small },
  rowValue: { color: c.text, fontSize: TYPE.small, flexShrink: 1, textAlign: 'right' },
  fileButton: { alignSelf: 'flex-start', alignItems: 'center', minWidth: 132 },
  discard: { alignSelf: 'flex-start' },
}));
