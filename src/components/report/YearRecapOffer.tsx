import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { readSetting, SETTINGS, writeSetting } from '../../lib/db/index';
import { summarize } from '../../lib/db/history';
import { useT } from '../../lib/i18n/index';
import { rangeOf } from '../../lib/stats/period';
import { askYearRecap } from '../../lib/stats/recapAsk';
import { worthReporting } from '../../lib/stats/report';
import { yearRecapDue } from '../../lib/stats/yearRecap';
import { offerNotice } from '../../lib/ui/undo';

/** Whether this opening of the app has looked already. */
let looked = false;

/** How long after the app opens the offer is made: not in the middle of its first drawing. */
const AFTER_MS = 4000;

/**
 * The year's recap offered at the foot of the screen, once a year (2 Dec,
 * Kayra): from the first of December this year's, through January the year
 * just gone (`yearRecapDue`), and only where there is enough of the year to
 * make one of. Taken, Stats turns to the year and opens its recap; put away,
 * it is not offered again that year. Draws nothing of its own: the notice is
 * the one at the foot of every screen (`offerNotice`).
 */
export function YearRecapOffer() {
  const t = useT();
  const router = useRouter();
  // Read when the offer is made, a few seconds on: the language may have been read in by then.
  const latest = useRef({ t, router });
  useEffect(() => {
    latest.current = { t, router };
  });
  useEffect(() => {
    // Once each time the app is opened, whatever draws this again; not cleared as this is drawn again.
    if (looked) return;
    looked = true;
    setTimeout(() => void offerIfDue(() => latest.current), AFTER_MS);
  }, []);
  return null;
}

/** Makes the offer, where it is due and there is a year to make a recap of. [now] gives the words and the way to Stats. */
async function offerIfDue(now: () => { t: ReturnType<typeof useT>; router: ReturnType<typeof useRouter> }): Promise<void> {
  try {
    const offered = Number(readSetting(SETTINGS.recapYearOffered)) || null;
    const today = new Date();
    const due = yearRecapDue(today, offered);
    if (!due) return;
    const summary = await summarize(rangeOf('year', today.getTime(), due.which));
    if (!worthReporting(summary)) return;
    const { year, which } = due;
    const { t, router } = now();
    const answered = () => writeSetting(SETTINGS.recapYearOffered, String(year));
    offerNotice(
      t.stats.yearRecap.ready(year),
      {
        label: t.stats.yearRecap.see,
        onPress: () => {
          answered();
          askYearRecap(which);
          router.navigate('/stats');
        },
      },
      answered
    );
  } catch (error) {
    // Not offered this time; asked again at the next opening.
    console.warn("The year's recap could not be offered", error);
  }
}
