import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ProgressBar } from '../ProgressBar';
import { Busy } from '../Busy';

import { AlertIcon, CrossIcon, InfoIcon, RefreshIcon, SettingsIcon } from '../Icons';
import { Button } from '../Button';
import { ControlIcon, ControlRow, controlFace, usePaneFace } from '../ControlBar';
import { Pressable } from '../Pressable';
import { SlideToRefresh } from './SlideToRefresh';
import { useDiscoverIds, useDiscoverStatus } from './hooks';
import { statusLine, type StatusLine } from './show';
import { useDiscoverActions } from '../../lib/discover/DiscoverProvider';
import { useT } from '../../lib/i18n/index';
import { makeStyles, useColours, usePressed } from '../../lib/theme/index';
import { DISABLED, ICON_SMALL, LEADING, SPACE, TYPE } from '../../lib/theme/measures';
import { useLandscape } from '../../lib/ui/layout';

/**
 * How tall the header is, which the list has to know to say where its rows
 * are without measuring them.
 *
 * Worked out and not measured, so it is right on the first draw. The line
 * of status is there only while it has something to say ([saying]), and
 * grows with the size of writing the phone is set to, up to half as large
 * again, since it is the one part that is a sentence; past that its two
 * lines shorten instead.
 */
export function discoverHeaderHeight(fontScale: number, saying: boolean): number {
  return statusHeight(fontScale, saying);
}

const statusHeight = (fontScale: number, saying: boolean) =>
  saying ? Math.round(12 + 34 * Math.min(Math.max(fontScale, 1), 1.5)) : 0;

/**
 * Discover's row on the bar along the top of Search, held there while the
 * list scrolls under it: when the list was made, the way to a new one, and
 * the two signs for what Discover is and its settings, each opening a card
 * over the list (24 Nov, Kayra). Its name over the list went with it: the
 * tab says what this is.
 */
export function DiscoverBar({ onAbout, onSettings }: { onAbout: () => void; onSettings: () => void }) {
  const status = useDiscoverStatus();
  const hasList = useDiscoverIds().length > 0;
  const { refresh } = useDiscoverActions();
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  // On the top bar's pane, a light fill and no edge of its own (`OnPane`).
  const pane = usePaneFace();
  const pressed = usePressed();
  const said = t.discover;
  const landscape = useLandscape();
  const building = status.building !== null;
  /*
    While a new list is being got ready the track is not to be slid: what
    sliding it would do then is show what is ready of it, and the track
    saying "refresh" for that read as a second refresh. Once some of it is
    ready, the track is that instead, at a touch ("Show it now").
  */
  const preparing = status.preparing !== null;
  const showable = (status.preparing?.ready ?? 0) > 0;
  const updated = status.updatedAt
    ? said.panel.updated(t.format.dateTime(new Date(status.updatedAt)))
    : said.header.notYet;

  const refreshing = hasList ? (
    <SlideToRefresh
      onRefresh={refresh}
      disabled={building || (preparing && !showable)}
      ready={preparing && showable ? said.status.showNow : null}
    />
  ) : (
    <Pressable
      android_ripple={pressed}
      accessibilityRole="button"
      accessibilityState={{ disabled: building, busy: building }}
      disabled={building}
      style={[styles.refresh, pane?.face, building && styles.off]}
      onPress={refresh}>
      {building ? <Busy size={ICON_SMALL} color={c.textMuted} /> : <RefreshIcon size={ICON_SMALL} color={c.text} />}
      <Text style={styles.refreshLabel} numberOfLines={1}>
        {said.panel.refresh}
      </Text>
    </Pressable>
  );
  const about = <ControlIcon icon={(size, ink) => <InfoIcon size={size} color={ink} />} label={said.header.about} onPress={onAbout} />;
  const settings = <ControlIcon icon={(size, ink) => <SettingsIcon size={size} color={ink} />} label={said.header.settings} onPress={onSettings} />;
  if (landscape) {
    /*
      Sideways one row, as tall as every other share of the bar's one row:
      the track and its two signs, without the line of when the list was
      made, which as a second row made the whole bar twice as tall (27 Nov,
      Kayra). What the list is says when it was made.
    */
    return (
      <ControlRow>
        <View style={styles.grow}>{refreshing}</View>
        {about}
        {settings}
      </ControlRow>
    );
  }
  return (
    <>
      {/*
        A button that looks like one, only while there is no list to lose.
        With one, a touch that was a slip took the whole of it away: a new one
        then comes by sliding a knob along a track (`SlideToRefresh`). Either
        the width of the bar, in a row of its own, so that what it says is
        never cut short in any language; over the line of when the list was
        made, the bar's first row under the switch of screens (24 Nov, Kayra).
      */}
      {refreshing}
      <ControlRow>
        {/* Whole, on one line, with the hour: not broken after the day as it was beside the track (24 Nov, Kayra). */}
        <Text style={styles.updated} numberOfLines={1} maxFontSizeMultiplier={1.4}>
          {updated}
        </Text>
        {about}
        {settings}
      </ControlRow>
    </>
  );
}

/**
 * What stands over the list: one line for whatever it is doing, there only
 * while it says something.
 *
 * Kept empty the rest of the time, so that the list never moved under the
 * finger as a status came and went, it was a band of nothing between the
 * heading and the songs for most of the time the screen was open; the list
 * now moves down a line when there is something to say, which is mostly as
 * a new one is begun.
 *
 * It listens for the list's state and nothing else, and is not the list's
 * parent, so a status changing draws this again and no row.
 */
export function DiscoverHeader() {
  const status = useDiscoverStatus();
  const { fontScale } = useWindowDimensions();
  const styles = useStyles();
  const line = statusLine(status);
  return (
    <View style={[styles.status, { height: statusHeight(fontScale, line.kind !== 'none') }]}>
      <Status line={line} />
    </View>
  );
}

/** The one line of status: what is wrong, what is being done, or what is being waited for. */
function Status({ line }: { line: StatusLine }) {
  const { refresh, findMore, dismiss } = useDiscoverActions();
  const t = useT();
  const c = useColours();
  const styles = useStyles();
  const pressed = usePressed();
  if (line.kind === 'none') return null;

  if (line.kind === 'problem') {
    return (
      <View style={styles.statusRow}>
        {/* A shape as well as a colour: red writing alone says nothing to somebody who is not shown red. */}
        <AlertIcon size={16} color={c.danger} />
        <Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={styles.problem} numberOfLines={2} maxFontSizeMultiplier={1.5}>
          {line.text}
        </Text>
        {line.action ? (
          <Button
            kind="secondary"
            size="small"
            shape="pill"
            label={line.action === 'findMore' ? t.discover.header.findMore : t.common.retry}
            onPress={line.action === 'findMore' ? findMore : refresh}
          />
        ) : null}
        <Pressable
          android_ripple={pressed}
          accessibilityRole="button"
          accessibilityLabel={t.discover.header.dismiss}
          hitSlop={DISMISS_SLOP}
          style={styles.dismiss}
          onPress={() => dismiss('problem')}>
          <CrossIcon size={14} color={c.textMuted} />
        </Pressable>
      </View>
    );
  }

  const fraction = line.kind === 'waiting' ? null : line.fraction;
  return (
    <View style={styles.statusColumn}>
      <View style={styles.statusRow}>
        {line.kind === 'building' && fraction === null ? <Busy size={14} color={c.textMuted} /> : null}
        <Text
          // Said when it changes, and politely: it is news of work in hand, not an alarm.
          accessibilityLiveRegion={line.kind === 'waiting' ? 'none' : 'polite'}
          style={styles.statusText}
          numberOfLines={2}
          maxFontSizeMultiplier={1.5}>
          {line.text}
        </Text>
      </View>
      {/* How far along, where that is known: so many artists asked about of so many, so many songs in of so many. */}
      {fraction !== null ? (
        <ProgressBar value={fraction} />
      ) : null}
    </View>
  );
}

/* How much further than it is drawn the cross that puts a problem away takes a touch: the 48 a finger is owed. */
const DISMISS_SLOP = { top: 10, bottom: 10, left: 8, right: 12 };

const useStyles = makeStyles((c) => StyleSheet.create({
  // Sideways, the track: what the two signs beside it leave.
  grow: { flex: 1, minWidth: 0 },
  updated: { flex: 1, minWidth: 0, color: c.textMuted, fontSize: TYPE.hint },
  // The face every control on the bar has (`controlFace`), with what it does in the middle of it.
  refresh: { ...controlFace(c), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACE.s },
  refreshLabel: { color: c.text, fontSize: TYPE.small, fontWeight: '600' },
  off: { opacity: DISABLED },

  status: { justifyContent: 'center', paddingHorizontal: SPACE.l },
  statusColumn: { gap: SPACE.xs },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: SPACE.s },
  statusText: { flex: 1, minWidth: 0, color: c.textMuted, fontSize: TYPE.hint, lineHeight: LEADING.hint },
  problem: { flex: 1, minWidth: 0, color: c.danger, fontSize: TYPE.hint, lineHeight: LEADING.hint },
  dismiss: { width: 28, height: 32, alignItems: 'center', justifyContent: 'center' },
}));
