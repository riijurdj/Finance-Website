// Mirrors server/validators/recurringItem.validator.js's CADENCES — keep both lists in sync.
export const CADENCE_OPTIONS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Biweekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'annual', label: 'Annual' },
];

export const CADENCE_LABEL = Object.fromEntries(CADENCE_OPTIONS.map((c) => [c.value, c.label]));
