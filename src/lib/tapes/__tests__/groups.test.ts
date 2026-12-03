import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { tapeGroupsOf, type TapePart } from '../groups.ts';

const part = (id: string, folder: string, filename: string, title = filename, artist: string | null = null): TapePart => ({
  id,
  title,
  artist,
  folder,
  filename,
});
const show = { feedUrl: 'feed:lex', title: 'Lex Fridman Podcast', author: 'Lex Fridman', image: 'https://x/lex.jpg' };

describe('tapes as the library groups them', () => {
  it('puts a show\'s episodes under the show, a numbered folder as a book, and a lone file as itself', () => {
    const tapes = [
      part('1', 'Music/Tapes/Lex', 'ep2.mp3'),
      part('2', 'Music/Tapes/Lex', 'ep1.mp3'),
      part('3', 'Music/Tapes/Dune', '02 - Two.mp3', 'Two', 'Frank Herbert'),
      part('4', 'Music/Tapes/Dune', '01 - One.mp3', 'One', 'Frank Herbert'),
      part('5', 'Music/Tapes', 'Bir Tat Bir Doku 3.mp3', 'Bir Tat Bir Doku 3', 'Cem Yılmaz'),
    ];
    const groups = tapeGroupsOf(tapes, (track) => (track.folder?.endsWith('/Lex') ? show : null));
    assert.deepEqual(
      groups.map((group) => [group.kind, group.name, group.by, group.parts.map((one) => one.id)]),
      [
        ['show', 'Lex Fridman Podcast', 'Lex Fridman', ['2', '1']],
        ['book', 'Dune', 'Frank Herbert', ['4', '3']],
        ['single', 'Bir Tat Bir Doku 3', 'Cem Yılmaz', ['5']],
      ]
    );
  });

  it('makes a folder of unnumbered files one tape, but not the Tapes folder itself', () => {
    const tapes = [part('1', 'Music/Tapes/Channel', 'a.mp3'), part('2', 'Music/Tapes/Channel', 'b.mp3'), part('3', 'Music/Tapes', 'c.mp3'), part('4', 'Music/Tapes', 'd.mp3')];
    const groups = tapeGroupsOf(tapes, () => null);
    assert.deepEqual(
      groups.map((group) => [group.kind, group.name]),
      [
        ['folder', 'Channel'],
        ['single', 'c.mp3'],
        ['single', 'd.mp3'],
      ]
    );
  });
});
