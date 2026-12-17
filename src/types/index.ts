export type WardrobeCategory = 'outerwear' | 'midlayer' | 'footwear' | 'headwear';

export type DayScenario = 'kindergarten' | 'walk' | 'car';

export type WakeTargetMode = 'weekday' | 'weekend';

export type SleepSegmentType = 'night' | 'nap';

export type AppTab = 'outfit' | 'sleep' | 'wardrobe';

export interface WardrobeItem {
  id: string;
  name: string;
  category: WardrobeCategory;
  minTemp: number;
  maxTemp: number;
  waterproof: boolean;
  windproof: boolean;
  puddles: boolean;
  imageDataUrl?: string;
  laundryUntil: number | null;
  isSample?: boolean;
  createdAt: number;
}

export interface SleepLog {
  id: string;
  startTime: number;
  endTime: number | null;
  type: SleepSegmentType;
  source?: 'manual' | 'kindergarten_preset';
}

export interface DaySleepMeta {
  dateKey: string; // YYYY-MM-DD in local time
  noNapDay: boolean;
}

export interface CalibrationEntry {
  id: string;
  timestamp: number;
  feedback: 'cold' | 'ok' | 'hot';
  delta: number;
  effectiveTemp: number;
}

export interface LocationConfig {
  name: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface SleepSettings {
  targetNightSleepMinutes: number; // default 630 (10h 30m)
  wakeWindowBeforeNapMinutes: number; // default 330 (5h 30m)
  wakeWindowAfterNapMinutes: number; // default 360 (6h 00m)
  noNapEarlyBedtimeShiftMinutes: number; // default 75 (1h 15m)
  ritualMinutes: number; // default 30
  kindergartenNapStart: string; // "13:00"
  kindergartenNapEnd: string; // "15:00"
  weekdayWakeTarget: string; // "07:15"
  weekendWakeTarget: string; // "08:30"
}

export interface AppSettings {
  childBirthDate: string | null; // ISO YYYY-MM-DD
  location: LocationConfig;
  comfortOffset: number; // -4 to +4 °C
  sleep: SleepSettings;
  geminiApiKey: string;
  hasSeededStarterPack: boolean;
}

export interface HourlyWeatherPoint {
  time: string;
  timestamp: number;
  temperature: number;
  apparentTemperature: number;
  precipitation: number;
  precipitationProbability: number;
  windGusts: number;
  weatherCode: number;
}

export interface CachedWeather {
  fetchedAt: number;
  location: LocationConfig;
  hourly: HourlyWeatherPoint[];
}

export interface GeocodingResult {
  id: number;
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface BackupPayload {
  version: number;
  exportedAt: number;
  settings: AppSettings;
  wardrobe: WardrobeItem[];
  sleepLogs: SleepLog[];
  daySleepMeta: DaySleepMeta[];
  calibrationHistory: CalibrationEntry[];
}

export interface AiClothingRecognition {
  name: string;
  category: WardrobeCategory;
  minTemp: number;
  maxTemp: number;
  waterproof: boolean;
  windproof: boolean;
  puddles: boolean;
}

export const DEFAULT_SLEEP_SETTINGS: SleepSettings = {
  targetNightSleepMinutes: 630,
  wakeWindowBeforeNapMinutes: 330,
  wakeWindowAfterNapMinutes: 360,
  noNapEarlyBedtimeShiftMinutes: 75,
  ritualMinutes: 30,
  kindergartenNapStart: '13:00',
  kindergartenNapEnd: '15:00',
  weekdayWakeTarget: '07:15',
  weekendWakeTarget: '08:30',
};

export const DEFAULT_LOCATION: LocationConfig = {
  name: 'Київ',
  country: 'Україна',
  latitude: 50.4501,
  longitude: 30.5234,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  childBirthDate: null,
  location: DEFAULT_LOCATION,
  comfortOffset: 0,
  sleep: DEFAULT_SLEEP_SETTINGS,
  geminiApiKey: '',
  hasSeededStarterPack: false,
};

export const CATEGORY_META: Record<
  WardrobeCategory,
  { label: string; shortLabel: string; order: number }
> = {
  outerwear: { label: 'Верхній одяг', shortLabel: 'Верх', order: 1 },
  midlayer: { label: 'Піддьова / Фліс', shortLabel: 'Піддьова', order: 2 },
  footwear: { label: 'Взуття', shortLabel: 'Взуття', order: 3 },
  headwear: { label: 'Шапки та аксесуари', shortLabel: 'Шапки', order: 4 },
};
