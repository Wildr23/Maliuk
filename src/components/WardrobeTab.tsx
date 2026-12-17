import {
  CloudRain,
  Droplets,
  Plus,
  Shirt,
  Sparkles,
  Wind,
} from 'lucide-react';
import { isItemInLaundry } from '../services/outfitEngine';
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
  onExportBackup,
  onImportBackup,
}: WardrobeTabProps) {
  const hasSamples = wardrobe.some((item) => item.isSample);

  return (
    <div className="space-y-4">
      <header className="pt-1">
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          {subView === 'items' ? 'Гардероб' : 'Налаштування'}
        </h1>

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-stone-200/70 p-1">
          <button
            type="button"
            onClick={() => onChangeSubView('items')}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
              subView === 'items'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600'
            }`}
          >
            Речі ({wardrobe.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeSubView('settings')}
            className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all ${
              subView === 'settings'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600'
            }`}
          >
            Налаштування
          </button>
        </div>
      </header>

      {subView === 'settings' ? (
        <SettingsPanel
          settings={settings}
          onUpdateSettings={onUpdateSettings}
          onLocationChanged={onLocationChanged}
          onExportBackup={onExportBackup}
          onImportBackup={onImportBackup}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddModal}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-stone-900 px-4 text-sm font-semibold text-white shadow-xs active:scale-98"
            >
              <Plus className="h-4 w-4" />
              <span>Додати річ</span>
            </button>

            {hasSamples && (
              <button
                type="button"
                onClick={onClearSamples}
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-white px-3.5 text-xs font-semibold text-stone-700 ring-1 ring-stone-200 active:scale-95"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                <span>Очистити приклади</span>
              </button>
            )}
          </div>

          {wardrobe.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-6 text-center text-xs text-stone-500">
              Гардероб порожній. Додайте куртку, взуття або шапку, щоб система підбирала готові образи.
            </div>
          ) : (
            CATEGORIES.map((cat) => {
              const items = wardrobe.filter((i) => i.category === cat);
              if (items.length === 0) return null;

              return (
                <section key={cat} className="space-y-2">
                  <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-stone-500">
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
                          className={`flex items-center gap-3 rounded-2xl border p-3 shadow-xs transition-opacity ${
                            laundry
                              ? 'border-stone-200 bg-stone-50 opacity-75'
                              : 'border-stone-200/80 bg-white'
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
                                className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-stone-200"
                              />
                            ) : (
                              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-400">
                                <Shirt className="h-6 w-6" />
                              </div>
                            )}

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="truncate text-sm font-semibold text-stone-900">
                                  {item.name}
                                </span>
                                {item.isSample && (
                                  <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500">
                                    Приклад
                                  </span>
                                )}
                              </div>

                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                                <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-700">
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
                            className={`min-h-[44px] shrink-0 rounded-xl px-2.5 text-xs font-semibold transition-colors active:scale-95 ${
                              laundry
                                ? 'bg-amber-100 text-amber-950'
                                : 'bg-stone-100 text-stone-600'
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
