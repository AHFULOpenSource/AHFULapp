import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocalDayRange } from '../src/Food/FoodLogDates.js';

test('daily food log spans local midnights across the spring clock change', (t) => {
  const originalTimezone = process.env.TZ;
  t.after(() => {
    if (originalTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = originalTimezone;
  });
  process.env.TZ = 'America/New_York';

  const { start, end } = getLocalDayRange('2025-03-09');
  assert.deepEqual(start, new Date(2025, 2, 9, 0));
  assert.deepEqual(end, new Date(2025, 2, 10, 0));

  const inRange = (date) => date >= start && date < end;
  assert.equal(inRange(new Date(2025, 2, 8, 21)), false);
  assert.equal(inRange(new Date(2025, 2, 9, 21)), true);
});
