import type { ReactNode } from 'react';

import { useT } from '../../lib/i18n/index';
import { useTrackArtwork } from '../../lib/media/artwork';
import { playOnBothWith, playThere, queueThere } from '../../lib/sync/live';
import { haptic } from '../../lib/ui/haptics';
import { tell } from '../../lib/ui/undo';
import type { Track } from '../../lib/types';
import { BothDevicesIcon, ComputerIcon, PlayNextIcon, QueueIcon } from '../Icons';
import { MenuCard, MenuEntry, MenuHeader } from '../MenuSheet';

/** What is to be played or queued on the computer: a song, a record or a list, as its menu heads it. */
export type OnComputer = {
  title: string;
  detail?: string | null;
  /** Its picture, where the one who opens it has it; otherwise that of [cover]. */
  picture?: string | null;
  cover?: Track | null;
  /** Drawn where the picture goes: a list's square (`MENU_ART`). */
  art?: ReactNode;
  tracks: readonly Track[];
  /** A tape plays on one device only: not on both. */
  tape?: boolean;
};

/**
 * What can be done on the computer this phone is linked to with a song, a
 * record or a list, in one place (Kayra, 11 Dec): opened from its menu's one
 * entry, On the computer. Played on both devices, there, next there, or at
 * the end of what plays there (docs/sync-protocol.md §7.3, §7.4), all of it
 * in its order; told how it went as the computer answers.
 */
export function OnComputerCard({ what, onClose }: { what: OnComputer | null; onClose: () => void }) {
  const t = useT();
  const artwork = useTrackArtwork(what?.cover ?? null);
  const done = (ok: boolean) => {
    haptic('results', ok ? 'confirm' : 'reject');
    if (!ok) tell(t.sync.notContinued, { bad: true });
  };
  const go = (asked: () => Promise<boolean>) => () => {
    onClose();
    void asked().then(done);
  };
  const words = t.library.menu;
  const ids = what ? what.tracks.map((track) => track.id) : [];
  return (
    <MenuCard visible={what != null} onClose={onClose}>
      {what ? (
        <>
          <MenuHeader title={what.title} detail={what.detail ?? null} picture={what.art ? undefined : (what.picture ?? artwork)} art={what.art} />
          {/* On both at the same moment, linked from here on if they were not (§7.4; Kayra, 11 Dec); a tape plays on neither. */}
          {what.tape ? null : (
            <MenuEntry icon={BothDevicesIcon} label={t.sync.playOnBoth} hint={t.sync.playOnBothHint} onPress={go(() => playOnBothWith([...what.tracks]))} />
          )}
          <MenuEntry icon={ComputerIcon} label={words.playThere.label} hint={words.playThere.hint} onPress={go(() => playThere(ids))} />
          <MenuEntry icon={PlayNextIcon} label={words.nextThere.label} hint={words.nextThere.hint} onPress={go(() => queueThere(ids, 'next'))} />
          <MenuEntry icon={QueueIcon} label={words.queueThere.label} hint={words.queueThere.hint} onPress={go(() => queueThere(ids, 'end'))} />
        </>
      ) : null}
    </MenuCard>
  );
}
