import { Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { SleepLog, SleepSegmentType } from '../types';

interface SleepLogModalProps {
  initialLog?: SleepLog | null;
  onSave: (log: SleepLog) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

function toDatetimeLocalValue(ts: number): string {
  const d = new Date(ts);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function SleepLogModal({
  initialLog,
  onSave,
  onDelete,
  onClose,
}: SleepLogModalProps) {
  const [type, setType] = useState<SleepSegmentType>(initialLog?.type ?? 'nap');
  const [startValue, setStartValue] = useState<string>(() =>
    toDatetimeLocalValue(initialLog?.startTime ?? Date.now() - 60 * 60_000),
  );
  const [hasEnded, setHasEnded] = useState<boolean>(
    initialLog ? initialLog.endTime !== null : true,
  );
  const [endValue, setEndValue] = useState<string>(() =>
    toDatetimeLocalValue(initialLog?.endTime ?? Date.now()),
  );
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const startMs = new Date(startValue).getTime();
    if (Number.isNaN(startMs)) {
      setError('Вкажіть коректний час засинання');
      return;
    }

    let endMs: number | null = null;
    if (hasEnded) {
      endMs = new Date(endValue).getTime();
      if (Number.isNaN(endMs)) {
        setError('Вкажіть коректний час пробудження');
        return;
      }
      if (endMs <= startMs) {
        setError('Час пробудження має бути пізніше за час засинання');
        return;
      }
    }

    onSave({
      id: initialLog?.id ?? crypto.randomUUID(),
      startTime: startMs,
      endTime: endMs,
      type,
      source: initialLog?.source ?? 'manual',
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl pb-safe">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-stone-900">
            {initialLog ? 'Редагувати запис сну' : 'Додати запис сну'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-stone-100 text-stone-600 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1">
            {(['nap', 'night'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setType(option)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-colors ${
                  type === option
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-stone-500'
                }`}
              >
                {option === 'nap' ? 'Денний сон' : 'Нічний сон'}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-stone-600">
              Заснула
            </span>
            <input
              type="datetime-local"
              value={startValue}
              onChange={(e) => {
                setStartValue(e.target.value);
                setError(null);
              }}
              className="mt-1 w-full min-h-[46px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-stone-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
            <span className="text-sm font-medium text-stone-800">
              Сон уже завершився
            </span>
            <input
              type="checkbox"
              checked={hasEnded}
              onChange={(e) => setHasEnded(e.target.checked)}
              className="h-5 w-5 accent-indigo-600"
            />
          </label>

          {hasEnded && (
            <label className="block">
              <span className="text-xs font-semibold text-stone-600">
                Прокинулась
              </span>
              <input
                type="datetime-local"
                value={endValue}
                onChange={(e) => {
                  setEndValue(e.target.value);
                  setError(null);
                }}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-medium text-stone-900 focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
            </label>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {initialLog && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(initialLog.id)}
                aria-label="Видалити запис"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-rose-50 text-rose-600 active:scale-95"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}
            <button
              type="submit"
              className="min-h-[48px] flex-1 rounded-2xl bg-stone-900 px-4 text-sm font-semibold text-white active:scale-98"
            >
              Зберегти
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
