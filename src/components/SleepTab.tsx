import {
  AlertCircle,
  Baby,
  BedDouble,
  Check,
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
  getAgeSleepProfile,
  getCurrentSleepState,
  toDateKey,
  type AgeSleepProfile,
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
  onSetChildBirthDate: (birthDate: string | null, applyNorms: boolean) => void;
  onApplyAgeNorms: (profile: AgeSleepProfile) => void;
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
  onSetChildBirthDate,
  onApplyAgeNorms,
}: SleepTabProps) {
  const [nextSleepType, setNextSleepType] = useState<SleepSegmentType>(() => {
    const h = new Date(now).getHours();
    return h >= 19 || h < 6 ? 'night' : 'nap';
  });
  const [modalLog, setModalLog] = useState<SleepLog | null | undefined>(undefined);
  const [editingBirthDate, setEditingBirthDate] = useState(false);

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

  const ageProfile = getAgeSleepProfile(settings.childBirthDate, now);
  const isSyncedWithAgeNorms =
    ageProfile !== null &&
    settings.sleep.targetNightSleepMinutes ===
      ageProfile.recommendedSettings.targetNightSleepMinutes &&
    settings.sleep.wakeWindowBeforeNapMinutes ===
      ageProfile.recommendedSettings.wakeWindowBeforeNapMinutes &&
    settings.sleep.wakeWindowAfterNapMinutes ===
      ageProfile.recommendedSettings.wakeWindowAfterNapMinutes &&
    settings.sleep.noNapEarlyBedtimeShiftMinutes ===
      ageProfile.recommendedSettings.noNapEarlyBedtimeShiftMinutes &&
    settings.sleep.ritualMinutes === ageProfile.recommendedSettings.ritualMinutes;

  const activeTargetLog =
    sleepState.status === 'sleeping'
      ? sleepState.activeLog
      : sleepState.lastCompletedLog;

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
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Сон дитини
          </h1>
          <p className="text-xs text-slate-500">
            Трекінг та розрахунок вікна неспання
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalLog(null)}
          className="glass-pill inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold text-slate-800 active:scale-95"
        >
          <Plus className="h-4 w-4" />
          <span>Додати сон</span>
        </button>
      </header>

      {/* Age & Pediatric Sleep Norms Glass Card */}
      <section className="glass-card p-4">
        {ageProfile && !editingBirthDate ? (
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-100/80 text-indigo-700">
                  <Baby className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900">
                      {ageProfile.ageLabelUk}
                    </span>
                    <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                      {ageProfile.stageLabelUk}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Норма сну за віком дитини
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingBirthDate(true)}
                aria-label="Змінити дату народження"
                className="glass-pill flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl text-slate-600 active:scale-95"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="glass-tile rounded-2xl px-2.5 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Доба
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-900">
                  {ageProfile.totalSleepRangeLabel.replace(' / добу', '')}
                </div>
              </div>
              <div className="glass-tile rounded-2xl px-2.5 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Ніч
                </div>
                <div className="mt-0.5 text-xs font-bold text-slate-900">
                  {ageProfile.nightSleepRangeLabel}
                </div>
              </div>
              <div className="glass-tile rounded-2xl px-2.5 py-2 text-center">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Денний
                </div>
                <div className="mt-0.5 truncate text-xs font-bold text-slate-900">
                  {ageProfile.napSummaryLabel.split(' (')[0]}
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-600">
              {ageProfile.tipUk}
            </p>

            {isSyncedWithAgeNorms ? (
              <div className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-emerald-100/80 px-3 py-1 text-xs font-semibold text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                <span>Норми калькулятора налаштовані під вік</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onApplyAgeNorms(ageProfile)}
                className="glass-btn-indigo flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-4 text-xs font-semibold text-white active:scale-98"
              >
                <Sparkles className="h-4 w-4" />
                <span>Підлаштувати норми під вік</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-100/80 text-indigo-700">
                  <Baby className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">
                    Дата народження дитини
                  </div>
                  <p className="text-xs text-slate-500">
                    Підберемо вікову норму сну та вікна неспання
                  </p>
                </div>
              </div>
              {editingBirthDate && (
                <button
                  type="button"
                  onClick={() => setEditingBirthDate(false)}
                  className="glass-pill min-h-[44px] rounded-2xl px-3 text-xs font-semibold text-slate-600"
                >
                  Готово
                </button>
              )}
            </div>

            <input
              type="date"
              max={toDateKey(now)}
              value={settings.childBirthDate ?? ''}
              onChange={(e) => {
                const val = e.target.value || null;
                onSetChildBirthDate(val, true);
                if (val) setEditingBirthDate(false);
              }}
              className="glass-input w-full min-h-[46px] rounded-2xl px-3.5 text-sm font-semibold text-slate-900 focus:outline-none"
            />
          </div>
        )}
      </section>

      {/* Live Status Hero Card */}
      <section
        className={`p-4 transition-colors ${
          sleepState.status === 'sleeping' ? 'glass-indigo' : 'glass-card'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                sleepState.status === 'sleeping'
                  ? 'bg-indigo-200/75 text-indigo-900'
                  : 'bg-amber-100/90 text-amber-900'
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

            <div className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
              {sleepState.elapsedMinutes !== null
                ? formatDurationUk(sleepState.elapsedMinutes)
                : 'Ще немає записів'}
            </div>

            {sleepState.lastEventTime && (
              <p className="mt-0.5 text-xs text-slate-600">
                {sleepState.status === 'sleeping' ? 'Заснула о ' : 'Прокинулась о '}
                <span className="font-semibold text-slate-900">
                  {formatTimeUk(sleepState.lastEventTime)}
                </span>
              </p>
            )}
          </div>

          {sleepState.status === 'awake' && (
            <div className="glass-segment flex p-1">
              {(['nap', 'night'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNextSleepType(t)}
                  className={`min-h-[38px] rounded-xl px-2.5 text-xs font-semibold transition-all ${
                    nextSleepType === t
                      ? 'glass-segment-active text-slate-900'
                      : 'text-slate-600'
                  }`}
                >
                  {t === 'nap' ? 'Денний' : 'Ніч'}
                </button>
              ))}
            </div>
          )}
        </div>

        {sleepState.status === 'awake' &&
          forecast.awakeProgress.currentAwakeMinutes !== null && (
            <div className="mt-3">
              <div className="flex justify-between text-[11px] font-medium text-slate-500">
                <span>Вікно неспання</span>
                <span>
                  {formatDurationUk(forecast.awakeProgress.currentAwakeMinutes)} /{' '}
                  {formatDurationUk(forecast.awakeProgress.targetWakeWindowMinutes)}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/8">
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

        <button
          type="button"
          onClick={() => onToggleSleepNow(nextSleepType)}
          className={`mt-4 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-white active:scale-98 ${
            sleepState.status === 'sleeping'
              ? 'glass-btn-amber'
              : 'glass-btn-indigo'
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

        {activeTargetLog && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {ADJUST_CHIPS.map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => onAdjustLastTimestamp(delta)}
                  className="glass-pill min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-slate-700 active:scale-95"
                >
                  {delta > 0 ? `+${delta}` : delta} хв
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setModalLog(activeTargetLog)}
              aria-label="Редагувати час вручну"
              className="glass-pill inline-flex min-h-[44px] items-center gap-1 rounded-xl px-3 text-xs font-semibold text-slate-700 active:scale-95"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Змінити</span>
            </button>
          </div>
        )}
      </section>

      {/* Quick Day Mode Chips */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={onAddKindergartenNap}
          className="glass-card min-h-[54px] px-3.5 py-2.5 text-left active:scale-98"
        >
          <div className="text-xs font-bold text-slate-900">Сон у садку</div>
          <div className="text-[11px] text-slate-500">
            Додати {settings.sleep.kindergartenNapStart}–{settings.sleep.kindergartenNapEnd}
          </div>
        </button>

        <button
          type="button"
          onClick={onToggleNoNapDay}
          className={`min-h-[54px] px-3.5 py-2.5 text-left active:scale-98 ${
            forecast.noNapDay ? 'glass-amber' : 'glass-card'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">
              Без денного сну
            </span>
            {forecast.noNapDay && (
              <span className="rounded-full bg-amber-300/70 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">
                Активно
              </span>
            )}
          </div>
          <div className="text-[11px] text-slate-600">
            Відбій раніше на {formatDurationUk(settings.sleep.noNapEarlyBedtimeShiftMinutes)}
          </div>
        </button>
      </div>

      {/* Tomorrow Wake Target Switcher */}
      <div className="glass-card p-3.5">
        <div className="mb-2 text-xs font-semibold text-slate-500">
          Підйом завтра
        </div>
        <div className="glass-segment grid grid-cols-2 gap-1 p-1">
          <button
            type="button"
            onClick={() => onChangeWakeTargetMode('weekday')}
            className={`min-h-[44px] rounded-2xl px-2 text-xs font-semibold transition-all ${
              wakeTargetMode === 'weekday'
                ? 'glass-segment-active text-slate-900'
                : 'text-slate-600'
            }`}
          >
            Садок ({settings.sleep.weekdayWakeTarget})
          </button>
          <button
            type="button"
            onClick={() => onChangeWakeTargetMode('weekend')}
            className={`min-h-[44px] rounded-2xl px-2 text-xs font-semibold transition-all ${
              wakeTargetMode === 'weekend'
                ? 'glass-segment-active text-slate-900'
                : 'text-slate-600'
            }`}
          >
            Вихідний ({settings.sleep.weekendWakeTarget})
          </button>
        </div>
      </div>

      {/* Actionable Forecast Cards */}
      <section className="space-y-2.5">
        {forecast.optimalNapWindow && (
          <div className="glass-sky p-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-sky-800">
              <Sun className="h-4 w-4" />
              <span>Оптимальний денний сон</span>
            </div>
            <div className="mt-1 text-xl font-bold text-slate-900">
              {formatTimeUk(forecast.optimalNapWindow.start)} –{' '}
              {formatTimeUk(forecast.optimalNapWindow.end)}
            </div>
            <p className="mt-0.5 text-xs text-sky-900">
              Розраховано за ранковим пробудженням та вікном{' '}
              {formatDurationUk(settings.sleep.wakeWindowBeforeNapMinutes)}
            </p>
          </div>
        )}

        <div className="glass-card p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-700">
            <Sparkles className="h-4 w-4" />
            <span>Вечірній ритуал та відбій</span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div className="glass-tile rounded-2xl p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Початок ритуалу
              </div>
              <div className="mt-0.5 text-xl font-bold text-slate-900">
                {formatTimeUk(forecast.ritualStartTime)}
              </div>
            </div>
            <div className="rounded-2xl bg-indigo-100/75 p-3 ring-1 ring-indigo-200/70">
              <div className="text-[11px] font-medium text-indigo-800">
                Час засинання
              </div>
              <div className="mt-0.5 text-xl font-bold text-indigo-950">
                {formatTimeUk(forecast.recommendedBedtime)}
              </div>
            </div>
          </div>
        </div>

        <div
          className={`p-4 ${
            forecast.realityCheck.isDeficitWarning
              ? 'glass-amber'
              : 'glass-emerald'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className={`mt-0.5 h-5 w-5 shrink-0 ${
                forecast.realityCheck.isDeficitWarning
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {forecast.realityCheck.headline}
              </p>
              <p className="mt-0.5 text-xs text-slate-700">
                {forecast.realityCheck.detail}
              </p>
            </div>
          </div>
        </div>

        <div
          className={`flex items-center justify-between px-4 py-3 text-xs font-semibold ${
            balance.status === 'deficit'
              ? 'glass-rose text-rose-950'
              : balance.status === 'ok'
                ? 'glass-emerald text-emerald-950'
                : 'glass-card text-slate-600'
          }`}
        >
          <span>{balance.message}</span>
          {balance.daysCount > 0 && (
            <span className="shrink-0 rounded-full bg-white/75 px-2.5 py-0.5 text-[11px]">
              за {balance.daysCount} дн.
            </span>
          )}
        </div>
      </section>

      {/* Daily Sleep Timeline */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
          Історія сну
        </h2>

        {groupedLogs.size === 0 ? (
          <div className="glass-card p-6 text-center text-xs text-slate-500">
            Записів сну ще немає. Натисніть «Заснула» або «Додати сон», щоб почати відстеження.
          </div>
        ) : (
          Array.from(groupedLogs.entries()).map(([dateKey, dayLogs]) => (
            <div key={dateKey} className="glass-card p-4">
              <div className="mb-2 text-xs font-bold text-slate-500">
                {formatDateLabelUk(dateKey, now)}
              </div>
              <div className="divide-y divide-slate-900/5">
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
                      className="flex min-h-[48px] w-full items-center justify-between gap-3 py-2 text-left active:opacity-75"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                            log.type === 'night'
                              ? 'bg-indigo-100/80 text-indigo-600'
                              : 'bg-sky-100/80 text-sky-600'
                          }`}
                        >
                          {log.type === 'night' ? (
                            <Moon className="h-4 w-4" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900">
                            {log.type === 'night' ? 'Нічний сон' : 'Денний сон'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {formatTimeUk(log.startTime)} –{' '}
                            {log.endTime !== null
                              ? formatTimeUk(log.endTime)
                              : 'триває зараз'}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {durationMin !== null && (
                          <span className="glass-tile rounded-lg px-2 py-1 text-xs font-semibold text-slate-700">
                            {formatDurationUk(durationMin)}
                          </span>
                        )}
                        <Pencil className="h-3.5 w-3.5 text-slate-400" />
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
