import type {
  DaySleepMeta,
  SleepLog,
  SleepSettings,
  WakeTargetMode,
} from '../types';

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * 60_000;

export interface CurrentSleepState {
  status: 'sleeping' | 'awake';
  activeLog: SleepLog | null;
  lastCompletedLog: SleepLog | null;
  elapsedMinutes: number | null;
  lastEventTime: number | null;
}

export interface SleepBalanceSummary {
  status: 'ok' | 'deficit' | 'insufficient';
  balanceMinutes: number;
  daysCount: number;
  dailyTargetMinutes: number;
  message: string;
}

export interface SleepForecast {
  wakeTargetMode: WakeTargetMode;
  wakeTargetTime: number;
  wakeTargetLabel: string;
  todayWakeTime: number | null;
  todayNaps: SleepLog[];
  todayNapMinutes: number;
  noNapDay: boolean;
  isAfterBedtime: boolean;
  activeBedtimeLog: SleepLog | null;
  optimalNapWindow: {
    start: number;
    end: number;
    targetCenter: number;
  } | null;
  recommendedBedtime: number;
  ritualStartTime: number;
  reverseBedtime: number;
  realityCheck: {
    headline: string;
    detail: string;
    isDeficitWarning: boolean;
  };
  awakeProgress: {
    currentAwakeMinutes: number | null;
    targetWakeWindowMinutes: number;
    percent: number;
  };
}

export interface AgeSleepProfile {
  ageMonths: number;
  ageLabelUk: string;
  stageLabelUk: string;
  totalSleepRangeLabel: string;
  nightSleepRangeLabel: string;
  napSummaryLabel: string;
  wakeWindowRangeLabel: string;
  tipUk: string;
  recommendedSettings: Pick<
    SleepSettings,
    | 'targetNightSleepMinutes'
    | 'wakeWindowBeforeNapMinutes'
    | 'wakeWindowAfterNapMinutes'
    | 'noNapEarlyBedtimeShiftMinutes'
    | 'ritualMinutes'
  >;
}

function pluralizeYearsUk(years: number): string {
  const mod100 = years % 100;
  const mod10 = years % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'років';
  if (mod10 === 1) return 'рік';
  if (mod10 >= 2 && mod10 <= 4) return 'роки';
  return 'років';
}

export function formatChildAgeUk(ageMonths: number): string {
  const safeMonths = Math.max(0, Math.floor(ageMonths));
  if (safeMonths === 0) return 'Новонароджений (< 1 міс.)';
  if (safeMonths < 12) return `${safeMonths} міс.`;

  const years = Math.floor(safeMonths / 12);
  const remMonths = safeMonths % 12;
  const yearsText = `${years} ${pluralizeYearsUk(years)}`;
  return remMonths > 0 ? `${yearsText} ${remMonths} міс.` : yearsText;
}

export function getAgeSleepProfile(
  birthDateIso: string | null,
  now = Date.now(),
): AgeSleepProfile | null {
  if (!birthDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(birthDateIso)) {
    return null;
  }

  const [yStr, mStr, dStr] = birthDateIso.split('-');
  const birthYear = Number(yStr);
  const birthMonth = Number(mStr);
  const birthDay = Number(dStr);
  const birthDate = new Date(birthYear, birthMonth - 1, birthDay);

  if (
    Number.isNaN(birthDate.getTime()) ||
    birthDate.getFullYear() !== birthYear ||
    birthDate.getMonth() !== birthMonth - 1 ||
    birthDate.getDate() !== birthDay
  ) {
    return null;
  }

  const nowDate = new Date(now);
  if (birthDate.getTime() > nowDate.getTime()) {
    return null;
  }

  let ageMonths =
    (nowDate.getFullYear() - birthYear) * 12 +
    (nowDate.getMonth() - (birthMonth - 1));
  if (nowDate.getDate() < birthDay) {
    ageMonths -= 1;
  }
  ageMonths = Math.max(0, ageMonths);
  const ageLabelUk = formatChildAgeUk(ageMonths);

  if (ageMonths <= 3) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '0–3 місяці',
      totalSleepRangeLabel: '14–17 год / добу',
      nightSleepRangeLabel: '9–10 год',
      napSummaryLabel: '4–5 коротких снів',
      wakeWindowRangeLabel: '1 год – 1 год 30 хв',
      tipUk:
        'Короткі вікна неспання та часті сни. Орієнтуйтеся на ранні ознаки втоми, щоб уникнути перевтоми.',
      recommendedSettings: {
        targetNightSleepMinutes: 570,
        wakeWindowBeforeNapMinutes: 75,
        wakeWindowAfterNapMinutes: 90,
        noNapEarlyBedtimeShiftMinutes: 45,
        ritualMinutes: 20,
      },
    };
  }

  if (ageMonths <= 6) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '4–6 місяців',
      totalSleepRangeLabel: '13–15 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: '3 денні сни',
      wakeWindowRangeLabel: '2 год – 2 год 30 хв',
      tipUk:
        'Формується стабільніший циркадний ритм. Спокійний ритуал перед сном допомагає легше засинати.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 135,
        wakeWindowAfterNapMinutes: 150,
        noNapEarlyBedtimeShiftMinutes: 60,
        ritualMinutes: 25,
      },
    };
  }

  if (ageMonths <= 9) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '7–9 місяців',
      totalSleepRangeLabel: '13–14 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: '2–3 денні сни',
      wakeWindowRangeLabel: '3 год – 3 год 30 хв',
      tipUk:
        'Період активних рухових навичок: іноді третій вечірній мікросон поступово зникає.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 180,
        wakeWindowAfterNapMinutes: 210,
        noNapEarlyBedtimeShiftMinutes: 60,
        ritualMinutes: 25,
      },
    };
  }

  if (ageMonths <= 13) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '10–13 місяців',
      totalSleepRangeLabel: '12.5–14 год / добу',
      nightSleepRangeLabel: '10.5–11.5 год',
      napSummaryLabel: '2 денні сни',
      wakeWindowRangeLabel: '3 год 30 хв – 4 год',
      tipUk:
        'Стабільний режим із двох денних снів. Другий сон бажано завершувати за 3.5–4 години до ночі.',
      recommendedSettings: {
        targetNightSleepMinutes: 660,
        wakeWindowBeforeNapMinutes: 210,
        wakeWindowAfterNapMinutes: 240,
        noNapEarlyBedtimeShiftMinutes: 60,
        ritualMinutes: 25,
      },
    };
  }

  if (ageMonths <= 18) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '14–18 місяців',
      totalSleepRangeLabel: '12–13.5 год / добу',
      nightSleepRangeLabel: '10.5–11.5 год',
      napSummaryLabel: '1–2 денні сни',
      wakeWindowRangeLabel: '4 год 45 хв – 5 год 15 хв',
      tipUk:
        'Час переходу на 1 денний сон. У дні з одним коротким сном зміщуйте вечірній відбій раніше.',
      recommendedSettings: {
        targetNightSleepMinutes: 660,
        wakeWindowBeforeNapMinutes: 285,
        wakeWindowAfterNapMinutes: 315,
        noNapEarlyBedtimeShiftMinutes: 75,
        ritualMinutes: 30,
      },
    };
  }

  if (ageMonths <= 24) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '19–24 місяці',
      totalSleepRangeLabel: '12–13 год / добу',
      nightSleepRangeLabel: '10.5–11 год',
      napSummaryLabel: '1 денний сон (1.5–2.5 год)',
      wakeWindowRangeLabel: '5 год 15 хв – 5 год 45 хв',
      tipUk:
        'Один повноцінний денний сон після обіду. Стабільний вечірній ритуал зменшує опір перед сном.',
      recommendedSettings: {
        targetNightSleepMinutes: 645,
        wakeWindowBeforeNapMinutes: 315,
        wakeWindowAfterNapMinutes: 345,
        noNapEarlyBedtimeShiftMinutes: 75,
        ritualMinutes: 30,
      },
    };
  }

  if (ageMonths <= 36) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '2–3 роки',
      totalSleepRangeLabel: '11.5–12.5 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: '1 денний сон (1.5–2 год)',
      wakeWindowRangeLabel: '5 год 30 хв – 6 год',
      tipUk:
        'Оптимальний садковий ритм: один денний сон близько 13:00 та спокійний відбій увечері.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 330,
        wakeWindowAfterNapMinutes: 360,
        noNapEarlyBedtimeShiftMinutes: 75,
        ritualMinutes: 30,
      },
    };
  }

  if (ageMonths <= 48) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '3–4 роки',
      totalSleepRangeLabel: '11–12 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: '1 денний сон (1–1.5 год)',
      wakeWindowRangeLabel: '5 год 45 хв – 6 год',
      tipUk:
        'Якщо денний сон стає занадто довгим, вечірнє засинання може зміщуватись пізніше.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 345,
        wakeWindowAfterNapMinutes: 360,
        noNapEarlyBedtimeShiftMinutes: 75,
        ritualMinutes: 30,
      },
    };
  }

  if (ageMonths <= 60) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '4–5 років',
      totalSleepRangeLabel: '10.5–11.5 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: '0–1 сон (або тиха година)',
      wakeWindowRangeLabel: '6 год',
      tipUk:
        'Частина дітей у цьому віці вже відмовляється від денного сну — тоді виручає «тиха година» та ранній відбій.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 360,
        wakeWindowAfterNapMinutes: 360,
        noNapEarlyBedtimeShiftMinutes: 60,
        ritualMinutes: 30,
      },
    };
  }

  if (ageMonths <= 84) {
    return {
      ageMonths,
      ageLabelUk,
      stageLabelUk: '5–7 років',
      totalSleepRangeLabel: '10–11 год / добу',
      nightSleepRangeLabel: '10–11 год',
      napSummaryLabel: 'Без денного сну (фокус на ніч)',
      wakeWindowRangeLabel: '6 год – 6 год 30 хв',
      tipUk:
        'Головне джерело відновлення — якісний нічний сон 10–11 годин без гаджетів за годину до сну.',
      recommendedSettings: {
        targetNightSleepMinutes: 630,
        wakeWindowBeforeNapMinutes: 360,
        wakeWindowAfterNapMinutes: 390,
        noNapEarlyBedtimeShiftMinutes: 45,
        ritualMinutes: 30,
      },
    };
  }

  return {
    ageMonths,
    ageLabelUk,
    stageLabelUk: '7+ років',
    totalSleepRangeLabel: '9–10 год / добу',
    nightSleepRangeLabel: '9–10 год',
    napSummaryLabel: 'Без денного сну',
    wakeWindowRangeLabel: '7 год+',
    tipUk:
      'Шкільний режим: стабільний час засинання і пробудження навіть у вихідні підтримує концентрацію.',
    recommendedSettings: {
      targetNightSleepMinutes: 570,
      wakeWindowBeforeNapMinutes: 420,
      wakeWindowAfterNapMinutes: 420,
      noNapEarlyBedtimeShiftMinutes: 30,
      ritualMinutes: 25,
    },
  };
}

export function applyAgeSleepNorms(
  current: SleepSettings,
  profile: AgeSleepProfile,
): SleepSettings {
  return {
    ...current,
    ...profile.recommendedSettings,
  };
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function toDateKey(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTimeUk(ts: number): string {
  return new Date(ts).toLocaleTimeString('uk-UA', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateLabelUk(dateKey: string, now = Date.now()): string {
  const todayKey = toDateKey(now);
  const yesterdayKey = toDateKey(now - DAY_MS);
  if (dateKey === todayKey) return 'Сьогодні';
  if (dateKey === yesterdayKey) return 'Вчора';
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1).toLocaleDateString('uk-UA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

export function formatDurationUk(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} хв`;
  if (m === 0) return `${h} год`;
  return `${h} год ${m} хв`;
}

export function formatSignedDurationUk(minutes: number): string {
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '-' : '+';
  return `${sign}${formatDurationUk(Math.abs(rounded))}`;
}

/**
 * Resolves the next morning wake-up target timestamp relative to `referenceTime`.
 * Handles midnight rollover: if `referenceTime` is 00:20 and target is 07:15,
 * it returns 07:15 of that SAME morning rather than jumping 31 hours ahead.
 */
export function getNextWakeTargetTimestamp(
  referenceTime: number,
  wakeTargetHHMM: string,
): number {
  const targetMin = parseTimeToMinutes(wakeTargetHHMM);
  const refDate = new Date(referenceTime);
  const candidate = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate(),
    Math.floor(targetMin / 60),
    targetMin % 60,
    0,
    0,
  ).getTime();

  // If the target time today is already past or less than 2 hours away,
  // it refers to tomorrow morning.
  if (candidate - referenceTime < 2 * 60 * MINUTE_MS) {
    return new Date(
      refDate.getFullYear(),
      refDate.getMonth(),
      refDate.getDate() + 1,
      Math.floor(targetMin / 60),
      targetMin % 60,
      0,
      0,
    ).getTime();
  }
  return candidate;
}

export function getCurrentSleepState(
  logs: SleepLog[],
  now: number,
): CurrentSleepState {
  const sorted = [...logs].sort((a, b) => b.startTime - a.startTime);
  const activeLog = sorted.find((l) => l.endTime === null) ?? null;

  if (activeLog) {
    return {
      status: 'sleeping',
      activeLog,
      lastCompletedLog: sorted.find((l) => l.endTime !== null) ?? null,
      elapsedMinutes: Math.max(0, Math.round((now - activeLog.startTime) / MINUTE_MS)),
      lastEventTime: activeLog.startTime,
    };
  }

  const completed = sorted
    .filter((l): l is SleepLog & { endTime: number } => l.endTime !== null)
    .sort((a, b) => b.endTime - a.endTime);

  const lastCompletedLog = completed[0] ?? null;
  const elapsedMinutes = lastCompletedLog
    ? Math.max(0, Math.round((now - lastCompletedLog.endTime) / MINUTE_MS))
    : null;

  return {
    status: 'awake',
    activeLog: null,
    lastCompletedLog,
    elapsedMinutes,
    lastEventTime: lastCompletedLog ? lastCompletedLog.endTime : null,
  };
}

export function calculate3DaySleepBalance(
  logs: SleepLog[],
  dayMeta: DaySleepMeta[],
  settings: SleepSettings,
  now: number,
): SleepBalanceSummary {
  const napStartMin = parseTimeToMinutes(settings.kindergartenNapStart);
  const napEndMin = parseTimeToMinutes(settings.kindergartenNapEnd);
  const defaultNapMinutes =
    napEndMin > napStartMin ? napEndMin - napStartMin : 120;
  const dailyTargetMinutes = settings.targetNightSleepMinutes + defaultNapMinutes;

  const totalsByDay = new Map<string, number>();

  for (const log of logs) {
    if (log.endTime === null || log.endTime <= log.startTime) continue;
    const durationMin = Math.round((log.endTime - log.startTime) / MINUTE_MS);
    // Attribute a sleep segment to the local date it ended (cleanly handles overnight sleep)
    const dayKey = toDateKey(log.endTime);
    totalsByDay.set(dayKey, (totalsByDay.get(dayKey) ?? 0) + durationMin);
  }

  const noNapMap = new Map(dayMeta.map((m) => [m.dateKey, m.noNapDay]));

  // Look at the last 3 days (yesterday, -2 days, -3 days) plus today if completed night+nap
  const candidateKeys: string[] = [];
  for (let offset = 1; offset <= 3; offset++) {
    candidateKeys.push(toDateKey(now - offset * DAY_MS));
  }

  const daysWithData = candidateKeys.filter((k) => (totalsByDay.get(k) ?? 0) > 0);
  if (daysWithData.length === 0) {
    const todayTotal = totalsByDay.get(toDateKey(now)) ?? 0;
    if (todayTotal === 0) {
      return {
        status: 'insufficient',
        balanceMinutes: 0,
        daysCount: 0,
        dailyTargetMinutes,
        message: 'Недостатньо даних за 3 дні — записуйте сон для розрахунку балансу',
      };
    }
    daysWithData.push(toDateKey(now));
  }

  let totalBalance = 0;
  for (const key of daysWithData) {
    const actual = totalsByDay.get(key) ?? 0;
    const isNoNap = noNapMap.get(key) ?? false;
    const dayTarget = isNoNap
      ? settings.targetNightSleepMinutes + Math.round(defaultNapMinutes * 0.4)
      : dailyTargetMinutes;
    totalBalance += actual - dayTarget;
  }

  if (totalBalance <= -45) {
    return {
      status: 'deficit',
      balanceMinutes: totalBalance,
      daysCount: daysWithData.length,
      dailyTargetMinutes,
      message: `Накопичено ${formatSignedDurationUk(totalBalance)} недосипу — сьогодні вкладіть раніше`,
    };
  }

  return {
    status: 'ok',
    balanceMinutes: totalBalance,
    daysCount: daysWithData.length,
    dailyTargetMinutes,
    message: 'Сон у нормі ✅',
  };
}

export function calculateSleepForecast(params: {
  logs: SleepLog[];
  dayMeta: DaySleepMeta[];
  settings: SleepSettings;
  wakeTargetMode: WakeTargetMode;
  now: number;
}): SleepForecast {
  const { logs, dayMeta, settings, wakeTargetMode, now } = params;
  const todayKey = toDateKey(now);
  const noNapDay =
    dayMeta.find((m) => m.dateKey === todayKey)?.noNapDay ?? false;

  const wakeTargetHHMM =
    wakeTargetMode === 'weekday'
      ? settings.weekdayWakeTarget
      : settings.weekendWakeTarget;
  const wakeTargetTime = getNextWakeTargetTimestamp(now, wakeTargetHHMM);
  const wakeTargetLabel = formatTimeUk(wakeTargetTime);

  // Find today's morning wake-up (end of night sleep ending today, or earliest wake today)
  const nightWakesToday = logs
    .filter(
      (l): l is SleepLog & { endTime: number } =>
        l.endTime !== null &&
        l.type === 'night' &&
        toDateKey(l.endTime) === todayKey,
    )
    .sort((a, b) => a.endTime - b.endTime);

  const todayWakeTime =
    nightWakesToday.length > 0 ? nightWakesToday[0].endTime : null;

  const todayNaps = logs
    .filter((l) => l.type === 'nap' && toDateKey(l.startTime) === todayKey)
    .sort((a, b) => a.startTime - b.startTime);

  const completedTodayNaps = todayNaps.filter(
    (l): l is SleepLog & { endTime: number } => l.endTime !== null,
  );
  const todayNapMinutes = completedTodayNaps.reduce(
    (sum, n) => sum + Math.max(0, Math.round((n.endTime - n.startTime) / MINUTE_MS)),
    0,
  );

  // Check if child is currently in night sleep or fell asleep late tonight
  const activeNightLog =
    logs.find((l) => l.type === 'night' && l.endTime === null) ?? null;
  const isAfterBedtime = activeNightLog !== null;

  // Optimal nap window (only relevant if not noNapDay and no nap logged yet today)
  let optimalNapWindow: SleepForecast['optimalNapWindow'] = null;
  if (!noNapDay && todayNaps.length === 0 && !isAfterBedtime) {
    const baseWake =
      todayWakeTime ??
      new Date(
        new Date(now).getFullYear(),
        new Date(now).getMonth(),
        new Date(now).getDate(),
        Math.floor(parseTimeToMinutes(settings.weekdayWakeTarget) / 60),
        parseTimeToMinutes(settings.weekdayWakeTarget) % 60,
        0,
        0,
      ).getTime();
    const targetCenter =
      baseWake + settings.wakeWindowBeforeNapMinutes * MINUTE_MS;
    optimalNapWindow = {
      start: targetCenter - 15 * MINUTE_MS,
      end: targetCenter + 15 * MINUTE_MS,
      targetCenter,
    };
  }

  // Reverse bedtime from tomorrow's wake target
  const reverseBedtime =
    wakeTargetTime - settings.targetNightSleepMinutes * MINUTE_MS;

  // Forward bedtime from last nap end (or estimated nap end)
  let forwardBedtime: number;
  if (completedTodayNaps.length > 0) {
    const lastNapEnd = completedTodayNaps[completedTodayNaps.length - 1].endTime;
    forwardBedtime = lastNapEnd + settings.wakeWindowAfterNapMinutes * MINUTE_MS;
  } else if (noNapDay) {
    const baseMorning =
      todayWakeTime ??
      new Date(
        new Date(now).getFullYear(),
        new Date(now).getMonth(),
        new Date(now).getDate(),
        7,
        30,
        0,
        0,
      ).getTime();
    // Without a nap, total awake day is ~12.5h minus no-nap shift
    forwardBedtime =
      baseMorning +
      (settings.wakeWindowBeforeNapMinutes + settings.wakeWindowAfterNapMinutes) *
        MINUTE_MS;
  } else {
    // Estimate using kindergarten nap end today
    const kgEndMin = parseTimeToMinutes(settings.kindergartenNapEnd);
    const d = new Date(now);
    const estNapEnd = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      Math.floor(kgEndMin / 60),
      kgEndMin % 60,
      0,
      0,
    ).getTime();
    forwardBedtime = estNapEnd + settings.wakeWindowAfterNapMinutes * MINUTE_MS;
  }

  // Balance forward and reverse bedtime (never recommend later than reverse + 15m if forward allows)
  let standardBedtime = Math.round((forwardBedtime + reverseBedtime) / 2);
  if (noNapDay) {
    standardBedtime =
      Math.min(reverseBedtime, standardBedtime) -
      settings.noNapEarlyBedtimeShiftMinutes * MINUTE_MS;
  }

  const recommendedBedtime = standardBedtime;
  const ritualStartTime =
    recommendedBedtime - settings.ritualMinutes * MINUTE_MS;

  // Reverse reality check message
  let realityCheck: SleepForecast['realityCheck'];
  if (activeNightLog) {
    const naturalWake =
      activeNightLog.startTime + settings.targetNightSleepMinutes * MINUTE_MS;
    const diffMin = Math.round((wakeTargetTime - naturalWake) / MINUTE_MS);

    if (diffMin < -5) {
      realityCheck = {
        headline: `При засинанні о ${formatTimeUk(activeNightLog.startTime)} природний підйом о ${formatTimeUk(naturalWake)}.`,
        detail: `Якщо будити о ${wakeTargetLabel} — буде ${formatSignedDurationUk(diffMin)} недосипу.`,
        isDeficitWarning: true,
      };
    } else {
      realityCheck = {
        headline: `Заснула о ${formatTimeUk(activeNightLog.startTime)} — природний підйом близько ${formatTimeUk(naturalWake)}.`,
        detail: `До цільового підйому о ${wakeTargetLabel} дитина встигає виспатися.`,
        isDeficitWarning: false,
      };
    }
  } else {
    realityCheck = {
      headline: `Щоб завтра легко встала о ${wakeTargetLabel} — заснути до ${formatTimeUk(reverseBedtime)}`,
      detail: `Початок вечірнього ритуалу о ${formatTimeUk(reverseBedtime - settings.ritualMinutes * MINUTE_MS)}.`,
      isDeficitWarning: false,
    };
  }

  // Progress bar for current awake window
  const sleepState = getCurrentSleepState(logs, now);
  let targetWakeWindowMinutes = settings.wakeWindowAfterNapMinutes;
  if (completedTodayNaps.length === 0 && !noNapDay) {
    targetWakeWindowMinutes = settings.wakeWindowBeforeNapMinutes;
  } else if (noNapDay) {
    targetWakeWindowMinutes =
      settings.wakeWindowBeforeNapMinutes +
      settings.wakeWindowAfterNapMinutes -
      settings.noNapEarlyBedtimeShiftMinutes;
  }

  const currentAwakeMinutes =
    sleepState.status === 'awake' ? sleepState.elapsedMinutes : null;
  const percent =
    currentAwakeMinutes !== null && targetWakeWindowMinutes > 0
      ? Math.min(100, Math.round((currentAwakeMinutes / targetWakeWindowMinutes) * 100))
      : 0;

  return {
    wakeTargetMode,
    wakeTargetTime,
    wakeTargetLabel,
    todayWakeTime,
    todayNaps,
    todayNapMinutes,
    noNapDay,
    isAfterBedtime,
    activeBedtimeLog: activeNightLog,
    optimalNapWindow,
    recommendedBedtime,
    ritualStartTime,
    reverseBedtime,
    realityCheck,
    awakeProgress: {
      currentAwakeMinutes,
      targetWakeWindowMinutes,
      percent,
    },
  };
}
