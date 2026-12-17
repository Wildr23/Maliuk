import { describe, expect, it } from 'vitest';
import { createStarterWardrobe } from '../../data/starterWardrobe';
import {
  calculateEffectiveTemp,
  getBaseLayerRecommendation,
  isItemInLaundry,
  recommendOutfit,
} from '../outfitEngine';
import type { HourlyWeatherPoint, WardrobeItem } from '../../types';

function makeHourlyPoint(
  date: Date,
  overrides: Partial<HourlyWeatherPoint> = {},
): HourlyWeatherPoint {
  return {
    time: date.toISOString(),
    timestamp: date.getTime(),
    temperature: 10,
    apparentTemperature: 9,
    precipitation: 0,
    precipitationProbability: 10,
    windGusts: 12,
    weatherCode: 1,
    ...overrides,
  };
}

describe('outfitEngine', () => {
  it('recommends термобілизна below 0°C and cotton layers above', () => {
    expect(getBaseLayerRecommendation(-3).title).toContain('Термобілизна');
    expect(getBaseLayerRecommendation(5).title).toContain('Лонгслів');
    expect(getBaseLayerRecommendation(20).title).toContain('футболка');
  });

  it('applies wind penalty, car scenario +4°C, and clamped comfortOffset', () => {
    const res = calculateEffectiveTemp(6, 35, 'car', -6);
    expect(res.windPenalty).toBe(2);
    expect(res.scenarioOffset).toBe(4);
    expect(res.clampedComfortOffset).toBe(-4);
    expect(res.effectiveTemp).toBe(4);
  });

  it('detects past-6h rain (> 0.5 mm) even when currently sunny and prioritizes puddle footwear', () => {
    const now = new Date(2026, 3, 10, 10, 0, 0, 0).getTime();
    const hourly: HourlyWeatherPoint[] = [
      makeHourlyPoint(new Date(2026, 3, 10, 6, 0, 0, 0), {
        precipitation: 1.8,
        weatherCode: 61,
      }),
      makeHourlyPoint(new Date(2026, 3, 10, 10, 0, 0, 0), {
        temperature: 11,
        apparentTemperature: 10,
        precipitation: 0,
        precipitationProbability: 0,
        weatherCode: 0, // Sunny now
      }),
    ];

    const wardrobe = createStarterWardrobe(now);
    const rec = recommendOutfit({
      hourly,
      wardrobe,
      scenario: 'walk',
      comfortOffset: 0,
      wakeTargetHHMM: '07:15',
      now,
    });

    expect(rec.isWetGround).toBe(true);
    expect(rec.past6hPrecipMm).toBe(1.8);
    const footwearSlot = rec.slots.find((s) => s.category === 'footwear');
    expect(footwearSlot?.matchedItem?.id).toBe('sample-rubber-boots');
  });

  it('excludes items marked in laundry within 24h and includes expired laundry', () => {
    const now = new Date(2026, 3, 10, 10, 0, 0, 0).getTime();
    const activeLaundryItem: WardrobeItem = {
      id: 'jacket-1',
      name: 'Куртка у пранні',
      category: 'outerwear',
      minTemp: 0,
      maxTemp: 15,
      waterproof: true,
      windproof: true,
      puddles: false,
      laundryUntil: now + 3600_000,
      createdAt: now,
    };
    const expiredLaundryItem: WardrobeItem = {
      ...activeLaundryItem,
      id: 'jacket-2',
      name: 'Куртка суха',
      laundryUntil: now - 1000,
    };

    expect(isItemInLaundry(activeLaundryItem, now)).toBe(true);
    expect(isItemInLaundry(expiredLaundryItem, now)).toBe(false);

    const hourly = [
      makeHourlyPoint(new Date(now), {
        temperature: 8,
        apparentTemperature: 8,
      }),
    ];

    const rec = recommendOutfit({
      hourly,
      wardrobe: [activeLaundryItem, expiredLaundryItem],
      scenario: 'walk',
      comfortOffset: 0,
      wakeTargetHHMM: '07:15',
      now,
    });

    const outerwearSlot = rec.slots.find((s) => s.category === 'outerwear');
    expect(outerwearSlot?.matchedItem?.id).toBe('jacket-2');
  });

  it('warns on > 6°C temperature swing in kindergarten scenario', () => {
    const now = new Date(2026, 3, 10, 7, 0, 0, 0).getTime();
    const hourly = [
      makeHourlyPoint(new Date(2026, 3, 10, 8, 0, 0, 0), {
        temperature: 3,
        apparentTemperature: 2,
      }),
      makeHourlyPoint(new Date(2026, 3, 10, 11, 0, 0, 0), {
        temperature: 12,
        apparentTemperature: 11,
      }),
    ];

    const rec = recommendOutfit({
      hourly,
      wardrobe: createStarterWardrobe(now),
      scenario: 'kindergarten',
      comfortOffset: 0,
      wakeTargetHHMM: '07:15',
      now,
    });

    expect(rec.kindergartenSlots?.swing).toBe(9);
    expect(rec.tempSwingWarning).toContain('9°C');
  });

  it('provides a graceful fallback suggestion when wardrobe has no match', () => {
    const now = new Date(2026, 3, 10, 10, 0, 0, 0).getTime();
    const hourly = [
      makeHourlyPoint(new Date(now), {
        temperature: -10,
        apparentTemperature: -12,
      }),
    ];

    const rec = recommendOutfit({
      hourly,
      wardrobe: [],
      scenario: 'walk',
      comfortOffset: 0,
      wakeTargetHHMM: '07:15',
      now,
    });

    const outerwear = rec.slots.find((s) => s.category === 'outerwear');
    expect(outerwear?.matchedItem).toBeNull();
    expect(outerwear?.fallbackSuggestion).toContain('зимовий');
  });
});
