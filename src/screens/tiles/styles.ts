import { StyleSheet } from 'react-native';

import { BACK, BLAME, BODY_BASE, BOX, COMBO_GAP, COMBO_TALL, COMBO_WIDE, DIM, GAUGE_BASE, GAUGE_GAP, LIFE_GAP, METER, METER_LEFT, MUTED, TEXT, TONGUE_FOOT, TONGUE_TALL, TONGUE_WIDE, FIRE_FOOT, FIRE_OVER, FIRE_TALL, FIRE_WIDE } from './constants';

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BACK },
  board: { flex: 1, overflow: 'hidden' },
  rule: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: DIM },
  /*
    A wash over the picture, heaviest at the bottom.

    The keys arrive at the foot of the screen and that is where they have to be
    read quickest, so that is where the background is asked to be quietest.
  */
  settle: { backgroundColor: 'rgba(8,9,14,0.55)' },

  tile: { position: 'absolute', top: 0, height: BOX },
  body: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BODY_BASE,
    overflow: 'hidden',
    transformOrigin: ['50%', '100%', 0],
  },
  /*
    The gauge, and the room around it.

    Inset as a share rather than in points, because the bar it sits in is
    stretched: a margin given in points would be multiplied by however many
    rows long the hold is, and come out ten times bigger on a long one than on
    a short one.
  */
  gauge: {
    position: 'absolute',
    left: '40%',
    width: '20%',
    bottom: GAUGE_GAP,
    height: GAUGE_BASE,
    borderRadius: 3,
    backgroundColor: 'rgba(0,0,0,0.42)',
    overflow: 'hidden',
    transformOrigin: ['50%', '100%', 0],
  },
  gaugeFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.95)',
    transformOrigin: ['50%', '100%', 0],
  },
  underside: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  spark: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  /*
    Built the way the body is -- one fixed height, stretched from the foot --
    so it covers a hold of any length without layout being asked.
  */
  crown: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BODY_BASE,
    backgroundColor: 'rgba(255,255,255,0.95)',
    transformOrigin: ['50%', '100%', 0],
  },

  hud: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  // The points, and how far through under them, each with its own room so that neither is drawn over the other (29 Dec, Kayra).
  middle: { flex: 1, gap: 5 },
  points: { textAlign: 'center', color: TEXT, fontSize: 18, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  lives: { flexDirection: 'row', gap: LIFE_GAP },

  // The combo, under the line along the top: its bar with what it multiplies the points by, and the count under it.
  combo: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  comboRow: { justifyContent: 'center', height: COMBO_TALL },
  // Beside the bar and not in its line, so that the bar stays in the middle.
  comboTimes: { position: 'absolute', left: COMBO_WIDE + COMBO_GAP, fontSize: 18, lineHeight: 24, fontWeight: '800', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  comboTrack: { width: COMBO_WIDE, height: 12, justifyContent: 'center' },
  comboGlow: { position: 'absolute', left: -8, right: -8, top: -7, bottom: -7, borderRadius: 14 },
  comboBar: { height: 12, borderRadius: 6, overflow: 'hidden' },
  comboFill: { width: COMBO_WIDE, height: 12, borderRadius: 6, overflow: 'hidden' },
  comboColours: { flexDirection: 'row', width: COMBO_WIDE * 2, height: 12 },
  comboHalf: { width: COMBO_WIDE, height: 12 },
  comboSheen: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 26, backgroundColor: 'rgba(255,255,255,0.45)' },
  comboSpark: { position: 'absolute', left: 0, top: 4 },
  comboRing: { position: 'absolute', top: COMBO_TALL - 6, width: 90, height: 90, borderRadius: 45, borderWidth: 3, opacity: 0 },
  comboWords: { alignItems: 'center', marginTop: 2, transformOrigin: ['50%', '30%', 0] },
  comboCount: { fontWeight: '800', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 10 },
  comboName: { fontSize: 13, lineHeight: 18, fontWeight: '600', textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
  meter: { position: 'absolute', left: METER_LEFT, width: METER, height: METER },
  meterCut: { position: 'absolute', left: 0, top: 0, width: METER, height: METER, overflow: 'hidden' },
  meterWindow: { width: METER, height: METER, overflow: 'hidden' },
  whole: { width: '100%', height: '100%' },
  fire: { position: 'absolute', left: (COMBO_WIDE - FIRE_WIDE) / 2, top: -FIRE_OVER, width: FIRE_WIDE, height: FIRE_TALL, transformOrigin: ['50%', FIRE_FOOT, 0] },
  tongue: { position: 'absolute', left: -TONGUE_WIDE / 2, top: 14 - TONGUE_FOOT, width: TONGUE_WIDE, height: TONGUE_TALL, transformOrigin: ['50%', TONGUE_FOOT, 0] },
  strike: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  strikeLight: { position: 'absolute', transformOrigin: ['50%', '100%', 0] },
  strikeRing: { position: 'absolute', borderWidth: 4 },
  strikeSpark: { position: 'absolute' },
  wonHeart: { position: 'absolute', left: 0, top: 0 },

  /* Across the middle, and thin: it answers how far through, not how fast. */
  bar: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  barFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    right: 0,
    borderRadius: 2,
    backgroundColor: TEXT,
    transformOrigin: ['0%', '50%', 0],
  },

  /*
    As big as a thumb. It is pressed in the middle of a song, by somebody
    whose eyes are on the foot of the screen and whose hands are busy there:
    at the size of an ordinary toolbar button it was a thing to aim at, and
    aiming is a missed key or two.
  */
  stop: {
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 28,
    backgroundColor: DIM,
    marginTop: 4,
  },
  /* Kept in the row so nothing beside it moves; only unseen. */
  gone: { opacity: 0 },
  pauseBars: { flexDirection: 'row', gap: 6 },
  pauseBar: { width: 6, height: 22, borderRadius: 2, backgroundColor: TEXT },

  pauseScreen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(11,13,18,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 32,
  },
  pauseTitle: { color: TEXT, fontSize: 26, fontWeight: '700', marginBottom: 8 },
  quiet: { paddingVertical: 12, paddingHorizontal: 20 },
  quietLabel: { color: MUTED, fontSize: 15 },

  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(11,13,18,0.96)',
    paddingHorizontal: 24,
    justifyContent: 'center',
    gap: 18,
  },
  /* The page at the end. Its darkness is the veil drawn inside it. */
  ending: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  endingBody: { gap: 18 },
  why: { color: TEXT, fontSize: 16, lineHeight: 22, marginTop: -8 },
  lost: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BODY_BASE,
    backgroundColor: BLAME,
    transformOrigin: ['50%', '100%', 0],
  },
  slip: {
    position: 'absolute',
    left: 0,
    top: 0,
    borderWidth: 3,
    borderColor: BLAME,
    backgroundColor: 'rgba(255,59,82,0.26)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  slipBar: { position: 'absolute', height: 4, borderRadius: 2, backgroundColor: BLAME },
  paper: { position: 'absolute', left: 0, top: 0, borderRadius: 2 },
  title: { color: TEXT, fontSize: 28, fontWeight: '700' },
  leave: { position: 'absolute', left: 20, padding: 8 },
  big: { color: TEXT, fontSize: 64, fontWeight: '800' },
  note: { color: MUTED, fontSize: 15, lineHeight: 21 },
  small: { color: MUTED, fontSize: 13, lineHeight: 18 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 0, backgroundColor: DIM },
  // A chip's plate and the mark of the chosen one, where chips are a choice (see `Segmented`).
  chipPlate: { backgroundColor: DIM },
  chipOn: { backgroundColor: TEXT },
  chipLabel: { color: TEXT, fontSize: 14 },
  chipLabelOn: { color: BACK, fontWeight: '600' },
  offset: { color: TEXT, fontSize: 15, minWidth: 74, textAlign: 'center' },
  go: { borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  goOff: { opacity: 0.5 },
  goLabel: { color: '#fff', fontSize: 17, fontWeight: '700' },

  /*
    The line being sung, across the middle of the board a little above it:
    no ground, only a dark glow round the letters, so that the keys behind
    are seen whole. Up to three lines of it, its middle held where it is
    however many it fills.
  */
  lyrics: { position: 'absolute', left: 0, right: 0, top: '32%', height: 3 * 34, paddingHorizontal: 20, justifyContent: 'center' },
  lyricSung: {
    color: TEXT,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '700',
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.9)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 12,
  },
});
