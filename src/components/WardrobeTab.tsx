import {
  CloudRain,
  Droplets,
  Plus,
  Shirt,
  Sparkles,
  Wind,
} from 'lucide-react';
import { isItemInLaundry } from '../services/outfitEngine';
import type { AgeSleepProfile } from '../services/sleepEngine';
import {
  CATEGORY_META,
  type AppSettings,
  type LocationConfig,
  type WardrobeCategory,
  type WardrobeItem,
} from '../types';
import { SettingsPanel } from './SettingsPanel';

interface WardrobeTabProps {
  subView: 'items' | 'settings';
  wardrobe: WardrobeItem[];
  settings: AppSettings;
  now: number;
  onChangeSubView: (view: 'items' | 'settings') => void;
  onOpenAddModal: () => void;
  onOpenEditModal: (item: WardrobeItem) => void;
  onToggleLaundry: (itemId: string) => void;
  onClearSamples: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onLocationChanged: (loc: LocationConfig) => void;
  onSetChildBirthDate: (birthDate: string | null, applyNorms: boolean) => void;
  onApplyAgeNorms: (profile: AgeSleepProfile) => void;
  onExportBackup: () => Promise<void>;
  onImportBackup: (file: File) => Promise<void>;
}

const CATEGORIES: WardrobeCategory[] = [
  'outerwear',
  'midlayer',
  'footwear',
  'headwear',
];

export function WardrobeTab({
  subView,
  wardrobe,
  settings,
  now,
  onChangeSubView,
  onOpenAddModal,
  onOpenEditModal,
  onToggleLaundry,
  onClearSamples,
  onUpdateSettings,
  onLocationChanged,
  onSetChildBirthDate,
  onApplyAgeNorms,
  onExportBackup,
  onImportBackup,
}: WardrobeTabProps) {
  const hasSamples = wardrobe.some((item) => item.isSample);

  return (
    <div className="space-y-4">
      <header className="pt-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {subView === 'items' ? 'Гардероб' : 'Налаштування'}
        </h1>

        <div className="glass-segment mt-3 grid grid-cols-2 gap-1 p-1">
          <button
            type="button"
            onClick={() => onChangeSubView('items')}
            className={`min-h-[44px] rounded-2xl text-sm font-semibold transition-all ${
              subView === 'items'
                ? 'glass-segment-active text-slate-900'
                : 'text-slate-600'
            }`}
          >
            Речі ({wardrobe.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeSubView('settings')}
            className={`min-h-[44px] rounded-2xl text-sm font-semibold transition-all ${
              subView === 'settings'
                ? 'glass-segment-active text-slate-900'
                : 'text-slate-600'
            }`}
          >
            Налаштування
          </button>
        </div>
      </header>

      {subView === 'settings' ? (
        <SettingsPanel
          settings={settings}
          now={now}
          onUpdateSettings={onUpdateSettings}
          onLocationChanged={onLocationChanged}
          onSetChildBirthDate={onSetChildBirthDate}
          onApplyAgeNorms={onApplyAgeNorms}
          onExportBackup={onExportBackup}
          onImportBackup={onImportBackup}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="glass-btn-dark inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold text-white active:scale-98"
            >
              <Plus className="h-4 w-4" />
              <span>Додати річ</span>
            </button>

            {hasSamples && (
              <button
                type="button"
                onClick={onClearSamples}
                className="glass-pill inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl px-3.5 text-xs font-semibold text-slate-700 active:scale-95"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                <span>Очистити приклади</span>
              </button>
            )}
          </div>

          {wardrobe.length === 0 ? (
            <div className="glass-card p-6 text-center text-xs text-slate-500">
              Гардероб порожній. Додайте куртку, взуття або шапку, щоб система підбирала готові образи.
            </div>
          ) : (
            CATEGORIES.map((cat) => {
              const items = wardrobe.filter((i) => i.category === cat);
              if (items.length === 0) return null;

              return (
                <section key={cat} className="space-y-2">
                  <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">
                    {CATEGORY_META[cat].label}
                  </h2>

                  <div className="space-y-2">
                    {items.map((item) => {
                      const laundry = isItemInLaundry(item, now);
                      const hoursLeft =
                        laundry && item.laundryUntil
                          ? Math.max(
                              1,
                              Math.ceil((item.laundryUntil - now) / 3600_000),
                            )
                          : 0;

                      return (
                        <div
                          key={item.id}
                          className={`glass-card flex items-center gap-3 p-3 transition-opacity ${
                            laundry ? 'opacity-65' : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(item)}
                            className="flex min-w-0 flex-1 items-center gap-3 text-left"
                          >
                            {item.imageDataUrl ? (
                              <img
                                src={item.imageDataUrl}
                                alt={item.name}
                                className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-1 ring-white/80"
                              />
                            ) : (
                              <div className="glass-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-slate-400">
                                <Shirt className="h-6 w-6" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-slate-900">
                                  {item.name}
                                </span>
                                {item.isSample && (
                                  <span className="shrink-0 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                    Приклад
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span className="glass-tile rounded-lg px-1.5 py-0.5 font-medium text-slate-700">
                                  {item.minTemp}° ... {item.maxTemp > 0 ? `+${item.maxTemp}` : item.maxTemp}°
                                </span>
                                {item.waterproof && (
                                  <CloudRain className="h-3.5 w-3.5 text-sky-600" />
                                )}
                                {item.puddles && (
                                  <Droplets className="h-3.5 w-3.5 text-cyan-600" />
                                )}
                                {item.windproof && (
                                  <Wind className="h-3.5 w-3.5 text-teal-600" />
                                )}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleLaundry(item.id)}
                            className={`min-h-[44px] shrink-0 rounded-2xl px-3 text-xs font-semibold transition-colors active:scale-95 ${
                              laundry
                                ? 'glass-amber text-amber-950'
                                : 'glass-pill text-slate-600'
                            }`}
                          >
                            {laundry ? `Пральна (${hoursLeft}г)` : 'У пранні'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
