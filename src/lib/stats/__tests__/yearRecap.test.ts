import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { yearRecapDue } from '../yearRecap.ts';

describe("offering the year's recap", () => {
  it('is not offered before December', () => {
    assert.equal(yearRecapDue(new Date(2026, 10, 30, 23), null), null);
    assert.equal(yearRecapDue(new Date(2026, 5, 1), null), null);
  });

  it("offers this year's from the first of December to the end of it", () => {
    assert.deepEqual(yearRecapDue(new Date(2026, 11, 1, 8), null), { year: 2026, which: 'this' });
    assert.deepEqual(yearRecapDue(new Date(2026, 11, 31, 23), null), { year: 2026, which: 'this' });
  });

  it('offers the year just gone through January, and not after', () => {
    assert.deepEqual(yearRecapDue(new Date(2027, 0, 31, 22), null), { year: 2026, which: 'last' });
    assert.equal(yearRecapDue(new Date(2027, 1, 1), null), null);
  });

  it('offers each year once', () => {
    assert.equal(yearRecapDue(new Date(2026, 11, 20), 2026), null);
    assert.equal(yearRecapDue(new Date(2027, 0, 5), 2026), null);
    assert.deepEqual(yearRecapDue(new Date(2027, 11, 12), 2026), { year: 2027, which: 'this' });
  });
});
