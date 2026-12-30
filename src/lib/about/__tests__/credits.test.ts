import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BACKDROP_USES, CREDITS, LICENCE_URLS } from '../credits.ts';

describe('the credits', () => {
  it('name every photograph the themes carry', () => {
    const backdrops = fileURLToPath(new URL('../../../../assets/backdrops/', import.meta.url));
    // One credit for each picture in the app, by the same count: a picture added without one fails here.
    assert.equal(CREDITS.filter((credit) => BACKDROP_USES.includes(credit.use)).length, readdirSync(backdrops).length);
  });

  it('say where each is from, under a licence that is set out', () => {
    for (const credit of CREDITS) {
      // A page to go to, or none at all for what was given by a friend, by permission.
      if (credit.url != null) assert.match(credit.url, /^https:\/\//, credit.use);
      else assert.equal(credit.licence, 'permission', credit.use);
      // A licence anybody can use is set out somewhere; a permission is said to be one.
      if (credit.licence !== 'permission') assert.ok(LICENCE_URLS[credit.licence], credit.use);
    }
  });
});
