/**
 * Per-person budget from total and backend participantCount.
 * Never assumes a round-trip party of 2.
 */
export function getBudgetPerPerson(totalBudget, participantCount) {
  const total = Number(totalBudget);
  if (!Number.isFinite(total) || total <= 0) return 0;
  const people = Math.max(1, Math.round(Number(participantCount) || 1));
  return Math.round(total / people);
}

export function getBudgetTotalFromForm(itineraryObj) {
  if (itineraryObj?.totalBudget != null && itineraryObj.totalBudget !== '') {
    const n = Number(itineraryObj.totalBudget);
    return Number.isFinite(n) ? n : null;
  }
  if (itineraryObj?.budgetTotal != null && itineraryObj.budgetTotal !== '') {
    const n = Number(itineraryObj.budgetTotal);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}
