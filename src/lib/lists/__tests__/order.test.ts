import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { LIST_ORDERS, nextListOrder, orderLists, type ListOrder } from '../order.ts';

const lists = [
  { id: 1, name: 'Road trip', createdAt: 300, songs: 40, seconds: 9000 },
  { id: 2, name: 'chill', createdAt: 100, songs: 12, seconds: null },
  { id: 3, name: 'Çalışırken', createdAt: 200, songs: 40, seconds: 12000 },
  { id: 4, name: 'Akşam', createdAt: 400, songs: 5, seconds: 900 },
];
const ids = (order: (typeof LIST_ORDERS)[number]) =>
  orderLists(lists, order, (list) => list.songs, (list) => list.seconds).map((list) => list.id);

describe('the order of the Lists tab', () => {
  it('keeps the lists as they came for last played', () => {
    assert.deepEqual(ids('played'), [1, 2, 3, 4]);
  });

  it('puts them by name as the library does, whatever the case or the letter', () => {
    assert.deepEqual(ids('name'), [4, 2, 3, 1]);
  });

  it('puts the newest made first', () => {
    assert.deepEqual(ids('made'), [4, 1, 3, 2]);
  });

  it('puts the fullest first, two as full by name', () => {
    assert.deepEqual(ids('songs'), [3, 1, 2, 4]);
  });

  it('puts the longest first, and a length not known yet last', () => {
    assert.deepEqual(ids('length'), [3, 1, 4, 2]);
  });

  it("keeps an order of somebody's own, a list with no place yet after the rest as it came", () => {
    const placed = lists.map((list) => ({ ...list, position: list.id === 4 ? 0 : list.id === 2 ? 1 : null }));
    const ids = orderLists(placed, 'manual', (list) => list.songs, (list) => list.seconds).map((list) => list.id);
    assert.deepEqual(ids, [4, 2, 1, 3]);
  });

  it('steps through every order and back to the first', () => {
    let order: ListOrder = LIST_ORDERS[0];
    const seen = new Set<string>();
    for (let step = 0; step < LIST_ORDERS.length; step += 1) {
      seen.add(order);
      order = nextListOrder(order);
    }
    assert.equal(seen.size, LIST_ORDERS.length);
    assert.equal(order, LIST_ORDERS[0]);
  });

  it('leaves the lists it was given as they were', () => {
    const before = lists.map((list) => list.id);
    ids('name');
    assert.deepEqual(lists.map((list) => list.id), before);
  });
});
