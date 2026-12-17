import {
  AlertCircle,
  BedDouble,
  Clock,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculate3DaySleepBalance,
  calculateSleepForecast,
  formatDateLabelUk,
  formatDurationUk,
  formatTimeUk,
  getCurrentSleepState,
  toDateKey,
} from '../services/sleepEngine';
import type {
  AppSettings,
  DaySleepMeta,
  SleepLog,
  SleepSegmentType,
  WakeTargetMode,
} from '../types';
import { SleepLogModal } from './SleepLogModal';

interface SleepTabProps {
  settings: AppSettings;
  logs: SleepLog[];
  dayMeta: DaySleepMeta[];
  wakeTargetMode: WakeTargetMode;
  now: number;
  onChangeWakeTargetMode: (mode: WakeTargetMode) => void;
  onToggleSleepNow: (type: SleepSegmentType) => void;
  onAdjustLastTimestamp: (deltaMinutes: number) => void;
  onAddKindergartenNap: () => void;
  onToggleNoNapDay: () => void;
  onSaveSleepLog: (log: SleepLog) => void;
  onDeleteSleepLog: (id: string) => void;
}

const ADJUST_CHIPS = [-15, -5, 5, 15];

export function SleepTab({
  settings,
  logs,
  dayMeta,
  wakeTargetMode,
  now,
  onChangeWakeTargetMode,
  onToggleSleepNow,
  onAdjustLastTimestamp,
  onAddKindergartenNap,
  onToggleNoNapDay,
  onSaveSleepLog,
  onDeleteSleepLog,
}: SleepTabProps) {
  const [nextSleepType, setNextSleepType] = useState<SleepSegmentType>(() => {
    const h = new Date(now).getHours();
    return h >= 19 || h < 6 ? 'night' : 'nap';
  });
  const [modalLog, setModalLog] = useState<SleepLog | null | undefined>(undefined);

  const sleepState = getCurrentSleepState(logs, now);
  const forecast = calculateSleepForecast({
    logs,
    dayMeta,
    settings: settings.sleep,
    wakeTargetMode,
    now,
  });
  const balance = calculate3DaySleepBalance(
    logs,
    dayMeta,
    settings.sleep,
    now,
  );

  const activeTargetLog =
    sleepState.status === 'sleeping'
      ? sleepState.activeLog
      : sleepState.lastCompletedLog;

  // Group logs by dateKey for clean daily timeline
  const groupedLogs = new Map<string, SleepLog[]>();
  const sortedLogs = [...logs].sort((a, b) => b.startTime - a.startTime);
  for (const log of sortedLogs.slice(0, 20)) {
    const key = toDateKey(log.startTime);
    const list = groupedLogs.get(key) ?? [];
    list.push(log);
    groupedLogs.set(key, list);
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Сон дитини
          </h1>
          <p className="text-xs text-stone-500">
            Трекінг та розрахунок вікна неспання
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalLog(null)}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-semibold text-stone-800 shadow-xs ring-1 ring-stone-200/80 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Додати сон</span>
        </button>
      </header>

      {/* Live Status Hero Card */}
      <section
        className={`rounded-2xl border p-4 shadow-xs transition-colors ${
          sleepState.status === 'sleeping'
            ? 'border-indigo-200 bg-indigo-50/70'
            : 'border-stone-200/80 bg-white'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                sleepState.status === 'sleeping'
                  ? 'bg-indigo-100 text-indigo-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              {sleepState.status === 'sleeping' ? (
                <>
                  <Moon className="h-3.5 w-3.5" />
                  <span>
                    Спить ({sleepState.activeLog?.type === 'nap' ? 'денний сон' : 'нічний сон'})
                  </span>
                </>
              ) : (
                <>
                  <Sun className="h-3.5 w-3.5" />
                  <span>Не спить</span>
                </>
              )}
            </span>

            <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
              {sleepState.elapsedMinutes !== null
                ? formatDurationUk(sleepState.elapsedMinutes)
                : 'Ще немає записів'}
            </div>

            {sleepState.lastEventTime && (
              <p className="mt-0.5 text-xs text-stone-500">
                {sleepState.status === 'sleeping' ? 'Заснула о ' : 'Прокинулась о '}
                <span className="font-semibold text-stone-800">
                  {formatTimeUk(sleepState.lastEventTime)}
                </span>
              </p>
            )}
          </div>

          {sleepState.status === 'awake' && (
            <div className="flex rounded-xl bg-stone-100 p-1">
              {(['nap', 'night'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNextSleepType(t)}
                  className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold ${
                    nextSleepType === t
                      ? 'bg-white text-stone-900 shadow-xs'
                      : 'text-stone-500'
                  }`}
                >
                  {t === 'nap' ? 'Денний' : 'Ніч'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Awake window progress bar */}
        {sleepState.status === 'awake' &&
          forecast.awakeProgress.currentAwakeMinutes !== null && (
            <div className="mt-3">
              <div className="flex justify-between text-[11px] font-medium text-stone-500">
                <span>Вікно неспання</span>
                <span>
                  {formatDurationUk(forecast.awakeProgress.currentAwakeMinutes)} /{' '}
                  {formatDurationUk(forecast.awakeProgress.targetWakeWindowMinutes)}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  className={`h-full rounded-full transition-all ${
                    forecast.awakeProgress.percent >= 95
                      ? 'bg-amber-500'
                      : 'bg-indigo-500'
                  }`}
                  style={{ width: `${forecast.awakeProgress.percent}%` }}
                />
              </div>
            </div>
          )}

        {/* Primary One-Tap Toggle */}
        <button
          type="button"
          onClick={() => onToggleSleepNow(nextSleepType)}
          className={`mt-4 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-white shadow-sm active:scale-98 ${
            sleepState.status === 'sleeping'
              ? 'bg-amber-500 hover:bg-amber-600'
              : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          {sleepState.status === 'sleeping' ? (
            <>
              <Sun className="h-5 w-5" />
              <span>Прокинулась</span>
            </>
          ) : (
            <>
              <BedDouble className="h-5 w-5" />
              <span>Заснула</span>
            </>
          )}
        </button>

        {/* Quick Time Adjustment Chips */}
        {activeTargetLog && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {ADJUST_CHIPS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => onAdjustLastTimestamp(delta)}
                  className="min-h-[44px] rounded-xl bg-stone-100 px-2.5 text-xs font-semibold text-stone-700 active:scale-95"
                >
                  {delta > 0 ? `+${delta}` : delta} хв
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setModalLog(activeTargetLog)}
              aria-label="Редагувати час вручну"
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-stone-100 px-3 text-xs font-semibold text-stone-700 active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Змінити</span>
            </button>
          </div>
        )}
      </section>

      {/* Quick Day Mode Chips */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onAddKindergartenNap}
          className="min-h-[48px] rounded-2xl border border-stone-200/80 bg-white px-3 py-2 text-left shadow-xs active:scale-98"
        >
          <div className="text-xs font-bold text-stone-900">Сон у садку</div>
          <div className="text-[11px] text-stone-500">
            Додати {settings.sleep.kindergartenNapStart}–{settings.sleep.kindergartenNapEnd}
          </div>
        </button>

        <button
          type="button"
          onClick={onToggleNoNapDay}
          className={`min-h-[48px] rounded-2xl border px-3 py-2 text-left shadow-xs active:scale-98 ${
            forecast.noNapDay
              ? 'border-amber-300 bg-amber-50'
              : 'border-stone-200/80 bg-white'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-stone-900">
              Без денного сну
            </span>
            {forecast.noNapDay && (
              <span className="rounded-full bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                Активно
              </span>
            )}
          </div>
          <div className="text-[11px] text-stone-500">
            Відбій раніше на {formatDurationUk(settings.sleep.noNapEarlyBedtimeShiftMinutes)}
          </div>
        </button>
      </div>

      {/* Tomorrow Wake Target Switcher */}
      <div className="rounded-2xl border border-stone-200/80 bg-white p-3 shadow-xs">
        <div className="mb-2 text-xs font-semibold text-stone-500">
          Підйом завтра
        </div>
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => onChangeWakeTargetMode('weekday')}
            className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors ${
              wakeTargetMode === 'weekday'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600'
            }`}
          >
            Садок ({settings.sleep.weekdayWakeTarget})
          </button>
          <button
            type="button"
            onClick={() => onChangeWakeTargetMode('weekend')}
            className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors ${
              wakeTargetMode === 'weekend'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600'
            }`}
          >
            Вихідний ({settings.sleep.weekendWakeTarget})
          </button>
        </div>
      </div>

      {/* Actionable Forecast Cards */}
      <section className="space-y-2.5">
        {forecast.optimalNapWindow && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-800">
              <Sun className="h-4 w-4" />
              <span>Оптимальний денний сон</span>
            </div>
            <div className="mt-1 text-xl font-bold text-stone-900">
              {formatTimeUk(forecast.optimalNapWindow.start)} –{' '}
              {formatTimeUk(forecast.optimalNapWindow.end)}
            </div>
            <p className="mt-0.5 text-xs text-sky-900">
              Розраховано за ранковим пробудженням та вікном{' '}
              {formatDurationUk(settings.sleep.wakeWindowBeforeNapMinutes)}
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            <Sparkles className="h-4 w-4" />
            <span>Вечірній ритуал та відбій</span>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-stone-50 p-3">
              <div className="text-[11px] font-medium text-stone-500">
                Початок ритуалу
              </div>
              <div className="mt-0.5 text-xl font-bold text-stone-900">
                {formatTimeUk(forecast.ritualStartTime)}
              </div>
            </div>
            <div className="rounded-xl bg-indigo-50 p-3">
              <div className="text-[11px] font-medium text-indigo-700">
                Час засинання
              </div>
              <div className="mt-0.5 text-xl font-bold text-indigo-950">
                {formatTimeUk(forecast.recommendedBedtime)}
              </div>
            </div>
          </div>
        </div>

        {/* Reverse Reality Check */}
        <div
          className={`rounded-2xl border p-4 ${
            forecast.realityCheck.isDeficitWarning
              ? 'border-amber-200 bg-amber-50'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                forecast.realityCheck.isDeficitWarning
                  ? 'text-amber-600'
                  : 'text-emerald-700'
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-stone-900">
                {forecast.realityCheck.headline}
              </p>
              <p className="mt-0.5 text-xs text-stone-700">
                {forecast.realityCheck.detail}
              </p>
            </div>
          </div>
        </div>

        {/* 3-Day Sleep Balance Badge */}
        <div
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-xs font-semibold ${
            balance.status === 'deficit'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : balance.status === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-stone-200 bg-white text-stone-600'
          }`}
        >
          <span>{balance.message}</span>
          {balance.daysCount > 0 && (
            <span className="shrink-0 rounded-full bg-white/80 px-2 py-0.5 text-[11px]">
              за {balance.daysCount} дн.
            </span>
          )}
        </div>
      </section>

      {/* Daily Sleep Timeline */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wider text-stone-500">
          Історія сну
        </h2>

        {groupedLogs.size === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-xs text-stone-500">
            Записів сну ще немає. Натисніть «Заснула» або «Додати сон», щоб почати відстеження.
          </div>
        ) : (
          Array.from(groupedLogs.entries()).map(([dateKey, dayLogs]) => (
            <div
              key={dateKey}
              className="rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-xs"
            >
              <div className="mb-2 text-xs font-bold text-stone-500">
                {formatDateLabelUk(dateKey, now)}
              </div>
              <div className="divide-y divide-stone-100">
                {dayLogs.map((log) => {
                  const durationMin =
                    log.endTime !== null
                      ? Math.round((log.endTime - log.startTime) / 60_000)
                      : null;
                  return (
                    <button
                      key={log.id}
                      type="button"
                      onClick={() => setModalLog(log)}
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left active:bg-stone-50"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                            log.type === 'night'
                              ? 'bg-indigo-50 text-indigo-600'
                              : 'bg-sky-50 text-sky-600'
                          }`}
                        >
                          {log.type === 'night' ? (
                            <Moon className="h-4 w-4" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-stone-900">
                            {log.type === 'night' ? 'Нічний сон' : 'Денний сон'}
                          </div>
                          <div className="text-xs text-stone-500">
                            {formatTimeUk(log.startTime)} –{' '}
                            {log.endTime !== null
                              ? formatTimeUk(log.endTime)
                              : 'триває зараз'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {durationMin !== null && (
                          <span className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold text-stone-700">
                            {formatDurationUk(durationMin)}
                          </span>
                        )}
                        <Pencil className="h-3.5 w-3.5 text-stone-400" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>

      {modalLog !== undefined && (
        <SleepLogModal
          initialLog={modalLog}
          onSave={(saved) => {
            onSaveSleepLog(saved);
            setModalLog(undefined);
          }}
          onDelete={(id) => {
            onDeleteSleepLog(id);
            setModalLog(undefined);
          }}
          onClose={() => setModalLog(undefined)}
        />
      )}
    </div>
  );
}
