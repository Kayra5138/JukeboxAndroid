import { usePathname } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FLOAT_MARGIN, useSpot } from './DownloadsButton';
import { useFrontTabTarget, usePlayerTarget } from './Frosted';
import { BesideDownloads, Snack } from './Snack';
import { useT } from '../lib/i18n/index';
import { usePlayerUp } from '../lib/player/NowPlayingSheet';
import { haptic } from '../lib/ui/haptics';
import { takeUndo, useUndoOffer, type UndoOffer } from '../lib/ui/undo';

/**
 * A song taken out of a list or let go from the player, offered back for a
 * few seconds at the foot of the screen (`lib/ui/undo.ts`): drawn over the
 * navigator, as the downloads button is, so that it stays where it is while
 * a page goes, and placed as that button is, above the bars along the foot.
 * The same card as Discover's notice of a song turned away.
 */
export function UndoNotice() {
  const offer = useUndoOffer();
  if (!offer) return null;
  // A new one for each offer, which rises as it comes.
  return <Offered key={offer.id} offer={offer} />;
}

function Offered({ offer }: { offer: UndoOffer }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const spot = useSpot(usePathname());
  // Over the player, the bars along the foot are under it: at the foot of the screen, and the downloads button with them.
  const playerUp = usePlayerUp();
  // What is under it out of focus behind its words: the tab in front, or the player (24 Nov, Kayra).
  const tab = useFrontTabTarget();
  const player = usePlayerTarget();
  return (
    <BesideDownloads>
      {(beside) => {
        const room = playerUp ? { left: 0, right: 0 } : beside;
        return (
        <View
          pointerEvents="box-none"
          // As far from the left edge as from the right, and clear of the downloads button while it is there.
          style={[
            SPOT,
            playerUp
              ? { left: insets.left + FLOAT_MARGIN, right: insets.right + FLOAT_MARGIN, bottom: insets.bottom + FLOAT_MARGIN }
              : { left: insets.left + FLOAT_MARGIN + room.left, right: spot.right + room.right, bottom: spot.bottom },
          ]}>
          <Snack
            behind={playerUp ? player : tab}
            text={offer.text}
            bad={offer.bad}
            action={
              offer.undo
                ? {
                    label: t.common.undo,
                    onPress: () => {
                      haptic('choices', 'tick');
                      takeUndo();
                    },
                  }
                : offer.act
            }
            onClose={offer.close}
          />
        </View>
        );
      }}
    </BesideDownloads>
  );
}

const SPOT = { position: 'absolute' } as const;
