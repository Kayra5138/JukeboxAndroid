import assert from 'node:assert/strict';
import { it } from 'node:test';

import { phoneSaid } from '../phoneSaid.ts';

it('takes the words meant for the user out of the wrapping a rejection comes in, and nothing else', () => {
  const told = new Error(
    "Call to function 'JukeboxAudio.openBackupAsync' has been rejected.\n→ Caused by: expo.modules.jukeboxaudio.Told: That file is not a Jukebox backup."
  );
  assert.equal(phoneSaid(told), 'That file is not a Jukebox backup.');
  // A programmer's sentence is not the user's.
  assert.equal(phoneSaid(new Error("Call to function 'X' has been rejected. → Caused by: java.lang.IllegalStateException: bad state")), null);
  assert.equal(phoneSaid(new Error('plain')), null);
  assert.equal(phoneSaid(null), null);
});
