import { standupClock } from './standup-clock';

describe('Stand-up clock', () => {
  it('uses the Istanbul date after midnight, not yesterday in UTC', () => {
    expect(standupClock(new Date('2026-12-18T21:05:00Z'))).toEqual({
      date: '2026-12-19',
      day: 6,
      minutes: 5,
    });
  });
});
