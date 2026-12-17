import {
  Baby,
  Download,
  KeyRound,
  LocateFixed,
  MapPin,
  Moon,
  Search,
  Sparkles,
  Thermometer,
  Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  formatDurationUk,
  getAgeSleepProfile,
  toDateKey,
  type AgeSleepProfile,
} from '../services/sleepEngine';
import { detectCurrentLocation, searchCities } from '../services/weather';
import type { AppSettings, GeocodingResult, LocationConfig } from '../types';

interface SettingsPanelProps {
  settings: AppSettings;
  now: number;
  onUpdateSettings: (next: AppSettings) => void;
  onLocationChanged: (loc: LocationConfig) => void;
  onSetChildBirthDate: (birthDate: string | null, applyNorms: boolean) => void;
  onApplyAgeNorms: (profile: AgeSleepProfile) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
}

export function SettingsPanel({
  settings,
  now,
  onUpdateSettings,
  onLocationChanged,
  onSetChildBirthDate,
  onApplyAgeNorms,
  onExportBackup,
  onImportBackup,
}: SettingsPanelProps) {
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<GeocodingResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const ageProfile = getAgeSleepProfile(settings.childBirthDate, now);

  useEffect(() => {
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      return;
    }

    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchCities(trimmed);
        setCityResults(results);
      } catch {
        setCityResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [cityQuery]);

  const handleGps = async () => {
    setGpsLoading(true);
    setStatusMessage(null);
    try {
      const loc = await detectCurrentLocation();
      onLocationChanged(loc);
      setStatusMessage(`Локацію оновлено: ${loc.name}`);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Помилка геолокації',
      );
    } finally {
      setGpsLoading(false);
    }
  };

  const handleSelectCity = (city: GeocodingResult) => {
    onLocationChanged({
      name: city.name,
      country: city.country,
      latitude: city.latitude,
      longitude: city.longitude,
    });
    setCityQuery('');
    setCityResults([]);
    setStatusMessage(`Обрано місто: ${city.name}`);
  };

  const updateSleep = <K extends keyof AppSettings['sleep']>(
    key: K,
    value: AppSettings['sleep'][K],
  ) => {
    onUpdateSettings({
      ...settings,
      sleep: {
        ...settings.sleep,
        [key]: value,
      },
    });
  };

  const handleBackupUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMessage(null);
    try {
      await onImportBackup(file);
      setStatusMessage('Резервну копію успішно відновлено ✅');
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Помилка імпорту файлу',
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4">
      {statusMessage && (
        <div className="glass-card px-4 py-3 text-xs font-medium text-slate-800">
          {statusMessage}
        </div>
      )}

      {/* Child Birth Date & Age Norms */}
      <section className="glass-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Baby className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Дитина (дата народження)
            </h2>
          </div>
          {ageProfile && (
            <span className="rounded-full bg-indigo-100/80 px-2.5 py-0.5 text-xs font-bold text-indigo-900">
              {ageProfile.ageLabelUk}
            </span>
          )}
        </div>

        <input
          type="date"
          max={toDateKey(now)}
          value={settings.childBirthDate ?? ''}
          onChange={(e) => onSetChildBirthDate(e.target.value || null, false)}
          className="glass-input mt-3 w-full min-h-[46px] rounded-2xl px-3.5 text-sm font-semibold text-slate-900 focus:outline-none"
        />

        {ageProfile ? (
          <div className="mt-3 space-y-2.5">
            <div className="glass-tile rounded-2xl p-3 text-xs text-slate-700">
              <div>
                <strong>Норма для {ageProfile.stageLabelUk}:</strong>{' '}
                {ageProfile.totalSleepRangeLabel} ({ageProfile.napSummaryLabel})
              </div>
              <div className="mt-1 text-slate-500">
                Вікно неспання: {ageProfile.wakeWindowRangeLabel}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onApplyAgeNorms(ageProfile)}
              className="glass-btn-indigo flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-3 text-xs font-semibold text-white active:scale-98"
            >
              <Sparkles className="h-4 w-4" />
              <span>Застосувати норми за віком</span>
            </button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-slate-500">
            Вкажіть дату народження, щоб бачити вікову норму сну та підлаштовувати калькулятор в один дотик.
          </p>
        )}
      </section>

      {/* Location */}
      <section className="glass-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900">Локація</h2>
          </div>
          <span className="text-xs font-semibold text-slate-600">
            {settings.location.name}
          </span>
        </div>

        <button
          type="button"
          onClick={handleGps}
          disabled={gpsLoading}
          className="glass-amber mt-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl px-3 text-xs font-semibold text-amber-950 active:scale-98 disabled:opacity-60"
        >
          <LocateFixed className="h-4 w-4" />
          <span>{gpsLoading ? 'Визначаємо...' : 'Визначити по GPS'}</span>
        </button>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute top-3.5 left-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={cityQuery}
            onChange={(e) => {
              const val = e.target.value;
              setCityQuery(val);
              if (val.trim().length < 2) {
                setCityResults([]);
              }
            }}
            placeholder="Пошук міста (напр. Львів, Одеса)"
            className="glass-input w-full min-h-[44px] rounded-2xl pr-3 pl-9 text-sm text-slate-900 focus:outline-none"
          />
        </div>

        {searching && (
          <p className="mt-2 text-xs text-slate-400">Пошук міст...</p>
        )}

        {cityResults.length > 0 && (
          <div className="glass-tile mt-2 divide-y divide-slate-900/5 rounded-2xl">
            {cityResults.map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => handleSelectCity(city)}
                className="flex min-h-[44px] w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-white/60"
              >
                <span className="font-semibold text-slate-900">{city.name}</span>
                <span className="text-slate-500">
                  {[city.admin1, city.country].filter(Boolean).join(', ')}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Thermal Comfort */}
      <section className="glass-card p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-amber-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Тепловий комфорт дитини
            </h2>
          </div>
          <span className="glass-pill rounded-full px-2.5 py-0.5 text-xs font-bold text-slate-800">
            {settings.comfortOffset > 0
              ? `+${settings.comfortOffset}`
              : settings.comfortOffset}
            °C
          </span>
        </div>

        <input
          type="range"
          min={-4}
          max={4}
          step={1}
          value={settings.comfortOffset}
          onChange={(e) =>
            onUpdateSettings({
              ...settings,
              comfortOffset: Number(e.target.value),
            })
          }
          className="mt-3 w-full accent-amber-600"
        />
        <div className="flex justify-between text-[11px] text-slate-500">
          <span>-4°C (мерзляк)</span>
          <span>0°C (норма)</span>
          <span>+4°C (жарко)</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Від’ємне значення підбирає тепліший одяг, додатне — легший.
        </p>
      </section>

      {/* Sleep Norms */}
      <section className="glass-card space-y-3 p-4">
        <div className="flex items-center gap-2">
          <Moon className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Норми сну</h2>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Нічний сон ({formatDurationUk(settings.sleep.targetNightSleepMinutes)})
            </span>
            <input
              type="number"
              min={360}
              max={840}
              step={15}
              value={settings.sleep.targetNightSleepMinutes}
              onChange={(e) =>
                updateSleep('targetNightSleepMinutes', Number(e.target.value))
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Ритуал перед сном (хв)
            </span>
            <input
              type="number"
              min={5}
              max={90}
              step={5}
              value={settings.sleep.ritualMinutes}
              onChange={(e) =>
                updateSleep('ritualMinutes', Number(e.target.value))
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Вікно до сну ({formatDurationUk(settings.sleep.wakeWindowBeforeNapMinutes)})
            </span>
            <input
              type="number"
              min={60}
              max={540}
              step={15}
              value={settings.sleep.wakeWindowBeforeNapMinutes}
              onChange={(e) =>
                updateSleep('wakeWindowBeforeNapMinutes', Number(e.target.value))
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Вікно після сну ({formatDurationUk(settings.sleep.wakeWindowAfterNapMinutes)})
            </span>
            <input
              type="number"
              min={60}
              max={600}
              step={15}
              value={settings.sleep.wakeWindowAfterNapMinutes}
              onChange={(e) =>
                updateSleep('wakeWindowAfterNapMinutes', Number(e.target.value))
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Зсув без денного сну (хв)
            </span>
            <input
              type="number"
              min={15}
              max={180}
              step={15}
              value={settings.sleep.noNapEarlyBedtimeShiftMinutes}
              onChange={(e) =>
                updateSleep('noNapEarlyBedtimeShiftMinutes', Number(e.target.value))
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <div />

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Підйом у садок
            </span>
            <input
              type="time"
              value={settings.sleep.weekdayWakeTarget}
              onChange={(e) => updateSleep('weekdayWakeTarget', e.target.value)}
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Підйом у вихідний
            </span>
            <input
              type="time"
              value={settings.sleep.weekendWakeTarget}
              onChange={(e) => updateSleep('weekendWakeTarget', e.target.value)}
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Початок сну в садку
            </span>
            <input
              type="time"
              value={settings.sleep.kindergartenNapStart}
              onChange={(e) =>
                updateSleep('kindergartenNapStart', e.target.value)
              }
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>

          <label className="block">
            <span className="text-[11px] font-semibold text-slate-600">
              Кінець сну в садку
            </span>
            <input
              type="time"
              value={settings.sleep.kindergartenNapEnd}
              onChange={(e) => updateSleep('kindergartenNapEnd', e.target.value)}
              className="glass-input mt-1 w-full min-h-[44px] rounded-2xl px-3 text-sm font-semibold"
            />
          </label>
        </div>
      </section>

      {/* Optional Gemini API Key */}
      <section className="glass-card p-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-slate-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Опціональний Gemini API ключ
          </h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Зберігається лише локально у вашому браузері для розпізнавання одягу по фото.
        </p>
        <input
          type="password"
          value={settings.geminiApiKey}
          onChange={(e) =>
            onUpdateSettings({
              ...settings,
              geminiApiKey: e.target.value,
            })
          }
          placeholder="AIza..."
          className="glass-input mt-2 w-full min-h-[44px] rounded-2xl px-3 text-sm text-slate-900 focus:outline-none"
        />
      </section>

      {/* Backup Export / Import */}
      <section className="glass-card p-4">
        <h2 className="text-sm font-bold text-slate-900">Резервна копія</h2>
        <p className="mt-1 text-xs text-slate-500">
          Експортуйте або відновіть увесь гардероб (з фото), історію сну та налаштування у JSON.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void onExportBackup()}
            className="glass-btn-dark inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold text-white active:scale-95"
          >
            <Download className="h-4 w-4" />
            <span>Експорт JSON</span>
          </button>

          <label className="glass-pill inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-2xl px-3 text-xs font-semibold text-slate-800 active:scale-95">
            <Upload className="h-4 w-4" />
            <span>Імпорт JSON</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleBackupUpload}
              className="hidden"
            />
          </label>
        </div>
      </section>
    </div>
  );
}
