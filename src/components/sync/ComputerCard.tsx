import { useSyncExternalStore } from 'react';

import { useT } from '../../lib/i18n/index';
import { bothNow, continueThere, letGo, playOnBoth } from '../../lib/sync/live';
import { tell } from '../../lib/ui/undo';
import { BothDevicesIcon, ComputerIcon } from '../Icons';
import { MenuCard, MenuEntry } from '../MenuSheet';

/**
 * The player's computer button (Continue on the computer, Play on both
 * devices or Let go; docs/sync-protocol.md §7.3, §7.4), one card wherever the
 * player draws the button.
 */
export function ComputerCard({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const both = useSyncExternalStore(bothNow.subscribe, bothNow.get);
  const failed = (done: boolean) => {
    if (!done) tell(t.sync.notContinued, { bad: true });
  };
  return (
    <MenuCard visible={visible} onClose={onClose}>
      <MenuEntry
        icon={ComputerIcon}
        label={t.sync.continueThere}
        onPress={() => {
          onClose();
          void continueThere().then(failed);
        }}
      />
      {both ? (
        <MenuEntry
          icon={ComputerIcon}
          label={t.sync.letGo}
          onPress={() => {
            onClose();
            void letGo();
          }}
        />
      ) : (
        <MenuEntry
          icon={BothDevicesIcon}
          label={t.sync.playOnBoth}
          hint={t.sync.playOnBothHint}
          onPress={() => {
            onClose();
            void playOnBoth().then(failed);
          }}
        />
      )}
    </MenuCard>
  );
}
