import { Camera, Sparkles, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { analyzeClothingPhoto } from '../services/aiVision';
import { compressImageFile } from '../services/imageCompression';
import {
  CATEGORY_META,
  type WardrobeCategory,
  type WardrobeItem,
} from '../types';

export interface WardrobeItemDraft {
  item?: WardrobeItem | null;
  defaults?: {
    category: WardrobeCategory;
    minTemp: number;
    maxTemp: number;
    waterproof: boolean;
    windproof: boolean;
    puddles: boolean;
  };
}

interface WardrobeItemModalProps {
  draft: WardrobeItemDraft;
  geminiApiKey: string;
  onSave: (item: WardrobeItem) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

const CATEGORIES: WardrobeCategory[] = [
  'outerwear',
  'midlayer',
  'footwear',
  'headwear',
];

export function WardrobeItemModal({
  draft,
  geminiApiKey,
  onSave,
  onDelete,
  onClose,
}: WardrobeItemModalProps) {
  const existing = draft.item ?? null;
  const defs = draft.defaults;

  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState<WardrobeCategory>(
    existing?.category ?? defs?.category ?? 'outerwear',
  );
  const [minTemp, setMinTemp] = useState<number>(
    existing?.minTemp ?? defs?.minTemp ?? 4,
  );
  const [maxTemp, setMaxTemp] = useState<number>(
    existing?.maxTemp ?? defs?.maxTemp ?? 15,
  );
  const [waterproof, setWaterproof] = useState<boolean>(
    existing?.waterproof ?? defs?.waterproof ?? false,
  );
  const [puddles, setPuddles] = useState<boolean>(
    existing?.puddles ?? defs?.puddles ?? false,
  );
  const [windproof, setWindproof] = useState<boolean>(
    existing?.windproof ?? defs?.windproof ?? false,
  );
  const [inLaundry, setInLaundry] = useState<boolean>(() =>
    existing?.laundryUntil !== null &&
      existing?.laundryUntil !== undefined &&
      existing.laundryUntil > Date.now(),
  );
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(
    existing?.imageDataUrl,
  );
  const [compressing, setCompressing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    setError(null);
    try {
      const compressed = await compressImageFile(file, 400, 0.75);
      setImageDataUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося обробити фото',
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleAiAnalyze = async () => {
    if (!imageDataUrl) return;
    setAiLoading(true);
    setError(null);
    try {
      const res = await analyzeClothingPhoto(imageDataUrl, geminiApiKey);
      setName(res.name);
      setCategory(res.category);
      setMinTemp(res.minTemp);
      setMaxTemp(res.maxTemp);
      setWaterproof(res.waterproof);
      setWindproof(res.windproof);
      setPuddles(res.puddles);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не вдалося розпізнати річ через ШІ',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Введіть назву речі');
      return;
    }

    const normalizedMin = Math.max(-20, Math.min(30, minTemp));
    const normalizedMax = Math.max(normalizedMin, Math.min(30, maxTemp));

    onSave({
      id: existing?.id ?? crypto.randomUUID(),
      name: cleanName,
      category,
      minTemp: normalizedMin,
      maxTemp: normalizedMax,
      waterproof,
      windproof,
      puddles,
      imageDataUrl,
      laundryUntil: inLaundry ? Date.now() + 24 * 3600 * 1000 : null,
      isSample: false,
      createdAt: existing?.createdAt ?? Date.now(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/35 backdrop-blur-xs p-0 sm:items-center sm:p-4">
      <div className="glass-sheet max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-[32px] p-5 sm:rounded-[32px] pb-safe">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-slate-900/15 sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {existing ? 'Редагувати річ' : 'Нова річ у гардероб'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="glass-pill flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Photo Picker & Compression */}
          <div className="flex items-center gap-3">
            {imageDataUrl ? (
              <div className="relative h-20 w-20 shrink-0">
                <img
                  src={imageDataUrl}
                  alt="Фото одягу"
                  className="h-20 w-20 rounded-2xl object-cover ring-1 ring-stone-200"
                />
                <button
                  type="button"
                  onClick={() => setImageDataUrl(undefined)}
                  aria-label="Прибрати фото"
                  className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-stone-900 text-white shadow"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-stone-50 text-stone-400">
                <Camera className="h-6 w-6" />
              </div>
            )}

            <div className="flex flex-1 flex-col gap-2">
              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-stone-100 px-3 text-xs font-semibold text-stone-800 active:scale-95">
                <Camera className="h-4 w-4" />
                <span>
                  {compressing
                    ? 'Стиснення...'
                    : imageDataUrl
                      ? 'Змінити фото'
                      : 'Додати фото'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>

              {imageDataUrl && geminiApiKey.trim() && (
                <button
                  type="button"
                  onClick={handleAiAnalyze}
                  disabled={aiLoading}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-100 px-3 text-xs font-semibold text-amber-950 active:scale-95 disabled:opacity-60"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {aiLoading ? 'Розпізнавання...' : 'Розпізнати по фото (AI)'}
                  </span>
                </button>
              )}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-stone-600">Назва</span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="Напр.: Демісезонна куртка"
              className="mt-1 w-full min-h-[46px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm text-stone-900 focus:border-amber-500 focus:bg-white focus:outline-none"
            />
          </label>

          <div>
            <span className="text-xs font-semibold text-stone-600">
              Категорія
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] rounded-xl px-2.5 text-xs font-semibold transition-colors ${
                    category === cat
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          {/* Temp Range */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-stone-600">
                Мін. температура (°C)
              </span>
              <input
                type="number"
                min={-20}
                max={30}
                value={minTemp}
                onChange={(e) => setMinTemp(Number(e.target.value))}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-semibold text-stone-900"
              />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-stone-600">
                Макс. температура (°C)
              </span>
              <input
                type="number"
                min={-20}
                max={30}
                value={maxTemp}
                onChange={(e) => setMaxTemp(Number(e.target.value))}
                className="mt-1 w-full min-h-[46px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-sm font-semibold text-stone-900"
              />
            </label>
          </div>

          {/* Weather & Laundry Toggles */}
          <div className="space-y-2">
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
              <span className="text-sm font-medium text-stone-800">
                Непромокальне
              </span>
              <input
                type="checkbox"
                checked={waterproof}
                onChange={(e) => setWaterproof(e.target.checked)}
                className="h-5 w-5 accent-sky-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
              <span className="text-sm font-medium text-stone-800">
                Для калюж (гумове)
              </span>
              <input
                type="checkbox"
                checked={puddles}
                onChange={(e) => setPuddles(e.target.checked)}
                className="h-5 w-5 accent-sky-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-stone-50 px-3 py-2">
              <span className="text-sm font-medium text-stone-800">
                Вітрозахист
              </span>
              <input
                type="checkbox"
                checked={windproof}
                onChange={(e) => setWindproof(e.target.checked)}
                className="h-5 w-5 accent-teal-600"
              />
            </label>

            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl bg-amber-50/70 px-3 py-2">
              <span className="text-sm font-medium text-amber-950">
                У пранні (на 24 год)
              </span>
              <input
                type="checkbox"
                checked={inLaundry}
                onChange={(e) => setInLaundry(e.target.checked)}
                className="h-5 w-5 accent-amber-600"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {existing && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(existing.id)}
                aria-label="Видалити річ"
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-rose-50 text-rose-600 active:scale-95"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            )}
            <button
              type="submit"
              className="glass-btn-dark min-h-[48px] flex-1 rounded-2xl px-4 text-sm font-semibold text-white active:scale-98"
            >
              Зберегти
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
