import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { reconcileIncomingMessage, mergeFetchedWithPending } from './messageReconciliation.js';

describe('reconcileIncomingMessage', () => {
  it('replaces the matching pending message by clientMessageId, not the first pending', () => {
    const prev = [
      { id: 'temp-a', clientMessageId: 'c1', content: 'first', isPending: true },
      { id: 'temp-b', clientMessageId: 'c2', content: 'second', isPending: true },
    ];
    const next = reconcileIncomingMessage(prev, {
      id: 99,
      clientMessageId: 'c2',
      content: 'second',
    }, { isFromMe: true });
    assert.equal(next[0].id, 'temp-a');
    assert.equal(next[1].id, 99);
    assert.equal(next[1].isPending, false);
  });
});

describe('mergeFetchedWithPending', () => {
  it('keeps unmatched pending and failed messages instead of dropping them', () => {
    const prev = [
      { id: 'temp-a', clientMessageId: 'c1', content: 'hello', isPending: true },
      { id: 'temp-fail', clientMessageId: 'c-fail', content: 'nope', isFailed: true },
    ];
    const fresh = [{ id: 10, clientMessageId: 'c1', content: 'hello' }];
    const next = mergeFetchedWithPending(prev, fresh);
    assert.equal(next.length, 2);
    assert.equal(next[0].id, 10);
    assert.equal(next[1].clientMessageId, 'c-fail');
    assert.equal(next[1].isFailed, true);
  });

  it('does not match pending by content alone', () => {
    const prev = [{ id: 'temp-a', clientMessageId: 'c1', content: 'same', isPending: true }];
    const fresh = [{ id: 11, content: 'same' }];
    const next = mergeFetchedWithPending(prev, fresh);
    assert.equal(next.length, 2);
    assert.equal(next[1].id, 'temp-a');
  });
});
