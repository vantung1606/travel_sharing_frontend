import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getBudgetPerPerson, getBudgetTotalFromForm } from './itineraryBudget.js';

describe('getBudgetPerPerson', () => {
  it('does not divide by a hardcoded 2', () => {
    assert.equal(getBudgetPerPerson(10_000_000, 1), 10_000_000);
    assert.equal(getBudgetPerPerson(10_000_000, 4), 2_500_000);
  });

  it('falls back to 1 participant', () => {
    assert.equal(getBudgetPerPerson(1000, 0), 1000);
  });
});

describe('getBudgetTotalFromForm', () => {
  it('does not multiply per-person by 2', () => {
    assert.equal(getBudgetTotalFromForm({ budgetPerPerson: 5_000_000 }), null);
    assert.equal(getBudgetTotalFromForm({ totalBudget: 8_000_000 }), 8_000_000);
  });
});
