import type {
  CachedWeather,
  GeocodingResult,
  HourlyWeatherPoint,
  LocationConfig,
} from '../types';

export type WeatherIconType =
  | 'sun'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunder';

export interface WeatherTimelineSlot {
  id: 'morning' | 'midday' | 'evening';
  label: string;
  temperature: number;
  apparentTemperature: number;
  windGusts: number;
  precipitationProbability: number;
  weatherCode: number;
}

interface OpenMeteoForecastResponse {
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    apparent_temperature?: number[];
    precipitation?: number[];
    precipitation_probability?: number[];
    wind_gusts_10m?: number[];
    weather_code?: number[];
  };
}

interface OpenMeteoGeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    country?: string;
    admin1?: string;
    latitude: number;
    longitude: number;
  }>;
}

export async function fetchWeather(location: LocationConfig): Promise<CachedWeather> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(location.latitude)}` +
    `&longitude=${encodeURIComponent(location.longitude)}` +
    `&hourly=temperature_2m,apparent_temperature,precipitation,precipitation_probability,wind_gusts_10m,weather_code` +
    `&past_hours=6&forecast_days=2&timezone=auto`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Помилка завантаження погоди (${response.status})`);
  }

  const data = (await response.json()) as OpenMeteoForecastResponse;
  const h = data.hourly;
  if (!h || !Array.isArray(h.time)) {
    throw new Error('Отримано некоректні дані про погоду');
  }

  const hourly: HourlyWeatherPoint[] = h.time.map((timeStr, idx) => ({
    time: timeStr,
    timestamp: new Date(timeStr).getTime(),
    temperature: h.temperature_2m?.[idx] ?? 0,
    apparentTemperature: h.apparent_temperature?.[idx] ?? h.temperature_2m?.[idx] ?? 0,
    precipitation: h.precipitation?.[idx] ?? 0,
    precipitationProbability: h.precipitation_probability?.[idx] ?? 0,
    windGusts: h.wind_gusts_10m?.[idx] ?? 0,
    weatherCode: h.weather_code?.[idx] ?? 0,
  }));

  return {
    fetchedAt: Date.now(),
    location,
    hourly,
  };
}

export async function searchCities(query: string): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }

  const url =
    `https://geocoding-api.open-meteo.com/v1/search` +
    `?name=${encodeURIComponent(trimmed)}&count=6&language=uk&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Не вдалося знайти місто');
  }

  const data = (await response.json()) as OpenMeteoGeocodingResponse;
  return (data.results ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    country: item.country,
    admin1: item.admin1,
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

export async function detectCurrentLocation(): Promise<LocationConfig> {
  if (!('geolocation' in navigator)) {
    throw new Error('Геолокація не підтримується цим браузером');
  }

  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 300000,
    });
  }).catch((err: GeolocationPositionError) => {
    if (err.code === err.PERMISSION_DENIED) {
      throw new Error('Доступ до геолокації заборонено. Оберіть місто вручну.');
    }
    throw new Error('Не вдалося визначити координати. Спробуйте пошук міста.');
  });

  const latitude = Number(position.coords.latitude.toFixed(4));
  const longitude = Number(position.coords.longitude.toFixed(4));

  let name = 'Моє місце';
  let country: string | undefined;

  try {
    const revUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&accept-language=uk`;
    const revRes = await fetch(revUrl);
    if (revRes.ok) {
      const revData = (await revRes.json()) as {
        address?: {
          city?: string;
          town?: string;
          village?: string;
          municipality?: string;
          country?: string;
        };
      };
      const addr = revData.address;
      name =
        addr?.city ??
        addr?.town ??
        addr?.village ??
        addr?.municipality ??
        'Моє місце';
      country = addr?.country;
    }
  } catch {
    // Fallback to generic local name if reverse geocoding fails
  }

  return {
    name,
    country,
    latitude,
    longitude,
  };
}

export function getWeatherDescription(code: number): {
  label: string;
  icon: WeatherIconType;
} {
  if (code === 0) return { label: 'Ясно', icon: 'sun' };
  if (code === 1 || code === 2) return { label: 'Малохмарно', icon: 'partly-cloudy' };
  if (code === 3) return { label: 'Хмарно', icon: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Туман', icon: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Мряка', icon: 'drizzle' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: 'Дощ', icon: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: 'Сніг', icon: 'snow' };
  }
  if (code >= 95 && code <= 99) return { label: 'Гроза', icon: 'thunder' };
  return { label: 'Мінливо', icon: 'partly-cloudy' };
}

export function getPastPrecipitationMm(
  hourly: HourlyWeatherPoint[],
  now: number,
): number {
  const sixHoursAgo = now - 6 * 3600 * 1000;
  let total = 0;
  for (const point of hourly) {
    if (point.timestamp >= sixHoursAgo && point.timestamp <= now) {
      total += Math.max(0, point.precipitation);
    }
  }
  return Math.round(total * 10) / 10;
}

export function buildDayTimelineSlots(
  hourly: HourlyWeatherPoint[],
  now: number,
): WeatherTimelineSlot[] {
  if (hourly.length === 0) return [];

  const baseDate = new Date(now);
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const day = baseDate.getDate();

  const pickClosestSlot = (
    id: 'morning' | 'midday' | 'evening',
    label: string,
    targetHour: number,
  ): WeatherTimelineSlot => {
    const targetTs = new Date(year, month, day, targetHour, 0, 0, 0).getTime();
    let best = hourly[0];
    let bestDiff = Math.abs(best.timestamp - targetTs);
    for (const point of hourly) {
      const diff = Math.abs(point.timestamp - targetTs);
      if (diff < bestDiff) {
        best = point;
        bestDiff = diff;
      }
    }
    return {
      id,
      label,
      temperature: Math.round(best.temperature),
      apparentTemperature: Math.round(best.apparentTemperature),
      windGusts: Math.round(best.windGusts),
      precipitationProbability: Math.round(best.precipitationProbability),
      weatherCode: best.weatherCode,
    };
  };

  return [
    pickClosestSlot('morning', 'Ранок', 8),
    pickClosestSlot('midday', 'Обід', 12),
    pickClosestSlot('evening', 'Вечір', 18),
  ];
}
