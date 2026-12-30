import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { closingStarted, whenPagesClosed } from '../onAPage.ts';

describe('a page opened as another closes', () => {
  it('is opened at once where none is closing', async () => {
    let opened = false;
    await whenPagesClosed().then(() => (opened = true));
    assert.equal(opened, true);
  });

  it('waits for the one closing to have gone', async () => {
    const gone = closingStarted();
    let opened = false;
    const waiting = whenPagesClosed().then(() => (opened = true));
    await new Promise((done) => setTimeout(done, 5));
    assert.equal(opened, false);
    gone();
    await waiting;
    assert.equal(opened, true);
  });

  it('waits also for one that begins closing just after it is asked, in the same pass (the code, then the address: 9 Dec)', async () => {
    let opened = false;
    const waiting = whenPagesClosed().then(() => (opened = true));
    // The closing page's effect, later in the same pass than the opening one's.
    const gone = closingStarted();
    await new Promise((done) => setTimeout(done, 5));
    assert.equal(opened, false);
    gone();
    await waiting;
    assert.equal(opened, true);
  });
});
