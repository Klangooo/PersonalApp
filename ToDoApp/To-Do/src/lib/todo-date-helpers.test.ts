import assert from 'node:assert/strict';
import test from 'node:test';

import { normalizeDateTime, validateFutureDateTime } from './todo-date-helpers';

test('normalizeDateTime applies local 09:00 for date-only values', () => {
  const result = normalizeDateTime('2030-06-15');

  assert.equal(result.getFullYear(), 2030);
  assert.equal(result.getMonth(), 5);
  assert.equal(result.getDate(), 15);
  assert.equal(result.getHours(), 9);
  assert.equal(result.getMinutes(), 0);
});

test('validateFutureDateTime rejects past date/time values', () => {
  const referenceDate = new Date(2030, 5, 15, 12, 0, 0, 0);

  assert.throws(
    () => validateFutureDateTime('2030-06-15T09:00:00', referenceDate),
    /future/i
  );
});
