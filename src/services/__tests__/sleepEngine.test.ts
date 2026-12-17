import { describe, expect, it } from 'vitest';
import {
  applyAgeSleepNorms,
  calculate3DaySleepBalance,
  calculateSleepForecast,
  formatChildAgeUk,
  getAgeSleepProfile,
  getNextWakeTargetTimestamp,
  toDateKey,
} from '../sleepEngine';
import { DEFAULT_SLEEP_SETTINGS, type SleepLog } from '../../types';

const MIN = 60_000;

describe('sleepEngine', () => {
  it('handles midnight rollover for next wake target', () => {
    const afterMidnight = new Date(2026, 3, 10, 0, 20, 0, 0).getTime();
    const target = getNextWakeTargetTimestamp(afterMidnight, '07:15');
    const targetDate = new Date(target);

    expect(targetDate.getDate()).toBe(10);
    expect(targetDate.getHours()).toBe(7);
    expect(targetDate.getMinutes()).toBe(15);

    const evening = new Date(2026, 3, 10, 21, 0, 0, 0).getTime();
    const tomorrowTarget = getNextWakeTargetTimestamp(evening, '07:15');
    expect(new Date(tomorrowTarget).getDate()).toBe(11);
  });

  it('calculates optimal nap window in the morning and bedtime after nap', () => {
    const wakeAt715 = new Date(2026, 3, 10, 7, 15, 0, 0).getTime();
    const nightStart = new Date(2026, 3, 9, 20, 45, 0, 0).getTime();
    const logs: SleepLog[] = [
      { id: 'n1', startTime: nightStart, endTime: wakeAt715, type: 'night' },
    ];

    const morningNow = new Date(2026, 3, 10, 10, 0, 0, 0).getTime();
    const morningForecast = calculateSleepForecast({
      logs,
      dayMeta: [],
      settings: DEFAULT_SLEEP_SETTINGS,
      wakeTargetMode: 'weekday',
      now: morningNow,
    });

    // 7:15 + 5h30m = 12:45 center (12:30 - 13:00)
    expect(morningForecast.optimalNapWindow).not.toBeNull();
    expect(new Date(morningForecast.optimalNapWindow!.targetCenter).getHours()).toBe(12);
    expect(new Date(morningForecast.optimalNapWindow!.targetCenter).getMinutes()).toBe(45);

    // Now add a nap 13:00 - 15:00 and check evening bedtime
    const napLogs: SleepLog[] = [
      ...logs,
      {
        id: 'nap1',
        startTime: new Date(2026, 3, 10, 13, 0, 0, 0).getTime(),
        endTime: new Date(2026, 3, 10, 15, 0, 0, 0).getTime(),
        type: 'nap',
      },
    ];
    const eveningNow = new Date(2026, 3, 10, 18, 0, 0, 0).getTime();
    const eveningForecast = calculateSleepForecast({
      logs: napLogs,
      dayMeta: [],
      settings: DEFAULT_SLEEP_SETTINGS,
      wakeTargetMode: 'weekday',
      now: eveningNow,
    });

    expect(eveningForecast.optimalNapWindow).toBeNull();
    // Reverse bedtime for 07:15 - 10h30m = 20:45
    expect(new Date(eveningForecast.reverseBedtime).getHours()).toBe(20);
    expect(new Date(eveningForecast.reverseBedtime).getMinutes()).toBe(45);
    expect(eveningForecast.ritualStartTime).toBe(
      eveningForecast.recommendedBedtime - DEFAULT_SLEEP_SETTINGS.ritualMinutes * MIN,
    );
  });

  it('shifts bedtime earlier on no-nap days', () => {
    const now = new Date(2026, 3, 10, 16, 0, 0, 0).getTime();
    const todayKey = toDateKey(now);
    const wakeAt715 = new Date(2026, 3, 10, 7, 15, 0, 0).getTime();
    const logs: SleepLog[] = [
      {
        id: 'n1',
        startTime: new Date(2026, 3, 9, 20, 45, 0, 0).getTime(),
        endTime: wakeAt715,
        type: 'night',
      },
    ];

    const normal = calculateSleepForecast({
      logs,
      dayMeta: [{ dateKey: todayKey, noNapDay: false }],
      settings: DEFAULT_SLEEP_SETTINGS,
      wakeTargetMode: 'weekday',
      now,
    });

    const noNap = calculateSleepForecast({
      logs,
      dayMeta: [{ dateKey: todayKey, noNapDay: true }],
      settings: DEFAULT_SLEEP_SETTINGS,
      wakeTargetMode: 'weekday',
      now,
    });

    expect(noNap.recommendedBedtime).toBeLessThan(normal.recommendedBedtime);
  });

  it('shows deficit warning in reverse reality check when child fell asleep late', () => {
    const now = new Date(2026, 3, 10, 22, 0, 0, 0).getTime();
    const lateBedtime = new Date(2026, 3, 10, 21, 40, 0, 0).getTime();
    const logs: SleepLog[] = [
      { id: 'night-active', startTime: lateBedtime, endTime: null, type: 'night' },
    ];

    const forecast = calculateSleepForecast({
      logs,
      dayMeta: [],
      settings: DEFAULT_SLEEP_SETTINGS,
      wakeTargetMode: 'weekday',
      now,
    });

    // 21:40 + 10h30m = 08:10 vs 07:15 -> -55 min deficit
    expect(forecast.realityCheck.isDeficitWarning).toBe(true);
    expect(forecast.realityCheck.detail).toContain('-55 хв');
  });

  it('computes 3-day sleep balance as ok or deficit', () => {
    const now = new Date(2026, 3, 10, 12, 0, 0, 0).getTime();
    const shortLogs: SleepLog[] = [
      {
        id: 'd1',
        startTime: new Date(2026, 3, 8, 22, 0, 0, 0).getTime(),
        endTime: new Date(2026, 3, 9, 7, 0, 0, 0).getTime(), // 9h
        type: 'night',
      },
      {
        id: 'd2',
        startTime: new Date(2026, 3, 7, 22, 0, 0, 0).getTime(),
        endTime: new Date(2026, 3, 8, 7, 0, 0, 0).getTime(), // 9h
        type: 'night',
      },
    ];

    const deficitBalance = calculate3DaySleepBalance(
      shortLogs,
      [],
      DEFAULT_SLEEP_SETTINGS,
      now,
    );
    expect(deficitBalance.status).toBe('deficit');
    expect(deficitBalance.balanceMinutes).toBeLessThan(0);

    const healthyLogs: SleepLog[] = [
      {
        id: 'h1n',
        startTime: new Date(2026, 3, 8, 20, 45, 0, 0).getTime(),
        endTime: new Date(2026, 3, 9, 7, 15, 0, 0).getTime(), // 10.5h
        type: 'night',
      },
      {
        id: 'h1d',
        startTime: new Date(2026, 3, 9, 13, 0, 0, 0).getTime(),
        endTime: new Date(2026, 3, 9, 15, 0, 0, 0).getTime(), // 2h
        type: 'nap',
      },
    ];

    const okBalance = calculate3DaySleepBalance(
      healthyLogs,
      [],
      DEFAULT_SLEEP_SETTINGS,
      now,
    );
    expect(okBalance.status).toBe('ok');
  });

  it('formats child age in Ukrainian with proper year declensions', () => {
    expect(formatChildAgeUk(0)).toBe('Новонароджений (< 1 міс.)');
    expect(formatChildAgeUk(8)).toBe('8 міс.');
    expect(formatChildAgeUk(12)).toBe('1 рік');
    expect(formatChildAgeUk(14)).toBe('1 рік 2 міс.');
    expect(formatChildAgeUk(28)).toBe('2 роки 4 міс.');
    expect(formatChildAgeUk(60)).toBe('5 років');
  });

  it('computes age-based sleep norms by birth date and applies them cleanly', () => {
    const now = new Date(2026, 11, 17, 12, 0, 0, 0).getTime();

    // Invalid or future birth dates return null
    expect(getAgeSleepProfile(null, now)).toBeNull();
    expect(getAgeSleepProfile('2027-01-01', now)).toBeNull();

    // 6 months old (2026-06-17)
    const infant = getAgeSleepProfile('2026-06-17', now);
    expect(infant?.ageMonths).toBe(6);
    expect(infant?.stageLabelUk).toBe('4–6 місяців');
    expect(infant?.recommendedSettings.wakeWindowBeforeNapMinutes).toBe(135);

    // 2 years 4 months old (2024-08-17)
    const toddler = getAgeSleepProfile('2024-08-17', now);
    expect(toddler?.ageMonths).toBe(28);
    expect(toddler?.ageLabelUk).toBe('2 роки 4 міс.');
    expect(toddler?.stageLabelUk).toBe('2–3 роки');

    const updated = applyAgeSleepNorms(DEFAULT_SLEEP_SETTINGS, infant!);
    expect(updated.wakeWindowBeforeNapMinutes).toBe(135);
    expect(updated.weekdayWakeTarget).toBe(DEFAULT_SLEEP_SETTINGS.weekdayWakeTarget);
  });
});
