import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { OutfitTab } from './components/OutfitTab';
import { SleepTab } from './components/SleepTab';
import {
  WardrobeItemModal,
  type WardrobeItemDraft,
} from './components/WardrobeItemModal';
import { WardrobeTab } from './components/WardrobeTab';
import { isItemInLaundry } from './services/outfitEngine';
import {
  applyAgeSleepNorms,
  getAgeSleepProfile,
  getCurrentSleepState,
  parseTimeToMinutes,
  toDateKey,
  type AgeSleepProfile,
} from './services/sleepEngine';
import { storage } from './services/storage';
import { fetchWeather } from './services/weather';
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type AppTab,
  type CachedWeather,
  type DayScenario,
  type DaySleepMeta,
  type LocationConfig,
  type SleepLog,
  type SleepSegmentType,
  type WakeTargetMode,
  type WardrobeItem,
} from './types';

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('outfit');
  const [wardrobeSubView, setWardrobeSubView] = useState<'items' | 'settings'>(
    'items',
  );
  const [scenario, setScenario] = useState<DayScenario>('kindergarten');
  const [wakeTargetMode, setWakeTargetMode] =
    useState<WakeTargetMode>('weekday');

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [wardrobe, setWardrobe] = useState<WardrobeItem[]>([]);
  const [sleepLogs, setSleepLogs] = useState<SleepLog[]>([]);
  const [dayMeta, setDayMeta] = useState<DaySleepMeta[]>([]);
  const [weather, setWeather] = useState<CachedWeather | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [wardrobeModalDraft, setWardrobeModalDraft] =
    useState<WardrobeItemDraft | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [now, setNow] = useState<number>(() => Date.now());

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keep live clock ticking every 30s for sleep elapsed timers
  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(interval);
  }, []);

  const refreshWeatherForLocation = useCallback(
    async (loc: LocationConfig) => {
      setWeatherLoading(true);
      setWeatherError(null);
      try {
        const fresh = await fetchWeather(loc);
        setWeather(fresh);
        await storage.saveCachedWeather(fresh);
      } catch (err) {
        setWeatherError(
          err instanceof Error
            ? `${err.message}. Показано останні збережені дані.`
            : 'Не вдалося оновити погоду. Показано кешовані дані.',
        );
      } finally {
        setWeatherLoading(false);
      }
    },
    [],
  );

  // Initial load from IndexedDB + background weather refresh
  useEffect(() => {
    let active = true;
    (async () => {
      const seededWardrobe = await storage.seedStarterPackIfNeeded();
      const [loadedSettings, loadedLogs, loadedMeta, cachedWeather] =
        await Promise.all([
          storage.getSettings(),
          storage.getSleepLogs(),
          storage.getDaySleepMetaList(),
          storage.getCachedWeather(),
        ]);

      if (!active) return;
      setSettings(loadedSettings);
      setWardrobe(seededWardrobe);
      setSleepLogs(loadedLogs);
      setDayMeta(loadedMeta);
      if (cachedWeather) {
        setWeather(cachedWeather);
      }
      setReady(true);

      void refreshWeatherForLocation(loadedSettings.location);
    })();

    return () => {
      active = false;
    };
  }, [refreshWeatherForLocation]);

  const handleUpdateSettings = async (next: AppSettings) => {
    setSettings(next);
    await storage.saveSettings(next);
  };

  const handleLocationChanged = async (loc: LocationConfig) => {
    const next = { ...settings, location: loc };
    setSettings(next);
    await storage.saveSettings(next);
    await refreshWeatherForLocation(loc);
  };

  const handleSetChildBirthDate = async (
    birthDate: string | null,
    applyNorms: boolean,
  ) => {
    let nextSleep = settings.sleep;
    const profile = birthDate ? getAgeSleepProfile(birthDate, now) : null;
    if (applyNorms && profile) {
      nextSleep = applyAgeSleepNorms(settings.sleep, profile);
    }
    const next: AppSettings = {
      ...settings,
      childBirthDate: birthDate,
      sleep: nextSleep,
    };
    setSettings(next);
    await storage.saveSettings(next);
    if (profile && applyNorms) {
      showToast(`Вік: ${profile.ageLabelUk} — норми сну оновлено`);
    } else if (profile) {
      showToast(`Дату народження збережено (${profile.ageLabelUk})`);
    }
  };

  const handleApplyAgeNorms = async (profile: AgeSleepProfile) => {
    const next: AppSettings = {
      ...settings,
      sleep: applyAgeSleepNorms(settings.sleep, profile),
    };
    setSettings(next);
    await storage.saveSettings(next);
    showToast(`Застосовано норми для ${profile.stageLabelUk}`);
  };

  const handleToggleLaundry = async (itemId: string) => {
    const target = wardrobe.find((i) => i.id === itemId);
    if (!target) return;
    const currentlyInLaundry = isItemInLaundry(target, now);
    const updated: WardrobeItem = {
      ...target,
      laundryUntil: currentlyInLaundry ? null : now + 24 * 3600_000,
    };
    setWardrobe((prev) => prev.map((i) => (i.id === itemId ? updated : i)));
    await storage.saveWardrobeItem(updated);
    showToast(
      currentlyInLaundry
        ? `${target.name} повернено з прання`
        : `${target.name} — у пранні на 24 год`,
    );
  };

  const handleSaveWardrobeItem = async (item: WardrobeItem) => {
    setWardrobe((prev) => {
      const exists = prev.some((i) => i.id === item.id);
      return exists
        ? prev.map((i) => (i.id === item.id ? item : i))
        : [...prev, item];
    });
    setWardrobeModalDraft(null);
    await storage.saveWardrobeItem(item);
    showToast(`Збережено: ${item.name}`);
  };

  const handleDeleteWardrobeItem = async (id: string) => {
    setWardrobe((prev) => prev.filter((i) => i.id !== id));
    setWardrobeModalDraft(null);
    await storage.deleteWardrobeItem(id);
    showToast('Річ видалено з гардеробу');
  };

  const handleClearSamples = async () => {
    setWardrobe((prev) => prev.filter((i) => !i.isSample));
    await storage.clearSampleWardrobe();
    showToast('Приклади очищено');
  };

  const handleCalibrate = async (
    feedback: 'cold' | 'ok' | 'hot',
    effectiveTemp: number,
  ) => {
    const delta = feedback === 'cold' ? -1 : feedback === 'hot' ? 1 : 0;
    const nextOffset = Math.max(-4, Math.min(4, settings.comfortOffset + delta));
    const nextSettings = { ...settings, comfortOffset: nextOffset };
    setSettings(nextSettings);
    await storage.saveSettings(nextSettings);
    await storage.addCalibrationEntry({
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      feedback,
      delta,
      effectiveTemp,
    });
    showToast(
      delta === 0
        ? 'Чудово! Комфорт зафіксовано 👍'
        : `Тепловий поріг оновлено (${nextOffset > 0 ? `+${nextOffset}` : nextOffset}°C)`,
    );
  };

  const handleToggleSleepNow = async (type: SleepSegmentType) => {
    const currentTime = Date.now();
    setNow(currentTime);
    const state = getCurrentSleepState(sleepLogs, currentTime);

    if (state.status === 'sleeping' && state.activeLog) {
      const completed: SleepLog = {
        ...state.activeLog,
        endTime: currentTime,
      };
      setSleepLogs((prev) =>
        prev.map((l) => (l.id === completed.id ? completed : l)),
      );
      await storage.saveSleepLog(completed);
      showToast('Записано пробудження ☀️');
    } else {
      const newLog: SleepLog = {
        id: crypto.randomUUID(),
        startTime: currentTime,
        endTime: null,
        type,
        source: 'manual',
      };
      setSleepLogs((prev) => [newLog, ...prev]);
      await storage.saveSleepLog(newLog);
      showToast(
        type === 'nap' ? 'Почався денний сон 😴' : 'Почався нічний сон 🌙',
      );
    }
  };

  const handleAdjustLastTimestamp = async (deltaMinutes: number) => {
    const currentTime = Date.now();
    setNow(currentTime);
    const state = getCurrentSleepState(sleepLogs, currentTime);
    const deltaMs = deltaMinutes * 60_000;

    if (state.status === 'sleeping' && state.activeLog) {
      const updated: SleepLog = {
        ...state.activeLog,
        startTime: state.activeLog.startTime + deltaMs,
      };
      setSleepLogs((prev) =>
        prev.map((l) => (l.id === updated.id ? updated : l)),
      );
      await storage.saveSleepLog(updated);
    } else if (state.lastCompletedLog && state.lastCompletedLog.endTime !== null) {
      const nextEnd = state.lastCompletedLog.endTime + deltaMs;
      if (nextEnd <= state.lastCompletedLog.startTime) {
        showToast('Час пробудження не може бути раніше засинання');
        return;
      }
      const updated: SleepLog = {
        ...state.lastCompletedLog,
        endTime: nextEnd,
      };
      setSleepLogs((prev) =>
        prev.map((l) => (l.id === updated.id ? updated : l)),
      );
      await storage.saveSleepLog(updated);
    }
  };

  const handleAddKindergartenNap = async () => {
    const today = new Date(now);
    const startMin = parseTimeToMinutes(settings.sleep.kindergartenNapStart);
    const endMin = parseTimeToMinutes(settings.sleep.kindergartenNapEnd);

    const startTime = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      Math.floor(startMin / 60),
      startMin % 60,
      0,
      0,
    ).getTime();

    const endTime = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate(),
      Math.floor(endMin / 60),
      endMin % 60,
      0,
      0,
    ).getTime();

    if (endTime <= startTime) {
      showToast('Перевірте час сну в садку у Налаштуваннях');
      return;
    }

    const todayKey = toDateKey(now);
    const newNap: SleepLog = {
      id: crypto.randomUUID(),
      startTime,
      endTime,
      type: 'nap',
      source: 'kindergarten_preset',
    };

    // Clear no-nap flag for today if user logs a kindergarten nap
    const meta: DaySleepMeta = { dateKey: todayKey, noNapDay: false };
    setSleepLogs((prev) => [newNap, ...prev]);
    setDayMeta((prev) => [
      ...prev.filter((m) => m.dateKey !== todayKey),
      meta,
    ]);
    await Promise.all([
      storage.saveSleepLog(newNap),
      storage.saveDaySleepMeta(meta),
    ]);
    showToast(
      `Додано сон у садку (${settings.sleep.kindergartenNapStart}–${settings.sleep.kindergartenNapEnd})`,
    );
  };

  const handleToggleNoNapDay = async () => {
    const todayKey = toDateKey(now);
    const current =
      dayMeta.find((m) => m.dateKey === todayKey)?.noNapDay ?? false;
    const nextMeta: DaySleepMeta = { dateKey: todayKey, noNapDay: !current };
    setDayMeta((prev) => [
      ...prev.filter((m) => m.dateKey !== todayKey),
      nextMeta,
    ]);
    await storage.saveDaySleepMeta(nextMeta);
    showToast(
      !current
        ? 'Режим «Без денного сну» увімкнено'
        : 'Режим «Без денного сну» вимкнено',
    );
  };

  const handleSaveSleepLog = async (log: SleepLog) => {
    setSleepLogs((prev) => {
      const exists = prev.some((l) => l.id === log.id);
      return exists ? prev.map((l) => (l.id === log.id ? log : l)) : [log, ...prev];
    });
    await storage.saveSleepLog(log);
    showToast('Запис сну збережено');
  };

  const handleDeleteSleepLog = async (id: string) => {
    setSleepLogs((prev) => prev.filter((l) => l.id !== id));
    await storage.deleteSleepLog(id);
    showToast('Запис сну видалено');
  };

  const handleExportBackup = async () => {
    const payload = await storage.exportBackup();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dribnychka-backup-${toDateKey(Date.now())}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Резервну копію завантажено');
  };

  const handleImportBackup = async (file: File) => {
    const text = await file.text();
    const parsed = JSON.parse(text) as unknown;
    await storage.importBackup(parsed);
    const [loadedSettings, loadedWardrobe, loadedLogs, loadedMeta] =
      await Promise.all([
        storage.getSettings(),
        storage.getWardrobe(),
        storage.getSleepLogs(),
        storage.getDaySleepMetaList(),
      ]);
    setSettings(loadedSettings);
    setWardrobe(loadedWardrobe);
    setSleepLogs(loadedLogs);
    setDayMeta(loadedMeta);
    void refreshWeatherForLocation(loadedSettings.location);
  };

  if (!ready) {
    return (
      <div className="liquid-bg flex min-h-screen items-center justify-center text-sm font-medium text-slate-500">
        Завантаження Дрібнички...
      </div>
    );
  }

  return (
    <div className="liquid-bg text-slate-900">
      <main className="mx-auto max-w-md px-4 pt-safe pb-nav-safe">
        {activeTab === 'outfit' && (
          <OutfitTab
            settings={settings}
            wardrobe={wardrobe}
            weather={weather}
            weatherLoading={weatherLoading}
            weatherError={weatherError}
            scenario={scenario}
            now={now}
            onChangeScenario={setScenario}
            onRefreshWeather={() =>
              void refreshWeatherForLocation(settings.location)
            }
            onOpenLocationSettings={() => {
              setActiveTab('wardrobe');
              setWardrobeSubView('settings');
            }}
            onMarkLaundry={(id) => void handleToggleLaundry(id)}
            onAddFallbackItem={(defaults) =>
              setWardrobeModalDraft({ item: null, defaults })
            }
            onCalibrate={(feedback, effTemp) =>
              void handleCalibrate(feedback, effTemp)
            }
          />
        )}

        {activeTab === 'sleep' && (
          <SleepTab
            settings={settings}
            logs={sleepLogs}
            dayMeta={dayMeta}
            wakeTargetMode={wakeTargetMode}
            now={now}
            onChangeWakeTargetMode={setWakeTargetMode}
            onToggleSleepNow={(type) => void handleToggleSleepNow(type)}
            onAdjustLastTimestamp={(delta) =>
              void handleAdjustLastTimestamp(delta)
            }
            onAddKindergartenNap={() => void handleAddKindergartenNap()}
            onToggleNoNapDay={() => void handleToggleNoNapDay()}
            onSaveSleepLog={(log) => void handleSaveSleepLog(log)}
            onDeleteSleepLog={(id) => void handleDeleteSleepLog(id)}
            onSetChildBirthDate={(date, apply) =>
              void handleSetChildBirthDate(date, apply)
            }
            onApplyAgeNorms={(profile) => void handleApplyAgeNorms(profile)}
          />
        )}

        {activeTab === 'wardrobe' && (
          <WardrobeTab
            subView={wardrobeSubView}
            wardrobe={wardrobe}
            settings={settings}
            now={now}
            onChangeSubView={setWardrobeSubView}
            onOpenAddModal={() => setWardrobeModalDraft({ item: null })}
            onOpenEditModal={(item) => setWardrobeModalDraft({ item })}
            onToggleLaundry={(id) => void handleToggleLaundry(id)}
            onClearSamples={() => void handleClearSamples()}
            onUpdateSettings={(next) => void handleUpdateSettings(next)}
            onLocationChanged={(loc) => void handleLocationChanged(loc)}
            onSetChildBirthDate={(date, apply) =>
              void handleSetChildBirthDate(date, apply)
            }
            onApplyAgeNorms={(profile) => void handleApplyAgeNorms(profile)}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {toast && (
        <div
          style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
          className="glass-card pointer-events-none fixed right-4 left-4 z-40 mx-auto max-w-sm px-4 py-3 text-center text-xs font-semibold text-slate-900"
        >
          {toast}
        </div>
      )}

      {wardrobeModalDraft && (
        <WardrobeItemModal
          draft={wardrobeModalDraft}
          geminiApiKey={settings.geminiApiKey}
          onSave={(item) => void handleSaveWardrobeItem(item)}
          onDelete={(id) => void handleDeleteWardrobeItem(id)}
          onClose={() => setWardrobeModalDraft(null)}
        />
      )}

      <BottomNav activeTab={activeTab} onSelectTab={setActiveTab} />
    </div>
  );
}
