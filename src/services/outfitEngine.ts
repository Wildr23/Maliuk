import {
  CATEGORY_META,
  type DayScenario,
  type HourlyWeatherPoint,
  type WardrobeCategory,
  type WardrobeItem,
} from '../types';
import { getPastPrecipitationMm } from './weather';

export interface BaseLayerRecommendation {
  title: string;
  details: string;
}

export interface CategoryOutfitSlot {
  category: WardrobeCategory;
  categoryLabel: string;
  matchedItem: WardrobeItem | null;
  fallbackSuggestion: string;
  reasonTag?: string;
  suggestedDefaults: {
    category: WardrobeCategory;
    minTemp: number;
    maxTemp: number;
    waterproof: boolean;
    windproof: boolean;
    puddles: boolean;
  };
}

export interface KindergartenSlotsSummary {
  commuteTimeLabel: string;
  commuteTemp: number;
  walkTemp: number;
  swing: number;
}

export interface OutfitRecommendation {
  scenario: DayScenario;
  effectiveTemp: number;
  actualTemp: number;
  apparentTemp: number;
  windGusts: number;
  windPenalty: number;
  scenarioOffset: number;
  comfortOffset: number;
  rainProbability: number;
  isRainy: boolean;
  past6hPrecipMm: number;
  isWetGround: boolean;
  weatherCode: number;
  tempSwingWarning: string | null;
  carTip: string | null;
  kindergartenSlots: KindergartenSlotsSummary | null;
  baseLayer: BaseLayerRecommendation;
  slots: CategoryOutfitSlot[];
}

export function isItemInLaundry(item: WardrobeItem, now: number): boolean {
  return item.laundryUntil !== null && item.laundryUntil > now;
}

export function calculateEffectiveTemp(
  apparentTemp: number,
  windGusts: number,
  scenario: DayScenario,
  comfortOffset: number,
): {
  effectiveTemp: number;
  windPenalty: number;
  scenarioOffset: number;
  clampedComfortOffset: number;
} {
  const windPenalty = windGusts >= 45 ? 3 : windGusts > 30 ? 2 : 0;
  const scenarioOffset = scenario === 'car' ? 4 : 0;
  const clampedComfortOffset = Math.max(-4, Math.min(4, Math.round(comfortOffset)));
  const effectiveTemp =
    Math.round(
      (apparentTemp - windPenalty + scenarioOffset + clampedComfortOffset) * 10,
    ) / 10;

  return {
    effectiveTemp,
    windPenalty,
    scenarioOffset,
    clampedComfortOffset,
  };
}

export function getBaseLayerRecommendation(
  effectiveTemp: number,
): BaseLayerRecommendation {
  if (effectiveTemp < 0) {
    return {
      title: 'Термобілизна',
      details: 'Тепла термокофта + термоштани (або вовняний базовий шар) і теплі шкарпетки',
    };
  }
  if (effectiveTemp < 10) {
    return {
      title: 'Лонгслів + колготи / легінси',
      details: 'Бавовняний лонгслів, колготи або щільні легінси, шкарпетки',
    };
  }
  if (effectiveTemp < 18) {
    return {
      title: 'Футболка / лонгслів + штани',
      details: 'Бавовняна футболка або легкий лонгслів + джинси чи трикотажні штани',
    };
  }
  return {
    title: 'Легка футболка + шорти / легкі штани',
    details: 'Дихаюча бавовняна футболка, шорти або сукня та тонкі шкарпетки',
  };
}

function findClosestPoint(
  hourly: HourlyWeatherPoint[],
  targetTs: number,
): HourlyWeatherPoint {
  let best = hourly[0];
  let bestDiff = Math.abs(best.timestamp - targetTs);
  for (const point of hourly) {
    const diff = Math.abs(point.timestamp - targetTs);
    if (diff < bestDiff) {
      best = point;
      bestDiff = diff;
    }
  }
  return best;
}

function parseTimeMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 7 * 60 + 15;
  return h * 60 + m;
}

function formatHHMM(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(normalized / 60);
  const m = normalized % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function getFallbackSuggestion(
  category: WardrobeCategory,
  effectiveTemp: number,
  isWetGround: boolean,
  isRainy: boolean,
  isWindy: boolean,
): { text: string; defaults: CategoryOutfitSlot['suggestedDefaults'] } {
  const needsRainGear = isWetGround || isRainy;

  if (category === 'outerwear') {
    if (effectiveTemp < 2) {
      return {
        text: 'Теплий зимовий комбінезон або пухова куртка',
        defaults: {
          category,
          minTemp: -15,
          maxTemp: 3,
          waterproof: true,
          windproof: true,
          puddles: false,
        },
      };
    }
    if (effectiveTemp < 13) {
      return {
        text: needsRainGear
          ? 'Непромокальна демісезонна куртка'
          : 'Демісезонна куртка або софтшел',
        defaults: {
          category,
          minTemp: 3,
          maxTemp: 14,
          waterproof: needsRainGear,
          windproof: isWindy || true,
          puddles: false,
        },
      };
    }
    return {
      text: isWindy || needsRainGear ? 'Легка вітровка з капюшоном' : 'Кофта на блискавці або легка куртка',
      defaults: {
        category,
        minTemp: 13,
        maxTemp: 21,
        waterproof: needsRainGear,
        windproof: true,
        puddles: false,
      },
    };
  }

  if (category === 'midlayer') {
    if (effectiveTemp < 4) {
      return {
        text: 'Щільна флісова кофта або вовняний светр під верхній одяг',
        defaults: {
          category,
          minTemp: -15,
          maxTemp: 8,
          waterproof: false,
          windproof: false,
          puddles: false,
        },
      };
    }
    return {
      text: 'Фліска, світшот або утеплений жилет',
      defaults: {
        category,
        minTemp: 4,
        maxTemp: 15,
        waterproof: false,
        windproof: isWindy,
        puddles: false,
      },
    };
  }

  if (category === 'footwear') {
    if (effectiveTemp < 2) {
      return {
        text: 'Зимові термочеревики на неслизькій підошві',
        defaults: {
          category,
          minTemp: -18,
          maxTemp: 2,
          waterproof: true,
          windproof: true,
          puddles: false,
        },
      };
    }
    if (needsRainGear && effectiveTemp >= 3) {
      return {
        text: 'Гумові чобітки або мембранні непромокальні черевики',
        defaults: {
          category,
          minTemp: 3,
          maxTemp: 18,
          waterproof: true,
          windproof: false,
          puddles: true,
        },
      };
    }
    if (effectiveTemp < 14) {
      return {
        text: 'Демісезонні черевики або утеплені кросівки',
        defaults: {
          category,
          minTemp: 2,
          maxTemp: 15,
          waterproof: true,
          windproof: false,
          puddles: false,
        },
      };
    }
    return {
      text: 'Легкі дихаючі кросівки або сандалі',
      defaults: {
        category,
        minTemp: 14,
        maxTemp: 30,
        waterproof: false,
        windproof: false,
        puddles: false,
      },
    };
  }

  // headwear
  if (effectiveTemp < 3) {
    return {
      text: 'Тепла зимова шапка, снуд та рукавиці',
      defaults: {
        category,
        minTemp: -20,
        maxTemp: 4,
        waterproof: false,
        windproof: true,
        puddles: false,
      },
    };
  }
  if (effectiveTemp < 15) {
    return {
      text: isWindy ? 'Демісезонна шапка з захистом вух' : 'Тонка бавовняна шапка',
      defaults: {
        category,
        minTemp: 4,
        maxTemp: 16,
        waterproof: false,
        windproof: isWindy,
        puddles: false,
      },
    };
  }
  return {
    text: 'Панама або легка кепка від сонця',
    defaults: {
      category,
      minTemp: 18,
      maxTemp: 35,
      waterproof: false,
      windproof: false,
      puddles: false,
    },
  };
}

function selectBestItemForCategory(
  items: WardrobeItem[],
  effectiveTemp: number,
  isWetGround: boolean,
  isRainy: boolean,
  isWindy: boolean,
  preferLighterForCar: boolean,
): { item: WardrobeItem | null; reasonTag?: string } {
  if (items.length === 0) return { item: null };

  let bestItem: WardrobeItem | null = null;
  let bestScore = -Infinity;
  let bestReason: string | undefined;

  for (const item of items) {
    const inRange = effectiveTemp >= item.minTemp && effectiveTemp <= item.maxTemp;
    const distance = inRange
      ? 0
      : effectiveTemp < item.minTemp
        ? item.minTemp - effectiveTemp
        : effectiveTemp - item.maxTemp;

    // Exclude items that are way outside the needed temperature
    if (distance > 4) continue;

    let score = inRange ? 100 : 65 - distance * 12;
    const midpoint = (item.minTemp + item.maxTemp) / 2;
    score -= Math.abs(effectiveTemp - midpoint) * 1.2;

    let reasonTag: string | undefined;

    if (isWetGround || isRainy) {
      if (item.puddles) {
        score += 45;
        reasonTag = 'Для калюж';
      } else if (item.waterproof) {
        score += 30;
        reasonTag = 'Непромокальне';
      } else {
        score -= 15;
      }
    }

    if (isWindy) {
      if (item.windproof) {
        score += 22;
        if (!reasonTag) reasonTag = 'Вітрозахист';
      }
    }

    if (preferLighterForCar) {
      // Slightly prefer higher maxTemp items in car mode for comfort
      score += item.maxTemp * 0.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
      bestReason = reasonTag;
    }
  }

  return { item: bestItem, reasonTag: bestReason };
}

export function recommendOutfit(params: {
  hourly: HourlyWeatherPoint[];
  wardrobe: WardrobeItem[];
  scenario: DayScenario;
  comfortOffset: number;
  wakeTargetHHMM: string;
  now: number;
}): OutfitRecommendation {
  const { hourly, wardrobe, scenario, comfortOffset, wakeTargetHHMM, now } = params;

  const past6hPrecipMm = getPastPrecipitationMm(hourly, now);
  const isWetGround = past6hPrecipMm > 0.5;

  let actualTemp = 12;
  let apparentTemp = 11;
  let windGusts = 10;
  let rainProbability = 0;
  let weatherCode = 1;
  let tempSwingWarning: string | null = null;
  let kindergartenSlots: KindergartenSlotsSummary | null = null;

  if (hourly.length > 0) {
    if (scenario === 'kindergarten') {
      const baseDate = new Date(now);
      const y = baseDate.getFullYear();
      const m = baseDate.getMonth();
      const d = baseDate.getDate();

      const commuteMinutes = parseTimeMinutes(wakeTargetHHMM) + 45;
      const commuteTs = new Date(
        y,
        m,
        d,
        Math.floor(commuteMinutes / 60),
        commuteMinutes % 60,
        0,
        0,
      ).getTime();
      const walkStartTs = new Date(y, m, d, 11, 0, 0, 0).getTime();
      const walkEndTs = new Date(y, m, d, 12, 30, 0, 0).getTime();

      const commutePoint = findClosestPoint(hourly, commuteTs);
      const walkPoints = hourly.filter(
        (p) => p.timestamp >= walkStartTs && p.timestamp <= walkEndTs,
      );
      const walkPoint =
        walkPoints.length > 0 ? walkPoints[0] : findClosestPoint(hourly, walkStartTs);

      const walkMaxGust =
        walkPoints.length > 0
          ? Math.max(...walkPoints.map((p) => p.windGusts))
          : walkPoint.windGusts;
      const walkMaxRainProb =
        walkPoints.length > 0
          ? Math.max(...walkPoints.map((p) => p.precipitationProbability))
          : walkPoint.precipitationProbability;
      const walkMinApparent =
        walkPoints.length > 0
          ? Math.min(...walkPoints.map((p) => p.apparentTemperature))
          : walkPoint.apparentTemperature;

      const swing = Math.round(Math.abs(walkPoint.temperature - commutePoint.temperature));
      kindergartenSlots = {
        commuteTimeLabel: formatHHMM(commuteMinutes),
        commuteTemp: Math.round(commutePoint.temperature),
        walkTemp: Math.round(walkPoint.temperature),
        swing,
      };

      if (swing > 6) {
        tempSwingWarning = `Перепад температур ${swing}°C між ранком і прогулянкою (11:00–12:30) — вдягайте багатошарово, щоб у садку легко зняти піддьову.`;
      }

      actualTemp = Math.round(Math.min(commutePoint.temperature, walkPoint.temperature));
      apparentTemp = Math.round(Math.min(commutePoint.apparentTemperature, walkMinApparent));
      windGusts = Math.round(Math.max(commutePoint.windGusts, walkMaxGust));
      rainProbability = Math.round(
        Math.max(commutePoint.precipitationProbability, walkMaxRainProb),
      );
      weatherCode = walkPoint.weatherCode;
    } else {
      const next3h = hourly.filter(
        (p) => p.timestamp >= now - 30 * 60 * 1000 && p.timestamp <= now + 3 * 3600 * 1000,
      );
      const windowPoints = next3h.length > 0 ? next3h : [findClosestPoint(hourly, now)];
      actualTemp = Math.round(windowPoints[0].temperature);
      apparentTemp = Math.round(
        Math.min(...windowPoints.map((p) => p.apparentTemperature)),
      );
      windGusts = Math.round(Math.max(...windowPoints.map((p) => p.windGusts)));
      rainProbability = Math.round(
        Math.max(...windowPoints.map((p) => p.precipitationProbability)),
      );
      weatherCode = windowPoints[0].weatherCode;
    }
  }

  const { effectiveTemp, windPenalty, scenarioOffset, clampedComfortOffset } =
    calculateEffectiveTemp(apparentTemp, windGusts, scenario, comfortOffset);

  const isRainy =
    rainProbability >= 40 ||
    (weatherCode >= 51 && weatherCode <= 67) ||
    (weatherCode >= 80 && weatherCode <= 82) ||
    weatherCode >= 95;
  const isWindy = windGusts > 30;

  const carTip =
    scenario === 'car'
      ? 'У машині та автокріслі уникайте об’ємних пуховиків — оберіть тонший верхній шар або зніміть куртку перед пристібанням ременів.'
      : null;

  const availableWardrobe = wardrobe.filter((item) => !isItemInLaundry(item, now));

  // Determine which categories are needed at current effectiveTemp
  const neededCategories: WardrobeCategory[] = ['footwear'];
  if (effectiveTemp < 21 || isRainy || isWindy) {
    neededCategories.unshift('outerwear');
  }
  if (effectiveTemp < 14) {
    neededCategories.splice(1, 0, 'midlayer');
  }
  if (effectiveTemp < 16 || effectiveTemp >= 22 || isWindy) {
    neededCategories.push('headwear');
  }

  const orderedCategories = neededCategories.sort(
    (a, b) => CATEGORY_META[a].order - CATEGORY_META[b].order,
  );

  const slots: CategoryOutfitSlot[] = orderedCategories.map((category) => {
    const categoryItems = availableWardrobe.filter((item) => item.category === category);
    const { item, reasonTag } = selectBestItemForCategory(
      categoryItems,
      effectiveTemp,
      isWetGround,
      isRainy,
      isWindy,
      scenario === 'car',
    );
    const fallback = getFallbackSuggestion(
      category,
      effectiveTemp,
      isWetGround,
      isRainy,
      isWindy,
    );

    return {
      category,
      categoryLabel: CATEGORY_META[category].label,
      matchedItem: item,
      fallbackSuggestion: fallback.text,
      reasonTag,
      suggestedDefaults: fallback.defaults,
    };
  });

  return {
    scenario,
    effectiveTemp,
    actualTemp,
    apparentTemp,
    windGusts,
    windPenalty,
    scenarioOffset,
    comfortOffset: clampedComfortOffset,
    rainProbability,
    isRainy,
    past6hPrecipMm,
    isWetGround,
    weatherCode,
    tempSwingWarning,
    carTip,
    kindergartenSlots,
    baseLayer: getBaseLayerRecommendation(effectiveTemp),
    slots,
  };
}
