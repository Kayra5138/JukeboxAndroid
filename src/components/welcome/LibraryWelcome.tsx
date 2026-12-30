import { useEffect, useState } from 'react';
import { LEADING, SPACE, TYPE } from '../../lib/theme/measures';
import { ProgressBar } from '../ProgressBar';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Pressable } from '../Pressable';
import { TipCard } from './TipCard';
import { barWashOf } from '../../lib/theme/effects';
import { glassOf } from '../../lib/theme/Veil';
import { readSetting, SETTINGS, writeSetting } from '../../lib/db/index';
import { metadataSummary } from '../../lib/db/metadata';
import { useT } from '../../lib/i18n/index';
import { useCopies } from '../../lib/library/copiesStore';
import { lookUpWholeLibrary, useBulkLookup } from '../../lib/metadata/bulk';
import { answered, parseOffer, shouldOffer } from '../../lib/metadata/offer';
import { makeStyles, outlined, usePressed } from '../../lib/theme/index';
import { haptic } from '../../lib/ui/haptics';
import { useTip } from '../../lib/ui/tipsStore';
import { useWelcomeShown } from '../../lib/ui/welcomeStore';
import { Button } from '../Button';

/**
 * What the library says to a newcomer, under the line that counts its tracks:
 * at most one thing at a time, and usually nothing.
 *
 *  - while a lookup is running, wherever it was begun, a line saying how far
 *    it has got, which opens the Tags screen where it can be stopped;
 *  - on the first start with music worth looking up, the offer to look it up
 *    (`metadata/offer.ts` has when, and when not again);
 *  - once that is answered, that a history from another app can be brought
 *    in, with the way to its page (2 Dec, Kayra);
 *  - then the tip about held and pulled rows;
 *  - and after all of those, a quiet line when some songs are in the library
 *    twice, which opens the screen where the copies can be cleaned up.
 *
 * [tracks] is how many the library holds, and [confirmed] whether the device
 * has said so in this run of the app: a library remembered from the last run
 * is not asked about, since the offer counts what is still to be done.
 */
export function LibraryWelcome({ tracks, confirmed }: { tracks: number; confirmed: boolean }) {
  const t = useT();
  const styles = useStyles();
  const pressed = usePressed();
  const router = useRouter();
  const bulk = useBulkLookup();
  const tip = useTip('library');
  const history = useTip('history');
  const running = bulk.progress !== null;
  /** How many tracks the offer is about, while it stands; null when there is none. */
  const [offer, setOffer] = useState<number | null>(null);

  /*
    Not while the first start's screen is up, and read again once it is put
    away: asked for from Settings, it has just made the offer stand again.
  */
  const welcoming = useWelcomeShown();

  // Read in an effect and not while drawing: it is the database, twice.
  useEffect(() => {
    setOffer(confirmed && tracks > 0 && !running && !welcoming ? offerNow(tracks) : null);
  }, [confirmed, running, tracks, welcoming]);

  const answer = (accepted: boolean) => {
    haptic('choices', 'click');
    setOffer(null);
    keepAnswer(accepted, tracks);
    if (accepted) void lookUpWholeLibrary();
  };

  if (bulk.progress) {
    const { done, total } = bulk.progress;
    /*
      Said aloud as it moves, for somebody who started the lookup and cannot
      see the bar fill: but in tenths of the way, not track by track. The count
      changes every second or so, and a reader told each time would talk over
      everything else for as long as the run lasted.
    */
    const heard = total === 0 ? 0 : Math.floor((Math.floor((done / total) * 10) * total) / 10);
    const counted = done >= total ? total : Math.min(heard, done);
    // What the run is finding, in so many words: covers alone and lyrics
    // are runs somebody started on purpose, and are named for what they are.
    const said = (count: number) =>
      total === 0
        ? t.welcome.progress.starting
        : bulk.album != null
          ? t.welcome.progress.album(bulk.album.name, count, total)
          : bulk.kind === 'covers'
            ? t.welcome.progress.covers(count, total)
            : bulk.kind === 'lyrics'
              ? t.welcome.progress.lyrics(count, total)
              : t.welcome.progress.counting(count, total);
    const spoken = said(counted);
    return (
      <Pressable
        android_ripple={pressed}
        accessibilityRole="button"
        accessibilityLabel={spoken}
        accessibilityHint={t.welcome.progress.hint}
        accessibilityLiveRegion="polite"
        // A line of small writing over a thin bar; this is a finger's height to press.
        hitSlop={PROGRESS_SLOP}
        style={styles.progress}
        onPress={() => router.push('/metadata')}>
        <Text style={styles.progressText} numberOfLines={1}>
          {said(done)}
        </Text>
        <ProgressBar value={total === 0 ? 0 : done / total} />
      </Pressable>
    );
  }

  if (offer !== null) {
    return (
      <View style={styles.card}>
        <Text accessibilityRole="header" style={styles.heading}>
          {t.welcome.offer.heading}
        </Text>
        <Text style={styles.body}>{t.welcome.offer.body(offer)}</Text>
        <Text style={styles.small}>{t.welcome.offer.privacy}</Text>
        <View style={styles.actions}>
          <Button kind="secondary" label={t.welcome.offer.decline} onPress={() => answer(false)} />
          <Button kind="primary" label={t.welcome.offer.accept} onPress={() => answer(true)} />
        </View>
      </View>
    );
  }

  // Not while the first start's screen is up: it is said once that is put away.
  if (history.shown && !welcoming) {
    return (
      <TipCard
        text={t.welcome.tips.history}
        onDismiss={history.dismiss}
        action={{ label: t.welcome.tips.historyGo, onPress: () => router.push('/settings-history') }}
      />
    );
  }
  if (tip.shown) return <TipCard text={t.welcome.tips.library} onDismiss={tip.dismiss} />;
  /*
    The last thing, and the quietest: a line of small writing and not a
    card, since nothing is wrong and nothing has to be done today. Only
    once the device has said what the library holds, so that a song
    deleted on a computer since the last run is not counted.
  */
  if (confirmed && !welcoming) return <CopiesLine />;
  return null;
}

/**
 * How many songs the library holds more than once, where there are any.
 *
 * Apart from what is above, so that the library is gone through for copies
 * only once this line is what there is to say: asked for up there, it was
 * done before the first page of the app could be drawn.
 */
function CopiesLine() {
  const t = useT();
  const styles = useStyles();
  const pressed = usePressed();
  const router = useRouter();
  const copies = useCopies().length;
  if (copies === 0) return null;
  return (
    <Pressable
      android_ripple={pressed}
      accessibilityRole="button"
      accessibilityLabel={t.library.copies.some(copies)}
      accessibilityHint={t.library.copies.reviewHint}
      hitSlop={PROGRESS_SLOP}
      style={styles.copies}
      onPress={() => router.push('/duplicates')}>
      <Text style={styles.copiesText} numberOfLines={2}>
        {t.library.copies.some(copies)}
        {' · '}
        <Text style={styles.copiesLink}>{t.library.copies.review}</Text>
      </Text>
    </Pressable>
  );
}

/**
 * How many tracks the offer would be about, if it is to be made now; null if
 * it is not. Out here, apart from the component, for the try: the compiler
 * will not take a component with one in it.
 */
function offerNow(tracks: number): number | null {
  try {
    const kept = parseOffer(readSetting(SETTINGS.lookupOffer));
    const summary = metadataSummary();
    // Rows of files since gone can count more than there are; see the Tags screen.
    const untried = Math.max(0, tracks - summary.matched - summary.notFound - summary.manual);
    return shouldOffer({ kept, now: Date.now(), tracks, untried, running: false }) ? untried : null;
  } catch {
    // Not asked this time. The library is on screen either way.
    return null;
  }
}

function keepAnswer(accepted: boolean, tracks: number): void {
  try {
    const kept = parseOffer(readSetting(SETTINGS.lookupOffer));
    writeSetting(SETTINGS.lookupOffer, JSON.stringify(answered(kept, accepted, Date.now(), tracks)));
  } catch {
    // Unwritten, it may be asked again on the next start; nothing worse.
  }
}

const PROGRESS_SLOP = { top: 12, bottom: 12 };

const useStyles = makeStyles((c) => StyleSheet.create({
  card: {
    // Dense in a theme of glass, as the tips are: see `TipCard`.
    backgroundColor: glassOf(c) > 0 ? barWashOf(c) : c.surface,
    borderRadius: c.radius.control,
    padding: SPACE.m,
    gap: SPACE.s,
    ...outlined(c),
  },
  heading: { color: c.text, fontSize: TYPE.body, fontWeight: '600' },
  body: { color: c.textSecondary, fontSize: TYPE.small, lineHeight: LEADING.small },
  small: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: LEADING.hint },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: SPACE.s, marginTop: SPACE.xs },

  progress: { gap: SPACE.xs, paddingVertical: SPACE.xxs, borderRadius: c.radius.check },
  progressText: { color: c.textMuted, fontSize: TYPE.hint },

  copies: { paddingVertical: SPACE.xxs, borderRadius: c.radius.check },
  copiesText: { color: c.textMuted, fontSize: TYPE.hint, lineHeight: LEADING.hint },
  copiesLink: { color: c.accent, fontWeight: '600' },
}));
