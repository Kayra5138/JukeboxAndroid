import { requireNativeViewManager } from 'expo-modules-core';
import { Animated, processColor, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from './Picture';

import { useColours } from '../lib/theme/index';
import { useMotionReduced } from '../lib/ui/motion';

/**
 * Transport icons drawn from plain views rather than written as characters.
 *
 * `⏸` and `▶` are emoji as far as the system font is concerned, so Android
 * renders them in full colour and ignores any tint — which is why the pause
 * button came out orange. Shapes made of views take the colour they are given.
 */

/**
 * The colour an icon is drawn in: the one it was asked for, or else the
 * colour of words in the theme it finds itself in.
 *
 * So an icon given no colour is right on a page of either theme, and right
 * again inside a `ThemeScope` — on a surface coloured from a cover, which is
 * held dark, it comes out light without the player having to say so.
 */
function useInk(asked: string | undefined): string {
  const c = useColours();
  return asked ?? c.text;
}

/**
 * Play and pause take up exactly the same room, whatever is drawn inside.
 *
 * These two swap places on one button, so their footprints have to match or
 * the row they are in re-lays out every time the button is pressed and the
 * skip buttons either side visibly jump. Left to their natural sizes they do
 * not match: a triangle and a pair of bars asked for the same `size` came out
 * near a fifth different in width.
 *
 * Inside that box they are sized to carry the same amount of ink rather than to
 * share a bounding box, which is not the same thing and is what decides whether
 * they look like a pair. A triangle covers half of what it spans, so matched
 * width for width it comes out much the lighter of the two; it is given the
 * full height of the box and the bars a little less, which brings them within a
 * few percent of each other.
 */
function Transport({ size, children }: { size: number; children: React.ReactNode }) {
  return <View style={[styles.centre, { width: size, height: size }]}>{children}</View>;
}

export function PlayIcon({ size = 28, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return (
    <Transport size={size}>
      <View
        style={{
          width: 0,
          height: 0,
          borderTopWidth: size * 0.5,
          borderBottomWidth: size * 0.5,
          borderLeftWidth: size * 0.86,
          borderTopColor: 'transparent',
          borderBottomColor: 'transparent',
          borderLeftColor: color,
          // A triangle hangs to the left of the middle of its own box, so
          // centring it by the numbers leaves it looking off to one side.
          marginLeft: size * 0.05,
        }}
      />
    </Transport>
  );
}

export function PauseIcon({ size = 28, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const bar = { width: size * 0.26, height: size * 0.86, backgroundColor: color, borderRadius: 1 };
  return (
    <Transport size={size}>
      <View style={[styles.row, { gap: size * 0.2 }]}>
        <View style={bar} />
        <View style={bar} />
      </View>
    </Transport>
  );
}

function Triangle({ size, color, pointsLeft }: { size: number; color: string; pointsLeft: boolean }) {
  return (
    <View
      style={{
        width: 0,
        height: 0,
        borderTopWidth: size / 2,
        borderBottomWidth: size / 2,
        borderTopColor: 'transparent',
        borderBottomColor: 'transparent',
        ...(pointsLeft
          ? { borderRightWidth: size * 0.72, borderRightColor: color }
          : { borderLeftWidth: size * 0.72, borderLeftColor: color }),
      }}
    />
  );
}

/**
 * An arrow pointing back the way you came.
 *
 * Drawn from three bars for the same reason the transport is: `←` is a
 * character, and what a character looks like is up to whichever font the phone
 * falls back to. The head is two bars turned about the tip, so the point is a
 * point at every size rather than whatever a glyph was hinted to.
 */
export function BackIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = Math.max(2, size * 0.11);
  const head = size * 0.5;
  const tip = size * 0.08;
  const middle = size / 2;
  // Half the head's length along each axis once it is turned an eighth.
  const reach = head * 0.3536;
  const bar = { position: 'absolute' as const, height: stroke, borderRadius: stroke, backgroundColor: color };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[bar, { left: tip, width: size - tip * 2, top: middle - stroke / 2 }]} />
      <View
        style={[
          bar,
          { width: head, left: tip + reach - head / 2, top: middle - reach - stroke / 2 },
          { transform: [{ rotate: '-45deg' }] },
        ]}
      />
      <View
        style={[
          bar,
          { width: head, left: tip + reach - head / 2, top: middle + reach - stroke / 2 },
          { transform: [{ rotate: '45deg' }] },
        ]}
      />
    </View>
  );
}

export function PreviousIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return (
    <View style={styles.row}>
      <View style={{ width: size * 0.16, height: size, backgroundColor: color, borderRadius: 1 }} />
      <Triangle size={size} color={color} pointsLeft />
    </View>
  );
}

export function NextIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return (
    <View style={styles.row}>
      <Triangle size={size} color={color} pointsLeft={false} />
      <View style={{ width: size * 0.16, height: size, backgroundColor: color, borderRadius: 1 }} />
    </View>
  );
}

/** Bundled vectors keep arrowheads and rounded strokes sharp at small sizes. */
function VectorIcon({ source, size, color, blur }: { source: number; size: number; color: string; blur?: number }) {
  return <Image source={source} style={{ width: size, height: size }} tintColor={color}
    contentFit="contain" transition={0} accessible={false} blurRadius={blur} />;
}

/** A clock turned back: what was played last. */
export function HistoryIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/history.svg')} size={size} color={color} />;
}

/** The sun: the morning. */
export function SunIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/sun.svg')} size={size} color={color} />;
}

/** The sun going down: the evening. */
export function SunsetIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/sunset.svg')} size={size} color={color} />;
}

/** A page of a calendar: days of the week. */
export function CalendarIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/calendar.svg')} size={size} color={color} />;
}

/** A star: what has stood out this year. */
export function StarIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/star.svg')} size={size} color={color} />;
}

/** A one in a ring: heard once. */
export function OnceIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/one.svg')} size={size} color={color} />;
}

/** A pin: a list pinned to the head of the Lists tab. */
export function PinIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/pin.svg')} size={size} color={color} />;
}

/** One sheet over another: a copy. */
export function CopyIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/copy.svg')} size={size} color={color} />;
}

/** Two lines running into one: lists put together into one. */
export function MergeIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/merge.svg')} size={size} color={color} />;
}

/** A clock: what was played last. */
export function ClockIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/clock.svg')} size={size} color={color} />;
}

/** Play inside a ring not yet drawn whole: what has never been played. */
export function UnplayedIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/unplayed.svg')} size={size} color={color} />;
}

/** Lines of a list and a plus beside them: putting something into a list. */
export function ListAddIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/list-add.svg')} size={size} color={color} />;
}

/** Play and a stop just past it: this one, straight after the one on now. */
export function PlayNextIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/play-next.svg')} size={size} color={color} />;
}

/** Lines of a list with play beside the last: the queue. */
export function QueueIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/queue.svg')} size={size} color={color} />;
}

/** Up and out of a tray: to another app. */
export function ShareIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/share.svg')} size={size} color={color} />;
}

/** Two links of a chain: a link to it, and not the thing itself. */
export function LinkIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/link.svg')} size={size} color={color} />;
}

/** A record: the album it is on. */
export function DiscIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/disc.svg')} size={size} color={color} />;
}

/** How a view of the library is drawn, shown beside its name in the switch: its rows, its shelves of covers, the rack of records, the map, the tree of folders or the bookcase of tapes. */
export function LookIcon({ look, size = 14, color: asked }: { look: 'list' | 'shelves' | 'rack' | 'map' | 'tree' | 'bookcase'; size?: number; color?: string }) {
  const color = useInk(asked);
  const source =
    look === 'shelves'
      ? require('../../assets/icons/look-shelves.svg')
      : look === 'rack'
        ? require('../../assets/icons/look-rack.svg')
        : look === 'map'
          ? require('../../assets/icons/look-map.svg')
          : look === 'tree'
            ? require('../../assets/icons/look-tree.svg')
            : look === 'bookcase'
              ? require('../../assets/icons/look-bookcase.svg')
              : require('../../assets/icons/look-list.svg');
  return <VectorIcon source={source} size={size} color={color} />;
}

/**
 * What a list is put in order by, as a sign where the button stepping through
 * the orders said it in a word (2 Dec, Kayra: as few words as there can be).
 * By name is the alphabet's two ends, which say it better than a picture.
 */
export type OrderSign = 'name' | 'added' | 'played' | 'colour' | 'count' | 'plays' | 'new' | 'length' | 'manual';

const ORDER_SIGNS: Record<Exclude<OrderSign, 'name'>, number> = {
  added: require('../../assets/icons/calendar-add.svg'),
  played: require('../../assets/icons/history.svg'),
  colour: require('../../assets/icons/palette.svg'),
  count: require('../../assets/icons/count.svg'),
  plays: require('../../assets/icons/plays.svg'),
  new: require('../../assets/icons/sparkle.svg'),
  length: require('../../assets/icons/hourglass.svg'),
  manual: require('../../assets/icons/grip.svg'),
};

export function OrderIcon({ by, size = 18, color: asked }: { by: OrderSign; size?: number; color?: string }) {
  const color = useInk(asked);
  if (by === 'name') {
    return (
      <Text allowFontScaling={false} style={[orderStyles.name, { color, fontSize: size * 0.62, lineHeight: size }]}>
        A–Z
      </Text>
    );
  }
  return <VectorIcon source={ORDER_SIGNS[by]} size={size} color={color} />;
}

/** Lines shortening under an arrow down: that what is under it is an order. */
export function SortIcon({ size = 12, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/sort.svg')} size={size} color={color} />;
}

const orderStyles = StyleSheet.create({
  name: { fontWeight: '800', letterSpacing: -0.3, textAlign: 'center' },
});

/** A lasso: some of a map drawn round, to be taken together. */
export function LassoIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/lasso.svg')} size={size} color={color} />;
}

/** An arrow out and up: a setting whose own place is another page, which this leads to. */
export function ElsewhereIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/elsewhere.svg')} size={size} color={color} />;
}

/** A pencil: its details, to be changed. */
export function PencilIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/pencil.svg')} size={size} color={color} />;
}

/** Play in outline, for a list of the rest in outline. */
export function PlayOutlineIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/play-outline.svg')} size={size} color={color} />;
}

/** A picture: a cover. */
export function PictureIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/picture.svg')} size={size} color={color} />;
}

/** A sheet with an arrow into it: written into the file itself. */
export function FileWriteIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/file-write.svg')} size={size} color={color} />;
}

/** Keys of a piano: the game. */
/** Two records side by side on one deck, the fader between them: the DJ screen (8 Dec, Kayra's pick). */
export function DjIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/dj.svg')} size={size} color={color} />;
}

/** The two ends of a song with its sound between them: trimming it. */
export function TrimIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/trim.svg')} size={size} color={color} />;
}

export function KeysIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/keys.svg')} size={size} color={color} />;
}

/**
 * A screen on its stand: the computer this phone is paired with (sync).
 * [shadowed] over a picture, white with a soft dark shadow under it, so that
 * it reads on a light cover as on a dark one (11 Dec, Kayra).
 */
export function ComputerIcon({ size = 20, color: asked, shadowed = false }: { size?: number; color?: string; shadowed?: boolean }) {
  const color = useInk(asked);
  const source = require('../../assets/icons/computer.svg');
  if (!shadowed) return <VectorIcon source={source} size={size} color={color} />;
  return (
    <View style={{ width: size, height: size }}>
      <View style={[StyleSheet.absoluteFill, SHADOW_UNDER]}>
        <VectorIcon source={source} size={size} color="rgba(0,0,0,0.7)" blur={3} />
      </View>
      <VectorIcon source={source} size={size} color="#ffffff" />
    </View>
  );
}

/** A computer and a phone side by side: played on both devices at once (sync §7.4; 11 Dec, Kayra, the same on the desktop). */
export function BothDevicesIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/both-devices.svg')} size={size} color={color} />;
}

/** A shadow's own little drop under what it is the shadow of. */
const SHADOW_UNDER = { transform: [{ translateY: 1 }] } as const;

/** A sheet with its corner folded: the file itself. */
export function FileIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/file.svg')} size={size} color={color} />;
}

/** A bin: gone from the phone. */
export function TrashIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/trash.svg')} size={size} color={color} />;
}

/** A tag: a list that follows one. */
export function TagIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/tag.svg')} size={size} color={color} />;
}

/** A funnel: a smart list, which lets in the songs its rules ask for. */
export function SmartIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/smart.svg')} size={size} color={color} />;
}

/** Three dots: more, in a menu. */
export function MoreIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/more.svg')} size={size} color={color} />;
}

/** A flame: what is played most. */
export function FlameIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/flame.svg')} size={size} color={color} />;
}

/** Sparkles: what is new. */
export function SparkleIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/sparkle.svg')} size={size} color={color} />;
}

/** An hourglass: what has not been heard in a long while. */
export function HourglassIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/hourglass.svg')} size={size} color={color} />;
}

/** A compass: finding what you do not have yet. */
export function SkipIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/skip.svg')} size={size} color={color} />;
}

export function MoonIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/moon.svg')} size={size} color={color} />;
}

/** A place marked, with a plus: marking one where the tape is. */
export function MarkAddIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/mark-add.svg')} size={size} color={color} />;
}

/** The places marked, as a list. */
export function MarksIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/marks.svg')} size={size} color={color} />;
}

export function CompassIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/compass.svg')} size={size} color={color} />;
}

export function SettingsIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/settings.svg')} size={size} color={color} />;
}

/** How wide the double chevron is against its height, from its own viewBox. */
const CHEVRON_ASPECT = 17 / 24;

/**
 * A step through the record: a double chevron, and how far it goes beside it.
 *
 * The number is drawn here rather than cut into the file because it is a
 * setting — there would otherwise have to be one icon per step, and a sixth
 * drawn before a sixth step could be offered.
 *
 * Beside the chevrons rather than inside a ring, which is what this was first.
 * A ring with digits in it is a different kind of object from the solid
 * triangles and bars it sits between: it reads as a dial or a badge that has
 * wandered into the transport. Chevrons are the same family as the triangles
 * on either side, the figure is as legible as the row's own labels, and the
 * pair says which way it goes without anybody having to work out which end of
 * a circle an arrow is at.
 */
export function JumpIcon({
  size = 22,
  color: asked,
  seconds,
  back = false,
}: {
  size?: number;
  color?: string;
  seconds: number;
  back?: boolean;
}) {
  const color = useInk(asked);
  const chevrons = (
    <Image
      source={back ? require('../../assets/icons/jump-back.svg') : require('../../assets/icons/jump-forward.svg')}
      style={{ width: size * CHEVRON_ASPECT, height: size }}
      tintColor={color}
      contentFit="contain"
      transition={0}
      accessible={false}
    />
  );
  const figure = (
    <Text
      allowFontScaling={false}
      style={{
        color,
        fontSize: size * 0.56,
        fontWeight: '700',
        // So that a five and a ten sit at the same place on the line, and the
        // row does not shift by a digit's width when the setting changes.
        fontVariant: ['tabular-nums'],
      }}>
      {seconds}
    </Text>
  );

  // The chevrons lead on the way back and follow on the way forward, so each
  // button reads outward from the middle of the row in the direction it moves.
  return (
    <View style={[styles.row, { gap: size * 0.1 }]}>
      {back ? chevrons : figure}
      {back ? figure : chevrons}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
});

/**
 * A bar rotated about its centre, which is most of what the icons below are
 * made of. Rotation happens around the middle, so a line through a point is a
 * bar centred there and turned.
 */
function Bar({
  length,
  thickness,
  color,
  angle = 0,
  x = 0,
  y = 0,
}: {
  length: number;
  thickness: number;
  color: string;
  angle?: number;
  x?: number;
  y?: number;
}) {
  return (
    <View
      style={{
        position: 'absolute',
        width: length,
        height: thickness,
        borderRadius: thickness / 2,
        backgroundColor: color,
        transform: [{ translateX: x }, { translateY: y }, { rotate: `${angle}deg` }],
      }}
    />
  );
}

export function ShuffleIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/shuffle.svg')} size={size} color={color} />;
}

export function RepeatIcon({ size = 20, color: asked, once = false }: {
  size?: number; color?: string; once?: boolean;
}) {
  const color = useInk(asked);
  return <VectorIcon source={once ? require('../../assets/icons/repeat-one.svg') : require('../../assets/icons/repeat.svg')}
    size={size} color={color} />;
}

/** Lines of writing, shortening the way a verse does. */
export function LyricsIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = Math.max(1.6, size * 0.1);
  const widths = [0.86, 0.62, 0.78, 0.5];
  return (
    <View style={[styles.centre, { width: size, height: size }]}>
      {widths.map((width, index) => (
        <Bar
          key={width}
          length={size * width}
          thickness={stroke}
          color={color}
          // Left-aligned rather than centred, so it reads as writing.
          x={-(size * (0.86 - width)) / 2}
          y={(index - (widths.length - 1) / 2) * size * 0.24}
        />
      ))}
    </View>
  );
}

/** A heart, in outline, or filled where it has been pressed. */
export function HeartIcon({ size = 20, color: asked, full = false }: { size?: number; color?: string; full?: boolean }) {
  const color = useInk(asked);
  return (
    <VectorIcon
      source={full ? require('../../assets/icons/heart-full.svg') : require('../../assets/icons/heart.svg')}
      size={size}
      color={color}
    />
  );
}

/** Two writing systems: language translation, rather than a web/globe symbol. */
export function TranslateIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/translate.svg')} size={size} color={color} />;
}

/** Where you are, as a map marks it: back to the place in something that is the one now (the sung line of the words). */
export function LocateIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/locate.svg')} size={size} color={color} />;
}

/** A ticked box: the sign for turning a list into something to choose from. */
export function SelectIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = Math.max(1.6, size * 0.09);
  return (
    <View style={[styles.centre, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.82,
          height: size * 0.82,
          borderRadius: size * 0.16,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      {/* Two strokes meeting at an angle, which is all a tick is. */}
      <Bar length={size * 0.28} thickness={stroke} color={color} angle={45} x={-size * 0.12} y={size * 0.06} />
      <Bar length={size * 0.46} thickness={stroke} color={color} angle={-45} x={size * 0.06} y={-size * 0.02} />
    </View>
  );
}

/**
 * Two arrows either side of a line: pointing at it, everything folded up to
 * it; pointing away, everything laid out from it (the albums list's records
 * and their songs, 21 Dec). What a press will do, as a switch's picture is.
 */
export function FoldAllIcon({ folding, size = 20, color: asked }: { folding: boolean; size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = Math.max(1.6, size * 0.09);
  const arm = size * 0.34;
  const spread = arm * 0.34;
  // Each arrow a pair of strokes meeting at its point, the point towards the line or away from it.
  const arrow = (y: number, down: boolean) => (
    <>
      <Bar length={arm} thickness={stroke} color={color} angle={down ? 40 : -40} x={-spread} y={y} />
      <Bar length={arm} thickness={stroke} color={color} angle={down ? -40 : 40} x={spread} y={y} />
    </>
  );
  return (
    <View style={[styles.centre, { width: size, height: size }]}>
      {arrow(-size * 0.3, folding)}
      <Bar length={size * 0.82} thickness={stroke} color={color} />
      {arrow(size * 0.3, !folding)}
    </View>
  );
}

/**
 * An arrow and the bar it is headed for, which is two icons: pointing down
 * at a tray it is a download, and pointing up at a line it is "to the top".
 *
 * Drawn from bars like the back arrow, and for its reason. The arrow is a
 * layer of its own so that it can be moved without the bar: [arrow] is a
 * style for that layer, which is how the floating button has it drift
 * towards the tray while something is being fetched.
 */
function ArrowToBar({
  size,
  color,
  up,
  arrow,
}: {
  size: number;
  color: string;
  up: boolean;
  arrow?: Animated.WithAnimatedValue<ViewStyle>;
}) {
  const stroke = Math.max(1.8, size * 0.1);
  // Drawn pointing down and turned over for the other one.
  const way = up ? -1 : 1;
  const tip = size * 0.12;
  const head = size * 0.36;
  // Half the head's length along each axis once it is turned an eighth.
  const reach = head * 0.3536;
  return (
    <View style={[styles.centre, { width: size, height: size }]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.centre, arrow]}>
        <Bar length={size * 0.5} thickness={stroke} color={color} angle={90} y={way * (tip - size * 0.25)} />
        <Bar length={head} thickness={stroke} color={color} angle={way * 45} x={-reach} y={way * (tip - reach)} />
        <Bar length={head} thickness={stroke} color={color} angle={way * -45} x={reach} y={way * (tip - reach)} />
      </Animated.View>
      <Bar length={size * 0.74} thickness={stroke} color={color} y={way * size * 0.37} />
    </View>
  );
}

/** A download: an arrow coming down into a tray. */
export function DownloadIcon({
  size = 22,
  color: asked,
  arrow,
}: {
  size?: number;
  color?: string;
  arrow?: Animated.WithAnimatedValue<ViewStyle>;
}) {
  const color = useInk(asked);
  return <ArrowToBar size={size} color={color} up={false} arrow={arrow} />;
}

/** To the front of a queue: an arrow going up to the line it will stand at. */
export function ToFrontIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <ArrowToBar size={size} color={color} up arrow={undefined} />;
}

/** Stacked music cards represent the library. */
export function LibraryIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/library.svg')} size={size} color={color} />;
}

export function ListsIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/lists.svg')} size={size} color={color} />;
}

export function SearchIcon({ size = 22, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/search.svg')} size={size} color={color} />;
}

/** An arrow coming round to where it set out from: fetch this again. */
export function RefreshIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <VectorIcon source={require('../../assets/icons/refresh.svg')} size={size} color={color} />;
}

/**
 * A plus, a minus, a tick and a cross: two bars or one, crossed or laid end
 * to end. Drawn and not written for the reason the transport is — `+` and
 * `−` as characters are as thick and as tall as the phone's font makes them,
 * and sat in a row of drawn icons as two glyphs from somewhere else.
 */
function Strokes({
  size,
  children,
}: {
  size: number;
  children: React.ReactNode;
}) {
  return <View style={[styles.centre, { width: size, height: size }]}>{children}</View>;
}

const strokeOf = (size: number) => Math.max(1.8, size * 0.1);

/** Add this: keep it, put it with the rest. */
export function PlusIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = strokeOf(size);
  return (
    <Strokes size={size}>
      <Bar length={size * 0.72} thickness={stroke} color={color} />
      <Bar length={size * 0.72} thickness={stroke} color={color} angle={90} />
    </Strokes>
  );
}

/**
 * Set aside, or back from there: a tray, open at the top, and a song as a
 * line, laid in it or lifted out above its rim.
 */
export function AsideIcon({ size = 20, color: asked, lifted = false }: { size?: number; color?: string; lifted?: boolean }) {
  const color = useInk(asked);
  const stroke = strokeOf(size);
  return (
    <Strokes size={size}>
      {/* The tray: its floor and its two sides. */}
      <Bar length={size * 0.76} thickness={stroke} color={color} y={size * 0.3} />
      <Bar length={size * 0.34} thickness={stroke} color={color} angle={90} x={-size * 0.34} y={size * 0.15} />
      <Bar length={size * 0.34} thickness={stroke} color={color} angle={90} x={size * 0.34} y={size * 0.15} />
      {/* The song: in it, or out of it and above. */}
      <Bar length={size * 0.42} thickness={stroke} color={color} y={lifted ? -size * 0.3 : size * 0.08} />
    </Strokes>
  );
}

/** Back from being set aside: the song lifted out of the tray. */
export function BroughtBackIcon({ size = 20, color }: { size?: number; color?: string }) {
  return <AsideIcon size={size} color={color} lifted />;
}

/** Take this away. */
export function MinusIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return (
    <Strokes size={size}>
      <Bar length={size * 0.72} thickness={strokeOf(size)} color={color} />
    </Strokes>
  );
}

/** Done, or there: the two strokes `SelectIcon` has in its box, without the box. */
export function TickIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = strokeOf(size);
  return (
    <Strokes size={size}>
      <Bar length={size * 0.36} thickness={stroke} color={color} angle={45} x={-size * 0.21} y={size * 0.1} />
      <Bar length={size * 0.66} thickness={stroke} color={color} angle={-45} x={size * 0.12} y={-size * 0.01} />
    </Strokes>
  );
}

/** Put this away: a notice, a sheet. */
/**
 * A square drawn as its edge, its corners as round as [round] says, from
 * nought, square, to one, a circle: a step of the corners' roundness, a
 * picture of each in place of a word (26 Nov, Kayra).
 */
export function CornerIcon({ size = 20, round, color: asked }: { size?: number; round: number; color?: string }) {
  const color = useInk(asked);
  const side = size * 0.8;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: side, height: side, borderWidth: strokeOf(size), borderColor: color, borderRadius: (side / 2) * Math.max(0, Math.min(1, round)) }} />
    </View>
  );
}

export function CrossIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  const stroke = strokeOf(size);
  return (
    <Strokes size={size}>
      <Bar length={size * 0.78} thickness={stroke} color={color} angle={45} />
      <Bar length={size * 0.78} thickness={stroke} color={color} angle={-45} />
    </Strokes>
  );
}

/**
 * A ring with a mark in it: an "i" for what there is to know, and the same
 * turned over, an exclamation mark, for what has gone wrong. One drawing,
 * since the two are one shape either way up — a stem and a dot.
 */
function Ringed({ size, color, alert }: { size: number; color: string; alert: boolean }) {
  const stroke = Math.max(1.6, size * 0.09);
  // The dot leads on an "i" and follows on an exclamation mark.
  const way = alert ? -1 : 1;
  return (
    <View style={[styles.centre, { width: size, height: size }]}>
      <View
        style={{
          position: 'absolute',
          width: size * 0.92,
          height: size * 0.92,
          borderRadius: size / 2,
          borderWidth: stroke,
          borderColor: color,
        }}
      />
      <Bar length={stroke * 1.15} thickness={stroke * 1.15} color={color} y={-way * size * 0.21} />
      <Bar length={size * 0.3} thickness={stroke} color={color} angle={90} y={way * size * 0.09} />
    </View>
  );
}

/** More about this. */
export function InfoIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <Ringed size={size} color={color} alert={false} />;
}

/** Something went wrong here. A shape of its own, so that it is not the colour alone that says so. */
export function AlertIcon({ size = 20, color: asked }: { size?: number; color?: string }) {
  const color = useInk(asked);
  return <Ringed size={size} color={color} alert />;
}

/**
 * Three bars of a level meter: this is the one that is playing. [moving] while
 * it plays, each bar rising and falling out of step with the others, and still
 * at its old heights while it is paused, or where the decoration is to hold
 * still (24 Nov, Kayra). Drawn and moved natively, in fewer steps than the
 * screen has frames and not at all where it is scrolled out of sight: see
 * `BeatView.kt`.
 */
export function PlayingIcon({ size = 16, color: asked, moving = false }: { size?: number; color?: string; moving?: boolean }) {
  const color = useInk(asked);
  const still = useMotionReduced();
  return <NativeBeat style={{ width: size, height: size }} colour={processColor(color)} moving={moving && !still} />;
}

const NativeBeat = requireNativeViewManager<{ style?: StyleProp<ViewStyle>; colour: ReturnType<typeof processColor>; moving: boolean }>('JukeboxWindow', 'BeatView');
