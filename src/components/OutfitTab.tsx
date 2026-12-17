import {
  AlertTriangle,
  Car,
  CloudRain,
  Droplets,
  Layers,
  MapPin,
  Plus,
  RefreshCw,
  Shirt,
  Thermometer,
  Umbrella,
  Wind,
} from 'lucide-react';
import {
  recommendOutfit,
  type CategoryOutfitSlot,
} from '../services/outfitEngine';
import {
  buildDayTimelineSlots,
  getWeatherDescription,
} from '../services/weather';
import type {
  AppSettings,
  CachedWeather,
  DayScenario,
  WardrobeItem,
} from '../types';
import { WeatherIcon } from './WeatherIcon';

interface OutfitTabProps {
  settings: AppSettings;
  wardrobe: WardrobeItem[];
  weather: CachedWeather | null;
  weatherLoading: boolean;
  weatherError: string | null;
  scenario: DayScenario;
  now: number;
  onChangeScenario: (scenario: DayScenario) => void;
  onRefreshWeather: () => void;
  onOpenLocationSettings: () => void;
  onMarkLaundry: (itemId: string) => void;
  onAddFallbackItem: (defaults: CategoryOutfitSlot['suggestedDefaults']) => void;
  onCalibrate: (feedback: 'cold' | 'ok' | 'hot', effectiveTemp: number) => void;
}

const SCENARIOS: Array<{ id: DayScenario; label: string }> = [
  { id: 'kindergarten', label: 'Садок' },
  { id: 'walk', label: 'Прогулянка' },
  { id: 'car', label: 'Машина' },
];

export function OutfitTab({
  settings,
  wardrobe,
  weather,
  weatherLoading,
  weatherError,
  scenario,
  now,
  onChangeScenario,
  onRefreshWeather,
  onOpenLocationSettings,
  onMarkLaundry,
  onAddFallbackItem,
  onCalibrate,
}: OutfitTabProps) {
  const hourly = weather?.hourly ?? [];
  const timeline = buildDayTimelineSlots(hourly, now);
  const recommendation = recommendOutfit({
    hourly,
    wardrobe,
    scenario,
    comfortOffset: settings.comfortOffset,
    wakeTargetHHMM: settings.sleep.weekdayWakeTarget,
    now,
  });

  const weatherMeta = getWeatherDescription(recommendation.weatherCode);
  const updatedTimeText = weather?.fetchedAt
    ? new Date(weather.fetchedAt).toLocaleTimeString('uk-UA', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div className="space-y-4">
      {/* Top Location & Weather Header */}
      <header className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Дрібничка
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenLocationSettings}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-700 shadow-xs ring-1 ring-stone-200/80 active:scale-95"
            >
              <MapPin className="h-3.5 w-3.5 text-amber-600" />
              <span>{settings.location.name}</span>
            </button>
            {updatedTimeText && (
              <span className="text-xs text-stone-400">
                оновлено о {updatedTimeText}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshWeather}
          disabled={weatherLoading}
          aria-label="Оновити погоду"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-white text-stone-700 shadow-xs ring-1 ring-stone-200/80 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-5 w-5 ${weatherLoading ? 'animate-spin text-amber-600' : ''}`}
          />
        </button>
      </header>

      {weatherError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {weatherError}
        </div>
      )}

      {/* Scenario Segmented Control */}
      <div
        role="tablist"
        aria-label="Сценарій дня"
        className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-200/70 p-1"
      >
        {SCENARIOS.map((item) => {
          const active = scenario === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChangeScenario(item.id)}
              className={`min-h-[44px] rounded-xl px-2 text-sm font-semibold transition-all ${
                active
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Weather Hero + Timeline Strip */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50">
              <WeatherIcon code={recommendation.weatherCode} className="h-7 w-7" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-bold tracking-tight text-stone-900">
                  {recommendation.actualTemp > 0 ? `+${recommendation.actualTemp}` : recommendation.actualTemp}°
                </span>
                <span className="text-sm font-medium text-stone-500">
                  відчувається як {recommendation.apparentTemp > 0 ? `+${recommendation.apparentTemp}` : recommendation.apparentTemp}°
                </span>
              </div>
              <p className="text-xs font-medium text-stone-500">
                {weatherMeta.label} • Ефективна для дитини:{' '}
                <span className="font-semibold text-stone-800">
                  {recommendation.effectiveTemp > 0
                    ? `+${recommendation.effectiveTemp}`
                    : recommendation.effectiveTemp}
                  °C
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1 text-xs text-stone-500">
            <span className="inline-flex items-center gap-1">
              <Wind className="h-3.5 w-3.5 text-sky-500" />
              {recommendation.windGusts} км/год
            </span>
            <span className="inline-flex items-center gap-1">
              <Umbrella className="h-3.5 w-3.5 text-indigo-500" />
              {recommendation.rainProbability}%
            </span>
          </div>
        </div>

        {/* 3-Slot Timeline */}
        {timeline.length > 0 && (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {timeline.map((slot) => (
              <div
                key={slot.id}
                className="rounded-xl bg-stone-50 px-2.5 py-2 text-center ring-1 ring-stone-200/60"
              >
                <div className="text-[11px] font-semibold text-stone-500">
                  {slot.label}
                </div>
                <div className="mt-1 flex items-center justify-center gap-1.5">
                  <WeatherIcon code={slot.weatherCode} className="h-4 w-4" />
                  <span className="text-sm font-bold text-stone-900">
                    {slot.temperature > 0 ? `+${slot.temperature}` : slot.temperature}°
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-stone-500">
                  як {slot.apparentTemperature > 0 ? `+${slot.apparentTemperature}` : slot.apparentTemperature}°
                </div>
                <div className="mt-1 flex items-center justify-center gap-2 text-[10px] text-stone-400">
                  <span>💨 {slot.windGusts}</span>
                  <span>💧 {slot.precipitationProbability}%</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Kindergarten Commute + Walk Summary */}
        {recommendation.kindergartenSlots && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-sky-50/80 px-3 py-2 text-xs text-sky-950 ring-1 ring-sky-200/60">
            <span>
              До садка ({recommendation.kindergartenSlots.commuteTimeLabel}):{' '}
              <strong>
                {recommendation.kindergartenSlots.commuteTemp > 0
                  ? `+${recommendation.kindergartenSlots.commuteTemp}`
                  : recommendation.kindergartenSlots.commuteTemp}
                °
              </strong>
            </span>
            <span>
              Прогулянка (11:00–12:30):{' '}
              <strong>
                {recommendation.kindergartenSlots.walkTemp > 0
                  ? `+${recommendation.kindergartenSlots.walkTemp}`
                  : recommendation.kindergartenSlots.walkTemp}
                °
              </strong>
            </span>
          </div>
        )}
      </section>

      {/* Contextual Alerts */}
      {recommendation.isWetGround && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          <Droplets className="mt-0.5 h-5 w-5 shrink-0 text-sky-600" />
          <div>
            <p className="font-semibold">Нещодавно був дощ — можливі калюжі</p>
            <p className="text-xs text-sky-800">
              За останні 6 годин випало {recommendation.past6hPrecipMm} мм опадів. Пріоритет на непромокальне взуття.
            </p>
          </div>
        </div>
      )}

      {recommendation.tempSwingWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-xs leading-relaxed font-medium">
            {recommendation.tempSwingWarning}
          </p>
        </div>
      )}

      {recommendation.carTip && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-950">
          <Car className="mt-0.5 h-5 w-5 shrink-0 text-indigo-600" />
          <p className="text-xs leading-relaxed font-medium">
            {recommendation.carTip}
          </p>
        </div>
      )}

      {/* Outfit Recommendation */}
      <section className="space-y-2.5">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wider text-stone-500">
          Рекомендований комплект
        </h2>

        {/* Schematic Base Layer */}
        <div className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                Базовий шар (схема)
              </div>
              <div className="text-base font-semibold text-stone-900">
                {recommendation.baseLayer.title}
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                {recommendation.baseLayer.details}
              </p>
            </div>
          </div>
        </div>

        {/* Real Wardrobe Key Layers */}
        {recommendation.slots.map((slot) => (
          <div
            key={slot.category}
            className="rounded-2xl border border-stone-200/80 bg-white p-3.5 shadow-xs"
          >
            {slot.matchedItem ? (
              <div className="flex items-center gap-3">
                {slot.matchedItem.imageDataUrl ? (
                  <img
                    src={slot.matchedItem.imageDataUrl}
                    alt={slot.matchedItem.name}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover ring-1 ring-stone-200"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-400">
                    <Shirt className="h-7 w-7" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                      {slot.categoryLabel}
                    </span>
                    {slot.reasonTag && (
                      <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                        {slot.reasonTag}
                      </span>
                    )}
                    {slot.matchedItem.isSample && (
                      <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500">
                        Приклад
                      </span>
                    )}
                  </div>
                  <div className="truncate text-base font-semibold text-stone-900">
                    {slot.matchedItem.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="rounded-md bg-stone-100 px-1.5 py-0.5 font-medium text-stone-700">
                      {slot.matchedItem.minTemp}° ... {slot.matchedItem.maxTemp > 0 ? `+${slot.matchedItem.maxTemp}` : slot.matchedItem.maxTemp}°
                    </span>
                    {slot.matchedItem.waterproof && (
                      <span className="inline-flex items-center gap-0.5 text-sky-700">
                        <CloudRain className="h-3.5 w-3.5" /> Волога
                      </span>
                    )}
                    {slot.matchedItem.windproof && (
                      <span className="inline-flex items-center gap-0.5 text-teal-700">
                        <Wind className="h-3.5 w-3.5" /> Вітер
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onMarkLaundry(slot.matchedItem!.id)}
                  className="min-h-[44px] shrink-0 rounded-xl bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-700 transition-colors hover:bg-stone-200 active:scale-95"
                >
                  У прання
                  <span className="block text-[10px] font-normal text-stone-500">
                    24 год
                  </span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-400">
                    {slot.categoryLabel}
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-stone-800">
                    {slot.fallbackSuggestion}
                  </div>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Немає відповідної речі в гардеробі
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onAddFallbackItem(slot.suggestedDefaults)}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  <span>Додати в гардероб</span>
                </button>
              </div>
            )}
          </div>
        ))}
      </section>

      {/* Personal Thermal Calibration Widget */}
      <section className="rounded-2xl border border-stone-200/80 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Thermometer className="h-4 w-4 text-amber-600" />
            <h3 className="text-sm font-semibold text-stone-900">
              Як було на прогулянці?
            </h3>
          </div>
          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
            Корекція: {settings.comfortOffset > 0 ? `+${settings.comfortOffset}` : settings.comfortOffset}°C
          </span>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onCalibrate('cold', recommendation.effectiveTemp)}
            className="min-h-[48px] rounded-xl bg-sky-50 px-2 py-2 text-xs font-semibold text-sky-900 ring-1 ring-sky-200/80 active:scale-95"
          >
            Замерзла 🥶
            <span className="block text-[10px] font-normal text-sky-700">
              -1°C поріг
            </span>
          </button>
          <button
            type="button"
            onClick={() => onCalibrate('ok', recommendation.effectiveTemp)}
            className="min-h-[48px] rounded-xl bg-emerald-50 px-2 py-2 text-xs font-semibold text-emerald-900 ring-1 ring-emerald-200/80 active:scale-95"
          >
            Норм 👍
            <span className="block text-[10px] font-normal text-emerald-700">
              Ідеально
            </span>
          </button>
          <button
            type="button"
            onClick={() => onCalibrate('hot', recommendation.effectiveTemp)}
            className="min-h-[48px] rounded-xl bg-amber-50 px-2 py-2 text-xs font-semibold text-amber-900 ring-1 ring-amber-200/80 active:scale-95"
          >
            Спітніла 🥵
            <span className="block text-[10px] font-normal text-amber-700">
              +1°C поріг
            </span>
          </button>
        </div>
      </section>
    </div>
  );
}
