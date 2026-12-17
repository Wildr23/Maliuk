import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createStarterWardrobe } from '../data/starterWardrobe';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_LOCATION,
  DEFAULT_SLEEP_SETTINGS,
  type AppSettings,
  type BackupPayload,
  type CachedWeather,
  type CalibrationEntry,
  type DaySleepMeta,
  type SleepLog,
  type WardrobeItem,
} from '../types';

const DB_NAME = 'dribnychka-db';
const DB_VERSION = 1;

interface DribnychkaDB extends DBSchema {
  kv: {
    key: string;
    value: unknown;
  };
  wardrobe: {
    key: string;
    value: WardrobeItem;
  };
  sleepLogs: {
    key: string;
    value: SleepLog;
    indexes: { 'by-startTime': number };
  };
  daySleepMeta: {
    key: string;
    value: DaySleepMeta;
  };
  calibration: {
    key: string;
    value: CalibrationEntry;
  };
}

export interface CloudSyncAdapter {
  name: string;
  pushBackup(payload: BackupPayload): Promise<void>;
  pullBackup(): Promise<BackupPayload | null>;
}

export interface StorageAdapter {
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  getWardrobe(): Promise<WardrobeItem[]>;
  saveWardrobeItem(item: WardrobeItem): Promise<void>;
  deleteWardrobeItem(id: string): Promise<void>;
  clearSampleWardrobe(): Promise<void>;
  seedStarterPackIfNeeded(): Promise<WardrobeItem[]>;
  getSleepLogs(): Promise<SleepLog[]>;
  saveSleepLog(log: SleepLog): Promise<void>;
  deleteSleepLog(id: string): Promise<void>;
  getDaySleepMetaList(): Promise<DaySleepMeta[]>;
  saveDaySleepMeta(meta: DaySleepMeta): Promise<void>;
  getCachedWeather(): Promise<CachedWeather | null>;
  saveCachedWeather(cache: CachedWeather): Promise<void>;
  getCalibrationHistory(): Promise<CalibrationEntry[]>;
  addCalibrationEntry(entry: CalibrationEntry): Promise<void>;
  exportBackup(): Promise<BackupPayload>;
  importBackup(raw: unknown): Promise<void>;
}

function mergeSettings(raw: Partial<AppSettings> | undefined): AppSettings {
  const childBirthDate =
    typeof raw?.childBirthDate === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(raw.childBirthDate)
      ? raw.childBirthDate
      : null;

  return {
    childBirthDate,
    location: {
      ...DEFAULT_LOCATION,
      ...(raw?.location ?? {}),
    },
    comfortOffset:
      typeof raw?.comfortOffset === 'number'
        ? Math.max(-4, Math.min(4, Math.round(raw.comfortOffset)))
        : 0,
    sleep: {
      ...DEFAULT_SLEEP_SETTINGS,
      ...(raw?.sleep ?? {}),
    },
    geminiApiKey: typeof raw?.geminiApiKey === 'string' ? raw.geminiApiKey : '',
    hasSeededStarterPack: Boolean(raw?.hasSeededStarterPack),
  };
}

class IndexedDBStorageAdapter implements StorageAdapter {
  private dbPromise: Promise<IDBPDatabase<DribnychkaDB>> | null = null;

  private getDb(): Promise<IDBPDatabase<DribnychkaDB>> {
    if (!this.dbPromise) {
      this.dbPromise = openDB<DribnychkaDB>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains('kv')) {
            db.createObjectStore('kv');
          }
          if (!db.objectStoreNames.contains('wardrobe')) {
            db.createObjectStore('wardrobe', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('sleepLogs')) {
            const store = db.createObjectStore('sleepLogs', { keyPath: 'id' });
            store.createIndex('by-startTime', 'startTime');
          }
          if (!db.objectStoreNames.contains('daySleepMeta')) {
            db.createObjectStore('daySleepMeta', { keyPath: 'dateKey' });
          }
          if (!db.objectStoreNames.contains('calibration')) {
            db.createObjectStore('calibration', { keyPath: 'id' });
          }
        },
      });
    }
    return this.dbPromise;
  }

  async getSettings(): Promise<AppSettings> {
    const db = await this.getDb();
    const saved = (await db.get('kv', 'settings')) as Partial<AppSettings> | undefined;
    return mergeSettings(saved);
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await this.getDb();
    await db.put('kv', mergeSettings(settings), 'settings');
  }

  async getWardrobe(): Promise<WardrobeItem[]> {
    const db = await this.getDb();
    const items = await db.getAll('wardrobe');
    return items.sort((a, b) => a.createdAt - b.createdAt);
  }

  async saveWardrobeItem(item: WardrobeItem): Promise<void> {
    const db = await this.getDb();
    await db.put('wardrobe', item);
  }

  async deleteWardrobeItem(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('wardrobe', id);
  }

  async clearSampleWardrobe(): Promise<void> {
    const db = await this.getDb();
    const items = await db.getAll('wardrobe');
    const tx = db.transaction('wardrobe', 'readwrite');
    for (const item of items) {
      if (item.isSample) {
        await tx.store.delete(item.id);
      }
    }
    await tx.done;
  }

  async seedStarterPackIfNeeded(): Promise<WardrobeItem[]> {
    const settings = await this.getSettings();
    const existing = await this.getWardrobe();
    if (!settings.hasSeededStarterPack && existing.length === 0) {
      const starter = createStarterWardrobe();
      const db = await this.getDb();
      const tx = db.transaction('wardrobe', 'readwrite');
      for (const item of starter) {
        await tx.store.put(item);
      }
      await tx.done;
      await this.saveSettings({
        ...settings,
        hasSeededStarterPack: true,
      });
      return starter;
    }
    if (!settings.hasSeededStarterPack) {
      await this.saveSettings({
        ...settings,
        hasSeededStarterPack: true,
      });
    }
    return existing;
  }

  async getSleepLogs(): Promise<SleepLog[]> {
    const db = await this.getDb();
    const logs = await db.getAll('sleepLogs');
    return logs.sort((a, b) => b.startTime - a.startTime);
  }

  async saveSleepLog(log: SleepLog): Promise<void> {
    const db = await this.getDb();
    await db.put('sleepLogs', log);
  }

  async deleteSleepLog(id: string): Promise<void> {
    const db = await this.getDb();
    await db.delete('sleepLogs', id);
  }

  async getDaySleepMetaList(): Promise<DaySleepMeta[]> {
    const db = await this.getDb();
    return db.getAll('daySleepMeta');
  }

  async saveDaySleepMeta(meta: DaySleepMeta): Promise<void> {
    const db = await this.getDb();
    await db.put('daySleepMeta', meta);
  }

  async getCachedWeather(): Promise<CachedWeather | null> {
    const db = await this.getDb();
    const cached = (await db.get('kv', 'weatherCache')) as CachedWeather | undefined;
    return cached ?? null;
  }

  async saveCachedWeather(cache: CachedWeather): Promise<void> {
    const db = await this.getDb();
    await db.put('kv', cache, 'weatherCache');
  }

  async getCalibrationHistory(): Promise<CalibrationEntry[]> {
    const db = await this.getDb();
    const entries = await db.getAll('calibration');
    return entries.sort((a, b) => b.timestamp - a.timestamp);
  }

  async addCalibrationEntry(entry: CalibrationEntry): Promise<void> {
    const db = await this.getDb();
    await db.put('calibration', entry);
  }

  async exportBackup(): Promise<BackupPayload> {
    const [settings, wardrobe, sleepLogs, daySleepMeta, calibrationHistory] = await Promise.all([
      this.getSettings(),
      this.getWardrobe(),
      this.getSleepLogs(),
      this.getDaySleepMetaList(),
      this.getCalibrationHistory(),
    ]);

    return {
      version: 1,
      exportedAt: Date.now(),
      settings,
      wardrobe,
      sleepLogs,
      daySleepMeta,
      calibrationHistory,
    };
  }

  async importBackup(raw: unknown): Promise<void> {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Некоректний формат файлу резервної копії.');
    }

    const payload = raw as Partial<BackupPayload>;
    if (
      !Array.isArray(payload.wardrobe) ||
      !Array.isArray(payload.sleepLogs) ||
      !payload.settings ||
      typeof payload.settings !== 'object'
    ) {
      throw new Error('Файл не містить обов’язкових даних «Дрібнички».');
    }

    const validCategories = new Set(['outerwear', 'midlayer', 'footwear', 'headwear']);
    const cleanWardrobe: WardrobeItem[] = payload.wardrobe
      .filter((item): item is WardrobeItem => {
        return (
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          validCategories.has(item.category) &&
          typeof item.minTemp === 'number' &&
          typeof item.maxTemp === 'number'
        );
      })
      .map((item) => ({
        ...item,
        waterproof: Boolean(item.waterproof),
        windproof: Boolean(item.windproof),
        puddles: Boolean(item.puddles),
        laundryUntil: typeof item.laundryUntil === 'number' ? item.laundryUntil : null,
        createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
      }));

    const cleanSleepLogs: SleepLog[] = payload.sleepLogs
      .filter((log): log is SleepLog => {
        return (
          Boolean(log) &&
          typeof log === 'object' &&
          typeof log.id === 'string' &&
          typeof log.startTime === 'number' &&
          (log.type === 'night' || log.type === 'nap')
        );
      })
      .map((log) => ({
        ...log,
        endTime: typeof log.endTime === 'number' ? log.endTime : null,
      }));

    const cleanMeta: DaySleepMeta[] = Array.isArray(payload.daySleepMeta)
      ? payload.daySleepMeta.filter(
          (m): m is DaySleepMeta =>
            Boolean(m) &&
            typeof m === 'object' &&
            typeof m.dateKey === 'string' &&
            typeof m.noNapDay === 'boolean',
        )
      : [];

    const cleanCalibration: CalibrationEntry[] = Array.isArray(payload.calibrationHistory)
      ? payload.calibrationHistory.filter(
          (c): c is CalibrationEntry =>
            Boolean(c) &&
            typeof c === 'object' &&
            typeof c.id === 'string' &&
            typeof c.timestamp === 'number',
        )
      : [];

    const db = await this.getDb();
    const tx = db.transaction(
      ['kv', 'wardrobe', 'sleepLogs', 'daySleepMeta', 'calibration'],
      'readwrite',
    );

    await tx.objectStore('wardrobe').clear();
    for (const item of cleanWardrobe) {
      await tx.objectStore('wardrobe').put(item);
    }

    await tx.objectStore('sleepLogs').clear();
    for (const log of cleanSleepLogs) {
      await tx.objectStore('sleepLogs').put(log);
    }

    await tx.objectStore('daySleepMeta').clear();
    for (const meta of cleanMeta) {
      await tx.objectStore('daySleepMeta').put(meta);
    }

    await tx.objectStore('calibration').clear();
    for (const entry of cleanCalibration) {
      await tx.objectStore('calibration').put(entry);
    }

    await tx
      .objectStore('kv')
      .put(mergeSettings({ ...DEFAULT_APP_SETTINGS, ...payload.settings, hasSeededStarterPack: true }), 'settings');

    await tx.done;
  }
}

export const storage: StorageAdapter = new IndexedDBStorageAdapter();
